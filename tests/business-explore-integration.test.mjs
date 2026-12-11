import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,cpSync,rmSync,realpathSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {explore} from '../scripts/business-explore.mjs';
import {scaffold,validateDraft} from '../scripts/business-project.mjs';
const templates=fileURLToPath(new URL('../business-assets/templates/',import.meta.url));
const sys='system-a',biz='business-a',origin='https://test.invalid';
const credential={username:'fixture-user',password:'fixture-password',captcha:'fixture-code',expectedIdentity:'fixture-identity'};
const loc=(role,name)=>({role,name});
function setup(t,mode='ok'){
 const base=realpathSync(mkdtempSync(join(tmpdir(),'ba-integration-')));
 t.after(()=>rmSync(base,{recursive:true,force:true}));
 mkdirSync(join(base,'business-assets'));cpSync(templates,join(base,'business-assets','templates'),{recursive:true});
 scaffold(base,sys,biz);
 mkdirSync(join(base,'config','local','systems'),{recursive:true});
 writeFileSync(join(base,'config','local','systems',sys+'.json'),JSON.stringify({environment:'test',systemId:sys,origin,startUrl:origin+'/login',credentialRef:'test-account',credential,safeButtons:['确认退出','打开筛选']}));
 const browsers=new Map(),calls=[];
 const login=[['user',loc('textbox','用户名')],['pass',loc('textbox','密码')],['request',loc('button','获取验证码')],['captcha',loc('textbox','验证码')],['login',loc('button','登录')]];
 const home=[['identity',loc('status','当前用户')],['home',loc('heading','业务首页')],['menu',loc('menuitem','业务管理')],['logout',loc('button','退出登录')]];
 const form=[...home,['field1',loc('textbox','测试名称')],['field2',loc('combobox','测试分类')],['check',loc('checkbox','测试勾选')],['submit',loc('button','提交')]];
 function entries(browser){return browser.phase==='login'?(browser.preexistingReady?[...login,['ready',loc('status','验证码已初始化')]]:login):browser.phase==='captcha'?[...login,['ready',loc('status',browser.readyName??'验证码已初始化')],...(browser.captchaExtra?[['extra',loc('alert',browser.captchaExtra)]]:[])]:browser.phase==='home'?home:browser.phase==='form'?form:browser.phase==='logout'?[...home,['confirm',loc('button','确认退出')]]:[]}
 function execute(browser,cmd){
  const [op,a,b]=cmd;
  if(op==='open'){browser.phase='login';return {}}
  if(op==='close'){browser.phase='closed';return {}}
  if(op==='get'&&a==='url')return {url:browser.outside?'https://outside.invalid/':origin+'/'+(browser.urlOverride??browser.phase)};
  if(op==='snapshot'){
   browser.counter+=20;const list=entries(browser);browser.refs=Object.fromEntries(list.map(([key,item],i)=>['e'+(browser.counter+i),{key,...item}]));
   return {snapshot:browser.rawSnapshot??'private snapshot',refs:Object.fromEntries(Object.entries(browser.refs).map(([k,{role,name}])=>[k,{role,name}]))}
  }
  const ref=op==='get'||op==='is'?b:a,key=browser.refs[ref?.slice(1)]?.key;
  if(!key)throw Error('mock stale ref');
  if(op==='fill'||op==='select'){browser.values[key]=b;if(key==='captcha'&&browser.failAfterCaptchaFill)browser.captchaExtra='验证码已失效，请稍后再试';return {}}
  if(op==='check'||op==='uncheck'){browser.values[key]=op==='check';return {}}
  if(op==='get'&&a==='text'&&key==='identity'){browser.identityReads=(browser.identityReads??0)+1;return {text:mode==='wrong-identity'||browser.changedIdentity?'other-user':credential.expectedIdentity}};
  if(op==='get'&&a==='value')return {value:mode==='wrong-readback'?'mismatch':browser.values[key]};
  if(op==='is'&&a==='checked')return {checked:browser.values[key]===true};
  if(op==='click'){
   browser.clicked.push(key);
   if(key==='request'){assert.equal(browser.values.user,credential.username);assert.equal(browser.values.pass,credential.password);browser.phase='captcha'}
   else if(key==='login'){assert.equal(browser.phase,'captcha');assert.equal(browser.values.captcha,credential.captcha);browser.phase='home'}
   else if(key==='menu'){browser.phase='form';if(browser.identityAfterMenu)browser.changedIdentity=true;if(mode==='outside')browser.outside=true}
   else if(key==='logout')browser.phase='logout';
   else if(key==='confirm')browser.phase='login';
   else if(key==='submit')throw Error('unexpected submit');
   return {}
  }
  throw Error('mock unsupported command: '+op)
 }
 const run=(exe,argv,opts)=>{
  assert.equal(exe,'fake-agent-browser');assert.equal(opts.shell,false);
  assert.ok(!Object.values(credential).some(s=>argv.includes(s)),'secret leaked to native argv');
  const session=argv[3];let browser=browsers.get(session);if(!browser){browser={phase:'new',counter:0,refs:{},values:{},clicked:[]};browsers.set(session,browser)}
  const cmd=argv.slice(7);calls.push(cmd[0]);
  const data=cmd[0]==='batch'?JSON.parse(opts.input).map(command=>({command,success:true,data:execute(browser,command)})):{success:true,data:execute(browser,cmd)};
  return {status:0,stdout:JSON.stringify(data),stderr:''}
 };
 const go=(...argv)=>explore(argv,{base,discover:()=>({approval:{path:'fake-agent-browser'}}),run});
 const ref=(out,name)=>{const x=out.refs.find(x=>x.name===name);assert.ok(x,'missing ref '+name);return x.ref};
 const start=()=>go('start',sys);
 async function authenticate(out){
  const s=out.session;const names=['用户名','密码','获取验证码','验证码','登录'];
  out=await go('login-start',sys,s,...names.map(n=>ref(out,n)));
  assert.equal(out.status,'CAPTCHA_REQUESTED');assert.ok(!browsers.get(s).values.captcha);
  out=await go('login-complete',sys,s,ref(out,'验证码已初始化'));assert.equal(out.status,'LOGIN_SUBMITTED');
  return go('login-verify',sys,s,ref(out,'当前用户'))
 }
 return {base,go,ref,start,authenticate,browsers,calls}
}
test('native protocol simulation: fresh refs, active login, system draft, batch and checkbox readback, logout, reuse',async t=>{
 const {base,go,ref,start,authenticate,browsers}=setup(t);let out=await start();const s=out.session;
 assert.equal(out.status,'LOGIN_PAGE');
 out=await authenticate(out);assert.equal(out.status,'AUTHENTICATED');assert.ok(!JSON.stringify(out).includes(credential.expectedIdentity));
 out=await go('record-login',sys,s,biz,ref(out,'业务首页'));assert.equal(out.loginAsset,'DRAFT_STRUCTURE_VALID');assert.equal(out.identityLocator,'VERIFIED');
 out=await go('click',sys,s,ref(out,'业务管理'));
 out=await go('batch',sys,s,'fill',ref(out,'测试名称'),'SYNTHETIC-A','select',ref(out,'测试分类'),'SYNTHETIC-B');assert.equal(out.readback,'VERIFIED');assert.equal(out.verifiedFields,2);
 out=await go('check',sys,s,ref(out,'测试勾选'));const checked=await go('read',sys,s,ref(out,'测试勾选'),'true');assert.equal(checked.readback,'VERIFIED');
 out=await go('logout',sys,s,ref(out,'退出登录'));assert.equal(out.status,'LOGOUT_PENDING');
 out=await go('logout-confirm',sys,s,ref(out,'确认退出'));out=await go('logout-verify',sys,s);assert.equal(out.status,'LOGGED_OUT');
 out=await go('record-logout',sys,s,biz);assert.equal(out.logoutAsset,'DRAFT_STRUCTURE_VALID');assert.equal(validateDraft(base,sys,biz).executionAuthorized,false);
 assert.deepEqual(browsers.get(s).clicked,['request','login','menu','logout','confirm']);
 const draft=readFileSync(join(base,'business-assets','local','systems',sys,'login-plan.json'),'utf8');for(const v of Object.values(credential))assert.ok(!draft.includes(v));
 const state=readFileSync(join(base,'config','local','exploration',s+'.json'),'utf8');for(const v of Object.values(credential))assert.ok(!state.includes(v));
 assert.equal((await go('close',sys,s)).status,'CLOSED');
 const again=await start();out=await go('known-login',sys,again.session);assert.equal(out.loginResult,'AUTHENTICATED_MATCH');assert.equal(out.status,'AUTHENTICATED');assert.deepEqual(browsers.get(again.session).clicked,['request','login']);await go('close',sys,again.session)
});
test('captcha must have a newly observed marker, failure cannot retry or submit',async t=>{
 const {go,ref,start,browsers}=setup(t);let out=await start(),s=out.session;
 out=await go('login-start',sys,s,...['用户名','密码','获取验证码','验证码','登录'].map(n=>ref(out,n)));
 await assert.rejects(go('login-complete',sys,s,ref(out,'验证码')),{message:'CAPTCHA_NOT_READY'});
 assert.deepEqual(browsers.get(s).clicked,['request']);assert.equal(browsers.get(s).values.captcha,undefined);
 await assert.rejects(go('observe',sys,s),{message:'SESSION_STOPPED'});await go('close',sys,s)
});
test('identity mismatch stops before navigation',async t=>{
 const {go,start,authenticate,browsers}=setup(t,'wrong-identity');const out=await start();await assert.rejects(authenticate(out),{message:'IDENTITY_MISMATCH'});
 assert.deepEqual(browsers.get(out.session).clicked,['request','login']);await go('close',sys,out.session)
});
test('submit is rejected before native invocation',async t=>{
 const {go,ref,start,authenticate,browsers}=setup(t);let out=await authenticate(await start()),s=out.session;
 out=await go('click',sys,s,ref(out,'业务管理'));await assert.rejects(go('click',sys,s,ref(out,'提交')),{message:'PERSISTENT_OR_LOGIN_ACTION_DENIED'});
 assert.deepEqual(browsers.get(s).clicked,['request','login','menu']);await go('close',sys,s)
});
test('batch mismatch stops, no false verified evidence',async t=>{
 const {go,ref,start,authenticate}=setup(t,'wrong-readback');let out=await authenticate(await start()),s=out.session;
 out=await go('click',sys,s,ref(out,'业务管理'));await assert.rejects(go('batch',sys,s,'fill',ref(out,'测试名称'),'SYNTHETIC-A'),{message:'READBACK_MISMATCH'});
 await assert.rejects(go('observe',sys,s),{message:'SESSION_STOPPED'});await go('close',sys,s)
});
test('out-of-origin navigation stops immediately',async t=>{
 const {go,ref,start,authenticate}=setup(t,'outside');const out=await authenticate(await start());await assert.rejects(go('click',sys,out.session,ref(out,'业务管理')),{message:'PAGE_SCOPE_MISMATCH'});await go('close',sys,out.session)
});

