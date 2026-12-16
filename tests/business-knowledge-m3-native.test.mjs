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
