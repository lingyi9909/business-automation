// V0.3.8-playwright T01: Windows 内网适用性及 Playwright 基础能力验证。
// 固定 CLI 与 Library 版本，优先复用本机 Chrome；不下载浏览器，不访问外网模型。
// 自签名 HTTPS 测试页在 127.0.0.1 临时生成，证书与私钥仅存临时目录并在结束时删除。
import {spawn,spawnSync} from 'node:child_process';
import {createServer as createHttpsServer} from 'node:https';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const base=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const configPath=join(base,'.playwright','cli.config.json');
const expectedLibrary='1.66.1';
const expectedCli='0.1.27';

const html=`<!doctype html><html lang="zh"><head><meta charset="utf-8"><title>Playwright T01</title></head><body>
<main class="t01-page"><h1>Playwright T01</h1>
<form id="t01-form"><label for="t01-name">Name</label><input id="t01-name" name="name" type="text">
<button type="button" id="t01-submit">Activate</button>
<span id="t01-status" role="status" hidden>READY</span></form></main>
<script>document.getElementById('t01-submit').addEventListener('click',()=>{
 const s=document.getElementById('t01-status');s.hidden=false;s.textContent='READY:'+document.getElementById('t01-name').value;
});</script></body></html>`;

function run(cmd,args,opts={}){
 return spawnSync(cmd,args,{encoding:'utf8',windowsHide:true,timeout:opts.timeout??20000,...opts});
}
function versionOf(pkg){
 try{return require(join(base,'node_modules',pkg,'package.json')).version}catch{return null}
}
function chromeCandidate(){
 if(process.env.BA_CHROME_PATH)return process.env.BA_CHROME_PATH;
 const list=process.platform==='win32'
  ? ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe','C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',join(process.env.LOCALAPPDATA??'','Google\\Chrome\\Application\\chrome.exe')]
  : process.platform==='darwin'
   ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
   : ['/usr/bin/google-chrome','/usr/bin/chromium'];
 return list.find(p=>{try{return require('node:fs').existsSync(p)}catch{return false}})??null;
}
function makeCert(dir){
 const key=join(dir,'key.pem'),cert=join(dir,'cert.pem');
 const r=run('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-keyout',key,'-out',cert,'-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost,IP:127.0.0.1']);
 if(r.status!==0)throw Error('T01_CERT_GENERATION_FAILED');
 return {key:readFileSync(key),cert:readFileSync(cert)};
}
function cliAsync(args,session){
 const cliJs=join(base,'node_modules','@playwright','cli','playwright-cli.js');
 const all=['-s='+session,...args];
 // 离线内网运行：CLI 守护进程不得继承开发机代理，否则 127.0.0.1/内网地址会被代理劫持。
 const env={...process.env};for(const k of Object.keys(env))if(/^(https?_proxy|all_proxy)$/i.test(k))delete env[k];
 return new Promise(resolve=>{
  const child=spawn(process.execPath,[cliJs,...all],{cwd:base,env,windowsHide:true,stdio:['ignore','pipe','pipe']});
  let stdout='',stderr='';
  child.stdout.on('data',d=>stdout+=d.toString());
  child.stderr.on('data',d=>stderr+=d.toString());
  const timer=setTimeout(()=>child.kill(),30000);
  child.on('close',status=>{clearTimeout(timer);resolve({status,stdout,stderr,cmd:all})});
  child.on('error',e=>{clearTimeout(timer);resolve({status:null,stdout,stderr:String(e.message),cmd:all})});
 });
}
async function withHttps(fn){
 const dir=mkdtempSync(join(tmpdir(),'ba-pw-t01-'));
 try{
  const {key,cert}=makeCert(dir);
  const server=createHttpsServer({key,cert},(req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html)});
  await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok)});
  const url='https://127.0.0.1:'+server.address().port+'/';
  try{return await fn(url)}finally{await new Promise(ok=>server.close(ok))}
 }finally{rmSync(dir,{recursive:true,force:true})}
}
async function checkLibrary(url){
 const {chromium}=await import('playwright');
 const started=performance.now();
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const context=await browser.newContext({ignoreHTTPSErrors:true});
  const page=await context.newPage();
  await page.goto(url,{waitUntil:'domcontentloaded'});
  const title=await page.title();
  await page.getByLabel('Name').fill('Lib-42');
  await page.getByRole('button',{name:'Activate'}).click();
  await page.getByRole('status').waitFor({state:'visible'});
  const status=await page.getByRole('status').textContent();
  await page.getByLabel('Name').press('Tab');
  const value=await page.getByLabel('Name').inputValue();
  await context.close();
  return {ok:title==='Playwright T01'&&status==='READY:Lib-42'&&value==='Lib-42',title,status,value,elapsedMs:Math.round(performance.now()-started)};
 }finally{await browser.close()}
}
async function checkCli(url){
 const session='ba-t01-'+Date.now().toString(36);
 const steps=[],started=performance.now();
 try{
  const open=await cliAsync(['open',url],session);steps.push({step:'open',status:open.status});
  if(open.status!==0)return {ok:false,steps,error:'CLI_OPEN_FAILED',detail:(open.stdout||open.stderr).slice(0,400)};
  const snap=await cliAsync(['snapshot'],session);steps.push({step:'snapshot',status:snap.status});
  if(snap.status!==0)return {ok:false,steps,error:'CLI_SNAPSHOT_FAILED',detail:snap.stderr.slice(0,300)};
  // 快照中的 e1/e2 仅为当次临时引用，不得作为长期业务知识；此处仅用于即时交互验证。
  const inputRef=snap.stdout.match(/-\s+textbox\s+"Name"\s+\[ref=(e[1-9][0-9]*)\]/)?.[1];
  const buttonRef=snap.stdout.match(/-\s+button\s+"Activate"\s+\[ref=(e[1-9][0-9]*)\]/)?.[1];
  if(!inputRef||!buttonRef)return {ok:false,steps,error:'CLI_SNAPSHOT_REFS_INVALID',detail:snap.stdout.slice(0,400)};
  const fill=await cliAsync(['fill',inputRef,'Cli-7'],session);steps.push({step:'fill',status:fill.status});
  const click=await cliAsync(['click',buttonRef],session);steps.push({step:'click',status:click.status});
  const press=await cliAsync(['press','Tab'],session);steps.push({step:'press',status:press.status});
  const after=await cliAsync(['snapshot'],session);steps.push({step:'snapshot-after',status:after.status});
  const ok=steps.every(s=>s.status===0)&&/READY:Cli-7/.test(after.stdout)&&/Cli-7/.test(after.stdout);
  return {ok,steps,error:ok?null:'CLI_INTERACTION_FAILED',elapsedMs:Math.round(performance.now()-started),snapshotRefsTemporary:true};
 }finally{await cliAsync(['close'],session)}
}
export async function preflight(){
 const report={version:'0.3.8-playwright',check:T01,node:process.version,platform:process.platform,
  pinned:{library:expectedLibrary,cli:expectedCli},installed:{library:versionOf('playwright'),cli:versionOf('@playwright/cli')},
  configPath,results:{},ok:false};
 const versionsOk=report.installed.library===expectedLibrary&&report.installed.cli===expectedCli;
 report.results.versions={ok:versionsOk};
 const chrome=chromeCandidate();
 report.results.chrome={ok:!!chrome,path:chrome};
 if(chrome){const v=run(chrome,['--version']);report.results.chrome.output=(v.stdout||v.stderr||'').trim().slice(0,160)}
 if(!versionsOk||!chrome)return report;
 report.results.https=await withHttps(async url=>{
  const library=await checkLibrary(url);
  const cliResult=await checkCli(url);
  return {ok:library.ok&&cliResult.ok,urlScheme:'https',selfSigned:true,library,cli:cliResult};
 });
 report.ok=Object.values(report.results).every(r=>r.ok);
 return report;
}
const T01='T01_PLAYWRIGHT_BASELINE';
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 preflight().then(r=>{
  console.log(JSON.stringify(r,null,2));
  if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(r,null,2)+'\n');
  if(!r.ok)process.exitCode=1;
 }).catch(e=>{console.error(JSON.stringify({status:'STOPPED',error:'T01_PREFLIGHT_EXCEPTION',detail:String(e.message??e).slice(0,300)}));process.exitCode=1});
}
