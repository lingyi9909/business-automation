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
 function entries(browser){return browser.phase==='login'?login:browser.phase==='captcha'?[...login,['ready',loc('status','验证码已初始化')]]:browser.phase==='home'?home:browser.phase==='form'?form:browser.phase==='logout'?[...home,['confirm',loc('button','确认退出')]]:[]}
 function execute(browser,cmd){
  const [op,a,b]=cmd;
  if(op==='open'){browser.phase='login';return {}}
  if(op==='close'){browser.phase='closed';return {}}
  if(op==='get'&&a==='url')return {url:browser.outside?'https://outside.invalid/':origin+'/'+browser.phase};
  if(op==='snapshot'){
   browser.counter+=20;const list=entries(browser);browser.refs=Object.fromEntries(list.map(([key,item],i)=>['e'+(browser.counter+i),{key,...item}]));
   return {snapshot:'private snapshot',refs:Object.fromEntries(Object.entries(browser.refs).map(([k,{role,name}])=>[k,{role,name}]))}
  }
  const ref=op==='get'||op==='is'?b:a,key=browser.refs[ref?.slice(1)]?.key;
  if(!key)throw Error('mock stale ref');
  if(op==='fill'||op==='select'){browser.values[key]=b;return {}}
  if(op==='check'||op==='uncheck'){browser.values[key]=op==='check';return {}}
  if(op==='get'&&a==='text'&&key==='identity')return {text:mode==='wrong-identity'?'other-user':credential.expectedIdentity};
  if(op==='get'&&a==='value')return {value:mode==='wrong-readback'?'mismatch':browser.values[key]};
  if(op==='is'&&a==='checked')return {checked:browser.values[key]===true};
  if(op==='click'){
   browser.clicked.push(key);
   if(key==='request'){assert.equal(browser.values.user,credential.username);assert.equal(browser.values.pass,credential.password);browser.phase='captcha'}
   else if(key==='login'){assert.equal(browser.phase,'captcha');assert.equal(browser.values.captcha,credential.captcha);browser.phase='home'}
   else if(key==='menu'){browser.phase='form';if(mode==='outside')browser.outside=true}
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