async function requestCaptcha(go,ref,out){
 return go('login-start',sys,out.session,...['用户名','密码','获取验证码','验证码','登录'].map(n=>ref(out,n)))
}
const stateOf=(base,s)=>JSON.parse(readFileSync(join(base,'config','local','exploration',s+'.json'),'utf8'));
test('R29 original: request failure cannot be selected as ready marker',async t=>{
 const {go,ref,start,browsers}=setup(t);const initial=await start(),s=initial.session,browser=browsers.get(s);browser.readyName='请求失败，请稍后再试';
 await assert.rejects(async()=>{const out=await requestCaptcha(go,ref,initial);await go('login-complete',sys,s,ref(out,browser.readyName))},{message:'CAPTCHA_REQUEST_FAILED'});
 assert.deepEqual(browser.clicked,['request']);assert.equal(browser.values.captcha,undefined);
 await assert.rejects(go('observe',sys,s),{message:'SESSION_STOPPED'});
});
test('R30 original: single read mismatch stops the session and records diagnostic',async t=>{
 const {base,go,ref,start,authenticate,browsers}=setup(t,'wrong-readback');let out=await authenticate(await start()),s=out.session;
 out=await go('click',sys,s,ref(out,'业务管理'));out=await go('fill',sys,s,ref(out,'测试名称'),'SYNTHETIC-A');
 await assert.rejects(go('read',sys,s,ref(out,'测试名称'),'SYNTHETIC-A'),{message:'READBACK_MISMATCH'});
 let st=stateOf(base,s);assert.equal(st.phase,'STOPPED');assert.equal(st.lastFailure.code,'READBACK_MISMATCH');assert.equal(st.lastFailure.operation,'read');assert.equal(st.lastFailure.readback,'FAILED');assert.ok(!JSON.stringify(st.lastFailure).includes('SYNTHETIC-A'));
 await assert.rejects(go('click',sys,s,ref(out,'业务管理')),{message:'SESSION_STOPPED'});
 assert.deepEqual(stateOf(base,s).lastFailure,st.lastFailure);assert.deepEqual(browsers.get(s).clicked,['request','login','menu']);
});
test('R31 original: changed identity before navigation prevents native click',async t=>{
 const {go,ref,start,authenticate,browsers}=setup(t);const out=await authenticate(await start()),s=out.session;const browser=browsers.get(s);browser.changedIdentity=true;
 await assert.rejects(go('click',sys,s,ref(out,'业务管理')),{message:'IDENTITY_MISMATCH'});
 assert.deepEqual(browser.clicked,['request','login']);await assert.rejects(go('observe',sys,s),{message:'SESSION_STOPPED'});
});
test('R29 unrelated new marker is not readiness',async t=>{
 const {go,ref,start,browsers}=setup(t);const initial=await start(),s=initial.session,browser=browsers.get(s);browser.readyName='欢迎使用系统';
 const out=await requestCaptcha(go,ref,initial);await assert.rejects(go('login-complete',sys,s,ref(out,browser.readyName)),{message:'CAPTCHA_NOT_READY'});
 assert.deepEqual(browser.clicked,['request']);assert.equal(browser.values.captcha,undefined);
});
test('R29 explicit failure wins over valid positive evidence',async t=>{
 const {go,ref,start,browsers}=setup(t);const initial=await start(),s=initial.session,browser=browsers.get(s);browser.captchaExtra='验证码发送失败';
 await assert.rejects(async()=>{const out=await requestCaptcha(go,ref,initial);await go('login-complete',sys,s,ref(out,'验证码已初始化'))},{message:'CAPTCHA_REQUEST_FAILED'});assert.deepEqual(browser.clicked,['request']);
});
test('R29 unreferenced error in native snapshot blocks login',async t=>{
 const {go,ref,start,browsers}=setup(t);const initial=await start(),s=initial.session,browser=browsers.get(s);const out=await requestCaptcha(go,ref,initial);browser.rawSnapshot='- alert: 请求失败，请稍后再试';
 await assert.rejects(go('login-complete',sys,s,ref(out,'验证码已初始化')),{message:'CAPTCHA_REQUEST_FAILED'});assert.equal(browser.values.captcha,undefined);
});
test('R30 checkbox mismatch has the same stop diagnostic',async t=>{
 const {base,go,ref,start,authenticate}=setup(t);let out=await authenticate(await start()),s=out.session;out=await go('click',sys,s,ref(out,'业务管理'));
 await assert.rejects(go('read',sys,s,ref(out,'测试勾选'),'true'),{message:'READBACK_MISMATCH'});const st=stateOf(base,s);assert.equal(st.phase,'STOPPED');assert.equal(st.lastFailure.readback,'FAILED');
});
test('R31 detects changed identity after navigation before returning page evidence',async t=>{
 const {go,ref,start,authenticate,browsers}=setup(t);const out=await authenticate(await start()),s=out.session;browsers.get(s).identityAfterMenu=true;browsers.get(s).urlOverride='same-page';
 await assert.rejects(go('click',sys,s,ref(out,'业务管理')),{message:'IDENTITY_MISMATCH'});await assert.rejects(go('observe',sys,s),{message:'SESSION_STOPPED'});
});
test('R31 observe is a session recovery checkpoint',async t=>{
 const {go,start,authenticate,browsers}=setup(t);const out=await authenticate(await start()),s=out.session;browsers.get(s).changedIdentity=true;
 await assert.rejects(go('observe',sys,s),{message:'IDENTITY_MISMATCH'});
});
test('R31 login page reappearance stops field operations even on same origin',async t=>{
 const {go,ref,start,authenticate,browsers}=setup(t);let out=await authenticate(await start()),s=out.session;out=await go('click',sys,s,ref(out,'业务管理'));browsers.get(s).phase='login';
 await assert.rejects(go('fill',sys,s,ref(out,'测试名称'),'SYNTHETIC-A'),{message:'LOGIN_EXPIRED'});assert.equal(browsers.get(s).values.field1,undefined);
});
test('R31 explicit session expiry in native snapshot stops same-page operation',async t=>{
 const {go,ref,start,authenticate,browsers}=setup(t);let out=await authenticate(await start()),s=out.session;out=await go('click',sys,s,ref(out,'业务管理'));browsers.get(s).rawSnapshot='- alert: 会话已过期，请重新登录';
 await assert.rejects(go('fill',sys,s,ref(out,'测试名称'),'SYNTHETIC-A'),{message:'LOGIN_EXPIRED'});
});
test('R31 stable fields do not repeat identity CLI checks',async t=>{
 const {go,ref,start,authenticate,browsers}=setup(t);let out=await authenticate(await start()),s=out.session;out=await go('click',sys,s,ref(out,'业务管理'));const browser=browsers.get(s),before=browser.identityReads;
 out=await go('fill',sys,s,ref(out,'测试名称'),'SYNTHETIC-A');out=await go('select',sys,s,ref(out,'测试分类'),'SYNTHETIC-B');const result=await go('read',sys,s,ref(out,'测试名称'),'SYNTHETIC-A');assert.equal(result.readback,'VERIFIED');assert.equal(browser.identityReads,before);
});
test('R31 idle session must revalidate identity before field write',async t=>{
 const {base,go,ref,start,authenticate,browsers}=setup(t);let out=await authenticate(await start()),s=out.session;out=await go('click',sys,s,ref(out,'业务管理'));const p=join(base,'config','local','exploration',s+'.json'),st=stateOf(base,s);st.authVerifiedAt=Date.now()-61000;writeFileSync(p,JSON.stringify(st));browsers.get(s).changedIdentity=true;
 await assert.rejects(go('fill',sys,s,ref(out,'测试名称'),'SYNTHETIC-A'),{message:'IDENTITY_MISMATCH'});assert.equal(browsers.get(s).values.field1,undefined);
});

