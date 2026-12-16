import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {initWorkspace,putCandidate,readCatalog,hash} from '../scripts/business-workspace.mjs';
import {resolveKnowledge,importDraftExample} from '../scripts/business-knowledge.mjs';
import {compileKnowledge,compileKnowledgeAuth} from '../scripts/business-knowledge-compile.mjs';
import {inspectAuth,verifyAuth,logoutAuth} from '../scripts/business-knowledge-auth.mjs';
import {runBusiness} from '../scripts/business-runtime.mjs';
import {example,createKnowledge} from '../fixtures/v033/m2-knowledge.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const by=(kind,id)=>structuredClone(example.assets.find(x=>x.kind===kind&&x.id===id));
const bytes=a=>Buffer.from(JSON.stringify(a,null,2)+'\n');
function setup(t){const dir=fs.realpathSync(fs.mkdtempSync(join(tmpdir(),'ba-m2-')));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const w=join(dir,'独立 知识');initWorkspace(w);const selection=createKnowledge(w);
 const options={candidate:true,selection};
 const compile=(id='register-a',sel=selection)=>compileKnowledge(w,'m2-demo',id,{candidate:true,selection:sel});
 const patch=(kind,id,fn)=>{const a=by(kind,id);a.revision=2;fn(a);const r=putCandidate(w,a.systemId,bytes(a));return selection.map(x=>x.kind===kind&&x.id===id?{kind,id,revision:2,contentHash:r.contentHash}:x)};
 return {dir,w,selection,options,compile,patch}
}
test('M2 two businesses compile shared auth, navigation, page, component exact revisions into original stage IR',t=>{
 const x=setup(t),a=x.compile(),b=x.compile('register-b');
 assert.equal(a.knowledgeVersion,2);assert.equal(a.executionAuthorized,false);assert.ok(a.gaps.length);assert.notEqual(a.planDigest,b.planDigest);
 for(const [kind,id] of [['auth','request-captcha'],['navigation','common'],['page','drawer'],['page','table'],['page','popup'],['page','modal'],['page','records'],['component','text'],['component','category']])assert.deepEqual(a.knowledgeSources.find(r=>r.kind===kind&&r.id===id),b.knowledgeSources.find(r=>r.kind===kind&&r.id===id));
 assert.deepEqual(a.login,b.login);assert.deepEqual(a.stages[0],b.stages[0]);assert.equal(a.stages[0].actions[0].kind,'click');assert.equal(a.stages[2].actions[0].kind,'nav-fill');assert.equal(a.stages[3].actions[0].kind,'nav-press');
 const fill=(p,id)=>p.stages.flatMap(s=>s.actions).find(a=>a.parameter===id);
 assert.equal(fill(a,'name').locator.placeholder,'Alpha name');assert.equal(fill(b,'name').locator.placeholder,'Beta name');
 assert.equal(fill(a,'name').locator.scope,fill(b,'name').locator.scope);assert.ok(fill(a,'name').locator.scope.startsWith('.ant-drawer-content'));
 assert.ok(!fill(a,'name').locator.scope.includes('table-shell'));assert.ok(a.stages.find(s=>s.page.id==='table').page.scope.includes('records'));
 assert.equal(a.stages.at(-1).reads.length,5);assert.equal(a.fields.size,5);assert.equal(a.stages.length,b.stages.length);assert.equal(Object.keys(a.stageSources).length,a.stages.length);
 assert.deepEqual(readCatalog(x.w,'m2-demo').active,[]);
 assert.equal(x.compile('register-a',[...x.selection].reverse()).planDigest,a.planDigest);
});
test('M2 plan digest reacts to shared or local referenced change, not unused assets; no slot mutation',t=>{
 const x=setup(t),a=x.compile(),b=x.compile('register-b');
 const local=x.patch('business','register-b',z=>z.data.fields[0].slots.control.placeholder='Changed beta');
 assert.equal(x.compile('register-a',local).planDigest,a.planDigest);assert.notEqual(x.compile('register-b',local).planDigest,b.planDigest);
 const shared=x.patch('component','amount',z=>z.data.slotDefaults.control={css:'input[id="demo-amount"]',role:'spinbutton'});
 assert.notEqual(x.compile('register-a',shared).planDigest,a.planDigest);assert.notEqual(x.compile('register-b',shared).planDigest,b.planDigest);
 assert.deepEqual(x.compile().stages,a.stages);assert.equal(x.compile().planDigest,a.planDigest);
});
for(const [name,mutate] of [['swapped controls',a=>{[a.data.login.controls.username,a.data.login.controls.login]=[a.data.login.controls.login,a.data.login.controls.username]}],['button password',a=>{a.data.login.controls.password='login'}]]){
 test('M2 auth static rejects '+name,t=>{const x=setup(t),sel=x.patch('auth','request-captcha',mutate);assert.throws(()=>compileKnowledgeAuth(x.w,'m2-demo','request-captcha',{candidate:true,selection:sel}),e=>['AUTH_CONTROL_TYPE_MISMATCH','KNOWLEDGE_CONFLICT'].includes(e.code))});
}
test('M2 role incompatible fallback rejected during M1 resolver, CSS unknown retained for actual check',t=>{
 const x=setup(t),sel=x.patch('page','login-request-captcha',a=>a.data.locators.username.fallback=[{role:'button',name:'Wrong'}]);
 assert.throws(()=>resolveKnowledge(x.w,'m2-demo','request-captcha',{candidate:true,selection:sel,entryKind:'auth'}),{code:'AUTH_CONTROL_TYPE_MISMATCH'});
 assert.equal(compileKnowledgeAuth(x.w,'m2-demo','request-captcha',x.options).login.locators.username.id,'demo-user');
});
for(const [id,mutate] of [['missing slot',a=>{a.data.fields[0].slots={}}],['unknown slot',a=>{a.data.fields[0].slots.extra={css:'input'}}],['incompatible type',a=>a.data.fields[0].type='number'],['duplicate final read',a=>{a.data.stages=[...a.data.fields.map(f=>({id:'write-'+f.id,kind:'field',page:a.data.preparePage,dependsOn:[],timeoutMs:1000,field:f.id})),{id:'bad',kind:'final-readback',page:a.data.preparePage,dependsOn:[],timeoutMs:1000,fields:['name']}] }]]){
 test('M2 compile rejects '+id,t=>{const x=setup(t),sel=x.patch('business','register-a',mutate);assert.throws(()=>x.compile('register-a',sel),e=>/^KNOWLEDGE_|CONFIG_INCOMPLETE/.test(e.code))});
}
test('M2 reviewed M3 examples fail explicitly, not silently downgraded',t=>{
 const x=setup(t),ex=JSON.parse(fs.readFileSync(join(root,'docs','design-v036','workspace-example.json'),'utf8')),s=importDraftExample(x.w,ex);
 for(const id of ['register-a','register-b'])assert.throws(()=>compileKnowledge(x.w,'demo-system',id,{candidate:true,selection:s}),{code:'KNOWLEDGE_STRATEGY_NOT_IMPLEMENTED'});
 const sel=x.patch('component','category',a=>{a.data.dynamic.strategy='click-then-keyboard';a.data.dynamic.commitEvidence='active-exact';a.data.dynamic.maxKeys=40});
 assert.throws(()=>x.compile('register-a',sel),{code:'KNOWLEDGE_STRATEGY_NOT_IMPLEMENTED'});
});
test('M2 missing credentials and required field dependency stop before browser discovery',async t=>{
 const x=setup(t),c=compileKnowledgeAuth(x.w,'m2-demo','fixed-captcha',x.options);let called=0;
 const r=await runBusiness(c,{environment:'test',address:'http://127.0.0.1/',confirmDigest:c.digest,credentials:{username:'demo',password:'demo'},businessData:{}},{createTransport:()=>{called++;throw Error('unexpected')}});
 assert.equal(r.failedStep.code,'INPUT_INVALID');assert.equal(called,0);assert.equal(r.finalBusinessStatus,'NOT_RUN');
 const sel=x.patch('business','register-a',a=>{a.data.fields[0].required=false;a.data.fields[1].dependsOn=['name']});const b=x.compile('register-a',sel);
 const bad=await runBusiness(b,{environment:'test',address:'http://127.0.0.1/',confirmDigest:b.digest,credentials:{username:'demo',password:'demo',captcha:'1234'},businessData:{amount:2,category:'Alpha',date:'2027-01-06',enabled:true}},{createTransport:()=>{called++;throw Error('unexpected')}});
 assert.equal(bad.failedStep.code,'INPUT_DEPENDENCY_MISSING');assert.equal(called,0);
});
test('M2 explicit auth inspection not ready without exploration evidence and confirmation; ordinary V2 CLI stays blocked',async t=>{
 const x=setup(t),spec={selection:x.selection},i=inspectAuth(x.w,'m2-demo','password-only',spec).inspection;
 assert.equal(i.status,'AUTH_KNOWLEDGE_NOT_READY');assert.equal(i.authenticationVerificationOnly,true);assert.equal(i.executionAuthorized,false);assert.deepEqual(i.requiredCredentials,['username','password']);
 let called=0;await assert.rejects(()=>verifyAuth(x.w,'m2-demo','password-only',spec,{environment:'test',confirmDigest:i.digest,address:'http://127.0.0.1/'},{createTransport:()=>{called++}}),{code:'AUTH_EVIDENCE_REQUIRED'});assert.equal(called,0);
 const p=join(x.dir,'spec.json');fs.writeFileSync(p,bytes(spec));const sel=join(x.dir,'selection.json');fs.writeFileSync(sel,bytes(x.selection));
 const cli=(script,args,input)=>spawnSync(process.execPath,[join(root,'scripts',script),...args],{cwd:root,env:{...process.env,BA_WORKSPACE:x.w},input,encoding:'utf8'});
 let r=cli('business-run.mjs',['inspect-auth','m2-demo','password-only',p]);assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).status,'AUTH_KNOWLEDGE_NOT_READY');
 r=cli('business-project.mjs',['knowledge','compile','m2-demo','register-a',sel]);assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).executionAuthorized,false);
 for(const op of ['inspect','run','logout']){r=cli('business-run.mjs',[op,'m2-demo','register-a'],'{}');assert.equal(r.status,1);assert.equal(JSON.parse(r.stderr).error,'KNOWLEDGE_EXECUTION_NOT_IMPLEMENTED')}
});

