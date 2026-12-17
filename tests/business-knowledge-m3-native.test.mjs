import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,realpathSync} from 'node:fs';
import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {initWorkspace} from '../scripts/business-workspace.mjs';
import {compileKnowledge} from '../scripts/business-knowledge-compile.mjs';
import {example,createKnowledge,dataFor} from '../fixtures/v033/m3-knowledge.mjs';
import {runBusiness} from '../scripts/business-runtime.mjs';
import {checkDeterministicSuccess} from '../scripts/business-knowledge-execution.mjs';
import {nativeTransport} from '../scripts/business-runtime-native.mjs';
const cli=process.env.BA_M3_NATIVE_CLI;
const transport=o=>nativeTransport({...o,discover:()=>({approval:{path:cli}}),run:(exe,args,opts)=>{
 const r=spawnSync(exe,args,opts);
 if(process.env.BA_M3_TRACE==='1'&&r.status!==0&&args.includes('click'))console.log('M3_NATIVE_CLICK_ERROR',JSON.stringify({code:r.status,stdout:r.stdout?.slice(0,500),stderr:r.stderr?.slice(0,500)}));
 return r
}});
async function fixture(t,id,i,fault='',identity='attribute-difference',configure=null){
 const w=realpathSync(mkdtempSync(join(tmpdir(),'ba-m3-知识 ')));t.after(()=>rmSync(w,{recursive:true,force:true}));initWorkspace(w);
 const ex=structuredClone(example);
 if(identity!=='attribute-difference')ex.assets.find(a=>a.kind==='page'&&a.id==='drawer').data.formRows.details.identity=identity==='cell-text-difference'?{mode:identity,keyCellCss:'.row-identity'}:{mode:identity,featureCss:'[data-testid="new-row"]'};
 const data=dataFor(id,i);if(i===1){const exact=ex.assets.find(x=>x.kind==='component'&&x.id==='exact').data.dynamic;exact.exactInput={readyMode:'commit-probe',rejectSlot:'reject',loadingSlot:'loading'}}if(configure)configure(ex,data);
 const selection=createKnowledge(w,ex),c=compileKnowledge(w,'m3-demo','register-'+id,{candidate:true,selection});
 const server=spawn(process.execPath,[fileURLToPath(new URL('../fixtures/v033/m3-server.mjs',import.meta.url))],{stdio:['ignore','pipe','pipe']});t.after(()=>server.kill());const [first]=await once(server.stdout,'data');const port=Number(first.toString().trim());assert.ok(port>0);
 const address='http://127.0.0.1:'+port+'/?mode=request-captcha'+(fault?'&fault='+fault:'');
 const request={environment:'test',address,confirmDigest:c.digest,credentials:{username:'demo-user',password:'demo-pass',captcha:'1234'},businessData:data};
 const close=session=>spawnSync(cli,['--session',session,'close'],{stdio:'ignore',timeout:5000});
 return {c,address,data,request,close,options:{createTransport:transport}};
}
const rounds=Number(process.env.BA_M3_ROUNDS??1);
for(let i=0;i<rounds;i++)for(const id of ['a','b'])test('M3 actual business '+id+' '+i,{skip:!cli,timeout:180000},async t=>{
 const identity=['attribute-difference','cell-text-difference','unique-feature'][i%3],f=await fixture(t,id,i,'',identity);
 let r;try{
  r=await runBusiness(f.c,f.request,f.options);console.log('M3_BUSINESS '+id+'-'+i+' '+JSON.stringify(r));assert.equal(r.status,'FORM_READY',JSON.stringify(r.failedStep));assert.equal(r.fields.filter(x=>x.final&&x.result==='VERIFIED').length,f.c.fields.size);
  assert.equal(checkDeterministicSuccess(f.c,r,{allFields:true}),true,'actual runtime report must match R68 final readback contract');
  assert.equal(r.completedStages.length,f.c.stages.length);assert.equal(r.modelCallsFromProgram,0);assert.equal(r.agentCliCalls,0);assert.equal(r.submissionAuthorized,false);assert.equal(r.executionMode,'DETERMINISTIC');assert.equal(r.writes.filter(w=>f.c.fields.get(w.parameter)?.mode==='observe').length,0);
  assert.equal(r.metrics.rowAdds.length,1);assert.equal(r.metrics.rowAdds[0].attempts,1);assert.equal(r.metrics.rowAdds[0].afterCount,3);
  const p=transport({address:f.address,origin:new URL(f.address).origin,session:r.session,metrics:{cliCalls:0,browserCommands:0,cliElapsedMs:0,snapshots:0,batches:0}});try{
   const value=sel=>p.invoke(['get','value',sel],5000).value,text=sel=>p.invoke(['get','text',sel],5000).text,count=sel=>p.invoke(['get','count',sel],5000).count;
   const scope='[data-testid="details"] ',row=key=>scope+'[data-row-key="'+key+'"] ';
   const proof={identity,newCount:count(scope+'.ant-table-row'),adds:text('[data-testid="add-count"]'),newName:value(row('new-c')+'.line-name'),newAmount:value(row('new-c')+'.line-amount input'),oldA:value(row('old-a')+'.line-name'),oldB:value(row('old-b')+'.line-name'),oldAmountA:value(row('old-a')+'.line-amount input'),oldAmountB:value(row('old-b')+'.line-amount input'),list:value('section[data-testid="list"] input'),selected:text('.ant-form-item:has(label[title="Exact code"]) .ant-select-selection-item'),linked:value('.ant-form-item:has(label[title="Linked name"]) input')};
   if(id==='b'){proof.virtualSelected=text('.ant-form-item:has(label[title="Virtual code"]) .ant-select-selection-item');assert.equal(proof.virtualSelected,f.data.virtual+' - Virtual '+f.data.virtual.slice(1))}
   console.log('M3_UI_PROOF '+id+'-'+i+' '+JSON.stringify(proof));assert.equal(proof.newCount,3);assert.equal(proof.adds,'1');assert.equal(proof.newName,f.data['line-name']);assert.equal(proof.newAmount,String(f.data['line-amount']));assert.equal(proof.oldA,'original-a');assert.equal(proof.oldB,'original-b');assert.equal(proof.oldAmountA,'11');assert.equal(proof.oldAmountB,'22');assert.equal(proof.list,'list original');assert.ok(proof.selected.startsWith(f.data.exact+' - '));assert.equal(proof.linked,proof.selected.split(' - ')[1]);
   assert.equal(r.metrics.selectCommits.filter(x=>x.evidence==='verified-exact-input').length,1);assert.ok(r.metrics.selectCommits.some(x=>x.evidence==='unique-exact-active-owner'));assert.ok(r.metrics.selectCommits.some(x=>x.evidence==='active-exact'));
   if(id==='b')assert.ok(r.metrics.selectFallbacks?.some(x=>x.reason==='CLI_CLICK_OBSTRUCTED'));
  }finally{p.dispose()}
 }finally{if(r?.session)f.close(r.session)}
});

