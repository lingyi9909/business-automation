// V0.3.8-playwright R74：从全新离线包目录实际执行全链验证（非文件存在性检查）。
// 用法：node scripts/offline-v038-verification.mjs [离线包目录]
// 默认将 release/v038-offline 复制到临时全新目录，依次执行 offline check、version、
// workspace init、knowledge init-system、status、knowledge put、activate 与 run，
// 最后在内置合成测试页上用真实 Chrome 完成 Playwright Library 确定性业务执行。
import {cpSync,mkdtempSync,realpathSync,rmSync,writeFileSync,mkdirSync} from 'node:fs';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
const source=resolve(process.argv[2]??join(fileURLToPath(new URL('../',import.meta.url)),'release','v038-offline'));
const work=realpathSync(mkdtempSync(join(tmpdir(),'ba-v038-offline-verify-')));
const pkgDir=join(work,'package');
const wdir=join(work,'workspace');
const assetsDir=join(work,'assets');
mkdirSync(assetsDir,{recursive:true});
const html=`<!doctype html><html><head><meta charset="utf-8"><title>V038 Offline Verify</title></head><body>
<script>
const q=new URLSearchParams(location.search),path=location.pathname;
if(path==='/form'){
 document.body.innerHTML='<main class="form-page"><h1>Prepare form</h1><label>Name</label><input data-field="name" type="text"><label>Note</label><input data-field="note" type="text"><label>Linked name</label><input data-field="linked" type="text" readonly><span data-testid="linked-ready" hidden>Settled</span></main>';
 const name=document.querySelector('[data-field="name"]'),linked=document.querySelector('[data-field="linked"]'),ready=document.querySelector('[data-testid="linked-ready"]');
 name.addEventListener('input',()=>{ready.hidden=true;clearTimeout(window.__t);window.__t=setTimeout(()=>{linked.value='Linked:'+name.value;ready.hidden=false},250)});
}else if(path==='/home'){
 document.body.innerHTML='<main class="home-page"><h1>Home</h1><button type="button" data-action="open">Open form</button></main>';
 document.querySelector('[data-action="open"]').onclick=()=>location.href='/form';
}else{
 document.body.innerHTML='<main class="login-page"><h1>Login</h1><input data-field="username" type="text"><input data-field="password" type="password"><button type="button" data-action="captcha">Get captcha</button><span role="status" data-testid="captcha-ready" hidden>Captcha ready</span><input data-field="captcha" type="text"><button type="button" data-action="login">Login</button><div role="alert" data-testid="login-failed" hidden>Login failed</div></main>';
 document.querySelector('[data-action="captcha"]').onclick=()=>{document.querySelector('[data-testid="captcha-ready"]').hidden=false};
 document.querySelector('[data-action="login"]').onclick=()=>{if(document.querySelector('[data-field="captcha"]').value==='1234')location.href='/home';else document.querySelector('[data-testid="login-failed"]').hidden=false};
}
</script></body></html>`;
const server=createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html)});
const steps=[];
async function run(label,args,{input,env={}}= {}){
 // 使用异步 spawn，避免阻塞事件循环导致内置合成 HTTP 服务无法响应。
 const r=await new Promise((ok,rej)=>{
  const child=spawn(process.execPath,args,{cwd:pkgDir,env:{...process.env,BA_WORKSPACE:wdir,...env}});
  let stdout='',stderr='';
  child.stdout.on('data',d=>stdout+=d);child.stderr.on('data',d=>stderr+=d);
  const timer=setTimeout(()=>{child.kill();rej(Error(label+' timeout'))},180000);
  child.on('error',e=>{clearTimeout(timer);rej(e)});
  child.on('close',code=>{clearTimeout(timer);ok({status:code,stdout,stderr})});
  child.stdin.end(input??'');
 });
 let data=null;try{data=JSON.parse(r.stdout.trim())}catch{data={raw:r.stdout.slice(0,400)}}
 steps.push({label,status:r.status,ok:r.status===0,result:data,stderr:r.stderr?.slice(0,1200)});
 if(r.status!==0)throw Error(label+' failed: '+r.stdout.slice(0,600)+' '+r.stderr?.slice(0,1200));
 return data;
}
const V={gaps:[]},ref=(kind,id)=>({kind,id}),loc=(css,role)=>({css,role});
const asset=(kind,id,data)=>({schemaVersion:2,systemId:'offline-demo',kind,id,revision:1,verification:structuredClone(V),data});
const assets=[
 asset('page','login',{pageRef:'login',viewKind:'page',scopeMode:'root',scope:'.login-page',
  features:[loc('h1','heading')],locators:{heading:loc('h1','heading'),username:loc('[data-field="username"]','textbox'),password:loc('[data-field="password"]','textbox'),captcha:loc('[data-field="captcha"]','textbox'),request:loc('[data-action="captcha"]','button'),login:loc('[data-action="login"]','button'),ready:loc('[data-testid="captcha-ready"]','status'),failure:loc('[data-testid="login-failed"]','alert')}}),
 asset('page','home',{pageRef:'home',viewKind:'page',scopeMode:'root',scope:'.home-page',
  features:[loc('h1','heading')],locators:{heading:loc('h1','heading'),menu:loc('[data-action="open"]','button')}}),
 asset('page','form',{pageRef:'form',viewKind:'page',scopeMode:'root',scope:'.form-page',
  features:[loc('h1','heading')],locators:{heading:loc('h1','heading'),name:loc('[data-field="name"]','textbox'),note:loc('[data-field="note"]','textbox'),linked:loc('[data-field="linked"]','textbox'),ready:loc('[data-testid="linked-ready"]','status')}}),
 asset('auth','default',{login:{page:ref('page','login'),mode:'request-captcha',
  controls:{username:'username',password:'password',captcha:'captcha',captchaRequest:'request',login:'login'},
  captchaReady:{target:'ready',expected:'visible',timeoutMs:7000},
  success:{page:ref('page','home'),marker:{target:'heading',expected:'authenticated',timeoutMs:7000}},
  failure:{page:ref('page','login'),marker:{target:'failure',expected:'failed',timeoutMs:7000}}},logout:null}),
 asset('navigation','to-form',{entry:ref('page','home'),exit:ref('page','form'),
  steps:[{id:'open',from:ref('page','home'),to:ref('page','form'),kind:'navigate',target:'menu',timeoutMs:15000,
   wait:{target:'heading',expected:'visible',timeoutMs:7000}}]}),
 asset('component','text',{family:'input',operation:'fill',fieldTypes:['string'],slots:['control'],targetSlot:'control',
  readback:{method:'value',targetSlot:'control',compare:'exact'}}),
 asset('business','register-basic',{auth:ref('auth','default'),navigation:[ref('navigation','to-form')],preparePage:ref('page','form'),
  fields:[
   {id:'name',type:'string',mode:'write',required:true,component:ref('component','text'),slots:{control:loc('[data-field="name"]','textbox')},dependsOn:[],verification:structuredClone(V)},
   {id:'note',type:'string',mode:'write',required:true,component:ref('component','text'),slots:{control:loc('[data-field="note"]','textbox')},dependsOn:[],verification:structuredClone(V)},
   {id:'linked',type:'string',mode:'observe',dependsOn:['name'],verification:structuredClone(V),
    observation:{locator:loc('[data-field="linked"]','textbox'),method:'value',expected:{source:'literal',expected:'Linked:Offline-1'},timeoutMs:5000,settled:{locator:loc('[data-testid="linked-ready"]','status'),expected:'visible'}}}
  ],
  happyPath:{expected:'OBSERVED_PREPARE_ONLY',verification:structuredClone(V)},
  stages:[
   {id:'name',kind:'field',page:ref('page','form'),field:'name',dependsOn:[],timeoutMs:15000},
   {id:'note',kind:'field',page:ref('page','form'),field:'note',dependsOn:[],timeoutMs:15000},
   {id:'linked',kind:'field',page:ref('page','form'),field:'linked',dependsOn:[],timeoutMs:15000},
   {id:'verify',kind:'final-readback',page:ref('page','form'),fields:['name','note','linked'],dependsOn:[],timeoutMs:15000}
  ]})
];
let result;
try{
 cpSync(source,pkgDir,{recursive:true,force:true});
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const address='http://127.0.0.1:'+server.address().port+'/?mode=request-captcha';
 await run('offline:check',['scripts/windows-v038-check.mjs']);
 const version=await run('version',['scripts/business-lite.mjs','version']);
 await run('workspace init',['scripts/business-project.mjs','workspace','init'],{env:{BA_WORKSPACE:wdir}});
 await run('knowledge init-system',['scripts/business-project.mjs','knowledge','init-system','offline-demo'],{env:{BA_WORKSPACE:wdir}});
 await run('status',['scripts/business-lite.mjs','status','offline-demo'],{env:{BA_WORKSPACE:wdir}});
 const selection=[];
 for(const a of assets){
  const file=join(assetsDir,a.kind+'-'+a.id+'.json');writeFileSync(file,JSON.stringify(a,null,2)+'\n');
  const out=await run('knowledge put '+a.kind+':'+a.id,['scripts/business-project.mjs','knowledge','put','offline-demo',file]);
  selection.push({kind:out.kind,id:out.id,revision:out.revision,contentHash:out.contentHash});
 }
 const selectionFile=join(assetsDir,'selection.json');writeFileSync(selectionFile,JSON.stringify(selection,null,2)+'\n');
 const request=JSON.stringify({environment:'test',address,credentials:{username:'demo',password:'demo',captcha:'1234'},businessData:{name:'Offline-1',note:'Offline note'}});
 const activated=await run('activate',['scripts/business-lite.mjs','activate','offline-demo','register-basic',selectionFile],{input:request});
 const executed=await run('run',['scripts/business-lite.mjs','run','offline-demo','register-basic'],{input:request});
 if(activated.status!=='KNOWLEDGE_ACTIVATED')throw Error('ACTIVATE_NOT_VERIFIED');
 if(executed.status!=='FORM_READY'||executed.metrics?.cliCalls!==0||executed.modelCallsFromProgram!==0||!(executed.metrics?.apiCalls>0))throw Error('RUN_NOT_DETERMINISTIC');
 result={status:'OFFLINE_VERIFICATION_PASS',source,freshDir:pkgDir,version:version.version,steps:steps.map(s=>({label:s.label,status:s.status,ok:s.ok,summary:typeof s.result?.status==='string'?s.result.status:undefined})),
  activation:{status:activated.status,reportRef:activated.reportRef,playwrightApiCalls:activated.playwrightApiCalls,programElapsedMs:activated.programElapsedMs},
  run:{status:executed.status,reportRef:executed.reportRef,apiCalls:executed.metrics?.apiCalls,cliCalls:executed.metrics?.cliCalls,readbacks:executed.metrics?.readbacks,programElapsedMs:executed.programElapsedMs,finalFields:executed.fields?.filter(f=>f.final).map(f=>({parameter:f.parameter,result:f.result}))}};
 console.log(JSON.stringify(result,null,2));
}catch(e){
 console.error(JSON.stringify({status:'OFFLINE_VERIFICATION_FAILED',error:e.message,steps},null,2));process.exitCode=1;
}finally{
 await new Promise(ok=>server.close(ok));
 rmSync(work,{recursive:true,force:true});
}