test('R29 success marker must be new at the request boundary',async t=>{
 const {go,ref,start,browsers}=setup(t);const initial=await start(),s=initial.session,browser=browsers.get(s);browser.preexistingReady=true;
 const out=await requestCaptcha(go,ref,initial);await assert.rejects(go('login-complete',sys,s,ref(out,'验证码已初始化')),{message:'CAPTCHA_NOT_READY'});assert.equal(browser.values.captcha,undefined);
});
test('R29 failure appearing after captcha fill blocks the login click',async t=>{
 const {go,ref,start,browsers}=setup(t);const initial=await start(),s=initial.session,browser=browsers.get(s);const out=await requestCaptcha(go,ref,initial);browser.failAfterCaptchaFill=true;
 await assert.rejects(go('login-complete',sys,s,ref(out,'验证码已初始化')),{message:'CAPTCHA_REQUEST_FAILED'});assert.deepEqual(browser.clicked,['request']);
});
test('R31 URL change without a navigation command rechecks identity before field write',async t=>{
 const {go,ref,start,authenticate,browsers}=setup(t);let out=await authenticate(await start()),s=out.session;out=await go('click',sys,s,ref(out,'业务管理'));const browser=browsers.get(s);browser.urlOverride='new-route';browser.changedIdentity=true;
 await assert.rejects(go('fill',sys,s,ref(out,'测试名称'),'SYNTHETIC-A'),{message:'IDENTITY_MISMATCH'});assert.equal(browser.values.field1,undefined);
});
test('R30 batch mismatch preserves the same non-sensitive diagnostic',async t=>{
 const {base,go,ref,start,authenticate}=setup(t,'wrong-readback');let out=await authenticate(await start()),s=out.session;out=await go('click',sys,s,ref(out,'业务管理'));await assert.rejects(go('batch',sys,s,'fill',ref(out,'测试名称'),'SYNTHETIC-A'),{message:'READBACK_MISMATCH'});const st=stateOf(base,s);assert.equal(st.phase,'STOPPED');assert.equal(st.lastFailure.operation,'batch');assert.equal(st.lastFailure.readback,'FAILED');assert.ok(!JSON.stringify(st.lastFailure).includes('SYNTHETIC-A'));
});
