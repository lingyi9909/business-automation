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
 const r=spawnSync(exe,args.filter(x=>x!=='--headed'),opts);
 if(process.env.BA_M3_TRACE==='1'&&r.status!==0&&args.includes('click'))console.log('M3_NATIVE_CLICK_ERROR',JSON.stringify({code:r.status,stdout:r.stdout?.slice(0,500),stderr:r.stderr?.slice(0,500)}));
 return r
}});
async function fixture(t,id,i,fault='',identity='attribute-difference',configure=null){
 const w=realpathSync(mkdtempSync(join(tmpdir(),'ba-m3-知识 ')));t.after(()=>rmSync(w,{recursive:true,force:true}));initWorkspace(w);
 const ex=structuredClone(example);
 if(identity!=='attribute-difference')ex.assets.find(a=>a.kind==='page'&&a.id==='drawer').data.formRows.details.identity=identity==='cell-text-difference'?{mode:identity,keyCellCss:'.row-identity'}:{mode:identity,featureCss:'[data-testid="new-row"]'};
 const data=dataFor(id,i);if(i===1){const exact=ex.assets.find(x=>x.kind==='component'&&x.id==='exact').data.dynamic;exact.exactInput={readyMode:'commit-probe',rejectSlot:'reject',loadingSlot:'loading'}}if(configure)configure(ex,data);
 const selection=createKnowledge(w,ex),c=compileKnowledge(w,'m3-demo','register-'+id,{candidate:true,selection});
 const server=spawn(process.execPath,[fileURLToPath(new URL('../fixtures/v033/audit-m3-server.mjs',import.meta.url))],{stdio:['ignore','pipe','pipe']});t.after(()=>server.kill());const [first]=await once(server.stdout,'data');const port=Number(first.toString().trim());assert.ok(port>0);
 const address='http://127.0.0.1:'+port+'/?mode=request-captcha'+(fault?'&fault='+fault:'');
 const request={environment:'test',address,confirmDigest:c.digest,credentials:{username:'demo-user',password:'demo-pass',captcha:'1234'},businessData:data};
 const close=session=>spawnSync(cli,['--session',session,'close'],{stdio:'ignore',timeout:5000});
 return {c,address,data,request,close,options:{createTransport:transport}};
}

test('audit stale row observation with delayed update', {skip:!cli,timeout:120000}, async t=>{
 const f=await fixture(t,'a',0,'','attribute-difference',(ex,data)=>{
 const b=ex.assets.find(a=>a.kind==='business'&&a.id==='register-a').data;
 b.fields=b.fields.filter(f=>['line-name','line-amount'].includes(f.id));
 b.fields.find(f=>f.id==='line-amount').dependsOn=['line-linked'];
 b.fields.push({id:'line-linked',type:'string',mode:'observe',rowRef:'new-detail',dependsOn:['line-name'],observation:{locator:{css:'.line-linked',role:'textbox'},method:'value',expected:{source:'literal',expected:'Expected'},timeoutMs:9000},verification:{gaps:['independent audit']}});
 const page=b.preparePage;const st=(id,field)=>({id,kind:'field',page,field,dependsOn:[],timeoutMs:15000});
 b.stages=b.stages.filter(s=>['add-row','wait-row'].includes(s.kind));b.stages.push(st('name','line-name'),st('observe','line-linked'),st('amount','line-amount'),{id:'verify',kind:'final-readback',page,fields:['line-name','line-linked','line-amount'],dependsOn:[],timeoutMs:15000});
 for(const k of Object.keys(data))if(!['line-name','line-amount'].includes(k))delete data[k];
 });
 let r;try{r=await runBusiness(f.c,f.request,f.options);console.log('AUDIT_RESULT '+JSON.stringify({status:r.status,failedStep:r.failedStep,writes:r.writes,fields:r.fields,ms:r.programElapsedMs}));if(r.status==='FORM_READY'){
 const p=transport({address:f.address,origin:new URL(f.address).origin,session:r.session,metrics:{cliCalls:0,browserCommands:0,cliElapsedMs:0,snapshots:0,batches:0}});try{const sel='[data-row-key="new-c"] .line-linked';console.log('AUDIT_IMMEDIATE '+JSON.stringify(p.invoke(['get','value',sel],5000)));await new Promise(r=>setTimeout(r,7500));console.log('AUDIT_DELAYED '+JSON.stringify(p.invoke(['get','value',sel],5000)));}finally{p.dispose()}}
 assert.equal(r.status,'STOPPED');assert.equal(r.failedStep.code,'OBSERVATION_VALUE_MISMATCH');assert.ok(!r.writes.some(w=>w.parameter==='line-amount'));assert.equal(r.modelCallsFromProgram,0);
 }finally{if(r?.session)f.close(r.session)}
});
