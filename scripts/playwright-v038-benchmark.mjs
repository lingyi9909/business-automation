// V0.3.8-playwright 专项与性能基准：在 M3 合成应用上通过生产 Playwright 确定性执行器真实运行。
// 输出首次执行成功率、失败原因、耗时分位数与原生 select 专项；不作为 Windows 内网验收结论。
import {mkdtempSync,realpathSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {createServer} from 'node:https';
import {readFileSync} from 'node:fs';
import {initWorkspace} from './business-workspace.mjs';
import {example,createKnowledge,dataFor} from '../fixtures/v033/m3-knowledge.mjs';
import {compileKnowledge} from './business-knowledge-compile.mjs';
import {runBusinessPlaywright,launchOptions} from './playwright-runtime.mjs';
import {checkPlaywrightSuccess} from './business-knowledge-execution.mjs';

const base=process.cwd();
const root=realpathSync(mkdtempSync(join(tmpdir(),'ba-v038-bench-')));
const certDir=realpathSync(mkdtempSync(join(tmpdir(),'ba-v038-cert-')));
spawnSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-keyout',join(certDir,'key.pem'),'-out',join(certDir,'cert.pem'),'-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost,IP:127.0.0.1'],{stdio:'ignore'});
initWorkspace(root);
const selection=createKnowledge(root,structuredClone(example));
const server=spawn(process.execPath,['fixtures/v033/m3-server.mjs'],{cwd:base,env:{...process.env,BA_ANT_PORT:'0',BA_ANT_TLS_CERT:join(certDir,'cert.pem'),BA_ANT_TLS_KEY:join(certDir,'key.pem')},stdio:['ignore','pipe','pipe']});
const port=await new Promise((ok,bad)=>{let buf='';server.stdout.on('data',d=>{buf+=d;if(/\d+/.test(buf))ok(Number(buf.trim()))});server.stderr.on('data',d=>process.stderr.write(d));server.on('error',bad)});
const address='https://127.0.0.1:'+port+'/';
const rounds=Number(process.env.BA_BENCH_ROUNDS??20);
const percentile=(xs,p)=>{const a=[...xs].sort((x,y)=>x-y);return a.length?a[Math.min(a.length-1,Math.ceil(a.length*p)-1)]:0};
const summary=xs=>({count:xs.length,avgMs:Math.round(xs.reduce((a,b)=>a+b,0)/(xs.length||1)),p50Ms:percentile(xs,0.5),p95Ms:percentile(xs,0.95),minMs:Math.min(...xs),maxMs:Math.max(...xs)});
const categories={
 '普通下拉框（多选点击/精确标记）':['tags','exact'],
 '异步搜索下拉框':['active','owner'],
 '虚拟列表及复杂弹层':['virtual'],
 '异步联动字段':['linked','system-state'],
 '动态表格行定位':['add-detail','line-name','line-amount']
};
const controlSamples={};
const out={generatedAt:new Date().toISOString(),environment:'macOS local synthetic M3 (NOT Windows intranet)',
 playwright:{library:'1.66.1',cli:'0.1.27'},rounds,address:'https://127.0.0.1:<ephemeral>/',businesses:{},controls:{},nativeSelect:null};
try{
 for(const id of ['a','b']){
  const compiled=compileKnowledge(root,'m3-demo','register-'+id,{candidate:true,selection});
  const stageParam=new Map(compiled.stages.map(s=>[s.id,s.actions.map(a=>a.parameter).find(Boolean)??s.reads[0]?.parameter]));
  const runs=[];
  for(let i=0;i<rounds;i++){
   const baseData=dataFor(id,i%9);
   const businessData={...baseData,name:'Synthetic '+id+' '+i,amount:20+i,date:'2027-01-0'+(i%9+1),enabled:i%2===0,
    'line-name':'New line '+i,'line-amount':40+i,
    ...(id==='b'?{virtual:'V'+String((i%9)+1).padStart(3,'0'),tags:i%2?['Tag A','Tag C']:['Tag B','Tag C']}:{})};
   const req={environment:'test',address,ignoreHttpsErrors:true,confirmDigest:compiled.digest,credentials:{username:'demo',password:'demo',captcha:'1234'},businessData};
   const started=performance.now();
   const r=await runBusinessPlaywright(compiled,req);
   const elapsed=Math.round(performance.now()-started);
   const success=checkPlaywrightSuccess(compiled,r,{allFields:true,supplied:Object.keys(businessData)});
   const phaseMs=new Map(r.metrics.phases.filter(p=>p.stage!=='FINAL').map(p=>[p.stage,p.elapsedMs]));
   const samples=[
    ...r.metrics.components.map(c=>({stage:c.stage,parameter:stageParam.get(c.stage),kind:c.kind,elapsedMs:c.elapsedMs,apiCalls:c.apiCalls,ok:success})),
    ...r.fields.filter(f=>!f.final).map(f=>({stage:f.stage,parameter:f.parameter,kind:'readback:'+f.method,elapsedMs:phaseMs.get(f.stage)??0,apiCalls:0,ok:f.result==='VERIFIED'}))
   ];
   runs.push({iteration:i+1,success,status:r.status,phase:r.phase,elapsedMs:elapsed,programElapsedMs:r.programElapsedMs,failedStep:r.failedStep,
    apiCalls:r.metrics.apiCalls,cliCalls:r.metrics.cliCalls,readbacks:r.metrics.readbacks,components:r.metrics.components,samples});
  }
  const ok=runs.filter(r=>r.success);
  out.businesses[id]={firstAttemptSuccessRate:ok.length/rounds,successCount:ok.length,total:rounds,
   elapsed:summary(ok.map(r=>r.elapsedMs)),apiCalls:summary(ok.map(r=>r.apiCalls)),cliCalls:0,readbacks:summary(ok.map(r=>r.readbacks)),
   failureReasons:runs.filter(r=>!r.success).reduce((acc,r)=>{const k=r.failedStep?.code??'SUCCESS_CHECK_FAILED';acc[k]=(acc[k]??0)+1;return acc},{})};
  for(const [name,params] of Object.entries(categories)){
   const items=runs.flatMap(r=>r.samples.filter(c=>params.includes(c.parameter)).map(c=>({...c,iteration:r.iteration,success:r.success&&c.ok})));
   controlSamples[name]??=[];
   controlSamples[name].push(...items);
  }
 }
 for(const [name,items] of Object.entries(controlSamples)){
  const failed=items.filter(c=>!c.success||c.elapsedMs>=14000);
  if(process.env.BA_BENCH_DEBUG&&failed.length)console.error('BENCH_FAILED',name,JSON.stringify(failed.slice(0,4)));
  out.controls[name]={samples:items.length,firstAttemptSuccessRate:(items.length-failed.length)/(items.length||1),
   failureReasons:failed.reduce((acc,c)=>{acc[c.kind]=(acc[c.kind]??0)+1;return acc},{}),
   elapsed:summary(items.map(c=>c.elapsedMs)),apiCalls:summary(items.map(c=>c.apiCalls))};
 }
 // 原生 HTML select 专项：Playwright Library selectOption + 回读
 const native=createServer({key:readFileSync(join(certDir,'key.pem')),cert:readFileSync(join(certDir,'cert.pem'))},(q,res)=>{
  res.setHeader('Content-Type','text/html');res.end('<select id="c"><option value="a">Alpha</option><option value="b">Beta</option><option value="c">Gamma</option></select>');
 });
 await new Promise(ok=>native.listen(0,'127.0.0.1',ok));
 const {chromium}=await import('playwright');
 const browser=await chromium.launch(launchOptions());
 const nativeRuns=[];
 try{
  const ctx=await browser.newContext({ignoreHTTPSErrors:true}),page=await ctx.newPage();
  await page.goto('https://127.0.0.1:'+native.address().port+'/');
  const loc=page.locator('#c');
  for(let i=0;i<rounds;i++){
   const t=performance.now();let ok=true;
   try{await loc.selectOption(['a','b','c'][i%3]);ok=await loc.inputValue()===['a','b','c'][i%3]}
   catch{ok=false}
   nativeRuns.push({elapsedMs:Math.round(performance.now()-t),ok});
  }
 }finally{await browser.close();native.close()}
 out.nativeSelect={firstAttemptSuccessRate:nativeRuns.filter(x=>x.ok).length/rounds,elapsed:summary(nativeRuns.map(x=>x.elapsedMs))};
}finally{
 server.kill();
 rmSync(root,{recursive:true,force:true});rmSync(certDir,{recursive:true,force:true});
}
writeFileSync(join(base,'docs/v038-playwright/benchmark-local.json'),JSON.stringify(out,null,2)+'\n');
const lines=['# V0.3.8-playwright 本地合成应用专项与性能基准','',
 '> 环境：macOS 本地 M3 合成应用、自签名 HTTPS、本机 Chrome、固定 playwright 1.66.1 / @playwright/cli 0.1.27。','> **不是 Windows 内网验收结果**；同机 agent-browser 参考对比见 `performance-comparison.md`，Windows 内网仍须重采基线。','',
 '## 完整业务（每业务 '+rounds+' 次，首次执行成功率）','','| 业务 | 首次成功率 | 平均耗时 | P50 | P95 | API 调用均值 | CLI 子进程 | 回读均值 | 失败原因 |','|---|---|---|---|---|---|---|---|---|'];
for(const [id,b] of Object.entries(out.businesses))lines.push(`| ${id==='a'?'业务 A':'业务 B'} | ${(b.firstAttemptSuccessRate*100).toFixed(1)}% | ${b.elapsed.avgMs}ms | ${b.elapsed.p50Ms}ms | ${b.elapsed.p95Ms}ms | ${b.apiCalls.avgMs} | ${b.cliCalls} | ${b.readbacks.avgMs} | ${JSON.stringify(b.failureReasons)} |`);
lines.push('','## 复杂控件专项（首次执行）','','| 控件类别 | 样本数 | 首次成功率 | 平均耗时 | P95 | 失败原因 |','|---|---|---|---|---|---|');
for(const [name,c] of Object.entries(out.controls))lines.push(`| ${name} | ${c.samples} | ${(c.firstAttemptSuccessRate*100).toFixed(1)}% | ${c.elapsed.avgMs}ms | ${c.elapsed.p95Ms}ms | ${JSON.stringify(c.failureReasons)} |`);
lines.push(`| 原生 selectOption 专项 | ${rounds} | ${(out.nativeSelect.firstAttemptSuccessRate*100).toFixed(1)}% | ${out.nativeSelect.elapsed.avgMs}ms | ${out.nativeSelect.elapsed.p95Ms}ms | {} |`);
writeFileSync(join(base,'docs/v038-playwright/benchmark-local.md'),lines.join('\n')+'\n');
console.log(JSON.stringify({businesses:Object.fromEntries(Object.entries(out.businesses).map(([k,v])=>[k,{rate:v.firstAttemptSuccessRate,p50:v.elapsed.p50Ms,p95:v.elapsed.p95Ms,failures:v.failureReasons}])),controls:Object.fromEntries(Object.entries(out.controls).map(([k,v])=>[k,{samples:v.samples,rate:v.firstAttemptSuccessRate}])),nativeSelect:out.nativeSelect.firstAttemptSuccessRate},null,2));
