import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,cpSync,rmSync,realpathSync} from 'node:fs';
import {spawn,spawnSync} from 'node:child_process';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';
import {createV032Assets,requestFor,systemId,businessId} from '../fixtures/v032/pilot-assets.mjs';
import {loadAssets,compileAssets} from '../scripts/business-runtime-assets.mjs';
import {runBusiness,logoutBusiness} from '../scripts/business-runtime.mjs';
import {nativeTransport} from '../scripts/business-runtime-native.mjs';
const cli=process.env.BA_V032_NATIVE_CLI;
for(const [mode,category,expected] of [['ok','org-7','FORM_READY'],['ok','未枚举机构','FORM_READY'],['missing-option','org-7','DROPDOWN_OPTION_NOT_FOUND'],['ambiguous-option','org-7','DROPDOWN_OPTION_AMBIGUOUS'],['wrong-selection','org-7','READBACK_MISMATCH'],['login-fail','org-7','LOGIN_FAILED']]){
test('V032 real agent-browser '+mode+' '+(category==='org-7'?'mapped':'unmapped'), {skip:!cli,timeout:180000},async t=>{
 const base=realpathSync(mkdtempSync(join(tmpdir(),'ba-v032-native-')));t.after(()=>rmSync(base,{recursive:true,force:true}));
 mkdirSync(join(base,'business-assets'));cpSync(fileURLToPath(new URL('../business-assets/templates/',import.meta.url)),join(base,'business-assets','templates'),{recursive:true});
 createV032Assets(base);
 const c=compileAssets(loadAssets(base,systemId,businessId));
 const server=spawn(process.execPath,[fileURLToPath(new URL('../fixtures/v032/server.mjs',import.meta.url))],{stdio:['ignore','pipe','pipe']});t.after(()=>server.kill());
 const [first]=await once(server.stdout,'data');const port=Number(first.toString().trim());assert.ok(port>0);
 const address='http://127.0.0.1:'+port+'/?mode='+mode;
 const createTransport=o=>nativeTransport({...o,discover:()=>({approval:{path:cli}})});
 const options={createTransport};
 let r;
 try{
  r=await runBusiness(c,requestFor(c,category,address),options);
  console.log('V032_NATIVE_REPORT '+mode+' '+JSON.stringify(r));
  assert.equal(r.identityVerification,'NOT_REQUIRED');assert.equal(r.metrics.identityChecks,0);assert.equal(r.modelCallsFromProgram,0);
  if(expected!=='FORM_READY'){assert.equal(r.status,'STOPPED');assert.equal(r.failedStep?.code,expected,JSON.stringify(r.failedStep));assert.equal(r.cleanup,'CLOSED');return}
  assert.equal(r.status,'FORM_READY',JSON.stringify(r.failedStep));assert.equal(r.identityVerification,'NOT_REQUIRED');assert.equal(r.metrics.identityChecks,0);
  assert.equal(r.navigation,'VERIFIED');assert.equal(r.fields.filter(x=>x.final&&x.result==='VERIFIED').length,3);assert.equal(r.modelCallsFromProgram,0);
  const logout=await logoutBusiness(c,{environment:'test',address,session:r.session,confirmDigest:c.digest},options);
  console.log('V032_NATIVE_LOGOUT '+JSON.stringify(logout));
  assert.equal(logout.status,'LOGGED_OUT',JSON.stringify(logout));
 }finally{if(r?.session)spawnSync(cli,['--session',r.session,'close'],{stdio:'ignore',timeout:5000})}
});
}
