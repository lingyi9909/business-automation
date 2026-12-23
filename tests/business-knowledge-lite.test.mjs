// V0.3.7-lite lifecycle protocol tests. These exercise the production compiler,
// deterministic runner and result validator via a native-CLI protocol stand-in.
// They are NOT real browser exploration or real intranet acceptance results.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,realpathSync,rmSync,existsSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {initWorkspace,putCandidate,readCatalog,readLite,updateLite,litePath,hash,parseJson,readBytes,backupWorkspace,restoreWorkspace} from '../scripts/business-workspace.mjs';
import {liteActivate,liteRun,liteInspect,liteDiscover,liteDiagnose,liteStatus,liteImpact} from '../scripts/business-knowledge-lite.mjs';
import {minimalAssets,requestFor,fakeBrowser} from './business-lite-fixture.mjs';
const sys='lite-demo',A='form-a',B='form-b';
const bytes=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
const key=r=>r.kind+':'+r.id;
function store(root,assets){
 return assets.map(a=>{const b=bytes(a);putCandidate(root,sys,b);return {kind:a.kind,id:a.id,revision:a.revision,contentHash:hash(b)}});
}
function fixture(t){
 const root=realpathSync(mkdtempSync(join(tmpdir(),'ba-lite-')));t.after(()=>rmSync(root,{recursive:true,force:true}));
 initWorkspace(root);
 const assets=minimalAssets(sys);
 return {root,assets,selection:store(root,assets)};
}
function revised(root,assets,kind,id,mutate){
 const a=structuredClone(assets.find(x=>x.kind===kind&&x.id===id));a.revision++;
 mutate(a);
 const b=bytes(a);putCandidate(root,sys,b);
 return {kind,id,revision:a.revision,contentHash:hash(b)};
}
function replace(selection,ref){return selection.map(r=>key(r)===key(ref)?ref:r)}
const countEvidence=root=>{
 const s=join(root,'systems',sys);
 return {manifests:existsSync(join(s,'manifests'))?readdirSync(join(s,'manifests')).length:0,
  experience:existsSync(join(s,'experience'))?readdirSync(join(s,'experience')).length:0};
};
test('V0.3.7-lite T02: 首次探索确定性验证后自动生效，无证据封存/双摘要/人工确认',async t=>{
 const f=fixture(t),browser=fakeBrowser();
 const act=await liteActivate(f.root,sys,A,{selection:f.selection,request:requestFor(),options:browser.options});
 assert.equal(act.status,'KNOWLEDGE_ACTIVATED',JSON.stringify(act.report?.failedStep));
 assert.equal(act.verified,true);assert.equal(act.admissionStatus,'AUTO_ACTIVATED');
 assert.equal(act.modelCallsFromProgram,0);assert.equal(act.cliCalls,0);assert.equal(act.cliSubprocessCalls,0);assert.ok(act.playwrightApiCalls>0);assert.ok(act.readbacks>0);
 const c=readCatalog(f.root,sys),l=readLite(f.root,sys);
 assert.equal(c.generation,2);assert.equal(c.verifiedBusinesses.length,0,'无需 M4 独立成功证明资产');
 assert.equal(l.businesses[A].pending,false);assert.ok(l.businesses[A].refs.length>0);
 assert.equal(act.reportRef,l.businesses[A].reportRef);
 assert.deepEqual(countEvidence(f.root),{manifests:0,experience:0});
 assert.equal(liteStatus(f.root,sys).businesses.length,1);
});
test('V0.3.7-lite T02: 验证失败保留原有有效知识，不覆盖已生效版本',async t=>{
 const f=fixture(t),ok=await liteActivate(f.root,sys,A,{selection:f.selection,request:requestFor(),options:fakeBrowser().options});
 assert.equal(ok.status,'KNOWLEDGE_ACTIVATED');
 const before=readLite(f.root,sys).businesses[A],gen=readCatalog(f.root,sys).generation;
 const fail=await liteActivate(f.root,sys,A,{selection:f.selection,request:requestFor(),options:fakeBrowser({fault:'login-fail'}).options});
 assert.equal(fail.verified,false);assert.equal(fail.admissionStatus,'FAILED');assert.equal(fail.report.failedStep.code,'LOGIN_FAILED');
 assert.deepEqual(readLite(f.root,sys).businesses[A],before);assert.equal(readCatalog(f.root,sys).generation,gen);
 const diag=liteDiagnose(f.root,sys,fail.reportRef);
 assert.equal(diag.status,'FAILURE_DIAGNOSED');assert.equal(diag.classification,'AUTH_OR_SESSION');
 assert.equal(diag.nextAction,'DIAGNOSE_BEFORE_KNOWLEDGE_CHANGE');
});
test('V0.3.7-lite T03: 日常确定性执行三次不同数据，FORM_READY 且零证据/零模型调用',async t=>{
 const f=fixture(t);
 await liteActivate(f.root,sys,A,{selection:f.selection,request:requestFor('http://127.0.0.1:48765/?mode=request-captcha','name','Alpha-0'),options:fakeBrowser().options});
 await liteActivate(f.root,sys,B,{selection:f.selection,request:requestFor('http://127.0.0.1:48765/?mode=request-captcha','note','Note-0'),options:fakeBrowser().options});
 const gen=readCatalog(f.root,sys).generation,ev=countEvidence(f.root);
 for(const [biz,field,i] of [[A,'name',1],[A,'name',2],[A,'name',3],[B,'note',1],[B,'note',2],[B,'note',3]]){
  const value=(field==='name'?'Alpha-':'Note-')+i;
  const r=await liteRun(f.root,sys,biz,requestFor('http://127.0.0.1:48765/?mode=request-captcha',field,value),fakeBrowser().options);
  assert.equal(r.status,'FORM_READY',JSON.stringify(r.failedStep));
  assert.equal(r.modelCallsFromProgram,0);assert.equal(r.agentCliCalls,0);assert.equal(r.agentStatus,'NOT_RUN');
  assert.equal(r.submissionAuthorized,false);assert.equal(r.fields.filter(x=>x.final&&x.result==='VERIFIED').length,1);
 }
 assert.equal(readCatalog(f.root,sys).generation,gen,'日常执行不改变目录');
 assert.deepEqual(countEvidence(f.root),ev,'日常执行不生成新证据/Manifest');
 const insp=liteInspect(f.root,sys,A);assert.equal(insp.status,'KNOWLEDGE_LITE_READY');assert.equal(insp.lite,true);
});
test('V0.3.7-lite T04: 业务字段定位局部修正 + 共享组件变化逐业务生效与下次自动复验',async t=>{
 const f=fixture(t);
 await liteActivate(f.root,sys,A,{selection:f.selection,request:requestFor('http://127.0.0.1:48765/?mode=request-captcha','name','Alpha-0'),options:fakeBrowser().options});
 await liteActivate(f.root,sys,B,{selection:f.selection,request:requestFor('http://127.0.0.1:48765/?mode=request-captcha','note','Note-0'),options:fakeBrowser().options});
 // 最小业务字段修正：为 name 控件补充备用定位
 const a2=revised(f.root,f.assets,'business',A,a=>{a.data.fields[0].slots.control.fallback=[{css:'[data-testid="name-input"]',role:'textbox'}]});
 const selA=replace(f.selection,a2);
 const impact=liteImpact(f.root,sys,[a2]);
 assert.deepEqual(impact.impacted.map(x=>x.businessId),[A],'业务自身修订不影响其他业务');
 const actA=await liteActivate(f.root,sys,A,{selection:selA,request:requestFor('http://127.0.0.1:48765/?mode=request-captcha','name','Alpha-9'),options:fakeBrowser().options});
 assert.equal(actA.status,'KNOWLEDGE_ACTIVATED');assert.equal(readLite(f.root,sys).businesses[A].refs.find(r=>r.kind==='business').revision,2);
 // 共享组件修订：仅对 A 做候选验证并生效，B 保持旧 revision 且标记待验证
 const c2=revised(f.root,f.assets,'component','text',a=>{a.data.slotDefaults={control:{role:'textbox',name:'Name'}}});
 const a3src=structuredClone(f.assets.find(x=>x.kind==='business'&&x.id===A));
 a3src.revision=3;
 a3src.data.fields[0].slots.control.fallback=[{css:'[data-testid="name-input"]',role:'textbox'}];
 const a3bytes=bytes(a3src);putCandidate(f.root,sys,a3bytes);
 const finalA3={kind:'business',id:A,revision:3,contentHash:hash(a3bytes)};
 const selA3=replace(replace(selA,c2),finalA3);
 const sharedImpact=liteImpact(f.root,sys,[c2]);
 assert.ok(sharedImpact.impacted.some(x=>x.businessId===A||x.businessId===B));
 const actShared=await liteActivate(f.root,sys,A,{selection:selA3,request:requestFor('http://127.0.0.1:48765/?mode=request-captcha','name','Alpha-10'),options:fakeBrowser().options});
 assert.equal(actShared.status,'KNOWLEDGE_ACTIVATED');
 assert.ok(actShared.pendingBusinesses.includes(B),'B 标记待验证但不阻塞 A 生效');
 const l=readLite(f.root,sys);
 assert.equal(l.businesses[B].refs.find(r=>r.kind==='component'&&r.id==='text').revision,1,'B 仍使用旧公共组件版本');
 const runReval=await liteRun(f.root,sys,B,requestFor('http://127.0.0.1:48765/?mode=request-captcha','note','Note-1'),fakeBrowser().options);
 assert.equal(runReval.status,'FORM_READY','未验证的共享知识在下次执行时以新版本复验');assert.equal(runReval.autoRevalidated,true,'下次执行即复验，不额外多跑一遍');
 assert.equal(readLite(f.root,sys).businesses[B].pending,false);
 assert.equal(readLite(f.root,sys).businesses[B].refs.find(r=>r.kind==='component'&&r.id==='text').revision,2);
});
test('V0.3.7-lite: 复用现有备份/恢复能力，轻量状态一并保留',t=>{
 const f=fixture(t),backup=join(f.root,'..','ba-backup-'+Date.now()+'-'+Math.random().toString(16).slice(2));
 const b=bytes(structuredClone(f.assets[0]));putCandidate(f.root,sys,b);
 const target=join(f.root,'..','ba-restore-'+Date.now()+'-'+Math.random().toString(16).slice(2));
 const created=backupWorkspace(f.root,backup);assert.equal(created.status,'BACKUP_CREATED');
 const restored=restoreWorkspace(backup,target);assert.equal(restored.status,'RESTORED');
 assert.equal(hash(readBytes(join(target,'systems',sys,'catalog.json'))),hash(readBytes(join(f.root,'systems',sys,'catalog.json'))));
});
test('R71: 首次探索候选验证失败可基于本次实际执行的候选知识精确诊断',async t=>{
 const f=fixture(t);
 const fail=await liteActivate(f.root,sys,A,{selection:f.selection,request:requestFor(),options:fakeBrowser({fault:'login-fail'}).options});
 assert.equal(fail.verified,false);assert.equal(fail.status,'STOPPED');
 assert.equal(fail.report.failedStep.code,'LOGIN_FAILED');
 assert.deepEqual(Object.keys(readLite(f.root,sys).businesses),[],'验证失败不产生已生效知识');
 const diag=liteDiagnose(f.root,sys,fail.reportRef);
 assert.equal(diag.status,'FAILURE_DIAGNOSED');
 assert.equal(diag.knowledgeSource,'EXECUTED_CLOSURE');
 assert.equal(diag.businessId,A);
 assert.equal(diag.classification,'AUTH_OR_SESSION');
 assert.equal(diag.failedStep.code,'LOGIN_FAILED');
 assert.equal(diag.asset.kind,'auth');
 // 候选业务资产修订仅在 candidates/ 目录，也能定位到具体失败字段
 const a2=revised(f.root,f.assets,'business',A,a=>{a.data.fields[0].slots.control={role:'textbox',name:'Missing'}});
 const failField=await liteActivate(f.root,sys,A,{selection:replace(f.selection,a2),request:requestFor(),options:fakeBrowser({fields:['note']}).options});
 assert.equal(failField.verified,false);
 const diagField=liteDiagnose(f.root,sys,failField.reportRef);
 assert.equal(diagField.status,'FAILURE_DIAGNOSED');
 assert.equal(diagField.knowledgeSource,'EXECUTED_CLOSURE');
 assert.equal(diagField.classification,'LOCATOR_OR_ROW_KNOWLEDGE');
 assert.equal(diagField.fieldId,'name');
 assert.equal(diagField.nextAction,'LOCAL_EXPLORATION_REQUIRED');
 assert.equal(diagField.suggestedCandidateTarget.kind,'business');
});
test('R72: 共享知识仅部分字段验证成功不得提前生效',async t=>{
 const f=fixture(t);
 const b=structuredClone(f.assets.find(x=>x.kind==='business'&&x.id===B));b.revision=2;
 b.data.fields.push({id:'extra',type:'string',mode:'write',required:false,component:{kind:'component',id:'text'},
  slots:{control:{role:'textbox',name:'Extra'}},dependsOn:[],verification:{gaps:[]}});
 b.data.stages=[{id:'note',kind:'field',page:{kind:'page',id:'form'},field:'note',dependsOn:[],timeoutMs:15000},
  {id:'extra',kind:'field',page:{kind:'page',id:'form'},field:'extra',dependsOn:[],timeoutMs:15000},
  {id:'verify',kind:'final-readback',page:{kind:'page',id:'form'},fields:['note','extra'],dependsOn:['note','extra'],timeoutMs:15000}];
 const bb=bytes(b);putCandidate(f.root,sys,bb);
 const selB=replace(f.selection,{kind:'business',id:B,revision:2,contentHash:hash(bb)});
 const req=(data,field='note')=>({...requestFor('http://127.0.0.1:48765/?mode=request-captcha',field,data[field]),businessData:data});
 const browserOpts=()=>fakeBrowser({fields:['name','note','extra']}).options;
 assert.equal((await liteActivate(f.root,sys,B,{selection:selB,request:req({note:'Note-0',extra:'Extra-0'}),options:browserOpts()})).status,'KNOWLEDGE_ACTIVATED');
 assert.equal((await liteActivate(f.root,sys,A,{selection:f.selection,request:requestFor('http://127.0.0.1:48765/?mode=request-captcha','name','Alpha-0'),options:browserOpts()})).status,'KNOWLEDGE_ACTIVATED');
 const c2=revised(f.root,f.assets,'component','text',a=>{a.data.slotDefaults={control:{role:'textbox',name:'Name'}}});
 const actA=await liteActivate(f.root,sys,A,{selection:replace(f.selection,c2),request:requestFor('http://127.0.0.1:48765/?mode=request-captcha','name','Alpha-1'),options:browserOpts()});
 assert.equal(actA.status,'KNOWLEDGE_ACTIVATED');
 assert.ok(readLite(f.root,sys).businesses[B].pending,'B 待验证共享组件');
 const activeDigest=liteInspect(f.root,sys,B).planDigest;
 const partial=await liteRun(f.root,sys,B,req({note:'Note-1'}),browserOpts());
 assert.equal(partial.status,'FORM_READY',JSON.stringify(partial.failedStep),'合法省略可选字段时业务正常执行');
 assert.equal(partial.planDigest,activeDigest,'业务执行使用原有效知识闭包，而非待验证新版本');
 assert.equal(partial.autoRevalidated,false,'本次未做共享知识复验');
 assert.equal(partial.autoRevalidationVerified,false);
 assert.equal(partial.revalidationStatus,'PENDING_COMPLETE_INPUT');
 assert.equal(partial.revalidationDeferredReason,'OPTIONAL_FIELDS_OMITTED');
 assert.equal(readLite(f.root,sys).businesses[B].pending,true,'新知识继续保持待验证');
 assert.equal(readLite(f.root,sys).businesses[B].refs.find(x=>x.kind==='component'&&x.id==='text').revision,1,'B 保留原有效共享组件');
 const full=await liteRun(f.root,sys,B,req({note:'Note-2',extra:'Extra-2'}),browserOpts());
 assert.equal(full.status,'FORM_READY',JSON.stringify(full.failedStep));
 assert.equal(full.autoRevalidated,true);
 assert.equal(full.autoRevalidationVerified,true);
 assert.equal(full.revalidationStatus,'VERIFIED');
 assert.equal(readLite(f.root,sys).businesses[B].pending,false);
 assert.equal(readLite(f.root,sys).businesses[B].refs.find(x=>x.kind==='component'&&x.id==='text').revision,2);
});
test('R73: Lite 索引保存失败时回滚 Catalog，保留原有效版本',async t=>{
 if(process.platform!=='darwin')return t.skip('chflags 仅适用于 macOS');
 const f=fixture(t);
 const ok=await liteActivate(f.root,sys,A,{selection:f.selection,request:requestFor(),options:fakeBrowser().options});
 assert.equal(ok.status,'KNOWLEDGE_ACTIVATED');
 const p=join(f.root,'systems',sys,'catalog.json'),lp=litePath(f.root,sys);
 const catBefore=readBytes(p),liteBefore=readBytes(lp),gen=readCatalog(f.root,sys).generation;
 const a2=revised(f.root,f.assets,'business',A,a=>{a.data.fields[0].slots.control.fallback=[{css:'[data-testid="name-input"]',role:'textbox'}]});
 execFileSync('chflags',['uchg',lp]);
 let fault;
 try{
  const l=readLite(f.root,sys),next={...l,businesses:{...l.businesses,[A]:{...l.businesses[A],verifiedAt:'fault-injection'}}};
  updateLite(f.root,sys,{expectedGeneration:gen,lite:next,refs:[a2]});
 }catch(e){fault=e}
 finally{execFileSync('chflags',['nouchg',lp])}
 assert.ok(fault,'预期 Lite 保存失败');
 assert.deepEqual(readBytes(p),catBefore,'Catalog 回滚到原有效版本');
 assert.deepEqual(readBytes(lp),liteBefore,'Lite 索引保持原有效版本');
 assert.equal(readCatalog(f.root,sys).generation,readLite(f.root,sys).generation,'目录与索引代次一致');
 const act=await liteActivate(f.root,sys,A,{selection:replace(f.selection,a2),request:requestFor(),options:fakeBrowser().options});
 assert.equal(act.status,'KNOWLEDGE_ACTIVATED','故障解除后可继续正常生效');
});
