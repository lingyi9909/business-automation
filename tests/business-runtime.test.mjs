import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,cpSync,rmSync,readFileSync,writeFileSync,realpathSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createPilotAssets,systemId,businessId} from '../fixtures/v030/pilot-assets.mjs';
import {compileAssets,loadAssets,listAssets} from '../scripts/business-runtime-assets.mjs';
import {runBusiness,logoutBusiness} from '../scripts/business-runtime.mjs';
import {nativeTransport} from '../scripts/business-runtime-native.mjs';
function setup(t){
 const base=realpathSync(mkdtempSync(join(tmpdir(),'ba-v030-')));t.after(()=>rmSync(base,{recursive:true,force:true}));
 mkdirSync(join(base,'business-assets'));cpSync(fileURLToPath(new URL('../business-assets/templates/',import.meta.url)),join(base,'business-assets','templates'),{recursive:true});
 const paths=createPilotAssets(base);
 const load=()=>compileAssets(loadAssets(base,systemId,businessId));const compiled=load();
 const request={environment:'test',address:'https://test.invalid/login',credentials:{username:'test-user',password:'SECRET-PW',captcha:'FIXED-CODE',expectedIdentity:'test-identity'},confirmDigest:compiled.digest,businessData:{name:'SYNTHETIC-A',amount:123,category:'A',child:'A1',enabled:false,radio:true,date:'2026-12-11',time:'09:30'}};
 const patch=(dir,name,fn)=>{const p=join(dir,name),v=JSON.parse(readFileSync(p,'utf8'));fn(v);writeFileSync(p,JSON.stringify(v))};
 return {base,paths,compiled,request,load,patch}
}
function fake(mode='ok',protocol='result'){
 let phase='new',generation=0,refs={},url='https://test.invalid/login',requested=false,childReady=false,dialog=false,closed=false,identity='test-identity',confirmLogout=false,optionsOpen=false;
 const values={},calls=[],argvs=[];
 function entries(){
  if(phase==='login')return [['username','textbox','用户名'],['password','textbox','密码'],['captcha','textbox','验证码'],['request','button','获取验证码'],['login','button','登录'],...(mode==='request-failed'&&requested?[['error','alert','验证码请求失败']]:[])];
  if(phase==='home')return [['home','heading','测试系统首页'],['identity','status','当前身份'],['menu','menuitem','测试业务']];
  if(phase==='form')return [['form','heading','业务准备页'],['identity','status','当前身份'],['name','textbox','名称'],['amount','spinbutton','金额'],['category','combobox','类别'],...(optionsOpen?[['optA','option','选项A'],['optB','option','选项B']]:[]),...(childReady?[['child','combobox','子类别'],['childReady','status','子类别已加载']]:[]),['enabled','checkbox','启用'],['radio','radio','标准模式'],['date','textbox','业务日期'],['time','textbox','业务时间'],['dialog','button','打开说明'],...(dialog?[['dialogReady','heading','说明弹窗'],['closeDialog','button','关闭说明']]:[]),['logout','button','退出登录'],...(confirmLogout?[['confirm','button','确认退出']]:[]),...(mode==='duplicate'?[['name2','textbox','名称']]:[])];
  return [];
 }
 function exec(c){
  const [op,a,b]=c;calls.push(c);
  if(op==='open'){phase='login';return {}}
  if(op==='close'){closed=true;return {}}
  if(op==='get'&&a==='url')return {url};
  if(op==='snapshot'){
   generation+=40;refs=Object.fromEntries(entries().map(([key,role,name],i)=>['e'+(generation+i),{key,role,name}]));
   return {snapshot:'private raw snapshot',refs:Object.fromEntries(Object.entries(refs).map(([k,{role,name}])=>[k,{role,name}]))}
  }
  const k=refs[(op==='get'||op==='is'?b:a)?.slice(1)]?.key;
  assert.ok(k,'stale ref');
  if(op==='is'&&a==='enabled')return {enabled:k==='request'?!requested:true};
  if(op==='is'&&a==='visible')return {visible:true};
  if(op==='get'&&a==='text')return {text:k==='identity'?identity:k==='request'?(requested?'重发 (59)':'获取验证码'):values[k]};
  if(op==='get'&&a==='value')return {value:mode==='mismatch'&&k==='name'?'unexpected':values[k]};
  if(op==='is'&&a==='checked')return {checked:values[k]===true};
  if(op==='fill'||op==='select'){values[k]=b;if(k==='category')childReady=mode!=='no-child';return {}}
  if(op==='check'||op==='uncheck'){values[k]=op==='check';return {}}
  if(op==='click'){
   if(k==='request'){assert.equal(values.username,'test-user');assert.equal(values.password,'SECRET-PW');if(mode!=='not-ready')requested=true}
   if(k==='login'){assert.equal(requested,true);assert.equal(values.captcha,'FIXED-CODE');phase='home';url='https://test.invalid/home';if(mode==='identity')identity='other'}
   if(k==='menu'){phase='form';url=mode==='outside'?'https://outside.invalid/form':'https://test.invalid/form';if(mode==='changed-identity')identity='other'}
   if(k==='category')optionsOpen=true;
   if(k==='optA'||k==='optB'){values.category=k==='optA'?'A':'B';optionsOpen=false;childReady=true}
   if(k==='dialog')dialog=true;
   if(k==='closeDialog'){dialog=false;if(mode==='late-overwrite')values.name='unexpected'}
   if(k==='logout')confirmLogout=true;
   if(k==='confirm'){phase='login';url='https://test.invalid/login';confirmLogout=false}
   return {}
  }
  throw Error('unexpected '+op)
 }
 const run=(exe,args,opts)=>{
  assert.equal(exe,'fake-agent-browser');assert.equal(opts.shell,false);argvs.push(args);
  assert.ok(!args.includes('SECRET-PW')&&!args.includes('FIXED-CODE')&&!args.includes('test-user'));
  const cmd=args.slice(7);if(cmd[0]==='--headed')cmd.shift();
  const body=cmd[0]==='batch'?JSON.parse(opts.input).map(command=>({command,success:true,[protocol]:exec(command)})):{success:true,data:exec(cmd)};
  if(mode==='batch-incomplete'&&cmd[0]==='batch'&&JSON.parse(opts.input).some(c=>c[0]==='fill'))body.pop();
  return {status:0,stdout:JSON.stringify(body),stderr:''}
 };
 let clock=0;const options={createTransport:o=>nativeTransport({...o,discover:()=>({approval:{path:'fake-agent-browser'}}),run}),clock:()=>clock,pause:async ms=>{clock+=ms}};
 return {options,calls,argvs,values,get closed(){return closed}}
}
test('V030 local assets are listed, loaded and compiled without local credentials',t=>{
 const x=setup(t);assert.equal(listAssets(x.base)[0].businessId,businessId);assert.equal(x.compiled.fields.size,8);assert.equal(x.compiled.stages.length,6);assert.ok(x.compiled.logout);assert.equal(x.compiled.docs['manifest.json'].executionAuthorized,false)
});
test('V030 DRAFT with unresolved required knowledge is refused before browser',t=>{
 const x=setup(t);x.patch(x.paths.sys,'login-plan.json',v=>v.captchaReady=null);assert.throws(x.load,{message:'CONFIG_INCOMPLETE'})
});
test('V030 unverified happy path refused',t=>{
 const x=setup(t);x.patch(x.paths.biz,'test-cases.json',v=>v.cases[0].verified=false);assert.throws(x.load,{message:'CONFIG_INCOMPLETE'})
});
test('V030 forbidden click and dynamic ref are rejected',t=>{
 const x=setup(t);x.patch(x.paths.biz,'business-plan.json',v=>v.pages[0].locators.menu.name='提交');assert.throws(x.load,{message:'PERSISTENT_ACTION_DENIED'});x.patch(x.paths.biz,'business-plan.json',v=>v.pages[0].locators.menu.name='@e12');assert.throws(x.load,{message:'CONFIG_INCOMPLETE'})
});
test('V030 missing final field readback rejected before browser',t=>{
 const x=setup(t);x.patch(x.paths.biz,'business-plan.json',v=>v.stages.at(-1).reads.pop());assert.throws(x.load,{message:'CONFIG_INCOMPLETE'})
});
test('V030 stale confirmation digest and bad inputs have zero CLI calls',async t=>{
 const x=setup(t);for(const req of [{...x.request,confirmDigest:'stale'},{...x.request,businessData:{...x.request.businessData,date:'2026-02-31'}},{...x.request,businessData:{...x.request.businessData,amount:'123'}},{...x.request,businessData:{...x.request.businessData,name:undefined}},{...x.request,businessData:{...x.request.businessData,radio:false}}]){
  const f=fake();const r=await runBusiness(x.compiled,req,f.options);assert.equal(r.status,'STOPPED');assert.equal(r.metrics.cliCalls,0);assert.equal(f.calls.length,0)
 }
});
test('V030 real protocol shaped simulation reaches FORM_READY, then explicit logout',async t=>{
 const x=setup(t),f=fake();const r=await runBusiness(x.compiled,x.request,f.options);assert.equal(r.status,'FORM_READY',JSON.stringify(r.failedStep));assert.equal(r.login,'VERIFIED');assert.equal(r.navigation,'VERIFIED');assert.equal(r.completedStages.length,6);assert.equal(r.modelCallsFromProgram,0);assert.equal(r.submissionAuthorized,false);assert.ok(r.metrics.batches>0&&r.metrics.readbacks>=16);assert.ok(r.metrics.cliCalls<r.metrics.browserCommands);assert.equal(f.closed,false);assert.equal(f.values.enabled,false);assert.equal(f.values.radio,true);assert.equal(f.values.date,'2026-12-11');
 assert.ok(!JSON.stringify(r).includes('SECRET-PW')&&!JSON.stringify(r).includes('FIXED-CODE')&&!JSON.stringify(r).includes('SYNTHETIC-A'));
 const out=await logoutBusiness(x.compiled,{environment:'test',address:x.request.address,expectedIdentity:'test-identity',confirmDigest:x.compiled.digest,session:r.session},f.options);assert.equal(out.status,'LOGGED_OUT',JSON.stringify(out));assert.ok(f.closed)
});
test('V030 native batch data-compatible protocol also works',async t=>{const x=setup(t),f=fake('ok','data');assert.equal((await runBusiness(x.compiled,x.request,f.options)).status,'FORM_READY')});
for(const [mode,expected] of [['request-failed','CAPTCHA_REQUEST_FAILED'],['not-ready','STATE_TIMEOUT'],['identity','IDENTITY_MISMATCH'],['changed-identity','IDENTITY_MISMATCH'],['outside','PAGE_SCOPE_MISMATCH'],['duplicate','LOCATOR_AMBIGUOUS'],['mismatch','READBACK_MISMATCH'],['late-overwrite','READBACK_MISMATCH'],['no-child','STATE_TIMEOUT'],['batch-incomplete','BATCH_RESULT_INCOMPLETE']]){
 test('V030 fail closed '+mode,async t=>{const x=setup(t),f=fake(mode);const r=await runBusiness(x.compiled,x.request,f.options);assert.equal(r.status,'STOPPED');assert.equal(r.failedStep.code,expected,JSON.stringify(r.failedStep));assert.equal(r.submissionAuthorized,false);assert.equal(r.cleanup,'CLOSED');assert.ok(f.closed);if(['request-failed','not-ready'].includes(mode))assert.equal(f.values.captcha,undefined)})
}

