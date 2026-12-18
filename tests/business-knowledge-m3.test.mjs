import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,realpathSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {initWorkspace} from '../scripts/business-workspace.mjs';
import {compileKnowledge} from '../scripts/business-knowledge-compile.mjs';
import {normalizeInput} from '../scripts/business-runtime-assets.mjs';
import {expectedValue,valueMatches,splitCodeName} from '../scripts/business-runtime-values.mjs';
import {nativeTransport} from '../scripts/business-runtime-native.mjs';
import {runBusiness} from '../scripts/business-runtime.mjs';
import {example,createKnowledge,dataFor} from '../fixtures/v033/m3-knowledge.mjs';
function setup(t,change){
 const root=realpathSync(mkdtempSync(join(tmpdir(),'ba-m3-unit ')));t.after(()=>rmSync(root,{recursive:true,force:true}));initWorkspace(root);
 const ex=structuredClone(example);change?.(ex);
 const selection=createKnowledge(root,ex);
 const compile=(id='a')=>compileKnowledge(root,'m3-demo','register-'+id,{candidate:true,selection});
 return {compile}
}
const business=(ex,id='a')=>ex.assets.find(a=>a.kind==='business'&&a.id==='register-'+id).data;
const component=(ex,id)=>ex.assets.find(a=>a.kind==='component'&&a.id===id).data;
const request=(c,data)=>({environment:'test',address:'http://127.0.0.1/',confirmDigest:c.digest,credentials:{username:'synthetic',password:'synthetic',captcha:'1234'},businessData:data});
test('M3 three confirm strategies, observe and rows lower to original stage IR with no admission',t=>{
 const x=setup(t),a=x.compile(),b=x.compile('b');
 assert.equal(a.executionAuthorized,false);assert.equal(b.executionAuthorized,false);
 for(const c of [a,b]){
  const acts=c.stages.flatMap(s=>s.actions);assert.deepEqual(new Set(acts.filter(a=>a.dynamic?.modern).map(a=>a.dynamic.modern.commitEvidence)),new Set(['active-exact','unique-exact-active-owner','verified-exact-input']));
  assert.ok(c.stages.some(s=>s.observe&&s.actions.length===0&&s.reads[0].observe));assert.ok(c.stages.some(s=>s.rowWait==='new-detail'));
  assert.ok(acts.some(a=>a.kind==='add-row'));assert.equal(acts.filter(a=>a.parameter&&c.fields.get(a.parameter)?.mode==='observe').length,0);
  assert.equal(c.stages.at(-1).reads.length,c.fields.size);assert.equal(c.stages.at(-1).reads.filter(r=>r.rowRef==='new-detail').length,2)
 }
 assert.ok(b.stages.flatMap(s=>s.actions).some(a=>a.kind==='row-click'&&a.rowKeyParam==='record-key'));
 assert.deepEqual(a.knowledgeSources.find(x=>x.id==='exact'),b.knowledgeSources.find(x=>x.id==='exact'));
});
test('M3 mapped query and label separate; code-name exact input part/full mapped rule',()=>{
 const r={queryMode:'mapped',matchMode:'mapped',mapping:[{input:'A01',query:'A',label:'A01 - Alpha'}]};
 const e=expectedValue(r,'A01');assert.equal(e.query,'A');assert.equal(e.label,'A01 - Alpha');assert.equal(valueMatches('A',e),false);assert.equal(valueMatches('A01 - Alpha',e),true);
 assert.throws(()=>expectedValue(r,'B02'),{code:'INPUT_MAPPING_MISSING'});
 const codeName={separator:' - ',order:'code-name',inputPart:'code'};
 const v=expectedValue({queryMode:'input',matchMode:'code-name',codeName},'A01');
 assert.equal(valueMatches('A01 - Alpha',v),true);for(const bad of ['A010 - Alpha','A01 / Alpha','A01 - ','A01','A01 - Alpha - More','B02 - Alpha'])assert.equal(valueMatches(bad,v),false);
 const full=expectedValue({queryMode:'input',matchMode:'code-name',codeName,mapping:[{input:'A01',label:'A01 - Alpha'}]},'A01');assert.throws(()=>expectedValue({queryMode:'input',matchMode:'code-name',codeName,mapping:[{input:'A01',label:'A01 - Alpha'}]},'B02'),{code:'INPUT_MAPPING_MISSING'});assert.equal(valueMatches('A01 - Other',full),false);assert.equal(valueMatches('A01 - Alpha',full),true);
 const name=expectedValue({queryMode:'input',matchMode:'code-name',codeName:{...codeName,inputPart:'name'}},'Alpha');assert.equal(valueMatches('B02 - Alpha',name),true);assert.equal(valueMatches('B02 - Alphabet',name),false);
 assert.deepEqual(splitCodeName('Alpha - A01',{...codeName,order:'name-code'}),{name:'Alpha',code:'A01'});
});
test('M3 observe literal, mapped and expected input frozen before open; observation not a supplied field',t=>{
 const x=setup(t),a=x.compile(),b=x.compile('b');
 assert.deepEqual({...normalizeInput(a,request(a,dataFor('a'))).expected},{linked:'Synthetic Alpha','system-state':'Prepared'});
 assert.deepEqual({...normalizeInput(b,request(b,dataFor('b',1))).expected},{linked:'Synthetic Beta','system-state':'Prepared'});
 assert.throws(()=>normalizeInput(a,request(a,{...dataFor('a'),linked:'fake'})),{code:'INPUT_INVALID'});
});
for(const [name,mutate] of [['missing expected input',d=>delete d['expected-name']],['missing lookup input',d=>delete d['record-key']],['missing mapping',d=>d.exact='UNMAPPED']]){
 test('M3 stops before browser: '+name,async t=>{
  const x=setup(t),c=x.compile('b'),d=dataFor('b');mutate(d);let calls=0;
  const r=await runBusiness(c,request(c,d),{createTransport:()=>{calls++;throw Error('unexpected')}});
  assert.equal(r.status,'STOPPED');assert.equal(calls,0);assert.equal(r.metrics.cliCalls,0);
  assert.ok(['INPUT_MISSING','INPUT_MAPPING_MISSING'].includes(r.failedStep.code));
 })
}
for(const [name,mutate] of [
 ['unknown row alias',b=>b.fields.find(f=>f.id==='line-name').rowRef='missing'],
 ['missing wait-row',b=>b.stages=b.stages.filter(s=>s.kind!=='wait-row')],
 ['wait before add',b=>{const i=b.stages.findIndex(s=>s.kind==='add-row');[b.stages[i],b.stages[i+1]]=[b.stages[i+1],b.stages[i]]}],
 ['missing final row read',b=>b.stages.at(-1).fields=b.stages.at(-1).fields.filter(x=>x!=='line-name')],
 ['dependency before observation',b=>{const i=b.stages.findIndex(s=>s.field==='linked');const j=b.stages.findIndex(s=>s.field==='active');[b.stages[i],b.stages[j]]=[b.stages[j],b.stages[i]]}],
 ['observe with write recipe',b=>b.fields.find(f=>f.id==='linked').component={kind:'component',id:'text'}],
 ['duplicate alias',b=>{const i=b.stages.findIndex(s=>s.kind==='add-row');b.stages.splice(i+2,0,{...b.stages[i],id:'add-extra'},{...b.stages[i+1],id:'wait-extra',addStage:'add-extra',dependsOn:['add-extra']})}]
]){
 test('M3 rejects '+name,t=>{assert.throws(()=>setup(t,e=>mutate(business(e))).compile(),e=>/^KNOWLEDGE_|CONFIG_INCOMPLETE/.test(e.code))})
}
test('M3 type transport allowlist, bounded flags, native batch and unknown click error classification',()=>{
 const calls=[],address='http://127.0.0.1/';
 let error=null;
 const tr=nativeTransport({address,origin:new URL(address).origin,session:'m3-unit',metrics:{cliCalls:0,browserCommands:0,cliElapsedMs:0,snapshots:0,batches:0},discover:()=>({approval:{path:'fake'}}),run:(exe,args,opts)=>{
  calls.push(args);if(error)return {status:1,stdout:JSON.stringify({success:false,error}),stderr:''};
  if(args.includes('batch'))return {status:0,stdout:JSON.stringify(JSON.parse(opts.input).map(command=>({success:true,command,result:{}})))};
  return {status:0,stdout:JSON.stringify({success:true,data:{}})}
 }});
 try{
  tr.batch([['type','#input','--clear','--delay','5','--','A01']],5000);assert.ok(calls[0].includes('batch'));
  for(const args of [['type','#input','--delay','101','--','A'],['type','#input','--foo','--','A'],['type','#input','--','-foo'],['type','#input','--',''],['type','#input','A'],['eval','x']])assert.throws(()=>tr.invoke(args,5000),{code:'NATIVE_COMMAND_INVALID'});
  error="Element '#option' is covered by <div> at its click point, so the input would land on that element instead.";
  assert.throws(()=>tr.invoke(['click','#option'],5000),e=>e.code==='CLI_FAILED'&&e.nativeClickObstructed===true);
  error='unknown native error';assert.throws(()=>tr.invoke(['click','#option'],5000),e=>e.code==='CLI_FAILED'&&!e.nativeClickObstructed);
 }finally{tr.dispose()}
});

test('candidate validation identifies the field scheduled on the wrong page',t=>{
 const x=setup(t,ex=>{
  const name=business(ex).fields.find(f=>f.id==='name');
  name.page={kind:'page',id:'home'};
 });
 assert.throws(()=>x.compile(),{code:'KNOWLEDGE_SEMANTIC_INVALID',detail:'field-page.name.name'});
});