// Isolated negative plans retain the actual shared auth/navigation path and selected
// relevant field/row contracts. No mock DOM and no real business data.
function subset(ex,data,id,ids,{rows=false,mutate}={}){
 const b=ex.assets.find(x=>x.kind==='business'&&x.id==='register-'+id).data;
 b.fields=b.fields.filter(f=>ids.includes(f.id));for(const f of b.fields)f.dependsOn=f.dependsOn.filter(d=>ids.includes(d));
 b.stages=b.stages.filter(st=>st.kind==='field'?ids.includes(st.field):st.kind==='final-readback'||rows&&['add-row','wait-row','batch'].includes(st.kind));
 b.stages.at(-1).fields=b.fields.map(f=>f.id);for(const st of b.stages){st.timeoutMs=8000;if(st.kind==='wait-row')st.timeoutMs=5000}
 if(!ids.includes('linked'))delete b.expectedInputs;
 for(const k of Object.keys(data))if(!ids.includes(k)&&!(k==='expected-name'&&id==='b'&&ids.includes('linked'))&&k!=='record-key')delete data[k];
 if(mutate)mutate(b,ex,data)
}
const negative=[
 ['no-match','a',['exact'],['DROPDOWN_OPTION_NOT_FOUND'],(b,e,d)=>{d.exact='MISSING';b.fields.find(f=>f.id==='exact').values.mapping.push({input:'MISSING',query:'MISSING',label:'MISSING - Unknown'})}],
 ['probe-missing','a',['exact'],['DROPDOWN_OPTION_NOT_FOUND'],(b,e,d)=>{d.exact='MISSING';b.fields[0].values.mapping.push({input:'MISSING',query:'MISSING',label:'MISSING - Unknown'});e.assets.find(x=>x.id==='exact'&&x.kind==='component').data.dynamic.exactInput={readyMode:'commit-probe',rejectSlot:'reject',loadingSlot:'loading'}}],
 ['wrong-selected','a',['exact'],['READBACK_MISMATCH']],
 ['enter-close','a',['exact'],['CONTROL_SCOPE_LOST','LOCATOR_NOT_FOUND']],
 ['focus-lost','a',['exact'],['DROPDOWN_FOCUS_LOST','DROPDOWN_OWNER_MISMATCH']],
 ['foreign-popup','a',['exact'],['DROPDOWN_FOREIGN_OPEN','DROPDOWN_SCOPE_AMBIGUOUS','DROPDOWN_FOCUS_LOST']],
 ['wrong-active','a',['active'],['DROPDOWN_ACTIVE_OPTION_NOT_FOUND']],
 ['duplicate-code','a',['active'],['DROPDOWN_OPTION_AMBIGUOUS']],
 ['duplicate-name','a',['active'],['DROPDOWN_OPTION_AMBIGUOUS'],(b,e,d)=>{d.active='Synthetic Alpha';b.fields[0].values.codeName.inputPart='name'}],
 ['wrong-separator','a',['active'],['DROPDOWN_OPTION_NOT_FOUND']],
 ['active-missing','a',['active'],['DROPDOWN_OPTION_NOT_FOUND'],(b,e,d)=>{d.active='Z99'}],
 ['linked-empty','a',['exact','linked','active'],['OBSERVATION_VALUE_MISMATCH']],
 ['linked-wrong','a',['exact','linked','active'],['OBSERVATION_VALUE_MISMATCH']],
 ['linked-drift','a',['exact','linked','line-name','line-amount'],['OBSERVATION_VALUE_MISMATCH'],null,true],
 ['row-zero','a',['line-name','line-amount'],['ROW_NEW_NOT_FOUND'],null,true],
 ['row-multi','a',['line-name','line-amount'],['ROW_NEW_AMBIGUOUS'],null,true],
 ['row-duplicate','a',['line-name','line-amount'],['ROW_IDENTITY_AMBIGUOUS'],null,true],
 ['row-old-change','a',['line-name','line-amount'],['ROW_ORIGINAL_IDENTITY_CHANGED'],null,true],
 ['row-close','a',['line-name','line-amount'],['CONTROL_SCOPE_LOST','PAGE_NOT_READY','LOCATOR_NOT_FOUND'],null,true],
 ['row-old-value','a',['line-name','line-amount'],['ROW_ORIGINAL_VALUE_CHANGED'],null,true],
 ['row-drift','a',['enabled','line-name','line-amount'],['READBACK_MISMATCH'],(b,e,d)=>{const i=b.stages.findIndex(s=>s.field==='enabled');const [st]=b.stages.splice(i,1);b.stages.splice(b.stages.length-1,0,st)},true],
 ['virtual-disabled','b',['virtual'],['DROPDOWN_OPTION_DISABLED']],
 ['virtual-missing','b',['virtual'],['DROPDOWN_OPTION_NOT_FOUND'],(b,e,d)=>{d.virtual='V999'}],
 ['virtual-duplicate','b',['virtual'],['DROPDOWN_OPTION_AMBIGUOUS']],
 ['virtual-foreign','b',['virtual'],['DROPDOWN_SCOPE_AMBIGUOUS','DROPDOWN_FOREIGN_OPEN','DROPDOWN_FOCUS_LOST']],
 ['search-mismatch','a',['exact'],['DROPDOWN_SEARCH_VALUE_MISMATCH']],
 ['virtual-unknown','b',['virtual'],['CLI_FAILED']],
 ['virtual-focus-lost','b',['virtual'],['DROPDOWN_FOCUS_LOST']],
 ['row-unknown','a',['line-name','line-amount'],['CLI_FAILED'],null,true],
];
for(const [fault,id,ids,expected,mutate,rows] of negative)test('M3 actual negative '+fault,{skip:!cli||process.env.BA_M3_NEGATIVES!=='1',timeout:120000},async t=>{
 const f=await fixture(t,id,0,fault,'attribute-difference',(ex,data)=>subset(ex,data,id,ids,{rows,mutate}));
 let proof,unknownAdd=false;
 const observed=o=>{const native=transport(o);return {...native,invoke(cmd,ms){if(cmd[0]==='close'){try{const get=(what,sel)=>native.invoke(['get',what,sel],5000)[what];const count=sel=>native.invoke(['get','count',sel],5000).count;const drawer=count('.ant-drawer-open .ant-drawer-content');proof={list:get('value','section[data-testid="list"] input'),drawer,adds:drawer?get('text','[data-testid="add-count"]'):null,rowCount:drawer?count('[data-testid="details"] .ant-table-row'):null,selected:drawer&&count('.ant-form-item:has(label[title="Exact code"]) .ant-select-selection-item')?get('text','.ant-form-item:has(label[title="Exact code"]) .ant-select-selection-item'):null,linked:drawer?get('value','.ant-form-item:has(label[title="Linked name"]) input'):null}}catch(e){proof={error:e.code??'UNKNOWN'}}}if(cmd[0]==='click'&&fault==='row-unknown'){const adds=native.invoke(['get','count','[data-testid="add-count"]'],5000).count;if(adds===1){const before=native.invoke(['get','text','[data-testid="add-count"]'],5000).text;const result=native.invoke(cmd,ms);const after=native.invoke(['get','text','[data-testid="add-count"]'],5000).text;if(before==='0'&&after==='1'){unknownAdd=true;const e=new Error('CLI_FAILED');e.code='CLI_FAILED';throw e}return result}}
 try{return native.invoke(cmd,ms)}catch(e){if(cmd[0]==='click'&&e.nativeClickObstructed&&['virtual-unknown','virtual-focus-lost'].includes(fault)){if(fault==='virtual-unknown'){const unknown=new Error('CLI_FAILED');unknown.code='CLI_FAILED';throw unknown}native.invoke(['focus','input[aria-label="Unrelated focus"]'],5000)}throw e}}}};
 let r;try{
  r=await runBusiness(f.c,f.request,{createTransport:observed});
  console.log('M3_NEGATIVE '+fault+' '+JSON.stringify({status:r.status,failedStep:r.failedStep,proof,writes:r.writes,completedStages:r.completedStages,commits:r.metrics.selectCommits??[],fallbacks:r.metrics.selectFallbacks??[],rowAdds:r.metrics.rowAdds??[],fields:r.fields,modelCalls:r.modelCallsFromProgram,cleanup:r.cleanup,programElapsedMs:r.programElapsedMs,metrics:r.metrics}));
  assert.equal(r.status,'STOPPED');assert.ok(expected.includes(r.failedStep.code),JSON.stringify(r.failedStep));assert.equal(r.modelCallsFromProgram,0);assert.equal(r.submissionAuthorized,false);
  assert.equal(proof?.list,'list original');assert.equal(r.writes.filter(w=>f.c.fields.get(w.parameter)?.mode==='observe').length,0);
  if(fault.startsWith('linked-')&&fault!=='linked-drift')assert.ok(!r.writes.some(w=>w.parameter==='active'));
  if(fault==='probe-missing')assert.equal(r.metrics.selectCommits?.length,1);
  if(['no-match','wrong-active','duplicate-code','duplicate-name','wrong-separator','focus-lost','foreign-popup','active-missing'].includes(fault))assert.equal(r.metrics.selectCommits?.length??0,0);
  if(rows)assert.equal(r.metrics.rowAdds?.[0]?.attempts,1);
  if(fault==='row-unknown'){assert.equal(unknownAdd,true);assert.equal(proof.adds,'1');assert.ok(!r.writes.some(w=>w.parameter.startsWith('line-')))}
  if(['row-zero','row-multi','row-duplicate','row-old-change','row-close'].includes(fault))assert.ok(!r.writes.some(w=>w.parameter.startsWith('line-')));
  if(['virtual-disabled','virtual-unknown','virtual-focus-lost','virtual-missing','virtual-duplicate','virtual-foreign'].includes(fault))assert.equal(r.metrics.selectFallbacks?.length??0,0);
 }finally{if(r?.session)f.close(r.session)}
});
for(const scenario of ['name-match','old-value','already-selected'])test('M3 actual targeted success '+scenario,{skip:!cli||process.env.BA_M3_NEGATIVES!=='1',timeout:120000},async t=>{
 const id=scenario==='already-selected'?'b':'a',ids=scenario==='name-match'?['active']:scenario==='old-value'?['exact','linked']:['virtual'];
 const f=await fixture(t,id,0,scenario,'attribute-difference',(ex,data)=>subset(ex,data,id,ids,{mutate:(b,e,d)=>{if(scenario==='name-match'){d.active='Synthetic Alpha';b.fields[0].values.codeName.inputPart='name'}}}));
 let r;try{r=await runBusiness(f.c,f.request,f.options);console.log('M3_TARGETED '+scenario+' '+JSON.stringify(r));assert.equal(r.status,'FORM_READY',JSON.stringify(r.failedStep));assert.equal(r.fields.filter(x=>x.final&&x.result==='VERIFIED').length,ids.length);if(scenario==='already-selected'){assert.equal(r.metrics.selectCommits?.length??0,0);assert.equal(r.metrics.selectFallbacks?.length??0,0)}}finally{if(r?.session)f.close(r.session)}
});

