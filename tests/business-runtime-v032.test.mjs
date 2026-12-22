import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,cpSync,rmSync,readFileSync,writeFileSync,realpathSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {createV032Assets,requestFor,systemId,businessId} from '../fixtures/v032/pilot-assets.mjs';
import {loadAssets,compileAssets} from '../scripts/business-runtime-assets.mjs';
import {runBusiness,logoutBusiness} from '../scripts/business-runtime.mjs';
import {nativeTransport} from '../scripts/business-runtime-native.mjs';
function setup(t,config={}){
 const base=realpathSync(mkdtempSync(join(tmpdir(),'ba-v032-')));t.after(()=>rmSync(base,{recursive:true,force:true}));
 mkdirSync(join(base,'business-assets'));cpSync(fileURLToPath(new URL('../business-assets/templates/',import.meta.url)),join(base,'business-assets','templates'),{recursive:true});
 const paths=createV032Assets(base,config);
 const load=()=>compileAssets(loadAssets(base,systemId,businessId));
 const patch=(dir,name,fn)=>{const p=join(dir,name),o=JSON.parse(readFileSync(p,'utf8'));fn(o);writeFileSync(p,JSON.stringify(o))};
 return {base,paths,load,patch}
}
function fake(mode='ok'){
 let phase='new',url='https://test.invalid/login',seq=0,refs={},requested=false,open=false,expanded=false,scopeCount=0,options=false,childReady=false,focused=null,selected='',searchPending=0,optionPending=0,linkPending=0,clock=0,closed=false,loginError=false;
 const calls=[],clicks=[],values={};
 const form=()=>{phase='form';url='https://test.invalid/form'};
 const entries=()=>phase==='login'?[['username','textbox','用户名'],['password','textbox','密码'],['captcha','textbox','验证码'],['request','button',requested?'重发 (59)':'获取验证码'],['login','button','登录'],...(loginError?[['error','alert','登录失败']]:[])]:
 phase==='home'?[['home','heading','测试系统首页'],['search','textbox','业务搜索'],['expand','button','业务菜单'],['plain','generic','测试业务'],...(expanded?[['menu','button','测试业务']]:[]),...(values.results?[['result','heading','测试业务']]:[]),...(values.results&&mode==='ambiguous-result'?[['result2','heading','测试业务']]:[])]:
 phase==='form'?[['form','heading','业务准备页'],['name','textbox','名称'],['category','combobox','类别'],['categoryValue','button','已选类别'],['outside','option','机构甲'],...(open?[['scope','listbox','选项'],['categorySearch','textbox','筛选类别'],...optionEntries()]:[]),...(childReady?[['child','combobox','子类别'],['ready','heading','子类别已加载']]:[]),['logout','button','退出登录'],...(mode==='expired-marker'&&open?[['expired','alert','会话已过期']]:[])]:[];
 function optionEntries(){if(!options||mode==='missing-option')return [];const label=values.categorySearch||'机构甲';return [['option','option',label],...(mode==='ambiguous-option'?[['option2','option',label]]:[])]}
 function exec(c){
  calls.push(c);const [op,a,b]=c;
  if(op==='open'){phase='login';return {}}
  if(op==='close'){closed=true;return {}}
  if(op==='get'&&a==='url')return {url};
  if(op==='get'&&a==='count')return {count:scopeCount};
  if(op==='is'&&a==='visible'&&b==='#dynamic-options')return {visible:open};
  if(op==='snapshot'){
   const es=a==='-s'?optionEntries():entries();seq+=100;
   // Real CLI 0.45 keeps refs outside scope in its dictionary. They must not be candidates.
   const global=a==='-s'?[['outside','option','机构甲'],...es]:es;
   refs=Object.fromEntries(global.map(([key,role,name],i)=>['e'+(seq+i),{key,role,name}]));
   const snapshot=Object.entries(refs).filter(([,r])=>a!=='-s'||r.key!=='outside').map(([k,r])=>'- '+r.role+' '+JSON.stringify(r.name)+(mode==='login-alert-no-ref'&&r.key==='error'?'':mode==='combined-ref'&&r.key==='option'?' [level=2, ref='+k+']':' [ref='+k+']')).join('\n');
   if(mode==='login-alert-no-ref')for(const [k,r] of Object.entries(refs))if(r.key==='error')delete refs[k];
   return {snapshot,refs:Object.fromEntries(Object.entries(refs).map(([k,{role,name}])=>[k,{role,name}]))}
  }
  if(op==='press'){assert.equal(a,'Enter');assert.equal(focused,'search');if(mode!=='missing-result')searchPending=2;return {}}
  const k=refs[(op==='get'||op==='is'?b:a)?.slice(1)]?.key;assert.ok(k,'fresh reference required');
  if(op==='focus'){focused=k;return {}}
  if(op==='is'&&a==='visible')return {visible:true};
  if(op==='is'&&a==='enabled')return {enabled:k==='request'?!requested:true};
  if(op==='get'&&a==='text'){assert.notEqual(k,'identity');return {text:k==='categoryValue'?selected:values[k]}}
  if(op==='get'&&a==='value')return {value:k==='search'&&mode==='search-rewritten'?'rewritten':values[k]};
  if(op==='fill'||op==='select'){values[k]=b;if(k==='categorySearch'){options=false;optionPending=2}return {}}
  if(op==='click'){
   clicks.push(k);
   if(k==='request')requested=true;
   if(k==='login'){assert.ok(requested&&values.captcha);if(['login-fail','login-alert-no-ref'].includes(mode))loginError=true;else{phase='home';url='https://test.invalid/home'}}
   if(k==='expand')expanded=true;
   if(['result','menu','plain'].includes(k)){if(mode==='jump-login'){phase='login';url='https://test.invalid/login'}else if(mode!=='navigation-fail')form()}
   if(k==='category'){open=true;scopeCount=mode==='ambiguous-scope'?2:1;optionPending=2;}
   if(k==='option'){selected=mode==='wrong-selection'?'WRONG':values.categorySearch||'机构甲';if(mode!=='not-closed'){open=false;scopeCount=0;linkPending=2}}
   if(k==='logout'){phase='login';url='https://test.invalid/login';requested=false}
   return {}
  }
  throw Error('unexpected '+op)
 }
 const run=(_exe,args,opts)=>{
  assert.equal(opts.shell,false);const c=args.slice(7);if(c[0]==='--headed')c.shift();if(c[0]==='--ignore-https-errors')c.shift();
  const result=c[0]==='batch'?JSON.parse(opts.input).map(command=>({command,success:true,result:exec(command)})):{success:true,data:exec(c)};
  return {status:0,stdout:JSON.stringify(result),stderr:''}
 };
 const optionsFor={createTransport:o=>nativeTransport({...o,discover:()=>({approval:{path:'fake-agent-browser'}}),run}),clock:()=>clock,pause:async ms=>{clock+=ms;if(searchPending&&--searchPending===0)values.results=true;if(optionPending&&--optionPending===0)options=true;if(linkPending&&--linkPending===0)childReady=true}};
 return {optionsFor,calls,clicks,values,get closed(){return closed}}
}
async function execute(t,mode='ok',config={},category='org-7'){
 const x=setup(t,config),c=x.load(),f=fake(mode),r=await runBusiness(c,requestFor(c,category),f.optionsFor);return {x,c,f,r}
}
test('R35 no identity required; explicit logout works without expectedIdentity',async t=>{
 const {c,f,r}=await execute(t);assert.equal(r.status,'FORM_READY',JSON.stringify(r.failedStep));assert.equal(r.login,'VERIFIED');assert.equal(r.identityVerification,'NOT_REQUIRED');assert.equal(r.metrics.identityChecks,0);assert.equal(r.modelCallsFromProgram,0);
 const out=await logoutBusiness(c,{environment:'test',address:'https://test.invalid/login',session:r.session,confirmDigest:c.digest},f.optionsFor);assert.equal(out.status,'LOGGED_OUT',JSON.stringify(out));assert.equal(out.metrics.identityChecks,0);
});
test('R35 old identity-only unresolved note is nonblocking without deleting it',t=>{
 const x=setup(t);x.patch(x.paths.sys,'login-plan.json',v=>{v.unverified=['identity'];v.identity={target:'obsoleteIdentity',expected:'identity-match'}});
 const c=x.load();assert.deepEqual(c.docs['login-plan.json'].unverified,['identity']);
 x.patch(x.paths.sys,'login-plan.json',v=>v.unverified.push('login page'));assert.throws(x.load,{message:'CONFIG_INCOMPLETE'});
});
test('R35 deferred notes stay in assets but required unknowns still block',t=>{
 const x=setup(t);const c=x.load();assert.equal(c.docs['business-plan.json'].deferred.length,1);
 x.patch(x.paths.biz,'business-plan.json',v=>v.unverified=['required field readback']);assert.throws(x.load,{message:'CONFIG_INCOMPLETE'});
});
for(const [mode,code] of [['login-fail','LOGIN_FAILED'],['login-alert-no-ref','LOGIN_FAILED'],['jump-login','LOGIN_EXPIRED'],['expired-marker','LOGIN_EXPIRED']]){
 test('R35 stop on '+mode,async t=>{const {r,f}=await execute(t,mode);assert.equal(r.status,'STOPPED');assert.equal(r.failedStep.code,code,JSON.stringify(r.failedStep));assert.equal(r.metrics.identityChecks,0);assert.ok(f.closed)})
}
test('R36 search keyword, focus+Enter, asynchronous heading and target page',async t=>{
 const {r,f}=await execute(t);assert.equal(r.status,'FORM_READY',JSON.stringify(r.failedStep));assert.equal(f.values.search,'测试业务');assert.ok(f.clicks.includes('result'));assert.equal(r.navigation,'VERIFIED');assert.equal(r.modelCallsFromProgram,0);
 const i=f.calls.findIndex(c=>c[0]==='press');assert.equal(f.calls[i-1][0],'focus');assert.equal(f.calls[i][1],'Enter');
});
for(const menu of ['multi','plain']){
 test('R36 '+menu+' menu navigation',async t=>{const {r,f}=await execute(t,'ok',{menu});assert.equal(r.status,'FORM_READY',JSON.stringify(r.failedStep));assert.ok(f.clicks.includes(menu==='multi'?'menu':'plain'));if(menu==='multi')assert.ok(f.clicks.includes('expand'))})
}
for(const [mode,code] of [['missing-result','STATE_TIMEOUT'],['ambiguous-result','LOCATOR_AMBIGUOUS'],['search-rewritten','NAV_SEARCH_VALUE_MISMATCH'],['navigation-fail','PAGE_FEATURE_MISMATCH']]){
 test('R36 navigation stops '+mode,async t=>{const {r,f}=await execute(t,mode);assert.equal(r.status,'STOPPED');assert.equal(r.failedStep.code,code,JSON.stringify(r.failedStep));assert.ok(!f.clicks.includes('category'));if(mode==='search-rewritten')assert.ok(!f.calls.some(c=>c[0]==='press'))})
}
test('R36 rejects Enter without verified preceding search stage',t=>{
 const x=setup(t);x.patch(x.paths.biz,'business-plan.json',v=>{v.stages[1].dependsOn=[]});assert.throws(x.load,{message:'CONFIG_INCOMPLETE'});
});
test('R36 rejects arbitrary keys and navigation keywords as business parameters',t=>{
 const x=setup(t);x.patch(x.paths.biz,'business-plan.json',v=>{v.stages[1].actions[0].key='Escape'});assert.throws(x.load,{message:'INVALID_DRAFT'});
});
test('R37 dynamic search, mapped label, scoped exact option, delayed linkage and final reads',async t=>{
 const {r,f}=await execute(t);assert.equal(r.status,'FORM_READY',JSON.stringify(r.failedStep));assert.equal(f.values.categorySearch,'机构甲');assert.ok(f.calls.some(c=>c[0]==='snapshot'&&c[1]==='-s'));assert.ok(f.clicks.includes('option'));assert.ok(!f.clicks.includes('outside'));assert.equal(r.fields.filter(x=>x.final&&x.result==='VERIFIED').length,3);assert.equal(r.modelCallsFromProgram,0);
 console.log('V032_SIMULATED_METRICS '+JSON.stringify(r.metrics));
});
test('R37 unenumerated dynamic value is searchable without mapping',async t=>{
 const {r,f}=await execute(t,'ok',{mapping:false},'未枚举机构');assert.equal(r.status,'FORM_READY',JSON.stringify(r.failedStep));assert.equal(f.values.categorySearch,'未枚举机构');
});
test('R37 nonsearchable asynchronous dynamic list',async t=>{
 const {r,f}=await execute(t,'ok',{search:false});assert.equal(r.status,'FORM_READY',JSON.stringify(r.failedStep));assert.equal(f.values.categorySearch,undefined);
});
for(const [mode,code] of [['missing-option','DROPDOWN_OPTION_NOT_FOUND'],['ambiguous-option','DROPDOWN_OPTION_AMBIGUOUS'],['ambiguous-scope','DROPDOWN_SCOPE_AMBIGUOUS'],['not-closed','DROPDOWN_NOT_CLOSED'],['wrong-selection','READBACK_MISMATCH']]){
 test('R37 stops '+mode,async t=>{const {r,f}=await execute(t,mode);assert.equal(r.status,'STOPPED');assert.equal(r.failedStep.code,code,JSON.stringify(r.failedStep));assert.ok(f.closed);assert.ok(!f.calls.some(c=>c[0]==='fill'&&c[2]==='SYNTHETIC-A'))})
}
test('R37 invalid scope / missing immediate readback fail precheck',t=>{
 const x=setup(t);x.patch(x.paths.biz,'business-plan.json',v=>{v.stages.find(s=>s.id==='category').actions[0].dynamic.scope='#a,#b'});assert.throws(x.load,{message:'CONFIG_INCOMPLETE'});
 x.patch(x.paths.biz,'business-plan.json',v=>{const s=v.stages.find(s=>s.id==='category');s.actions[0].dynamic.scope='#dynamic-options';s.reads=[]});assert.throws(x.load,{message:'CONFIG_INCOMPLETE'});
});

test('R37 scoped snapshot excludes retained global refs even while target options load',async t=>{
 const {r,f}=await execute(t,'missing-option');assert.equal(r.failedStep.code,'DROPDOWN_OPTION_NOT_FOUND');assert.ok(!f.clicks.includes('outside'));assert.ok(!f.clicks.includes('option'));
});

test('R37 combined structural ref attributes remain scoped',async t=>{
 const {r,f}=await execute(t,'combined-ref');assert.equal(r.status,'FORM_READY',JSON.stringify(r.failedStep));assert.ok(!f.clicks.includes('outside'));
});
