// 仅固定合成页；所有浏览器操作仍由原生 CLI 适配器完成。
import {runFixture} from '../dist/agent-browser-adapter.js';
const metricNames=['commands','batchCalls','batchCommands','snapshots','readbacks','writeAttempts','writeAcknowledged','readbackPasses','errors','retries','processElapsedMs','cliElapsedMs'];
const number=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
const metrics=m=>m?Object.fromEntries(metricNames.map(k=>[k,number(m[k])])):null;
export function statistics(values){
  if(!values.length||values.some(x=>number(x)===null))return null;
  const sorted=[...values].sort((a,b)=>a-b),n=sorted.length;
  return {n,median:n%2?sorted[(n-1)/2]:(sorted[n/2-1]+sorted[n/2])/2,p95:sorted[Math.ceil(n*.95)-1],min:sorted[0],max:sorted[n-1]};
}
export function summarizeSamples(rows){
  if(rows.length!==10)return null;
  return {durationMs:statistics(rows.map(r=>r.durationMs)),...Object.fromEntries(metricNames.map(k=>[k,statistics(rows.map(r=>r.metrics?.[k]))]))};
}
const allowedErrors=new Set('BATCH_BAIL_UNVERIFIED CLI_OUTPUT_UNSUPPORTED CLI_REJECTED CLI_EXIT_FAILED PAGE_MISMATCH STALE_REFERENCE VALIDATION_FAILED LOCATOR_NOT_FOUND LOCATOR_AMBIGUOUS ACTION_TIMEOUT STAGE_TIMEOUT CANCELLED NATIVE_EXECUTABLE_DENIED NATIVE_OPERATION_DENIED CLI_START_FAILED CLI_OUTPUT_LIMIT FIXTURE_RUN_FAILED PARAMETER_INVALID CONFIG_INVALID FIXTURE_CONFIG_ONLY UNSUPPORTED_LITERAL ADAPTER_STOPPED ADAPTER_BUSY LOCAL_APPROVAL_REQUIRED'.split(' '));
function positive(r,n=3,times=1){const m=r?.metrics;return r?.status==='FIXTURE_VERIFIED'&&r.error===null&&r.executeAuthorized===false&&r.atomicityVerified===false&&r.sessionCloseAcknowledged===true&&r.modelCallsFromProgram===0&&r.fieldConsistency==='REPEATED_READBACK_ONLY'&&m?.writeAttempts===n*times&&m?.writeAcknowledged===n*times&&m?.readbacks===n*2*times&&m?.readbackPasses===2*times;}
function negative(r,error){return r?.status==='FAILED'&&r.error===error&&r.executeAuthorized===false&&r.atomicityVerified===false&&r.metrics?.writeAttempts===0&&r.metrics?.writeAcknowledged===0;}
function safeRow(r,pass){return {outcome:pass?'PASS':'FAIL',status:r?.status==='FIXTURE_VERIFIED'?'FIXTURE_VERIFIED':'FAILED',error:r?.error===null?null:allowedErrors.has(r?.error)?r.error:'UNKNOWN_FAILURE',durationMs:number(r?.durationMs),metrics:metrics(r?.metrics),session:typeof r?.session==='string'&&/^ba-fixture-[0-9a-f-]{36}$/.test(r.session)?r.session:null,sessionCloseAcknowledged:r?.sessionCloseAcknowledged===true,cleanupStatus:r?.cleanupStatus==='NOT_NEEDED'?'NOT_NEEDED':'UNCONFIRMED',modelCallsFromProgram:r?.modelCallsFromProgram===0?0:null,externalModelCalls:'NOT_OBSERVED'};}
export async function runPerformance(approval,signal,invoke=runFixture,progress=()=>{}){
  const report={status:'PERFORMANCE_FAILED',atomicityVerified:false,executeAuthorized:false,modelCallsFromProgram:0,externalModelCalls:'NOT_OBSERVED',historicalBaseline:{durationMs:22451,commands:42,snapshots:6,processElapsedMs:22367,source:'USER_REPORTED_V018_WINDOWS'},capabilities:{batch:'NOT_RUN',compact:'NOT_RUN',dynamicLinkage:'NOT_RUN'},checks:[],cold:{baseline:[],batch:[]},warm:{baseline:null,batch:null},extended:[],statistics:{},failureCount:0,stopReason:null};
  const run=async(page,strategy,extra={})=>{if(signal?.aborted)return {status:'FAILED',error:'CANCELLED'};try{return await invoke(approval,page,{signal,strategy,stageTimeoutMs:600000,...extra});}catch{return {status:'FAILED',error:'FIXTURE_RUN_FAILED'};}};
  const stop=reason=>{report.stopReason=reason;report.failureCount++;return report;};
  const check=async(page,strategy,expected)=>{progress(`${strategy}: ${page}`);const r=await run(page,strategy);const ok=expected?negative(r,expected):positive(r);report.checks.push({page,strategy,...safeRow(r,ok)});return ok;};
  // 先确认原路径三例，后确认候选 batch 的正常顺序、全部值及受控只读 bail 负例。
  for(const [page,error] of [['form',null],['other','LOCATOR_NOT_FOUND'],['duplicate','LOCATOR_AMBIGUOUS']])if(!await check(page,'baseline',error))return stop('BASELINE_CHECK_FAILED');
  if(!await check('form','batch-probe',null)){report.capabilities.batch='UNVERIFIED';return stop('BATCH_CAPABILITY_UNVERIFIED');}
  report.capabilities.batch='OBSERVED_ON_FIXTURE';
  for(const [page,error] of [['form',null],['other','LOCATOR_NOT_FOUND'],['duplicate','LOCATOR_AMBIGUOUS']])if(!await check(page,'batch',error))return stop('BATCH_CHECK_FAILED');
  // compact 可选，单独测试。失败则记录并停止该能力验证；继续使用完整快照的独立测试，不重试失败会话。
  const compact=await run('form','compact-probe');const compactOK=positive(compact);report.checks.push({page:'form',strategy:'compact-probe',...safeRow(compact,compactOK)});report.capabilities.compact=compactOK?'OBSERVED_ON_FIXTURE':'UNVERIFIED';
  if(!compactOK){if(compact.error==='CANCELLED'||!['CLI_EXIT_FAILED','CLI_REJECTED','CLI_OUTPUT_UNSUPPORTED','LOCATOR_NOT_FOUND','LOCATOR_AMBIGUOUS'].includes(compact.error))return stop('COMPACT_UNEXPECTED_FAILURE');report.failureCount++;}
  // 交替模式、相同参数与页面。新命名会话是 cold proxy，不宣称 OS/Chrome 进程必然冷启动。
  for(let i=0;i<10;i++)for(const strategy of i%2===0?['baseline','batch']:['batch','baseline']){
    progress(`Fresh session ${i+1}/10: ${strategy}`);const r=await run('form',strategy),ok=positive(r);report.cold[strategy].push(safeRow(r,ok));if(!ok)return stop('COLD_RUN_FAILED');
  }
  for(const strategy of ['baseline','batch']){
    progress(`Reused session: ${strategy} (1 warmup + 10 samples)`);const r=await run('form',strategy,{warmRuns:10});const ok=positive(r,3,11)&&r.samples?.length===11;
    const samples=(r.samples??[]).slice(0,11).map(s=>({durationMs:number(s.durationMs),metrics:metrics(s.metrics)}));
    report.warm[strategy]={...safeRow(r,ok),warmup:samples[0]??null,samples:samples.slice(1)};if(!ok)return stop('WARM_RUN_FAILED');
  }
  for(const n of [10,20,30])for(const strategy of ['baseline','batch']){
    progress(`Extended static ${n}: ${strategy}`);const r=await run(`form${n}`,strategy),ok=positive(r,n);report.extended.push({fields:n,strategy,...safeRow(r,ok)});if(!ok)return stop('EXTENDED_RUN_FAILED');
  }
  for(const strategy of ['baseline','batch'])report.statistics[strategy]={freshSession:summarizeSamples(report.cold[strategy]),reusedSession:summarizeSamples(report.warm[strategy].samples)};
  report.status='PERFORMANCE_PASSED';return report;
}
