// Protocol-level fixtures for V0.3.7-lite lifecycle tests.
// Not real browser exploration: a deterministic native-CLI protocol stand-in that
// drives the production compiler and deterministic runner end to end.
import {nativeTransport} from '../scripts/business-runtime-native.mjs';
const V={gaps:[]};
const ref=(kind,id)=>({kind,id});
const role=(role,name)=>({role,name});
const asset=(system,kind,id,data)=>({schemaVersion:2,kind,systemId:system,id,revision:1,verification:structuredClone(V),data});
export function minimalAssets(system='lite-demo'){
 const assets=[
  asset(system,'page','login',{pageRef:'login',viewKind:'page',scopeMode:'root',scope:'.login-page',
   features:[role('heading','Login')],
   locators:{heading:role('heading','Login'),username:role('textbox','Username'),password:role('textbox','Password'),captcha:role('textbox','Captcha'),
    request:role('button','Get captcha'),login:role('button','Login'),ready:role('status','Captcha ready'),failure:role('alert','Login failed')}}),
  asset(system,'page','home',{pageRef:'home',viewKind:'page',scopeMode:'root',scope:'.home-page',
   features:[role('heading','Home')],locators:{heading:role('heading','Home'),menu:role('button','Open form'),logout:role('button','Logout')}}),
  asset(system,'page','form',{pageRef:'form',viewKind:'page',scopeMode:'root',scope:'.form-page',
   features:[role('heading','Prepare form')],locators:{heading:role('heading','Prepare form'),name:role('textbox','Name'),note:role('textbox','Note')}}),
  asset(system,'auth','default',{
   login:{page:ref('page','login'),mode:'request-captcha',
    controls:{username:'username',password:'password',captcha:'captcha',captchaRequest:'request',login:'login'},
    captchaReady:{target:'ready',expected:'visible',timeoutMs:7000},
    success:{page:ref('page','home'),marker:{target:'heading',expected:'authenticated',timeoutMs:7000}},
    failure:{page:ref('page','login'),marker:{target:'failure',expected:'failed',timeoutMs:7000}}},
   logout:{page:ref('page','home'),control:'logout',
    success:{page:ref('page','login'),marker:{target:'heading',expected:'logged-out',timeoutMs:7000}},verification:structuredClone(V)}}),
  asset(system,'navigation','to-form',{entry:ref('page','home'),exit:ref('page','form'),
   steps:[{id:'open',from:ref('page','home'),to:ref('page','form'),kind:'navigate',target:'menu',timeoutMs:15000,
    wait:{target:'heading',expected:'visible',timeoutMs:7000}}]}),
  asset(system,'component','text',{family:'input',operation:'fill',fieldTypes:['string'],slots:['control'],targetSlot:'control',
   readback:{method:'value',targetSlot:'control',compare:'exact'}}),
 ];
 for(const [id,field] of [['form-a','name'],['form-b','note']]){
  const b=asset(system,'business',id,{
   auth:ref('auth','default'),navigation:[ref('navigation','to-form')],preparePage:ref('page','form'),
   fields:[{id:field,type:'string',mode:'write',required:true,component:ref('component','text'),
    slots:{control:role('textbox',field==='name'?'Name':'Note')},dependsOn:[],verification:structuredClone(V)}],
   happyPath:{expected:'OBSERVED_PREPARE_ONLY',verification:structuredClone(V)},
   stages:[{id:field,kind:'field',page:ref('page','form'),field,dependsOn:[],timeoutMs:15000},
    {id:'verify',kind:'final-readback',page:ref('page','form'),fields:[field],dependsOn:[field],timeoutMs:15000}]});
  assets.push(b);
 }
 return assets;
}
export function requestFor(address='http://127.0.0.1:48765/?mode=request-captcha',field='name',value='Alpha-1'){
 return {environment:'test',address,credentials:{username:'demo-user',password:'demo-pass',captcha:'1234'},businessData:{[field]:value}};
}
// A deterministic native-CLI protocol stand-in. Drives all real command validation
// inside nativeTransport and the production runner, including final readbacks.
// Playwright Locator-compatible protocol stand-in for V0.3.8-playwright lifecycle tests.
// Drives the production compiler, Playwright deterministic runner and result validator
// without a real browser; NOT real intranet acceptance evidence.
export function fakeBrowser({fault=null,fields=['name','note']}={}){
 let phase='login',url='http://127.0.0.1:48765/?mode=request-captcha',requested=false,loginAttempted=false;
 const values={username:'',password:'',captcha:'',name:'',note:''},calls=[];
 const scope={login:'.login-page',home:'.home-page',form:'.form-page'};
 const entries=()=>{
  if(phase==='login')return [
   ['heading','heading','Login',scope.login],['username','textbox','Username',scope.login],['password','textbox','Password',scope.login],
   ['captcha','textbox','Captcha',scope.login],['request','button',requested?'Captcha ready':'Get captcha',scope.login],
   ['login','button','Login',scope.login],...(requested?[['ready','status','Captcha ready',scope.login]]:[]),
   ...(fault==='login-fail'&&loginAttempted?[['failure','alert','Login failed',scope.login]]:[])];
  if(phase==='home')return [['heading','heading','Home',scope.home],['menu','button','Open form',scope.home],['logout','button','Logout',scope.home]];
  if(phase==='form')return [['heading','heading','Prepare form',scope.form],...fields.map(f=>[f,'textbox',f[0].toUpperCase()+f.slice(1),scope.form])];
  return [];
 };
 const matchName=(actual,expected,exact)=>{
  if(expected===undefined)return true;
  if(expected instanceof RegExp)return expected.test(actual);
  return exact?actual===expected:actual.includes(String(expected));
 };
 const select=q=>{
  let list=entries().map(([key,role,name,sc])=>({key,role,name,scope:sc,value:values[key]??''}));
  for(const step of q){
   if(step.kind==='scope')list=list.filter(e=>e.scope===step.value||e.scope.startsWith(step.value+' '));
   else if(step.kind==='role')list=list.filter(e=>e.role===step.role&&matchName(e.name,step.name,step.exact));
   else if(step.kind==='text')list=list.filter(e=>matchName(e.name,step.name,step.exact));
   else if(step.kind==='label')list=list.filter(e=>matchName(e.name,step.name,step.exact));
   else if(step.kind==='testid')list=list.filter(e=>e.key===step.value);
   else if(step.kind==='placeholder')list=list.filter(e=>matchName(e.name,step.name,step.exact));
   else if(step.kind==='first')list=list.slice(0,1);
   else if(step.kind==='nth')list=step.index<list.length?[list[step.index]]:[];
   else if(step.kind==='or')list=[...new Map([...select(step.a),...select(step.b)].map(e=>[e.key,e])).values()];
  }
  // 容器选择器对应 DOM 中唯一的页面容器，而非容器内控件计数。
  if(q.length===1&&q[0].kind==='scope')return [...new Map(list.map(e=>[e.scope,e])).values()];
  return list;
 };
 const one=q=>{const hit=select(q);return hit.length===1?hit[0]:null};
 const act=e=>{
  if(!e)throw Error('strict mode violation: target not found');
  calls.push(['click',e.key]);
  if(e.key==='request')requested=true;
  if(e.key==='login'){loginAttempted=true;if(!requested||!values.captcha||fault==='login-fail')return;phase='home';url='http://127.0.0.1:48765/home'}
  if(e.key==='menu'){if(fault==='navigation-fail')throw Error('ACTION_TIMEOUT');phase='form';url='http://127.0.0.1:48765/form'}
  if(e.key==='logout'){phase='login';url='http://127.0.0.1:48765/?mode=request-captcha';requested=false}
 };
 const makeLoc=q=>{
  const ext=extra=>makeLoc([...q,...extra]);
  return {
   q,
   locator:s=>ext([{kind:'scope',value:s}]),
   getByRole:(role,opt={})=>ext([{kind:'role',role,name:opt.name,exact:opt.exact}]),
   getByText:(name,opt={})=>ext([{kind:'text',name,exact:opt.exact}]),
   getByLabel:(name,opt={})=>ext([{kind:'label',name,exact:opt.exact}]),
   getByTestId:v=>ext([{kind:'testid',value:v}]),
   getByPlaceholder:(name,opt={})=>ext([{kind:'placeholder',name,exact:opt.exact}]),
   or:other=>makeLoc([{kind:'or',a:q,b:other.q}]),
   first:()=>ext([{kind:'first'}]),
   nth:n=>ext([{kind:'nth',index:n}]),
   async count(){return select(q).length},
   async isVisible(){return !!one(q)},
   async isChecked(){return false},
   async isEnabled(){return !!one(q)},
   async textContent(){return one(q)?.name??null},
   async innerText(){return entries().map(e=>e.name).join('\n')},
   async inputValue(){return one(q)?.value??''},
   async getAttribute(){return null},
   async fill(v){const e=one(q);if(!e)throw Error('locator.fill: Timeout exceeded.\nCall log:\n  - waiting for locator\n    - resolved to 0 elements');calls.push(['fill',e.key,v]);values[e.key]=String(v)},
   async click(){act(one(q))},
   async press(){},
   async hover(){},
   async scrollIntoViewIfNeeded(){},
   async evaluateAll(fn){return select(q).map(e=>fn(e))},
   async waitFor(opt={}){
    const present=!!one(q),state=opt.state??'visible';
    const ok=state==='visible'||state==='attached'?present:!present;
    if(!ok)throw Error('Timeout '+opt.timeout+'ms exceeded');
   }
  };
 };
 const page={
  locator:s=>makeLoc([{kind:'scope',value:s}]),
  getByRole:(role,opt={})=>makeLoc([{kind:'role',role,name:opt.name,exact:opt.exact}]),
  async goto(u){calls.push(['open',u]);url=u;phase='login';return {}},
  url:()=>url,
  isClosed:()=>false
 };
 return {options:{createBrowser:async()=>({newContext:async()=>({newPage:async()=>page}),close:async()=>{calls.push(['close'])}}),pause:async()=>{}},calls,values};
}