test('R61 scope relative; readyScope is exact absolute for root, multi descendant and portal',t=>{
 const x=setup(t),c=x.compile();
 const p=id=>c.stages.find(s=>s.page.id===id)?.page??c.stages.find(s=>s.dest.id===id).dest;
 const list='section[data-testid="list"]',records=list+' section[data-testid="records"]',table=records+' section[data-testid="table-shell"]';
 assert.equal(p('list').scope,list);assert.equal(p('list').readyScope,list);
 assert.equal(p('records').scope,records);assert.equal(p('records').readyScope,records);
 assert.equal(p('table').scope,table);assert.equal(p('table').readyScope,table+'[data-ready="true"]');
 assert.deepEqual(p('table').parentScopes,[list,records]);
 assert.deepEqual(p('drawer').parentScopes,[list,records,table]);
 assert.equal(p('drawer').scope,'.ant-drawer-content:has([data-testid="form"])');
 assert.ok(p('drawer').readyScope.startsWith('.ant-drawer-open '));assert.ok(p('popup').scope.startsWith('.ant-popover:'));
 const changed=x.patch('page','records',a=>{a.data.readyScope='main > section[data-testid="list"] section[data-testid="records"]'});
 const d=x.compile('register-a',changed);assert.notEqual(d.planDigest,c.planDigest);
 assert.equal(d.stages.find(s=>s.dest.id==='records').dest.readyScope,'main > section[data-testid="list"] section[data-testid="records"]');
 assert.equal(d.stages.find(s=>s.dest.id==='records').dest.scope,records);
});