test('V030 verified custom option mapping and text readback',async t=>{
 const x=setup(t);x.patch(x.paths.biz,'business-plan.json',v=>{
  const p=v.pages.find(p=>p.id==='form');p.locators.optA={role:'option',name:'选项A'};p.locators.optB={role:'option',name:'选项B'};
  const parent=v.stages.find(s=>s.id==='parent');const open={id:'open-category',page:'form',dependsOn:['navigate'],mode:'single',actions:[{kind:'click',target:'category'}],waitState:{target:'optA',expected:'present',timeoutMs:3000},reads:[]};
  v.stages.splice(1,0,open);parent.dependsOn=['open-category'];parent.actions=[{kind:'choose',parameter:'category',choices:[{option:'A',target:'optA'},{option:'B',target:'optB'}]}];parent.reads=[{target:'category',parameter:'category',method:'text'}];
  v.stages.at(-1).reads.find(r=>r.parameter==='category').method='text';
 });
 const compiled=x.load(),f=fake();const r=await runBusiness(compiled,{...x.request,confirmDigest:compiled.digest},f.options);assert.equal(r.status,'FORM_READY',JSON.stringify(r.failedStep));assert.equal(f.values.category,'A');
});

test('V030 verified dynamic text condition supports countdown without fixed success words',async t=>{
 const x=setup(t);x.patch(x.paths.sys,'login-plan.json',v=>{v.captchaReady={target:'captchaRequest',expected:'text-match',pattern:'^重发 \\([0-9]+\\)$',timeoutMs:3000}});
 const compiled=x.load(),f=fake();const r=await runBusiness(compiled,{...x.request,confirmDigest:compiled.digest},f.options);assert.equal(r.status,'FORM_READY',JSON.stringify(r.failedStep));
});
test('V030 configuration digest changes on knowledge or plan edit',t=>{
 const x=setup(t),p=join(x.paths.sys,'LOGIN.md');writeFileSync(p,readFileSync(p,'utf8')+'\n额外脱敏说明。\n');assert.notEqual(x.load().digest,x.compiled.digest);
});

