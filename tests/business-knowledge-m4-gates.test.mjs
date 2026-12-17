import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {initWorkspace,readCatalog,readBytes,hash} from '../scripts/business-workspace.mjs';
import {example,createKnowledge} from '../fixtures/v033/m3-knowledge.mjs';
import {inspectCandidate,loadCandidate,validateExplorationReport,storeExplorationReport} from '../scripts/business-knowledge-admission.mjs';
const sys='m3-demo',biz='register-a';
function fixture(t,gaps=true){
 const w=fs.realpathSync(fs.mkdtempSync(join(tmpdir(),'ba-m4-gates-')));
 t.after(()=>fs.rmSync(w,{recursive:true,force:true}));initWorkspace(w);
 const ex=structuredClone(example);
 if(!gaps)for(const a of ex.assets){a.verification.gaps=[];if(a.kind==='business'){for(const f of a.data.fields)f.verification.gaps=[];a.data.happyPath.verification.gaps=[]}}
 return {w,selection:createKnowledge(w,ex)}
}
test('M4 R60 necessary gaps remain DRAFT and no manifest is created',t=>{
 const {w,selection}=fixture(t);
 const r=inspectCandidate(w,sys,biz,{selection,evidence:[]});
 assert.equal(r.inspection.status,'DRAFT');assert.equal(r.inspection.cliCalls,0);assert.equal(r.manifest,undefined);
 assert.equal(fs.existsSync(join(w,'systems',sys,'manifests')),false);
});
test('M4 R60 structure-only candidate remains non-executable',t=>{
 const {w,selection}=fixture(t,false);
 const c=join(w,'systems',sys,'catalog.json'),old=readBytes(c);
 const r=inspectCandidate(w,sys,biz,{selection,evidence:[]});
 assert.equal(r.inspection.status,'STRUCTURE_VALID');assert.equal(r.inspection.executionAuthorized,false);
 assert.ok(r.inspection.missingCoverage.some(x=>x.part.kind==='binding'));
 assert.ok(r.inspection.missingCoverage.some(x=>x.part.kind==='stage'));
 assert.ok(r.inspection.missingCoverage.some(x=>x.part.kind==='happy-path'));
 assert.ok(old.equals(readBytes(c)));assert.equal(readCatalog(w,sys).active.length,0);
 assert.throws(()=>loadCandidate(w,sys,biz,'not-a-digest'),{code:'CONFIRMATION_REQUIRED'});
});
test('M4 malformed exploration records cannot enter immutable reports',t=>{
 const {w}=fixture(t);
 for(const r of [{},{systemId:sys,status:'UNKNOWN'},{systemId:sys,environment:'test',executionMode:'HYBRID'}]){
  assert.throws(()=>validateExplorationReport(r),{code:'KNOWLEDGE_EVIDENCE_INVALID'});
  assert.throws(()=>storeExplorationReport(w,sys,'invalid-report',Buffer.from(JSON.stringify(r))),{code:'KNOWLEDGE_EVIDENCE_INVALID'});
 }
 assert.equal(fs.existsSync(join(w,'reports','invalid-report.json')),false);
});
test('M4 candidate selection invalid hashes and duplicate refs fail closed',t=>{
 const {w,selection}=fixture(t,false);
 assert.throws(()=>inspectCandidate(w,sys,biz,{selection:[...selection,selection[0]],evidence:[]}),{code:'KNOWLEDGE_CONFLICT'});
 const bad=selection.map(x=>x.kind==='business'&&x.id===biz?{...x,contentHash:'0'.repeat(64)}:x);
 assert.throws(()=>inspectCandidate(w,sys,biz,{selection:bad,evidence:[]}),{code:'KNOWLEDGE_HASH_MISMATCH'});
});
