// V0.3.8-playwright R78：iframe 定位链路专项（Schema → 编译器 → 真实 Playwright 执行）。
// 默认 npm test 跳过；执行 BA_PW_IFRAME_NATIVE=1 node --test tests/playwright-v038-iframe.test.mjs 运行。
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,realpathSync,rmSync} from 'node:fs';
import {createServer} from 'node:http';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {initWorkspace,initSystem,putCandidate} from '../scripts/business-workspace.mjs';
import {compileKnowledge} from '../scripts/business-knowledge-compile.mjs';
import {validateAsset} from '../scripts/business-knowledge-schema.mjs';
import {locatorOk} from '../scripts/business-locator.mjs';
import {runBusinessPlaywright} from '../scripts/playwright-runtime.mjs';
const enabled=process.env.BA_PW_IFRAME_NATIVE==='1';
const option=enabled?{}:{skip:'BA_PW_IFRAME_NATIVE!=1'};
const V={gaps:['iframe-chain-test']},ref=(kind,id)=>({kind,id});
const asset=(kind,id,data)=>({schemaVersion:2,systemId:'iframe-demo',kind,id,revision:1,verification:structuredClone(V),data});
const inner="<!doctype html><html><body><main class='inner-page'><form class='inner-form'><h1>Inner form</h1><label>Name</label><input data-field='name' type='text'></form></main></body></html>";
const html=`<!doctype html><html><head><meta charset="utf-8"><title>Iframe fixture</title></head><body>
<script>
const p=location.pathname;
if(p==='/home')document.body.innerHTML='<main class="home-page"><h1>Iframe home</h1><button type="button" data-action="open">Open iframe</button></main>';
else if(p==='/iframe')document.body.innerHTML='<main class="iframe-page"><h1>Iframe parent</h1><iframe id="form-frame" srcdoc="'+${JSON.stringify(inner)}+'"></iframe></main>';
else document.body.innerHTML='<main class="login-page"><h1>Iframe login</h1><input data-field="username" type="text"><input data-field="password" type="password"><button type="button" data-action="captcha">Get code</button><span data-testid="captcha-ready" hidden>Code ready</span><input data-field="captcha" type="text"><button type="button" data-action="login">Sign in</button><div role="alert" data-testid="login-failed" hidden>Login failed</div></main>';
document.querySelector('[data-action="captcha"]')?.addEventListener('click',()=>{document.querySelector('[data-testid="captcha-ready"]').hidden=false});
document.querySelector('[data-action="login"]')?.addEventListener('click',()=>{if(document.querySelector('[data-field="captcha"]').value==='1234')location.href='/home';else document.querySelector('[data-testid="login-failed"]').hidden=false});
document.querySelector('[data-action="open"]')?.addEventListener('click',()=>location.href='/iframe');
</script></body></html>`;
function page(id,scope,features,locators,extra={}){return asset('page',id,{pageRef:id,viewKind:'page',scopeMode:'root',scope,features,locators,...extra})}
const assets=[
 page('login','.login-page',[{css:'h1'}],{
  heading:{css:'h1',role:'heading'},username:{css:'[data-field="username"]',role:'textbox'},password:{css:'[data-field="password"]',role:'textbox'},
  request:{css:'[data-action="captcha"]',role:'button'},ready:{testid:'captcha-ready'},captcha:{css:'[data-field="captcha"]',role:'textbox'},
  login:{css:'[data-action="login"]',role:'button'},failure:{testid:'login-failed'}
 }),
 page('home','.home-page',[{css:'h1'}],{heading:{css:'h1',role:'heading'},open:{css:'[data-action="open"]',role:'button'}}),
 page('iframe-page','.inner-page',[{css:'h1'}],{heading:{css:'h1',role:'heading'},name:{css:'[data-field="name"]',role:'textbox'}},{frame:'iframe#form-frame'}),
 asset('auth','default',{login:{page:ref('page','login'),mode:'request-captcha',
  controls:{username:'username',password:'password',captcha:'captcha',captchaRequest:'request',login:'login'},
  captchaReady:{target:'ready',expected:'visible',timeoutMs:7000},
  success:{page:ref('page','home'),marker:{target:'heading',expected:'authenticated',timeoutMs:7000}},
  failure:{page:ref('page','login'),marker:{target:'failure',expected:'failed',timeoutMs:7000}}},logout:null}),
 asset('navigation','to-iframe',{entry:ref('page','home'),exit:ref('page','iframe-page'),steps:[
  {id:'open',from:ref('page','home'),to:ref('page','iframe-page'),kind:'navigate',target:'open',timeoutMs:15000}
 ]}),
 asset('component','text',{family:'input',operation:'fill',fieldTypes:['string'],slots:['control'],targetSlot:'control',readback:{method:'value',targetSlot:'control',compare:'exact'}}),
 asset('business','iframe-basic',{auth:ref('auth','default'),navigation:[ref('navigation','to-iframe')],preparePage:ref('page','iframe-page'),
  fields:[{id:'name',type:'string',mode:'write',required:true,component:ref('component','text'),fieldScope:'.inner-form',slots:{control:{css:'[data-field="name"]',role:'textbox'}},dependsOn:[],verification:structuredClone(V)}],
  happyPath:{expected:'OBSERVED_PREPARE_ONLY',verification:structuredClone(V)},
  stages:[{id:'name',kind:'field',page:ref('page','iframe-page'),field:'name',dependsOn:[],timeoutMs:15000},
   {id:'verify',kind:'final-readback',page:ref('page','iframe-page'),fields:['name'],dependsOn:[],timeoutMs:15000}]})
];
const selection=assets.map(a=>({kind:a.kind,id:a.id,revision:a.revision}));
function stage(w){
 initSystem(w,'iframe-demo');
 return assets.map(a=>{const bytes=Buffer.from(JSON.stringify(a));const out=putCandidate(w,'iframe-demo',bytes);
  return {kind:a.kind,id:a.id,revision:a.revision,contentHash:out.contentHash}});
}
test('iframe Schema 与编译器链路',option,()=>{
 const iframePage=assets.find(a=>a.id==='iframe-page');
 validateAsset(iframePage);
 assert.equal(locatorOk({css:'[data-field="name"]',frame:'iframe#form-frame'},'.outer'),true);
 assert.equal(locatorOk({css:'[data-field="name"]',frame:'{bad}'},'.outer'),false);
 const w=realpathSync(mkdtempSync(join(tmpdir(),'ba-iframe ')));
 try{
  initWorkspace(w);
  for(const a of assets)assert.equal(validateAsset(a),a);
  const compiled=compileKnowledge(w,'iframe-demo','iframe-basic',{candidate:true,selection:stage(w)});
  const fillStage=compiled.stages.find(s=>s.actions.some(a=>a.parameter==='name'));
  const fill=fillStage.actions[0];
  assert.equal(fill.locator.frame,'iframe#form-frame');
  assert.equal(fill.locator.scope,'.inner-form');
  assert.equal(fill.locator.css,'[data-field="name"]');
  assert.equal(fillStage.reads[0].locator.frame,'iframe#form-frame');
  assert.equal(compiled.stages.find(s=>s.actions.some(a=>a.target==='open')).actions[0].locator.frame,undefined);
 }finally{rmSync(w,{recursive:true,force:true})}
});
test('iframe 真实 Playwright 执行',option,async()=>{
 const w=realpathSync(mkdtempSync(join(tmpdir(),'ba-iframe-run ')));
 const server=createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html)});
 try{
  initWorkspace(w);
  const compiled=compileKnowledge(w,'iframe-demo','iframe-basic',{candidate:true,selection:stage(w)});
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  const address='http://127.0.0.1:'+server.address().port+'/';
  const r=await runBusinessPlaywright(compiled,{environment:'test',address,confirmDigest:compiled.digest,
   credentials:{username:'demo',password:'demo',captcha:'1234'},businessData:{name:'Iframe value'}});
  assert.equal(r.status,'FORM_READY',JSON.stringify(r.failedStep));
  assert.equal(r.metrics.cliCalls,0);assert.equal(r.modelCallsFromProgram,0);
  assert.equal(r.fields.filter(f=>f.final&&f.result==='VERIFIED').length,1);
 }finally{await new Promise(ok=>server.close(ok));rmSync(w,{recursive:true,force:true})}
});
