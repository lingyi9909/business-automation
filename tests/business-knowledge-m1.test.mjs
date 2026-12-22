import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {validateStructure,validateAsset} from '../scripts/business-knowledge-schema.mjs';
import {resolveKnowledge,importDraftExample} from '../scripts/business-knowledge.mjs';
import {initWorkspace,requireWorkspace,migrateLegacy,migrateNotes,backupWorkspace,restoreWorkspace,putCandidate,readCatalog,readBytes,revisionPath,parseJson,hash,workspaceStatus} from '../scripts/business-workspace.mjs';
import {createAntAssets,systemId,businessId} from '../fixtures/v033/pilot-assets.mjs';
import {loadAssets,compileAssets} from '../scripts/business-runtime-assets.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const ex=JSON.parse(fs.readFileSync(new URL('../docs/design-v036/workspace-example.json',import.meta.url),'utf8'));
const asset=(k,i)=>structuredClone(ex.assets.find(x=>x.kind===k&&x.id===i));
const bytes=a=>Buffer.from(JSON.stringify(a,null,2)+'\n');
const dyn=a=>a.data.dynamic;
const observe=a=>a.data.fields.find(f=>f.mode==='observe');
const code=c=>({code:c});
function setup(t){const dir=fs.realpathSync(fs.mkdtempSync(path.join(tmpdir(),'ba-m1-')));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const ws=path.join(dir,'本地 知识');initWorkspace(ws);return {dir,ws}}
function fixture(t){const x=setup(t);const selection=importDraftExample(x.ws,ex);const resolve=(b='register-a',sel=selection)=>resolveKnowledge(x.ws,'demo-system',b,{selection:sel,candidate:true});const patch=(k,i,fn)=>{const a=asset(k,i);a.revision=2;fn(a);const r=putCandidate(x.ws,a.systemId,bytes(a));return selection.map(x=>x.kind===k&&x.id===i?{kind:k,id:i,revision:2,contentHash:r.contentHash}:x)};return {...x,selection,resolve,patch}}
test('M1 approved schema validates all 22 draft examples plus marker/catalog and positive variants',()=>{
 assert.equal(ex.assets.length,22);for(const a of ex.assets)validateAsset(a);validateStructure(ex.workspace,'workspace');validateStructure(ex.catalog,'catalog');
 for(const identity of [{mode:'cell-text-difference',keyCellCss:'.row-id'},{mode:'unique-feature',featureCss:'.new-line'}]){const a=asset('page','form-a');a.data.formRows.details.identity=identity;validateAsset(a)}
 const a=asset('component','select-exact-input');dyn(a).exactInput={readyMode:'marker',readySlot:'ready'};a.data.slots.push('ready');a.data.slotDefaults.ready={testid:'ready'};validateAsset(a);
});
const bad=[
 ['business','register-a',a=>a.data.rawCommand='eval'],
 ['business','register-a',a=>a.verification.status='VERIFIED'],
 ['business','register-a',a=>a.data.auth.kind='page'],
 ['component','select-type-enter',a=>dyn(a).inputMode='fill'],
 ['component','select-type-enter',a=>dyn(a).commitEvidence='unique-exact-active-owner'],
 ['page','form-a',a=>delete a.data.parent],
 ['auth','default',a=>delete a.data.login.controls.captcha],
 ['component','select-type-enter',a=>dyn(a).closeMode='verified-blur'],
 ['business','register-a',a=>observe(a).component={kind:'component',id:'text-fill'}],
 ['business','register-a',a=>observe(a).slots={}],
 ['business','register-a',a=>observe(a).observation.method='visible'],
 ['business','register-a',a=>delete observe(a).observation.expected],
 ['business','register-a',a=>observe(a).observation.expected.mapping=[]],
 ['business','register-a',a=>a.data.stages[5].effect='persistent'],
 ['business','register-a',a=>delete a.data.stages[5].alias],
 ['business','register-a',a=>a.data.stages[6].kind='row-click'],
 ['page','form-a',a=>a.data.formRows.details.identity.mode='last-row'],
 ['component','select-exact-input',a=>delete dyn(a).ownerCss],
 ['component','select-exact-input',a=>delete dyn(a).exactInput],
 ['component','select-exact-input',a=>dyn(a).strategy='keyboard'],
 ['component','select-exact-input',a=>dyn(a).multiple=true],
 ['component','select-exact-input',a=>dyn(a).exactInput.readyMode='marker'],
 ['auth','password-only',a=>a.data.login.controls.captcha='captcha'],
 ['auth','fixed-captcha',a=>a.data.login.controls.captchaRequest='captcha-request'],
 ['auth','default',a=>delete a.data.login.captchaReady],
 ['experience','example-note',a=>a.data.outcome='SUCCESS'],
 ['experience','example-note',a=>delete a.data.subject.contentHash]
];
for(const [n,[k,i,mutate]] of bad.entries())test('M1 design schema negative '+(n+1)+' '+k+'/'+i,()=>{const a=asset(k,i);mutate(a);assert.throws(()=>validateStructure(a),code('KNOWLEDGE_SCHEMA_INVALID'))});
test('M1 manifest and proof shapes validate, missing evidence/proof fields rejected',()=>{
 const c={kind:'business',id:'register-a',revision:1,contentHash:'a'.repeat(64)},e={kind:'experience',id:'example-note',revision:1,contentHash:'b'.repeat(64)},planDigest='c'.repeat(64),admissionDigest='d'.repeat(64);
 const m={schemaVersion:2,systemId:'demo-system',businessId:c.id,assets:[c],explorationEvidence:[e],compilerVersion:'m1-probe',planDigest,admissionDigest};validateStructure(m,'candidateManifest');assert.throws(()=>validateStructure({...m,explorationEvidence:[]},'candidateManifest'),code('KNOWLEDGE_SCHEMA_INVALID'));
 validateStructure({businessId:c.id,admissionDigest,proof:e},'stableProof');
 const a=asset('experience','example-note');a.verification={status:'VERIFIED',gaps:[]};Object.assign(a.data,{subject:c,outcome:'SUCCESS',mode:'DETERMINISTIC',coverage:[{target:c,parts:[{kind:'happy-path'}]}],observedAt:'2026-12-16T00:00:00Z',cliVersion:'synthetic',reportRef:'synthetic',reportHash:'e'.repeat(64),planDigest,admissionDigest});validateAsset(a);
 for(const k of ['coverage','planDigest','admissionDigest','reportHash']){const b=structuredClone(a);delete b.data[k];assert.throws(()=>validateStructure(b),code('KNOWLEDGE_SCHEMA_INVALID'))}
});
test('M1 dual business closures share exact revisions, reorder selection stable, unrelated change no digest effect',t=>{
 const x=fixture(t),a=x.resolve(),b=x.resolve('register-b');assert.equal(a.status,'KNOWLEDGE_STRUCTURE_VALID');assert.equal(a.executionAuthorized,false);assert.equal(a.readiness,'NOT_ASSESSED');assert.equal(a.cliCalls,0);assert.equal(a.stageCount,9);assert.equal(b.stageCount,6);
 assert.equal(a.assets.length,12);assert.equal(b.assets.length,12);for(const id of ['default','open-hub','select-exact-input','select-click','text-fill'])assert.deepEqual(a.assets.find(z=>z.id===id),b.assets.find(z=>z.id===id));
 assert.equal(x.resolve('register-a',[...x.selection].reverse()).contentDigest,a.contentDigest);
 const other=x.patch('business','register-b',z=>z.data.deferred.push('unrelated draft'));assert.equal(x.resolve('register-a',other).contentDigest,a.contentDigest);
 const related=x.patch('component','text-fill',z=>z.verification.gaps.push('new draft'));assert.notEqual(x.resolve('register-a',related).contentDigest,a.contentDigest);
 assert.deepEqual(readCatalog(x.ws,'demo-system').active,[]);
 assert.throws(()=>resolveKnowledge(x.ws,'demo-system','register-a'),code('KNOWLEDGE_REFERENCE_MISSING'));
});
const semantic=[
 a=>observe(a).observation.expected.parameter='unknown-input',
 a=>observe(a).dependsOn=[],
 a=>a.data.stages.splice(6,1),
 a=>a.data.stages.at(-1).fields.splice(2,1),
 a=>a.data.fields.at(-1).rowRef='unbound',
 a=>a.data.stages[7].fields=['category-name','line-name'],
 a=>a.data.fields[2].observation.expected.mapping.push({input:'A01',expected:'other'}),
 a=>a.data.stages[4].target='missing',
 a=>a.data.stages[0].dependsOn=['future']
];
for(const [n,mutate] of semantic.entries())test('M1 cross-object semantic negative '+(n+1),t=>{const x=fixture(t),sel=x.patch('business','register-a',mutate);assert.throws(()=>x.resolve('register-a',sel),e=>/^KNOWLEDGE_/.test(e.code))});
test('M1 missing, cycle, duplicate selection, wrong hash, cross-system file and conflicting revision',t=>{
 const x=fixture(t);assert.throws(()=>x.resolve('register-a',x.selection.filter(r=>r.id!=='login')),code('KNOWLEDGE_REFERENCE_MISSING'));
 const cycle=x.patch('page','form-a',a=>a.data.parent={kind:'page',id:'form-a'});assert.throws(()=>x.resolve('register-a',cycle),code('KNOWLEDGE_REFERENCE_CYCLE'));
 assert.throws(()=>x.resolve('register-a',[...x.selection,x.selection[0]]),code('KNOWLEDGE_CONFLICT'));
 assert.throws(()=>x.resolve('register-a',x.selection.map(r=>r.id==='login'?{...r,contentHash:'0'.repeat(64)}:r)),code('KNOWLEDGE_HASH_MISMATCH'));
 const a=asset('auth','default');a.systemId='other-system';assert.throws(()=>putCandidate(x.ws,'demo-system',bytes(a)),code('KNOWLEDGE_CROSS_SYSTEM'));
 const p=revisionPath(x.ws,'demo-system','auth','default',1,true);fs.writeFileSync(p,bytes(a));assert.throws(()=>x.resolve(),code('KNOWLEDGE_CROSS_SYSTEM'));
});
test('M1 immutable candidate bytes, duplicate JSON keys, unsafe locators and suspicious literals',t=>{
 const x=fixture(t),a=asset('component','text-fill');const original=bytes(a);assert.equal(putCandidate(x.ws,a.systemId,original).contentHash,hash(original));a.verification.gaps.push('changed');assert.throws(()=>putCandidate(x.ws,a.systemId,bytes(a)),code('KNOWLEDGE_REVISION_IMMUTABLE'));
 assert.throws(()=>parseJson(Buffer.from('{"x":1,"x":2}')),code('KNOWLEDGE_CONFLICT'));assert.throws(()=>parseJson(Buffer.from('{"x":}')),code('KNOWLEDGE_JSON_INVALID'));
 a.data.slotDefaults={control:{css:'input:nth-child(2)'}};assert.throws(()=>validateAsset(a),code('KNOWLEDGE_LOCATOR_INVALID'));
 a.data.slotDefaults={control:{role:'textbox',name:'@e123'}};assert.throws(()=>validateAsset(a),e=>/^KNOWLEDGE_/.test(e.code));
});
test('M1 workspace complete legacy migration, untouched bytes/digest/IR, notes, backup/restore, upgrade',t=>{
 const {dir,ws}=setup(t),install=path.join(dir,'installation old');fs.mkdirSync(path.join(install,'business-assets'),{recursive:true});fs.cpSync(path.join(root,'business-assets','templates'),path.join(install,'business-assets','templates'),{recursive:true});createAntAssets(install,{scopedProbes:true});
 const source=path.join(install,'business-assets','local'),extra=path.join(source,'systems',systemId,'补充 经验.md');fs.writeFileSync(extra,'# Synthetic notes\r\n保留原文\r\n');fs.mkdirSync(path.join(source,'reports'));fs.writeFileSync(path.join(source,'reports','evidence.json'),'{"synthetic":true}\n');fs.mkdirSync(path.join(source,'empty'));
 const old=compileAssets(loadAssets(install,systemId,businessId));const preview=migrateLegacy(ws,source,{dryRun:true});assert.equal(preview.status,'MIGRATION_PREVIEW');assert.equal(workspaceStatus(ws).legacyPresent,false);
 const m=migrateLegacy(ws,source);assert.equal(m.status,'MIGRATED');assert.equal(m.markdown,4);assert.equal(m.files,12);assert.equal(migrateLegacy(ws,source).status,'ALREADY_MIGRATED');
 const migrated=compileAssets(loadAssets(path.join(ws,'legacy'),systemId,businessId));assert.deepEqual(migrated,old);assert.equal(migrated.digest,old.digest);assert.equal(fs.readFileSync(extra,'utf8'),'# Synthetic notes\r\n保留原文\r\n');assert.equal(fs.readFileSync(path.join(ws,'legacy','business-assets','local','systems',systemId,'补充 经验.md'),'utf8'),fs.readFileSync(extra,'utf8'));
 const notes=path.join(dir,'独立 经验');fs.mkdirSync(notes);fs.writeFileSync(path.join(notes,'note.md'),'synthetic extra');migrateNotes(ws,notes,'extra');assert.equal(migrateNotes(ws,notes,'extra').status,'ALREADY_MIGRATED');
 const selection=importDraftExample(ws,ex),a=resolveKnowledge(ws,'demo-system','register-a',{selection,candidate:true});
 const backup=path.join(ws,'backups','snapshot');backupWorkspace(ws,backup);const restored=path.join(dir,'恢复 知识');restoreWorkspace(backup,restored);assert.deepEqual(compileAssets(loadAssets(path.join(restored,'legacy'),systemId,businessId)),old);
 assert.equal(resolveKnowledge(restored,'demo-system','register-a',{selection,candidate:true}).contentDigest,a.contentDigest);
 fs.writeFileSync(extra,'changed');assert.throws(()=>migrateLegacy(ws,source),code('WORKSPACE_MIGRATION_CONFLICT'));assert.equal(fs.readFileSync(extra,'utf8'),'changed');
 fs.rmSync(install,{recursive:true,force:true});assert.equal(compileAssets(loadAssets(path.join(ws,'legacy'),systemId,businessId)).digest,old.digest);
 assert.throws(()=>restoreWorkspace(backup,restored),code('WORKSPACE_DESTINATION_EXISTS'));
 fs.writeFileSync(path.join(backup,'data','workspace.json'),'{}');assert.throws(()=>restoreWorkspace(backup,path.join(dir,'bad')),code('WORKSPACE_HASH_MISMATCH'));
});
test('M1 path boundaries and no destructive writes',t=>{
 const {dir,ws}=setup(t),install=path.join(dir,'install');fs.mkdirSync(install);
 assert.throws(()=>initWorkspace(path.join(install,'workspace'),install),code('WORKSPACE_INSIDE_INSTALLATION'));
 const non=path.join(dir,'nonempty');fs.mkdirSync(non);fs.writeFileSync(path.join(non,'notes.md'),'keep');assert.throws(()=>initWorkspace(non),code('WORKSPACE_NOT_EMPTY'));
 assert.throws(()=>backupWorkspace(ws,path.join(ws,'systems','bad')),code('WORKSPACE_PATH_CONFLICT'));
 if(process.platform!=='win32'){const source=path.join(dir,'legacy');fs.mkdirSync(source);fs.symlinkSync(path.join(non,'notes.md'),path.join(source,'link.md'));assert.throws(()=>migrateLegacy(ws,source),code('UNSAFE_ASSET_PATH'))}
});
test('M1 CLI workspace paths and v2 not executable, legacy inspect digest stays identical',t=>{
 const {dir,ws}=setup(t),install=path.join(dir,'安装 包');fs.mkdirSync(path.join(install,'business-assets'),{recursive:true});for(const n of ['scripts','docs','dist','package.json'])fs.cpSync(path.join(root,n),path.join(install,n),{recursive:true});fs.cpSync(path.join(root,'business-assets','templates'),path.join(install,'business-assets','templates'),{recursive:true});createAntAssets(install);
 const orig=compileAssets(loadAssets(install,systemId,businessId));
 const run=(script,args)=>spawnSync(process.execPath,[path.join(install,'scripts',script),...args],{encoding:'utf8',cwd:install,env:{...process.env,BA_WORKSPACE:ws}});
 let r=run('business-project.mjs',['workspace','migrate',path.join(install,'business-assets','local'),'--dry-run']);assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).status,'MIGRATION_PREVIEW');
 r=run('business-project.mjs',['workspace','migrate']);assert.equal(r.status,0,r.stderr);
 r=run('business-run.mjs',['inspect',systemId,businessId]);assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).digest,orig.digest);
 r=run('business-project.mjs',['knowledge','example']);assert.equal(r.status,0,r.stderr);const sel=JSON.parse(r.stdout).selection;const selectionPath=path.join(dir,'selection.json');fs.writeFileSync(selectionPath,JSON.stringify(sel));
 r=run('business-project.mjs',['knowledge','validate','demo-system','register-a',selectionPath]);assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).executionAuthorized,false);
 // M4 replaces the disabled command with explicit proof-spec admission; the old unproved invocation still fails.
 r=run('business-project.mjs',['knowledge','promote','demo-system','register-a']);assert.equal(r.status,1);assert.equal(JSON.parse(r.stderr).error,'INVALID_ARGUMENTS');
 r=run('business-run.mjs',['inspect','demo-system','register-a']);assert.equal(r.status,1);assert.equal(JSON.parse(r.stderr).error,'KNOWLEDGE_EXECUTION_NOT_IMPLEMENTED');
 r=run('business-project.mjs',['asset-root']);assert.equal(JSON.parse(r.stdout).root,path.join(ws,'legacy','business-assets','local'));
 r=run('business-project.mjs',['knowledge','template','auth']);assert.equal(JSON.parse(r.stdout).asset.kind,'auth');
 r=run('business-run.mjs',['list']);assert.equal(r.status,0,r.stderr);assert.ok(JSON.parse(r.stdout).assets.some(x=>x.schemaVersion===2&&x.source==='candidate'));
});
test('M1 independent auth variants, experience precise non-executable references',async t=>{
 const x=fixture(t);
 for(const a of ex.assets.filter(a=>a.kind!=='experience')){
  const r=resolveKnowledge(x.ws,a.systemId,a.id,{candidate:true,selection:x.selection,entryKind:a.kind});assert.equal(r.kind??'business',a.kind);assert.equal(r.executionAuthorized,false);assert.equal(r.cliCalls,0)
 }
 const {validateExperience}=await import('../scripts/business-knowledge.mjs');
 assert.equal(validateExperience(x.ws,'demo-system','example-note',1).references.length,1);
 const e=asset('experience','example-note');e.revision=2;e.data.subject.contentHash='0'.repeat(64);putCandidate(x.ws,e.systemId,bytes(e));assert.throws(()=>validateExperience(x.ws,e.systemId,e.id,2),code('KNOWLEDGE_HASH_MISMATCH'));
});
test('M1 local writer lock, corrupted catalog and immutable publication',t=>{
 const x=fixture(t),lock=path.join(x.ws,'.maintenance-lock');fs.mkdirSync(lock);assert.throws(()=>putCandidate(x.ws,'demo-system',bytes(asset('auth','default'))),code('WORKSPACE_BUSY'));fs.rmdirSync(lock);
 const c=readCatalog(x.ws,'demo-system');c.active=[{kind:'auth',id:'default',revision:1},{kind:'auth',id:'default',revision:2}];fs.writeFileSync(path.join(x.ws,'systems','demo-system','catalog.json'),bytes(c));assert.throws(()=>readCatalog(x.ws,'demo-system'),code('KNOWLEDGE_CONFLICT'));
});
