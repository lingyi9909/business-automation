import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,realpathSync} from 'node:fs';
import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {initWorkspace} from '../scripts/business-workspace.mjs';
import {compileKnowledge,compileKnowledgeAuth} from '../scripts/business-knowledge-compile.mjs';
import {createKnowledge,dataFor} from '../fixtures/v033/m2-knowledge.mjs';
import {runBusiness,logoutBusiness} from '../scripts/business-runtime.mjs';
import {nativeTransport} from '../scripts/business-runtime-native.mjs';
const cli=process.env.BA_M2_NATIVE_CLI;
const transport=o=>nativeTransport({...o,discover:()=>({approval:{path:cli}})});
async function fixture(t,mode,fault=''){
 const w=realpathSync(mkdtempSync(join(tmpdir(),'ba-m2-知识 ')));t.after(()=>rmSync(w,{recursive:true,force:true}));initWorkspace(w);const selection=createKnowledge(w);
 const server=spawn(process.execPath,[fileURLToPath(new URL('../fixtures/v033/m2-server.mjs',import.meta.url))],{stdio:['ignore','pipe','pipe']});t.after(()=>server.kill());const [first]=await once(server.stdout,'data');const port=Number(first.toString().trim());assert.ok(port>0);
 const address=(process.env.BA_ANT_TLS_CERT?'https':'http')+'://127.0.0.1:'+port+'/?mode='+mode+(fault?'&fault='+fault:'');
 const request=c=>({environment:'test',address,confirmDigest:c.digest,credentials:{username:'demo-user',password:'demo-pass',...(mode!=='password-only'?{captcha:'1234'}:{})},businessData:{}});
 const close=session=>spawnSync(cli,['--session',session,'close'],{stdio:'ignore',timeout:5000});
 return {w,selection,address,request,close,options:{createTransport:transport}};
}
for(const mode of ['password-only','fixed-captcha','request-captcha'])test('M2 actual auth '+mode,{skip:!cli,timeout:120000},async t=>{
 const f=await fixture(t,mode),c=compileKnowledgeAuth(f.w,'m2-demo',mode,{candidate:true,selection:f.selection});
 let r;try{r=await runBusiness(c,f.request(c),f.options);console.log('M2_AUTH '+mode+' '+JSON.stringify(r));assert.equal(r.status,'AUTHENTICATED',JSON.stringify(r.failedStep));assert.equal(r.finalBusinessStatus,'NOT_RUN');assert.equal(r.modelCallsFromProgram,0);assert.equal(r.fields.length,0);
 const out=await logoutBusiness(c,{...f.request(c),session:r.session},f.options);console.log('M2_LOGOUT '+mode+' '+JSON.stringify(out));assert.equal(out.status,'LOGGED_OUT',JSON.stringify(out.failedStep));assert.equal(out.cleanup,'CLOSED');
 }finally{if(r?.session)f.close(r.session)}
});
for(const id of ['a','b'])test('M2 actual business '+id,{skip:!cli,timeout:180000},async t=>{
 const f=await fixture(t,'request-captcha'),c=compileKnowledge(f.w,'m2-demo','register-'+id,{candidate:true,selection:f.selection});
 let r;try{r=await runBusiness(c,{...f.request(c),businessData:dataFor(id)},f.options);console.log('M2_BUSINESS '+id+' '+JSON.stringify(r));assert.equal(r.status,'FORM_READY',JSON.stringify(r.failedStep));assert.equal(r.fields.filter(x=>x.final&&x.result==='VERIFIED').length,5);assert.equal(r.modelCallsFromProgram,0);assert.equal(r.submissionAuthorized,false);assert.equal(r.executionMode,'DETERMINISTIC');
 const p=transport({address:f.address,origin:new URL(f.address).origin,session:r.session,metrics:{cliCalls:0,browserCommands:0,cliElapsedMs:0,snapshots:0,batches:0}});try{assert.equal(p.invoke(['get','value','section[data-testid="list"] input'],5000).value,'list original');assert.equal(p.invoke(['is','visible','.ant-drawer-content'],5000).visible,true);console.log('M2_LIST_UNCHANGED '+id)}finally{p.dispose()}
 }finally{if(r?.session)f.close(r.session)}
});
for(const [fault,expected] of [['wrong-user-control','AUTH_CONTROL_TYPE_MISMATCH'],['captcha-fail','CAPTCHA_READY_TIMEOUT'],['login-fail','LOGIN_FAILED']])test('M2 actual auth negative '+fault,{skip:!cli,timeout:120000},async t=>{
 const f=await fixture(t,'request-captcha',fault),c=compileKnowledgeAuth(f.w,'m2-demo','request-captcha',{candidate:true,selection:f.selection});
 let r;try{r=await runBusiness(c,f.request(c),f.options);console.log('M2_AUTH_NEGATIVE '+fault+' '+JSON.stringify(r));assert.equal(r.status,'STOPPED');assert.equal(r.failedStep.code,expected);assert.equal(r.modelCallsFromProgram,0);assert.equal(r.cleanup,'CLOSED');assert.equal(r.finalBusinessStatus,'NOT_RUN')}finally{if(r?.session)f.close(r.session)}
});
