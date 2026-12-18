import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {initWorkspace,putCandidate,revisionPath,readCatalog,readBytes,hash} from '../scripts/business-workspace.mjs';
import {manage} from '../scripts/business-knowledge-cli.mjs';
import {importDraftExample} from '../scripts/business-knowledge.mjs';
import {knowledgeIndex,knowledgeDetail,discoverKnowledge} from '../scripts/business-knowledge-discovery.mjs';
const ex=JSON.parse(fs.readFileSync(new URL('../docs/design-v036/workspace-example.json',import.meta.url),'utf8'));
const sys='demo-system',biz='register-a';
const base=fileURLToPath(new URL('../',import.meta.url));
function setup(t,seed=true){const dir=fs.realpathSync(fs.mkdtempSync(join(tmpdir(),'ba-m4-discovery-')));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const ws=join(dir,'workspace');initWorkspace(ws);return {dir,ws,selection:seed?importDraftExample(ws,ex):[]}}
const code=c=>({code:c});
test('M4 discovery empty workspace, no system or browser side effect',t=>{
 const {ws}=setup(t,false);const r=discoverKnowledge(ws,sys,biz);
 assert.equal(r.recommendedMode,'EXPLORE_MISSING');assert.equal(r.generation,null);assert.equal(r.proposedUsage.unresolved[0].code,'BUSINESS_KNOWLEDGE_MISSING');
 assert.equal(knowledgeIndex(ws,sys).total,0);assert.equal(fs.existsSync(join(ws,'systems',sys)),false);assert.equal(r.executionAuthorized,false);
});
test('M4 bounded index includes all six asset kinds, returns no locators or observations',t=>{
 const {ws}=setup(t);const pages=[];let offset=0;
 do{const r=knowledgeIndex(ws,sys,{offset,limit:3});assert.ok(r.assets.length<=3);assert.equal(r.total,ex.assets.length);pages.push(...r.assets);offset=r.nextOffset}while(offset!==null);
 assert.equal(pages.length,ex.assets.length);assert.equal(new Set(pages.map(x=>x.kind)).size,6);assert.equal(new Set(pages.map(x=>x.kind+':'+x.id+':'+x.revision)).size,pages.length);
 for(const x of pages){assert.equal(x.executionAuthorized,false);assert.ok(!Object.hasOwn(x,'asset'));assert.ok(!Object.hasOwn(x,'observations'));assert.match(x.contentHash,/^[a-f0-9]{64}$/)}
 const r=knowledgeIndex(ws,sys,{kind:'experience'});assert.equal(r.assets.length,1);assert.equal(r.assets[0].subject.kind,'component');assert.equal(r.assets[0].revoked,false);
 assert.throws(()=>knowledgeIndex(ws,sys,{limit:101}),code('INVALID_ARGUMENTS'));
 assert.throws(()=>knowledgeIndex(ws,sys,{offset:-1}),code('INVALID_ARGUMENTS'));
});
test('M4 detail reads exact candidate and content hash, rejects tamper and conflict',t=>{
 const {ws,selection}=setup(t);const r=selection.find(x=>x.kind==='business'&&x.id===biz);
 const d=knowledgeDetail(ws,sys,r.kind,r.id,r.revision,r.contentHash);assert.deepEqual(d.ref,r);assert.equal(d.asset.id,biz);
 assert.throws(()=>knowledgeDetail(ws,sys,r.kind,r.id,r.revision,'0'.repeat(64)),code('KNOWLEDGE_HASH_MISMATCH'));
 assert.throws(()=>knowledgeDetail(ws,sys,r.kind,r.id,99),code('KNOWLEDGE_REFERENCE_MISSING'));
 const original=readBytes(revisionPath(ws,sys,r.kind,r.id,r.revision,true));
 const p=revisionPath(ws,sys,r.kind,r.id,r.revision);fs.mkdirSync(join(p,'..'),{recursive:true});fs.writeFileSync(p,Buffer.concat([original,Buffer.from(' ')]));
 assert.throws(()=>knowledgeDetail(ws,sys,r.kind,r.id,r.revision),code('KNOWLEDGE_REVISION_IMMUTABLE'));
});
test('M4 discovery candidate closure ignores unrelated business and retains gaps',t=>{
 const {ws,selection}=setup(t);const r=discoverKnowledge(ws,sys,biz,selection);
 assert.equal(r.recommendedMode,'CHECK_CANDIDATE');assert.ok(r.closure.gaps.length);assert.equal(r.proposedUsage.reused.length,0);assert.equal(r.proposedUsage.discovered.length,r.closure.assets.length);
 assert.ok(!r.closure.assets.some(x=>x.id==='register-b'));assert.equal(r.executionAuthorized,false);
 assert.deepEqual(discoverKnowledge(ws,sys,biz,[...selection].reverse()).closure,r.closure);
 assert.throws(()=>discoverKnowledge(ws,sys,biz,[...selection,selection[0]]),code('KNOWLEDGE_CONFLICT'));
});
test('M4 discovery marks exact active public reuse vs revision update, not execution readiness',t=>{
 const {ws,selection}=setup(t);const r=selection.find(x=>x.kind==='component'&&x.id==='text-fill');
 const target=revisionPath(ws,sys,r.kind,r.id,r.revision);fs.mkdirSync(join(target,'..'),{recursive:true});fs.copyFileSync(revisionPath(ws,sys,r.kind,r.id,r.revision,true),target);
 const catalog=readCatalog(ws,sys);catalog.active=[{kind:r.kind,id:r.id,revision:r.revision}];fs.writeFileSync(join(ws,'systems',sys,'catalog.json'),JSON.stringify(catalog));
 const first=discoverKnowledge(ws,sys,biz,selection);assert.deepEqual(first.proposedUsage.reused,[r]);
 const a=knowledgeDetail(ws,sys,r.kind,r.id,r.revision).asset;a.revision++;a.verification.gaps.push('test new revision');
 const stored=putCandidate(ws,sys,Buffer.from(JSON.stringify(a)));const changed={kind:r.kind,id:r.id,revision:a.revision,contentHash:stored.contentHash};
 const next=discoverKnowledge(ws,sys,biz,selection.map(x=>x===r?changed:x));assert.deepEqual(next.proposedUsage.updated,[changed]);assert.equal(next.proposedUsage.reused.length,0);
 assert.equal(knowledgeIndex(ws,sys,{kind:'component'}).assets.find(x=>x.id===r.id&&x.revision===1).source,'catalog-active');
 assert.equal(readCatalog(ws,sys).generation,catalog.generation);
});
test('M4 CLI discover/index/show, no implicit promotion and unchanged V2 run gate',t=>{
 const {ws}=setup(t);const env={...process.env,BA_WORKSPACE:ws};
 const run=(script,args)=>spawnSync(process.execPath,[join(base,'scripts',script),...args],{env,encoding:'utf8'});
 for(const args of [['discover',sys,biz],['index',sys,'component','0','2'],['show',sys,'component','text-fill','1']]){
  const r=run('business-project.mjs',['knowledge',...args]);assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).executionAuthorized,false);
 }
 const r=run('business-run.mjs',['inspect',sys,biz]);assert.equal(r.status,1);assert.equal(JSON.parse(r.stderr).error,'KNOWLEDGE_EXECUTION_NOT_IMPLEMENTED');
});
test('M4 discover reads only bounded public summaries and target revision history',t=>{
 const {ws}=setup(t);
 const baseAsset=structuredClone(ex.assets.find(x=>x.kind==='component'));
 const active=[];
 for(let i=0;i<51;i++){
  const a={...baseAsset,id:'bounded-'+String(i).padStart(2,'0'),revision:1};
  const p=revisionPath(ws,sys,'component',a.id,1);
  fs.mkdirSync(join(p,'..'),{recursive:true});
  fs.writeFileSync(p,i===50?'not-json':JSON.stringify(a));
  active.push({kind:'component',id:a.id,revision:1});
 }
 const c=readCatalog(ws,sys);c.active=active;fs.writeFileSync(join(ws,'systems',sys,'catalog.json'),JSON.stringify(c));
 const r=discoverKnowledge(ws,sys,'no-business');assert.equal(r.activePublicTotal,51);assert.equal(r.activePublic.length,50);
 assert.equal(r.recommendedMode,'EXPLORE_MISSING');
 assert.throws(()=>knowledgeDetail(ws,sys,'component','bounded-50',1),code('KNOWLEDGE_JSON_INVALID'));
});

test('M4 empty installation exposes individual schema definitions without a seeded example',t=>{
 const {ws,dir}=setup(t,false);
 const installation=join(dir,'installation');
 fs.mkdirSync(installation);
 const query=name=>manage(['knowledge','schema',name],installation,{BA_WORKSPACE:ws});
 const asset=query('businessAsset');
 assert.equal(asset.status,'KNOWLEDGE_SCHEMA');
 assert.equal(asset.definition.properties.data.$ref,'#/$defs/businessData');
 assert.ok(query('businessData').definition.properties.fields);
 assert.equal(asset.executionAuthorized,false);
 assert.throws(()=>query('constructor'),code('KNOWLEDGE_SCHEMA_DEFINITION_UNKNOWN'));
 assert.equal(fs.readdirSync(join(ws,'systems')).length,0);
});