test('V030 actual CLI list, inspect and invalid stdin stop without credential files',t=>{
 const x=setup(t);const project=fileURLToPath(new URL('../',import.meta.url));
 for(const n of ['scripts','dist','package.json'])cpSync(join(project,n),join(x.base,n),{recursive:true});
 const command=(args,input)=>spawnSync(process.execPath,[join(x.base,'scripts','business-run.mjs'),...args],{cwd:x.base,encoding:'utf8',input,timeout:10000});
 let r=command(['list']);assert.equal(r.status,0);assert.equal(JSON.parse(r.stdout).assets[0].businessId,businessId);
 r=command(['inspect',systemId,businessId]);assert.equal(r.status,0,r.stderr);const inspected=JSON.parse(r.stdout);assert.equal(inspected.status,'READY_FOR_USER_CONFIRMATION');assert.equal(inspected.digest,x.compiled.digest);assert.equal(inspected.submissionAuthorized,false);
 r=command(['run',systemId,businessId],JSON.stringify({...x.request,confirmDigest:'old'}));assert.equal(r.status,1);assert.equal(JSON.parse(r.stdout).failedStep.code,'CONFIRMATION_REQUIRED');assert.equal(JSON.parse(r.stdout).metrics.cliCalls,0);assert.ok(!r.stdout.includes('SECRET-PW'));
 r=command(['run',systemId,businessId],'{bad');assert.equal(r.status,1);assert.equal(JSON.parse(r.stderr).error,'INPUT_JSON_INVALID');
 if(process.platform!=='win32'){r=command(['run',systemId,businessId],JSON.stringify(x.request));assert.equal(r.status,1);assert.equal(JSON.parse(r.stdout).failedStep.code,'WINDOWS_REQUIRED')}
});
