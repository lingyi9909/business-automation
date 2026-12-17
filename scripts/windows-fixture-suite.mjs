// Windows 专用合成验收。所有页面操作仅由 runFixture 的 agent-browser 白名单执行。
import {writeFileSync,realpathSync,lstatSync,mkdirSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {runFixture} from '../dist/agent-browser-adapter.js';
import {runComparison,extendedChoices} from './windows-fixture-performance.mjs';
import {discoverWindowsEnvironment,observeTool} from './windows-fixture-preflight.mjs';
import {createInterface} from 'node:readline/promises';
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const cases=[['form',null],['other','LOCATOR_NOT_FOUND'],['duplicate','LOCATOR_AMBIGUOUS']];
const codes=new Set('WINDOWS_REQUIRED NODE_VERSION_UNSUPPORTED TRUSTED_APPROVAL_REQUIRED TRUSTED_APPROVAL_INVALID AGENT_BROWSER_NOT_FOUND CHROME_NOT_FOUND CLI_VERSION_PROBE_FAILED LOCAL_APPROVAL_REQUIRED NATIVE_EXECUTABLE_DENIED NATIVE_DIGEST_MISMATCH ISOLATED_TEST_CONFIRMATION_REQUIRED REPORT_DIRECTORY_UNSAFE REPORT_WRITE_FAILED COMPLEX_CONFIG_INVALID FIXTURE_RUN_FAILED PARAMETER_INVALID STALE_REFERENCE UNSUPPORTED_LITERAL CLI_OUTPUT_UNSUPPORTED CLI_REJECTED LOCATOR_AMBIGUOUS LOCATOR_NOT_FOUND CANCELLED STAGE_TIMEOUT ACTION_TIMEOUT STATE_TIMEOUT STATE_INCONSISTENT ADAPTER_STOPPED NATIVE_OPERATION_DENIED ADAPTER_BUSY CLI_OUTPUT_LIMIT CLI_START_FAILED CLI_EXIT_FAILED PAGE_MISMATCH CLI_VERSION_MISMATCH FIXTURE_CONFIG_ONLY VALIDATION_FAILED FIXTURE_SERVER_FAILED CONFIG_INVALID'.split(' '));
const safeCode=e=>codes.has(e)?e:'UNKNOWN_FAILURE';
// 只输出固定指标；不传递原始 CLI 输出、业务参数、路径、快照或环境变量。
export function summarizeCase(page,expected,r){
  const m=r.metrics;
  const passed=expected===null?r.status==='FIXTURE_VERIFIED'&&r.error===null&&r.atomicityVerified===false&&r.executeAuthorized===false&&m?.writeAttempts===3&&r.fieldConsistency==='REPEATED_READBACK_ONLY'&&m?.writeAcknowledged===3&&m?.readbacks===6&&m?.readbackPasses===2&&r.sessionCloseAcknowledged===true:
    r.status==='FAILED'&&r.atomicityVerified===false&&r.executeAuthorized===false&&r.error===expected&&m?.writeAttempts===0&&m?.writeAcknowledged===0;
  const metrics=m?Object.fromEntries(['commands','batchCalls','batchCommands','snapshots','cliElapsedMs','digestChecks','digestElapsedMs','processElapsedMs','writeAttempts','writeAcknowledged','readbacks','readbackPasses','errors','retries'].map(k=>[k,typeof m[k]==='number'&&Number.isFinite(m[k])&&m[k]>=0?m[k]:null])):null;
  return {page,expected:expected??'FIXTURE_VERIFIED',outcome:passed?'PASS':'FAIL',status:r.status==='FIXTURE_VERIFIED'?'FIXTURE_VERIFIED':'FAILED',error:r.error===null?null:safeCode(r.error),fieldConsistency:r.fieldConsistency==='REPEATED_READBACK_ONLY'?'REPEATED_READBACK_ONLY':'NOT_VERIFIED',atomicityVerified:false,executeAuthorized:false,sessionCloseAcknowledged:r.sessionCloseAcknowledged===true,cleanupStatus:r.cleanupStatus==='NOT_NEEDED'?'NOT_NEEDED':'UNCONFIRMED',session:typeof r.session==='string'&&/^ba-fixture-[0-9a-f-]{36}$/.test(r.session)?r.session:null,durationMs:Number.isFinite(r.durationMs)?r.durationMs:null,metrics};
}
export async function runSuite(approval,signal,invoke=runFixture){
  const results=[];let stopped=false;
  for(const [page,expected] of cases){
    if(stopped||signal?.aborted){results.push({page,outcome:'NOT_RUN'});continue;}
    let row;try{row=summarizeCase(page,expected,await invoke(approval,page,{signal}));}catch{row={page,outcome:'FAIL',error:'FIXTURE_RUN_FAILED',cleanupStatus:'UNCONFIRMED'};}
    results.push(row);if(row.outcome!=='PASS')stopped=true;
  }
  return {status:results.every(r=>r.outcome==='PASS')?'SUITE_PASSED':'SUITE_FAILED',results};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const start=performance.now(),controller=new AbortController();
  const reportId=randomUUID();let checkpointIndex=0;
  const reportDirectory=()=>{const dir=join(root,'reports');mkdirSync(dir,{recursive:true});if(!lstatSync(dir).isDirectory()||lstatSync(dir).isSymbolicLink()||realpathSync(dir)!==dir)throw Error('REPORT_DIRECTORY_UNSAFE');return dir;};
  const persist=(data,suffix)=>{const name=`fixture-${reportId}${suffix}.json`;try{writeFileSync(join(reportDirectory(),name),JSON.stringify(data,null,2)+'\n',{flag:'wx',flush:true});}catch{throw Error('REPORT_WRITE_FAILED');}return name;};const cancel=()=>controller.abort();
  process.once('SIGINT',cancel);process.once('SIGTERM',cancel);
  const report={schemaVersion:1,packageVersion:'0.1.11',mode:'windows-native-fixture',platform:process.platform,nodeVersion:process.versions.node,executeAuthorized:false,atomicityVerified:false,modelCallsFromProgram:0,externalModelCalls:'NOT_OBSERVED',environment:{chrome:'OPERATOR_CONFIRMATION_REQUIRED',networkIsolation:'OPERATOR_CONFIRMATION_REQUIRED'},status:'SUITE_FAILED',results:[]};
  try{
    const args=process.argv.slice(2);if(args.length!==1||!['--check','--interactive','--quick','--performance','--extended','--complex'].includes(args[0]))throw Error('ISOLATED_TEST_CONFIRMATION_REQUIRED');
    const interactive=args[0]!=='--check';const performanceMode=['--quick','--performance','--extended','--complex'].includes(args[0]);let io;
    try{
      let discovered;
      try{discovered=discoverWindowsEnvironment();}catch(e){
        if(e.message!=='AGENT_BROWSER_NOT_FOUND'||!interactive||!process.stdin.isTTY)throw e;
        io=createInterface({input:process.stdin,output:process.stdout});
        const path=await io.question('agent-browser.exe not found on PATH. Enter its installed absolute path: ',{signal:controller.signal});
        discovered=discoverWindowsEnvironment(path);
      }
      const {approval:a,environment}=discovered;Object.assign(report.environment,environment);
      if(!interactive){report.status='PREFLIGHT_PASSED';}
      else{
        if(!process.stdin.isTTY)throw Error('ISOLATED_TEST_CONFIRMATION_REQUIRED');
        io??=createInterface({input:process.stdin,output:process.stdout});
        console.log('Detected agent-browser: '+a.path);
        if(environment.chromeDiscovery!=='FOUND_PATH_OR_STANDARD_LOCATION')console.log('Chrome not found in standard locations. Confirm your existing isolated Chrome installation.');
        const answer=await io.question('Confirm this installed agent-browser and isolated Chrome (no real business sessions, credentials or network access), run fixture tests? [Y/N] ',{signal:controller.signal});
        if(answer.trim().toUpperCase()!=='Y'||controller.signal.aborted)throw Error('CANCELLED');
        let selection=args[0]==='--complex'?'complex':'all';
        if(args[0]==='--extended'){
          const choice=await io.question('Extended scale [10/20/30/all/complex; optional 10-baseline or 10-batch, etc.; Enter=all]: ',{signal:controller.signal});
          selection=choice.trim().toLowerCase()||'all';if(!extendedChoices.includes(selection))throw Error('PARAMETER_INVALID');
        }
        io.close();io=undefined;
        report.environment.isolationAcknowledgedByOperator=true;
        Object.assign(report.environment,observeTool(a.path));
        const executionStart=performance.now();if(performanceMode){
          report.mode='windows-native-performance';const kind=args[0]==='--quick'?'quick':['--extended','--complex'].includes(args[0])?'extended':'standard';
          let latest=null,lastKey='',roundStart=performance.now();
          const show=()=>{if(!latest)return;const d=latest.diagnostic;console.log(`[${latest.index}/${latest.total}] ${latest.page} ${latest.strategy} ${d?.phase??latest.event} ${d?.command??''} #${d?.commandIndex??0} ${d?.target??''} ${d?.expectedState??''}/${d?.actualState??''} | round ${Math.round((performance.now()-roundStart)/1000)}s | total ${Math.round((performance.now()-executionStart)/1000)}s`);};
          const timer=setInterval(show,5000);try{
            Object.assign(report,await runComparison(a,controller.signal,{kind,selection,progress:event=>{latest=event;if(event.event==='start'){roundStart=performance.now();lastKey='';show();}else if(event.event==='complete'){console.log(`[${event.index}/${event.total}] ${event.outcome} ${event.durationMs??'?'}ms ${event.error??''}`);latest=null;}else if(event.diagnostic?.phase!==lastKey){lastKey=event.diagnostic?.phase;show();}},checkpoint:partial=>{
              Object.assign(report,partial);const name=persist({...report,executionElapsedMs:Math.round(performance.now()-executionStart)},`-checkpoint-${String(++checkpointIndex).padStart(3,'0')}`);console.log(`Checkpoint: reports/${name}`);
            }}));
          }finally{clearInterval(timer);}
        }else Object.assign(report,await runSuite(a,controller.signal));
        report.executionElapsedMs=Math.round(performance.now()-executionStart);
        const rows=report.results;
        // 汇总已经完成的独立样本；未运行样本不计入。
        const observed=rows.filter(r=>r.metrics);
        report.browserMetrics=observed.length?Object.fromEntries(['commands','batchCalls','batchCommands','snapshots','cliElapsedMs','processElapsedMs','readbacks','errors','retries'].map(k=>[k,observed.every(r=>typeof r.metrics[k]==='number')?observed.reduce((n,r)=>n+r.metrics[k],0):null])):null;
      }
    }finally{io?.close();}
  }catch(e){report.error=controller.signal.aborted?'CANCELLED':safeCode(e?.message);process.exitCode=2;if(report.error==='NODE_VERSION_UNSUPPORTED')console.error('Node.js >=22.16.0 required (24.x supported). Detected: '+process.versions.node);if(report.error==='WINDOWS_REQUIRED')console.error('Windows is required for this fixture launcher.');}
  finally{process.removeListener('SIGINT',cancel);process.removeListener('SIGTERM',cancel);if(report.status==='PERFORMANCE_RUNNING'){report.status='PERFORMANCE_FAILED';report.stopReason=report.error??'REPORT_WRITE_FAILED';}}
  report.durationMs=Math.round(performance.now()-start);
  // 每次新建报告，不覆盖之前的实际证据。仅固定安全目录，无任意输出路径参数。
  try{const name=persist(report,'');console.log(`Report: reports/${name}`);}catch{console.error('REPORT_WRITE_FAILED');process.exitCode=2;}
  console.log(JSON.stringify(report,null,2));
  if(report.status!=='SUITE_PASSED'&&report.status!=='PREFLIGHT_PASSED'&&report.status!=='PERFORMANCE_PASSED')process.exitCode=process.exitCode||1;
}
