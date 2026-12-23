// V0.3.8-playwright 性能专项整改：旧引擎 agent-browser 与新引擎 Playwright 同环境、同协议、同数据、同样本量、同校验范围重采。
// 记录首次成功率、实际重试次数与耗时分位数；输出 docs/v038-playwright/performance-recompare.json。
import {mkdtempSync,realpathSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn,spawnSync,execFileSync} from 'node:child_process';
import {initWorkspace} from './business-workspace.mjs';
import {example,createKnowledge,dataFor} from '../fixtures/v033/m3-knowledge.mjs';
import {compileKnowledge} from './business-knowledge-compile.mjs';
import {nativeTransport} from './business-runtime-native.mjs';
import {runBusiness} from './business-runtime.mjs';
import {runBusinessPlaywright} from './playwright-runtime.mjs';
import {checkDeterministicSuccess,checkPlaywrightSuccess} from './business-knowledge-execution.mjs';

const base=process.cwd();
const rounds=Number(process.env.BA_COMPARE_ROUNDS??10);
// Windows production preflight stays win32-only. For same-host benchmarking on
// non-Windows, inject the locally installed agent-browser into nativeTransport
// so both engines run the exact same protocol, data and verification scope.
const localAgentBrowser=process.platform==='win32'?undefined
 :(process.env.BA_AGENT_BROWSER_PATH||execFileSync('/bin/sh',['-c','command -v agent-browser'],{encoding:'utf8'}).trim());
const agentBrowserVersion=localAgentBrowser
 ?execFileSync(localAgentBrowser,['--version'],{encoding:'utf8'}).trim():'native Windows discovery';
const noSandboxArgs=process.env.AGENT_BROWSER_ARGS;
const localRun=(exe,args,opts)=>spawnSync(exe,args,{...opts,env:noSandboxArgs?{...opts.env,AGENT_BROWSER_ARGS:noSandboxArgs}:opts.env});
const createAgentBrowserTransport=localAgentBrowser
 ?options=>nativeTransport({...options,run:localRun,discover:()=>({approval:{path:localAgentBrowser}})})
 :undefined;
const root=realpathSync(mkdtempSync(join(tmpdir(),'ba-v038-recompare-')));
const server=spawn(process.execPath,['fixtures/v033/m3-server.mjs'],{cwd:base,env:{...process.env,BA_ANT_PORT:'0'},stdio:['ignore','pipe','pipe']});
const port=await new Promise((ok,bad)=>{let buf='';server.stdout.on('data',d=>{buf+=d;if(/\d+/.test(buf))ok(Number(buf.trim()))});server.stderr.on('data',d=>process.stderr.write(d));server.on('error',bad)});
const address='http://127.0.0.1:'+port+'/';
const percentile=(xs,p)=>{const a=[...xs].sort((x,y)=>x-y);return a.length?a[Math.min(a.length-1,Math.ceil(a.length*p)-1)]:0};
const summary=xs=>({count:xs.length,avgMs:Math.round(xs.reduce((a,b)=>a+b,0)/(xs.length||1)),p50Ms:percentile(xs,0.5),p95Ms:percentile(xs,0.95),minMs:Math.min(...xs),maxMs:Math.max(...xs)});
const dataForRound=(id,i)=>{const baseData=dataFor(id,i%9);return {...baseData,name:'Synthetic '+id+' '+i,amount:20+i,date:'2027-01-0'+(i%9+1),enabled:i%2===0,
 'line-name':'New line '+i,'line-amount':40+i,
 ...(id==='b'?{virtual:'V'+String((i%9)+1).padStart(3,'0'),tags:i%2?['Tag A','Tag C']:['Tag B','Tag C']}:{})}};
const retryTotal=r=>Object.values(r?.metrics?.retries??{}).reduce((a,b)=>a+(Number(b)||0),0);
const out={generatedAt:new Date().toISOString(),environment:process.platform+' local synthetic M3 (NOT Windows intranet)',
 protocol:'HTTP 127.0.0.1',server:'fixtures/v033/m3-server.mjs',roundsPerBusiness:rounds,checkScope:'allFields:true + supplied',
 agentBrowserExecutable:agentBrowserVersion,
 engines:{agentBrowser:{},playwright:{}}};
try{
 initWorkspace(root);
 const selection=createKnowledge(root,structuredClone(example));
 const businesses=(process.env.BA_COMPARE_BUSINESSES??'a,b').split(',');
 const engines=(process.env.BA_COMPARE_ENGINES??'agentBrowser,playwright').split(',');
 for(const id of businesses){
  const compiled=compileKnowledge(root,'m3-demo','register-'+id,{candidate:true,selection});
  for(const engine of engines){
   const runs=[];
   for(let i=0;i<rounds;i++){
    const businessData=dataForRound(id,i);
    const req={environment:'test',address,confirmDigest:compiled.digest,credentials:{username:'demo',password:'demo',captcha:'1234'},businessData};
    const started=performance.now();
    const r=engine==='agentBrowser'
     ?await runBusiness(compiled,req,createAgentBrowserTransport?{createTransport:createAgentBrowserTransport}:{})
     :await runBusinessPlaywright(compiled,req);
    const elapsedMs=Math.round(performance.now()-started);
    const success=engine==='agentBrowser'
     ?checkDeterministicSuccess(compiled,r,{allFields:true,supplied:Object.keys(businessData)})
     :checkPlaywrightSuccess(compiled,r,{allFields:true,supplied:Object.keys(businessData)});
    if(!success&&process.env.BA_COMPARE_TRACE==='1')console.error('TRACE',engine,id,i,r.status,JSON.stringify(r.failedStep),r.phase);
    runs.push({iteration:i+1,success,status:r.status,failedStep:r.failedStep,elapsedMs,programElapsedMs:r.programElapsedMs,
     cliCalls:r.metrics?.cliCalls??0,apiCalls:r.metrics?.apiCalls??0,readbacks:r.metrics?.readbacks??0,
     retries:retryTotal(r),retryBreakdown:r.metrics?.retries??{},finalPhaseMs:r.metrics?.phases?.find(p=>p.kind==='final')?.elapsedMs??0});
   }
   const ok=runs.filter(r=>r.success);
   out.engines[engine][id]={firstAttemptSuccessRate:ok.length/rounds,successCount:ok.length,total:rounds,
    elapsed:summary(ok.map(r=>r.elapsedMs)),cliCalls:summary(runs.map(r=>r.cliCalls)),apiCalls:summary(runs.map(r=>r.apiCalls)),
    readbacks:summary(ok.map(r=>r.readbacks)),retries:summary(runs.map(r=>r.retries)),finalPhaseMs:summary(ok.map(r=>r.finalPhaseMs)),
    failureReasons:runs.filter(r=>!r.success).reduce((acc,r)=>{const k=r.failedStep?.code??'SUCCESS_CHECK_FAILED';acc[k]=(acc[k]??0)+1;return acc},{})};
   console.log('COMPARE',engine,id,JSON.stringify({rate:out.engines[engine][id].firstAttemptSuccessRate,p50:out.engines[engine][id].elapsed.p50Ms,retries:out.engines[engine][id].retries.avgMs,failures:out.engines[engine][id].failureReasons}));
  }
 }
}finally{
 server.kill();
 rmSync(root,{recursive:true,force:true});
}
writeFileSync(join(base,'docs/v038-playwright/performance-recompare.json'),JSON.stringify(out,null,2)+'\n');
console.log(JSON.stringify({rounds,output:'docs/v038-playwright/performance-recompare.json'},null,2));
