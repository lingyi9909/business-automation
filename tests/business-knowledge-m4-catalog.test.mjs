import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {initWorkspace,initSystem,readCatalog,readBytes,hash,updateCatalog,readHistoricalCatalog,putCandidate,revisionPath,putLocalRecord} from '../scripts/business-workspace.mjs';
import {importDraftExample} from '../scripts/business-knowledge.mjs';
import {knowledgeImpact,promote,revokeEvidence} from '../scripts/business-knowledge-stability.mjs';
import {knowledgeDiff,diagnoseFailure} from '../scripts/business-knowledge-repair.mjs';
const sys='demo-system';
const example=JSON.parse(fs.readFileSync(new URL('../docs/design-v036/workspace-example.json',import.meta.url),'utf8'));
function fixture(t,seed=false){
 const dir=fs.realpathSync(fs.mkdtempSync(join(tmpdir(),'ba-m4-catalog-')));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));initWorkspace(dir);initSystem(dir,sys);
 const selection=seed?importDraftExample(dir,example):[];
 return {dir,selection,file:join(dir,'systems',sys,'catalog.json')}
}
test('M4 atomic catalog generation, original bytes and historical catalog',t=>{
 const {dir,file}=fixture(t),old=readBytes(file),c=readCatalog(dir,sys),next={...c,generation:c.generation+1};
 assert.throws(()=>updateCatalog(dir,sys,{expectedGeneration:0,expectedHash:hash(old),next}),{code:'KNOWLEDGE_CATALOG_CHANGED'});
 assert.ok(old.equals(readBytes(file)));
 const r=updateCatalog(dir,sys,{expectedGeneration:c.generation,expectedHash:hash(old),next});
 assert.equal(r.generation,2);assert.deepEqual(readHistoricalCatalog(dir,sys,1),c);
 assert.ok(old.equals(readBytes(join(dir,'systems',sys,'catalog-history','g1.json'))));
 const after=readBytes(file);
 assert.throws(()=>updateCatalog(dir,sys,{expectedGeneration:c.generation,expectedHash:hash(old),next}),{code:'KNOWLEDGE_CATALOG_CHANGED'});
 assert.ok(after.equals(readBytes(file)));
});
test('M4 incomplete promotion and missing stable revisions do not alter catalog',t=>{
 const {dir,file,selection}=fixture(t,true),old=readBytes(file),c=readCatalog(dir,sys);
 assert.throws(()=>promote(dir,sys,{generation:c.generation,proofs:[]}),{code:'KNOWLEDGE_PROMOTION_INVALID'});
 const r=selection.find(x=>x.kind==='component');
 const next={...c,generation:2,active:[{kind:r.kind,id:r.id,revision:99}]};
 assert.throws(()=>updateCatalog(dir,sys,{expectedGeneration:1,expectedHash:hash(old),next,refs:[{...r,revision:99}]}),{code:'KNOWLEDGE_REFERENCE_MISSING'});
 assert.ok(old.equals(readBytes(file)));assert.equal(fs.existsSync(join(dir,'systems',sys,'catalog-history')),false);
});
test('M4 exact failed-experience revocation preserves original immutable bytes',t=>{
 const {dir,file}=fixture(t,true),p=revisionPath(dir,sys,'experience','example-note',1),raw=readBytes(p);
 const ref={kind:'experience',id:'example-note',revision:1,contentHash:hash(raw)};
 const before=readBytes(file);
 assert.throws(()=>revokeEvidence(dir,sys,{generation:1,evidence:{...ref,contentHash:'0'.repeat(64)}}),{code:'KNOWLEDGE_HASH_MISMATCH'});
 assert.ok(before.equals(readBytes(file)));
 const r=revokeEvidence(dir,sys,{generation:1,evidence:ref});assert.equal(r.generation,2);
 assert.deepEqual(readCatalog(dir,sys).revokedEvidence,[ref]);assert.ok(raw.equals(readBytes(p)));
 assert.equal(revokeEvidence(dir,sys,{generation:2,evidence:ref}).status,'EVIDENCE_ALREADY_REVOKED');
});
test('M4 immutable revision diff and impact without publishing a candidate',t=>{
 const {dir,selection,file}=fixture(t,true),old=readBytes(file);
 const a=structuredClone(example.assets.find(x=>x.kind==='component'&&x.id==='text-fill'));a.revision=2;a.verification.gaps.push('new local observation required');
 const saved=putCandidate(dir,sys,Buffer.from(JSON.stringify(a)));
 const next={kind:a.kind,id:a.id,revision:2,contentHash:saved.contentHash};
 const d=knowledgeDiff(dir,sys,a.kind,a.id,1,2);assert.ok(d.changed.some(x=>x.path==='/revision'));assert.ok(d.changed.some(x=>x.path.startsWith('/verification/gaps')));
 const i=knowledgeImpact(dir,sys,[next]);assert.deepEqual(i.changed,[next]);assert.equal(i.impacted.length,0);
 assert.ok(old.equals(readBytes(file)));assert.throws(()=>knowledgeImpact(dir,sys,[selection[0],selection[0]]),{code:'KNOWLEDGE_CONFLICT'});
});
test('M4 malformed report is not diagnosed as stale knowledge; immutable exclusive receipt',t=>{
 const {dir}=fixture(t);
 assert.throws(()=>diagnoseFailure(dir,sys,'../bad'),{code:'KNOWLEDGE_DIAGNOSIS_INVALID'});
 const r=Buffer.from(JSON.stringify({systemId:sys,status:'UNKNOWN'}));
 putLocalRecord(dir,sys,'report','unknown-report',r,{exclusive:true});
 assert.throws(()=>putLocalRecord(dir,sys,'report','unknown-report',r,{exclusive:true}),{code:'KNOWLEDGE_RECORD_ALREADY_EXISTS'});
 assert.throws(()=>diagnoseFailure(dir,sys,'unknown-report'),{code:'KNOWLEDGE_FAILURE_REPORT_REQUIRED'});
});
