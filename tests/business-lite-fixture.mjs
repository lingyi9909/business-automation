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
export function fakeBrowser({fault=null,fields=['name','note']}={}){
 let phase='login',url='http://127.0.0.1:48765/?mode=request-captcha',requested=false,loginAttempted=false,seq=0,refs={};
 const values={username:'',password:'',captcha:'',name:'',note:''},calls=[];
 const entries=()=>{
  if(phase==='login')return [['heading','heading','Login'],['username','textbox','Username'],['password','textbox','Password'],['captcha','textbox','Captcha'],
   ['request','button',requested?'Captcha ready':'Get captcha'],['login','button','Login'],...(requested?[['ready','status','Captcha ready']]:[]),...(fault==='login-fail'&&loginAttempted?[['failure','alert','Login failed']]:[])];
  if(phase==='home')return [['heading','heading','Home'],['menu','button','Open form'],['logout','button','Logout']];
  if(phase==='form')return [['heading','heading','Prepare form'],...fields.map(f=>[f,'textbox',f[0].toUpperCase()+f.slice(1)])];
  return [];
 };
 function exec(c){
  calls.push(c);const [op,a,b]=c;
  if(op==='open'){phase='login';url='http://127.0.0.1:48765/?mode=request-captcha';return {}}
  if(op==='close')return {};
  if(op==='get'&&a==='url')return {url};
  if(op==='snapshot'){
   seq+=100;const es=entries();
   refs=Object.fromEntries(es.map(([key,role,name],i)=>['e'+(seq+i),{key,role,name}]));
   const snapshot=es.map(([key,role,name])=>'- '+role+' '+JSON.stringify(name)+' [ref=e'+(seq+es.findIndex(x=>x[0]===key))+']').join('\n');
   return {snapshot,refs:Object.fromEntries(Object.entries(refs).map(([k,{role,name}])=>[k,{role,name}]))};
  }
  if(op==='is'&&a==='visible')return {visible:true};
  if(op==='is'&&a==='enabled')return {enabled:true};
  if(op==='get'&&a==='count')return {count:1};
  if(op==='get'&&a==='attr')return {value:null};
  if(op==='get'&&a==='text'&&!String(b).startsWith('@'))return {text:''};
  if(op==='get'&&a==='value'&&!String(b).startsWith('@'))return {value:''};
  const key=refs[(op==='get'||op==='is'?b:a)?.slice(1)]?.key;
  if(!key)throw Error('STALE_REFERENCE');
  if(op==='get'&&a==='text')return {text:values[key]??''};
  if(op==='get'&&a==='value')return {value:values[key]??''};
  if(op==='fill'||op==='select'){values[key]=b;return {}}
  if(op==='click'){
   if(key==='request')requested=true;
   if(key==='login'){loginAttempted=true;if(!requested||!values.captcha||fault==='login-fail')return {};phase='home';url='http://127.0.0.1:48765/home'}
   if(key==='menu'){if(fault==='navigation-fail')throw Error('CLI_FAILED');phase='form';url='http://127.0.0.1:48765/form'}
   if(key==='logout'){phase='login';url='http://127.0.0.1:48765/?mode=request-captcha';requested=false}
   return {};
  }
  if(['focus','scrollintoview'].includes(op))return {};
  throw Error('UNSUPPORTED_COMMAND');
 }
 const run=(_exe,args,opts)=>{
  const c=args.slice(7);if(c[0]==='--headed')c.shift();if(c[0]==='--ignore-https-errors')c.shift();
  const result=c[0]==='batch'?JSON.parse(opts.input).map(command=>({command,success:true,result:exec(command)})):{success:true,data:exec(c)};
  return {status:0,stdout:JSON.stringify(result),stderr:''};
 };
 const options={createTransport:o=>nativeTransport({...o,discover:()=>({approval:{path:'fake-agent-browser'}}),run}),clock:()=>0,pause:async()=>{}};
 return {options,calls,values};
}