// R64: every observation uses the newly resolved actual row, not a page-global
// selector. Original rows retain their own read-only values and controls.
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
for(const [scenario,success,evidence,baseline,matched] of rowCases)test('R64 actual row observe '+scenario,{skip:!cli||process.env.BA_R64_R65!=='1',timeout:120000},async t=>{
 const f=await fixture(t,'a',0,scenario,'attribute-difference',(ex,data)=>rowObservePlan(ex,data,scenario));
 let proof,readError;
 const observeUI=native=>{
  const get=(what,sel)=>native.invoke(['get',what,sel],5000)[what],row=key=>'[data-testid="details"] [data-row-key="'+key+'"] ';
  const value=(key,sel)=>get('value',row(key)+sel);
  proof={linked:value('new-c','.line-linked'),name:value('new-c','.line-name'),amount:value('new-c','.line-amount input'),changes:get('text',row('new-c')+'.line-changes'),oldA:value('old-a','.line-linked'),oldB:value('old-b','.line-linked'),oldNameA:value('old-a','.line-name'),oldNameB:value('old-b','.line-name'),oldAmountA:value('old-a','.line-amount input'),oldAmountB:value('old-b','.line-amount input'),list:get('value','section[data-testid="list"] input'),rows:get('count','[data-testid="details"] .ant-table-row')};
 };
 const monitored=o=>{const native=transport(o);return {...native,invoke(cmd,ms){if(cmd[0]==='close')try{observeUI(native)}catch(e){readError=e.code??'UNKNOWN'}return native.invoke(cmd,ms)}}};
 let r;try{
  r=await runBusiness(f.c,f.request,{createTransport:monitored});
  if(r.status==='FORM_READY'){const p=transport({address:f.address,origin:new URL(f.address).origin,session:r.session,metrics:{cliCalls:0,browserCommands:0,cliElapsedMs:0,snapshots:0,batches:0}});try{observeUI(p)}finally{p.dispose()}}
  console.log('R64_ROW '+scenario+' '+JSON.stringify({status:r.status,failedStep:r.failedStep,writes:r.writes,fields:r.fields,baselines:r.metrics.observationBaselines??[],evidence:r.metrics.observationEvidence??[],unchanged:r.metrics.unchangedParents??[],proof,readError,programElapsedMs:r.programElapsedMs,metrics:r.metrics,modelCalls:r.modelCallsFromProgram}));
  assert.equal(r.status,success?'FORM_READY':'STOPPED',JSON.stringify(r.failedStep));assert.equal(readError,undefined);assert.equal(r.modelCallsFromProgram,0);assert.equal(r.agentCliCalls,0);assert.equal(r.submissionAuthorized,false);
  assert.equal(proof.list,'list original');assert.equal(proof.rows,3);assert.equal(proof.oldA,'Original linked');assert.equal(proof.oldB,'Original linked');assert.equal(proof.oldNameA,'original-a');assert.equal(proof.oldNameB,'original-b');assert.equal(proof.oldAmountA,'11');assert.equal(proof.oldAmountB,'22');
  const bases=(r.metrics.observationBaselines??[]).filter(x=>x.parameter==='line-linked'),ev=(r.metrics.observationEvidence??[]).find(x=>x.parameter==='line-linked');
  if(baseline){assert.equal(bases[0]?.state,baseline);assert.equal(bases[0]?.matched,matched)}else assert.equal(bases.length,0);
  if(evidence)assert.equal(ev?.evidence,evidence);else assert.equal(ev,undefined);
  if(success){assert.equal(proof.linked,'Expected');assert.equal(proof.amount,'40');assert.equal(r.fields.filter(x=>x.final&&x.result==='VERIFIED').length,f.c.fields.size)}
  else{assert.equal(r.failedStep.code,'OBSERVATION_VALUE_MISMATCH');if(scenario!=='r64-final-drift'){assert.equal(proof.amount,'0');assert.ok(!r.writes.some(w=>w.parameter==='line-amount'))}else{assert.equal(proof.linked,'Wrong after amount');assert.ok(r.writes.some(w=>w.parameter==='line-amount'))}}
  if(scenario==='r64-noop'){assert.equal(proof.changes,'0');assert.ok(!r.writes.some(w=>w.parameter==='line-name'))}
  if(scenario==='r64-multi-noop'){assert.equal(bases.length,1);assert.ok(r.metrics.unchangedParents.some(x=>x.parameter==='line-other'));assert.ok(!r.writes.some(w=>w.parameter==='line-other'))}
  if(scenario==='r64-multi-marker'){assert.equal(bases.length,2);assert.deepEqual(new Set(ev.changedParents),new Set(['line-name','line-other']))}
  if(scenario.startsWith('r64-transitive-')){assert.ok(bases[0].parents.includes('line-name'));assert.ok(r.metrics.observationEvidence.some(x=>x.parameter==='line-mid'))}
 }finally{if(r?.session)f.close(r.session)}
});

