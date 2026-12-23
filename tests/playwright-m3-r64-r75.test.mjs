// V0.3.8-playwright 真实浏览器 R75/R64 专项验收。
// 使用固定版 Playwright Library + 本机 Chrome + M3 合成应用（无模拟 DOM、无旧引擎）。
// 默认 npm test 跳过；执行 BA_PW_M3_NATIVE=1 node --test tests/playwright-m3-r64-r75.test.mjs 运行。
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,realpathSync,rmSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {initWorkspace} from '../scripts/business-workspace.mjs';
import {compileKnowledge} from '../scripts/business-knowledge-compile.mjs';
import {example,createKnowledge,dataFor} from '../fixtures/v033/m3-knowledge.mjs';
import {runBusinessPlaywright,launchOptions} from '../scripts/playwright-runtime.mjs';
import {checkPlaywrightSuccess} from '../scripts/business-knowledge-execution.mjs';
const enabled=process.env.BA_PW_M3_NATIVE==='1';
const option=enabled?{}:{skip:'BA_PW_M3_NATIVE!=1'};
async function fixture(t,id,i,fault='',configure=null){
 const w=realpathSync(mkdtempSync(join(tmpdir(),'ba-pw-m3 ')));t.after(()=>rmSync(w,{recursive:true,force:true}));
 initWorkspace(w);const ex=structuredClone(example);
 const data=dataFor(id,i);if(i===1){const exact=ex.assets.find(x=>x.kind==='component'&&x.id==='exact').data.dynamic;exact.exactInput={readyMode:'commit-probe',rejectSlot:'reject',loadingSlot:'loading'}}
 if(configure)configure(ex,data);
 const selection=createKnowledge(w,ex),c=compileKnowledge(w,'m3-demo','register-'+id,{candidate:true,selection});
 const server=spawn(process.execPath,[fileURLToPath(new URL('../fixtures/v033/m3-server.mjs',import.meta.url))],{stdio:['ignore','pipe','pipe']});t.after(()=>server.kill());
 const [first]=await once(server.stdout,'data');const port=Number(first.toString().trim());assert.ok(port>0);
 const address='http://127.0.0.1:'+port+'/?mode=request-captcha'+(fault?'&fault='+fault:'');
 const request={environment:'test',address,confirmDigest:c.digest,credentials:{username:'demo-user',password:'demo-pass',captcha:'1234'},businessData:data};
 return {c,address,data,request,w,selection};
}
async function execute(f,proofSelector){
 let proofPage=null,proof=null,readError=null;
 const createBrowser=async()=>{
  const b=await chromium.launch(launchOptions());
  const origNewContext=b.newContext.bind(b),origClose=b.close.bind(b);
  b.newContext=async(...args)=>{const ctx=await origNewContext(...args);const origNewPage=ctx.newPage.bind(ctx);ctx.newPage=async()=>{proofPage=await origNewPage();return proofPage};return ctx};
  b.close=async()=>{
   if(proofPage&&!proofPage.isClosed()&&proofSelector){
    try{proof=await proofSelector(proofPage)}catch(e){readError=e.code??e.message}
   }
   return origClose();
  };
  return b;
 };
 const r=await runBusinessPlaywright(f.c,f.request,{createBrowser});
 return {r,proof,readError};
}
const rowProof=async p=>{
 const val=(sel)=>p.locator(sel).first().inputValue({timeout:3000});
 const txt=(sel)=>p.locator(sel).first().textContent({timeout:3000});
 const cnt=(sel)=>p.locator(sel).count();
 const row=key=>'[data-testid="details"] [data-row-key="'+key+'"] ';
 const maybeVal=async sel=>await cnt(sel)?await val(sel):'';
 const maybeTxt=async sel=>await cnt(sel)?await txt(sel):'';
 return {
  list:await val('section[data-testid="list"] input'),
  drawer:await cnt('.ant-drawer-open .ant-drawer-content'),
  adds:await txt('[data-testid="add-count"]'),
  rowCount:await cnt('[data-testid="details"] .ant-table-row'),
  oldNameA:await maybeVal(row('old-a')+'.line-name'),oldNameB:await maybeVal(row('old-b')+'.line-name'),
  oldAmountA:await maybeVal(row('old-a')+'.line-amount input'),oldAmountB:await maybeVal(row('old-b')+'.line-amount input'),
  oldLinkedA:await maybeVal(row('old-a')+'.line-linked'),oldLinkedB:await maybeVal(row('old-b')+'.line-linked'),
  linked:await maybeVal(row('new-c')+'.line-linked'),name:await maybeVal(row('new-c')+'.line-name'),
  amount:await maybeVal(row('new-c')+'.line-amount input'),changes:await maybeTxt(row('new-c')+'.line-changes')
 };
};
function subset(ex,data,id,ids,{rows=false,mutate}={}){
 const b=ex.assets.find(x=>x.kind==='business'&&x.id==='register-'+id).data;
 b.fields=b.fields.filter(f=>ids.includes(f.id));for(const f of b.fields)f.dependsOn=f.dependsOn.filter(d=>ids.includes(d));
 b.stages=b.stages.filter(st=>st.kind==='field'?ids.includes(st.field):st.kind==='final-readback'||rows&&['add-row','wait-row','batch'].includes(st.kind));
 b.stages.at(-1).fields=b.fields.map(f=>f.id);for(const st of b.stages){st.timeoutMs=8000;if(st.kind==='wait-row')st.timeoutMs=5000}
 if(!ids.includes('linked'))delete b.expectedInputs;
 for(const k of Object.keys(data))if(!ids.includes(k)&&!(k==='expected-name'&&id==='b'&&ids.includes('linked'))&&k!=='record-key')delete data[k];
 if(mutate)mutate(b,ex,data)
}
for(const [fault,id,ids,expected] of [
 ['row-old-value','a',['line-name','line-amount'],['ROW_ORIGINAL_VALUE_CHANGED']],
 ['row-old-change','a',['line-name','line-amount'],['ROW_ORIGINAL_IDENTITY_CHANGED']],
 ['row-zero','a',['line-name','line-amount'],['ROW_NEW_NOT_FOUND']],
 ['row-multi','a',['line-name','line-amount'],['ROW_NEW_AMBIGUOUS']],
 ['row-duplicate','a',['line-name','line-amount'],['ROW_IDENTITY_AMBIGUOUS']]
])test('R75 Playwright row protection '+fault,option,async t=>{
 const f=await fixture(t,id,0,fault,(ex,data)=>subset(ex,data,id,ids,{rows:true}));
 const {r,proof,readError}=await execute(f,rowProof);
 console.log('PW_R75 '+fault+' '+JSON.stringify({status:r.status,failedStep:r.failedStep,proof,readError,programElapsedMs:r.programElapsedMs,apiCalls:r.metrics.apiCalls}));
 assert.equal(readError,null);
 assert.equal(r.status,'STOPPED');assert.ok(expected.includes(r.failedStep.code),JSON.stringify(r.failedStep));
 assert.equal(r.modelCallsFromProgram,0);assert.equal(r.metrics.cliCalls,0);assert.equal(r.submissionAuthorized,false);
 assert.equal(proof.list,'list original');
 if(fault!=='row-old-value')assert.ok(!r.writes.some(w=>w.parameter.startsWith('line-')));
 if(fault==='row-old-value'){assert.equal(proof.oldNameA,'changed original');assert.equal(proof.oldNameB,'changed original');assert.equal(proof.oldAmountA,'11');assert.equal(proof.oldAmountB,'22')}
});
function rowObservePlan(ex,data,scenario){
 const b=ex.assets.find(a=>a.kind==='business'&&a.id==='register-a').data;
 b.fields=b.fields.filter(f=>['line-name','line-amount'].includes(f.id));
 const parent2=['r64-multi-noop','r64-multi-marker'].includes(scenario);
 const transitive=scenario.startsWith('r64-transitive-');
 const marker=['r64-marker','r64-multi-marker','r64-noop','r64-marker-wrong'].includes(scenario);
 const obs=(id,css,expected,dependsOn,settled=false)=>({id,type:'string',mode:'observe',rowRef:'new-detail',dependsOn,observation:{locator:{css,role:'textbox'},method:'value',expected:{source:'literal',expected},timeoutMs:4500,...(settled?{settled:{locator:{testid:'line-settled'},expected:'visible'}}:{})},verification:{gaps:['synthetic row observation']}});
 const order=['line-name'];
 if(parent2){b.fields.push({...structuredClone(b.fields.find(f=>f.id==='line-name')),id:'line-other',slots:{control:{css:'.line-other',role:'textbox'}}});data['line-other']=scenario==='r64-multi-noop'?'Existing parent':'Changed parent';order.push('line-other')}
 if(transitive){b.fields.push(obs('line-mid','.line-mid','Expected mid',['line-name']));order.push('line-mid')}
 b.fields.push(obs('line-linked','.line-linked','Expected',transitive?['line-mid']:parent2?['line-name','line-other']:['line-name'],marker));
 b.fields.find(f=>f.id==='line-amount').dependsOn=['line-linked'];order.push('line-linked','line-amount');
 b.stages=b.stages.filter(s=>['add-row','wait-row'].includes(s.kind));
 const page=b.preparePage;
 for(const id of order)b.stages.push({id,kind:'field',page,field:id,dependsOn:[],timeoutMs:15000});
 b.stages.push({id:'verify',kind:'final-readback',page,fields:order,dependsOn:[],timeoutMs:15000});
 for(const k of Object.keys(data))if(!order.includes(k))delete data[k]
}
const rowCases=[
 ['r64-normal',true,'VALUE_TRANSITION','PRESENT',false],
 ['r64-stale',false,null,'PRESENT',true],
 ['r64-wrong',false,null,'PRESENT',true],
 ['r64-rerender',true,'VALUE_TRANSITION','PRESENT',false],
 ['r64-absent',true,'VALUE_TRANSITION','ABSENT',null],
 ['r64-marker',true,'SETTLED_TRANSITION','PRESENT',true],
 ['r64-marker-wrong',false,null,'PRESENT',true],
 ['r64-noop',true,'NO_PARENT_CHANGE',null,null],
 ['r64-multi-noop',false,null,'PRESENT',true],
 ['r64-multi-marker',true,'SETTLED_TRANSITION','PRESENT',true],
 ['r64-transitive-good',true,'VALUE_TRANSITION','PRESENT',false],
 ['r64-transitive-bad',false,null,'PRESENT',true],
 ['r64-final-drift',false,'VALUE_TRANSITION','PRESENT',false]
];
for(const [scenario,success,evidence,baseline,matched] of rowCases)test('R64 Playwright row observe '+scenario,option,async t=>{
 const f=await fixture(t,'a',0,scenario,(ex,data)=>rowObservePlan(ex,data,scenario));
 const {r,proof,readError}=await execute(f,rowProof);
 console.log('PW_R64 '+scenario+' '+JSON.stringify({status:r.status,failedStep:r.failedStep,proof,readError,
  baselines:r.metrics.observationBaselines??[],evidence:r.metrics.observationEvidence??[],unchanged:r.metrics.unchangedParents??[],
  programElapsedMs:r.programElapsedMs,apiCalls:r.metrics.apiCalls,readbacks:r.metrics.readbacks}));
 assert.equal(readError,null);
 assert.equal(r.status,success?'FORM_READY':'STOPPED',JSON.stringify(r.failedStep));
 assert.equal(r.modelCallsFromProgram,0);assert.equal(r.metrics.cliCalls,0);assert.equal(r.submissionAuthorized,false);
 assert.equal(proof.list,'list original');assert.equal(proof.rowCount,3);
 assert.equal(proof.oldLinkedA,'Original linked');assert.equal(proof.oldLinkedB,'Original linked');
 assert.equal(proof.oldNameA,'original-a');assert.equal(proof.oldNameB,'original-b');
 assert.equal(proof.oldAmountA,'11');assert.equal(proof.oldAmountB,'22');
 const bases=(r.metrics.observationBaselines??[]).filter(x=>x.parameter==='line-linked'),ev=(r.metrics.observationEvidence??[]).find(x=>x.parameter==='line-linked');
 if(baseline){assert.equal(bases[0]?.state,baseline);assert.equal(bases[0]?.matched,matched)}else assert.equal(bases.length,0);
 if(evidence)assert.equal(ev?.evidence,evidence);else assert.equal(ev,undefined);
 if(success){assert.equal(proof.linked,'Expected');assert.equal(proof.amount,'40');assert.equal(r.fields.filter(x=>x.final&&x.result==='VERIFIED').length,f.c.fields.size);assert.equal(checkPlaywrightSuccess(f.c,r,{allFields:true}),true)}
 else{assert.equal(r.failedStep.code,'OBSERVATION_VALUE_MISMATCH');if(scenario!=='r64-final-drift'){assert.equal(proof.amount,'0');assert.ok(!r.writes.some(w=>w.parameter==='line-amount'))}else{assert.equal(proof.linked,'Wrong after amount');assert.ok(r.writes.some(w=>w.parameter==='line-amount'))}}
 if(scenario==='r64-noop'){assert.equal(proof.changes,'0');assert.ok(!r.writes.some(w=>w.parameter==='line-name'))}
 if(scenario==='r64-multi-noop'){assert.equal(bases.length,1);assert.ok(r.metrics.unchangedParents.some(x=>x.parameter==='line-other'));assert.ok(!r.writes.some(w=>w.parameter==='line-other'))}
 if(scenario==='r64-multi-marker'){assert.equal(bases.length,2);assert.deepEqual(new Set(ev.changedParents),new Set(['line-name','line-other']))}
 if(scenario.startsWith('r64-transitive-')){assert.ok(bases[0].parents.includes('line-name'));assert.ok(r.metrics.observationEvidence.some(x=>x.parameter==='line-mid'))}
});
for(const id of ['a','b'])test('Playwright M3 main business '+id,option,async t=>{
 const f=await fixture(t,id,0);
 const {r,proof,readError}=await execute(f,rowProof);
 console.log('PW_M3_MAIN '+id+' '+JSON.stringify({status:r.status,failedStep:r.failedStep,programElapsedMs:r.programElapsedMs,apiCalls:r.metrics.apiCalls,readbacks:r.metrics.readbacks}));
 assert.equal(readError,null);
 assert.equal(r.status,'FORM_READY',JSON.stringify(r.failedStep));
 assert.equal(checkPlaywrightSuccess(f.c,r,{allFields:true}),true);
 assert.equal(proof.oldNameA,'original-a');assert.equal(proof.oldNameB,'original-b');
});