// R65: the proof is the actual modal contents before the runner closes it,
// not the button text, inferred row key or fixture state.
const existingCases=[
 ['key-middle','attribute','two','',false,'two | Record Beta | ID-B'],
 ['key-reordered','attribute','three','',true,'three | Record Gamma | ID-C'],
 ['text-middle','cell-text','Record Beta','',false,'two | Record Beta | ID-B'],
 ['text-reordered','cell-text','Record Alpha','',true,'one | Record Alpha | ID-A'],
 ['duplicate-key','attribute','two','r65-duplicate-key',false,'ROW_IDENTITY_AMBIGUOUS'],
 ['duplicate-text','cell-text','Record Beta','r65-duplicate-text',false,'ROW_IDENTITY_AMBIGUOUS'],
 ['missing-key','attribute','missing','',false,'ROW_NOT_FOUND'],
 ['missing-text','cell-text','Missing record','',false,'ROW_NOT_FOUND'],
 ['unidentified','attribute','two','r65-unidentified',false,'ROW_IDENTITY_UNSUPPORTED']
];
for(const [label,keyMode,key,fault,reorder,expected] of existingCases)test('R65 actual row click '+label,{skip:!cli||process.env.BA_R64_R65!=='1',timeout:120000},async t=>{
 const f=await fixture(t,'b',0,fault,'attribute-difference',(ex,data)=>{
  const b=ex.assets.find(a=>a.kind==='business'&&a.id==='register-b').data;
  b.fields=b.fields.filter(x=>x.id==='name');b.stages=b.stages.filter(x=>x.kind==='field'&&x.field==='name'||x.kind==='final-readback');b.stages.at(-1).fields=['name'];delete b.expectedInputs;
  for(const k of Object.keys(data))if(!['name','record-key'].includes(k))delete data[k];data['record-key']=key;
  const table=ex.assets.find(a=>a.kind==='page'&&a.id==='table').data,rows=table.rows.existing;
  if(keyMode==='cell-text'){rows.keyMode='cell-text';delete rows.keyAttribute;rows.keyCellCss='.existing-name'}
  if(reorder){
   table.locators.reorder={role:'button',name:'Reorder records'};table.locators['reorder-ready']={testid:'reorder-ready'};
   const nav=ex.assets.find(a=>a.kind==='navigation'&&a.id==='branch-b').data,idx=nav.steps.findIndex(x=>x.id==='detail'),detail=nav.steps[idx];
   nav.steps.splice(idx,0,{id:'reorder',kind:'click',from:detail.from,to:detail.from,target:'reorder',wait:{target:'reorder-ready',expected:'visible'},timeoutMs:10000})
  }
 });
 let modalProof,orderProof,opens,actualCount,actionCount,modalVisible=false;
 const monitored=o=>{const native=transport(o),get=(what,sel)=>native.invoke(['get',what,sel],5000)[what],table='section[data-testid="list"] section[data-testid="table-shell"]';
  const inspect=()=>{actualCount=get('count',table+' .ant-table-row');actionCount=get('count',table+' .ant-table-row button');opens=get('text',table+' [data-testid="record-opens"]');const selector='.ant-modal:not(.ant-modal-hidden) [data-testid="record-identity"]';if(get('count',selector)===1&&native.invoke(['is','visible',selector],5000).visible===true){modalVisible=true;modalProof=get('text',selector)}};
  return {...native,invoke(cmd,ms){if(cmd[0]==='close'||cmd[0]==='click'&&get('count',table+' [data-testid="record-opens"]')===1)inspect();const result=native.invoke(cmd,ms);
   if(cmd[0]==='click'&&get('count',table+' [data-testid="record-opens"]')===1){
    inspect();if(reorder&&actualCount===3){const html=get('html',table+' .ant-table');orderProof=[...html.matchAll(/<tr\b[^>]*\bdata-row-key="([^"]+)"/g)].map(m=>m[1])}
   }return result}}
 };
 let r;try{
  r=await runBusiness(f.c,f.request,{createTransport:monitored});
  const success=expected.includes(' | ');
  console.log('R65_ROW '+label+' '+JSON.stringify({status:r.status,failedStep:r.failedStep,modalProof,modalVisible,orderProof,opens,actualCount,actionCount,writes:r.writes,modelCalls:r.modelCallsFromProgram,programElapsedMs:r.programElapsedMs,metrics:r.metrics}));
  assert.equal(r.status,success?'FORM_READY':'STOPPED',JSON.stringify(r.failedStep));assert.equal(actualCount,3);assert.equal(actionCount,3);assert.equal(r.modelCallsFromProgram,0);assert.equal(r.submissionAuthorized,false);
  if(success){assert.equal(modalVisible,true);assert.equal(modalProof,expected);assert.equal(opens,'1');if(reorder)assert.deepEqual(orderProof,['three','one','two'])}
  else{assert.equal(r.failedStep.code,expected);assert.equal(opens,'0');assert.equal(modalProof,undefined);assert.equal(r.writes.length,0)}
 }finally{if(r?.session)f.close(r.session)}
});

test('R64 uncollected row baseline cannot prove a later matching value',{skip:!cli||process.env.BA_R64_R65!=='1',timeout:120000},async t=>{
 const f=await fixture(t,'a',0,'r64-unbound','attribute-difference',(ex,data)=>{
  const b=ex.assets.find(a=>a.kind==='business'&&a.id==='register-a').data;
  const originalName=structuredClone(b.fields.find(x=>x.id==='name'));
  const nameValue=data.name;rowObservePlan(ex,data,'r64-unbound');
  b.fields=b.fields.filter(x=>x.id!=='line-name');b.fields.unshift(originalName);
  b.fields.find(x=>x.id==='line-linked').dependsOn=['name'];
  b.stages=b.stages.filter(x=>x.field!=='line-name');b.stages.unshift({id:'name',kind:'field',page:b.preparePage,field:'name',dependsOn:[],timeoutMs:15000});
  b.stages.at(-1).fields=['name','line-linked','line-amount'];delete data['line-name'];data.name=nameValue
 });
 let r;try{
  r=await runBusiness(f.c,f.request,f.options);console.log('R64_EXTRA uncollected '+JSON.stringify({status:r.status,failedStep:r.failedStep,writes:r.writes,baselines:r.metrics.observationBaselines,evidence:r.metrics.observationEvidence,programElapsedMs:r.programElapsedMs,modelCalls:r.modelCallsFromProgram}));
  assert.equal(r.status,'STOPPED');assert.equal(r.failedStep.code,'OBSERVATION_VALUE_MISMATCH');assert.equal(r.metrics.observationBaselines[0].state,'UNCOLLECTED');assert.ok(!r.writes.some(w=>w.parameter==='line-amount'));assert.equal(r.modelCallsFromProgram,0)
 }finally{if(r?.session)f.close(r.session)}
});

test('R64 already-selected dynamic parent keeps legitimate unchanged observation',{skip:!cli||process.env.BA_R64_R65!=='1',timeout:120000},async t=>{
 const f=await fixture(t,'b',0,'already-selected','attribute-difference',(ex,data)=>subset(ex,data,'b',['virtual','system-state'],{mutate:b=>{
  b.fields.find(f=>f.id==='system-state').dependsOn=['virtual'];
  const st=b.stages.find(s=>s.field==='system-state');b.stages=b.stages.filter(s=>s!==st);b.stages.splice(b.stages.length-1,0,st)
 }}));
 let r;try{
  r=await runBusiness(f.c,f.request,f.options);console.log('R64_EXTRA selected-parent '+JSON.stringify({status:r.status,failedStep:r.failedStep,writes:r.writes,fields:r.fields,baselines:r.metrics.observationBaselines,evidence:r.metrics.observationEvidence,programElapsedMs:r.programElapsedMs,metrics:r.metrics,modelCalls:r.modelCallsFromProgram}));
  assert.equal(r.status,'FORM_READY',JSON.stringify(r.failedStep));assert.equal(r.metrics.selectCommits?.length??0,0);assert.equal(r.metrics.selectFallbacks?.length??0,0);assert.equal(r.writes.find(w=>w.parameter==='virtual').result,'ALREADY_SELECTED');assert.equal(r.metrics.observationEvidence.find(x=>x.parameter==='system-state').evidence,'NO_PARENT_CHANGE');assert.equal(r.modelCallsFromProgram,0)
 }finally{if(r?.session)f.close(r.session)}
});


test('R64 already-selected legacy dropdown parent does not invent a write',{skip:!cli||process.env.BA_R64_R65!=='1',timeout:120000},async t=>{
 const f=await fixture(t,'a',0,'r64-legacy-selected','attribute-difference',(ex,data)=>{
  const b=ex.assets.find(a=>a.kind==='business'&&a.id==='register-a').data;
  b.fields=b.fields.filter(x=>x.id==='system-state');b.fields[0].dependsOn=['category'];
  b.fields.unshift({id:'category',type:'string',mode:'write',required:true,component:{kind:'component',id:'category'},fieldScope:'.ant-form-item:has(label[title="Category"])',slots:{},dependsOn:[],verification:{gaps:['synthetic candidate']}});
  b.stages=['category','system-state'].map(id=>({id,kind:'field',page:b.preparePage,field:id,dependsOn:[],timeoutMs:15000}));b.stages.push({id:'verify',kind:'final-readback',page:b.preparePage,fields:['category','system-state'],dependsOn:[],timeoutMs:15000});
  for(const k of Object.keys(data))delete data[k];data.category='Alpha'
 });
 let r;try{
  r=await runBusiness(f.c,f.request,f.options);console.log('R64_EXTRA legacy-selected '+JSON.stringify({status:r.status,failedStep:r.failedStep,writes:r.writes,fields:r.fields,baselines:r.metrics.observationBaselines,evidence:r.metrics.observationEvidence,programElapsedMs:r.programElapsedMs,modelCalls:r.modelCallsFromProgram}));
  assert.equal(r.status,'FORM_READY',JSON.stringify(r.failedStep));assert.equal(r.writes.find(w=>w.parameter==='category').result,'ALREADY_SELECTED');assert.equal(r.metrics.components.find(x=>x.kind==='dynamic-select').cliKinds.click??0,0);assert.equal(r.metrics.observationEvidence.find(x=>x.parameter==='system-state').evidence,'NO_PARENT_CHANGE');assert.equal(r.modelCallsFromProgram,0)
 }finally{if(r?.session)f.close(r.session)}
});
