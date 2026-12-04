// Windows 专用合成验收。所有页面操作仅由 runFixture 的 agent-browser 白名单执行。
import {readFileSync,writeFileSync,realpathSync,lstatSync,mkdirSync,existsSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {join,basename,isAbsolute,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {runFixture} from '../dist/agent-browser-adapter.js';
import {readLimited} from '../dist/config.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const cases=[['form',null],['other','LOCATOR_NOT_FOUND'],['duplicate','LOCATOR_AMBIGUOUS']];
const codes=new Set('WINDOWS_NODE22_REQUIRED LOCAL_CONFIG_CREATED LOCAL_APPROVAL_REQUIRED NATIVE_EXECUTABLE_DENIED NATIVE_DIGEST_MISMATCH ISOLATED_TEST_CONFIRMATION_REQUIRED REPORT_DIRECTORY_UNSAFE FIXTURE_RUN_FAILED PARAMETER_INVALID STALE_REFERENCE UNSUPPORTED_LITERAL CLI_OUTPUT_UNSUPPORTED CLI_REJECTED LOCATOR_AMBIGUOUS LOCATOR_NOT_FOUND CANCELLED STAGE_TIMEOUT ACTION_TIMEOUT ADAPTER_STOPPED NATIVE_OPERATION_DENIED ADAPTER_BUSY CLI_OUTPUT_LIMIT CLI_START_FAILED CLI_EXIT_FAILED PAGE_MISMATCH CLI_VERSION_MISMATCH FIXTURE_CONFIG_ONLY VALIDATION_FAILED FIXTURE_SERVER_FAILED CONFIG_INVALID'.split(' '));
const safeCode=e=>codes.has(e)?e:'UNKNOWN_FAILURE';
// 只输出固定指标；不传递原始 CLI 输出、业务参数、路径、快照或环境变量。
export function summarizeCase(page,expected,r){
  const m=r.metrics;
  const passed=expected===null?r.status==='FIXTURE_VERIFIED'&&r.error===null&&r.atomicityVerified===false&&r.executeAuthorized===false&&m?.writeAttempts===3&&r.fieldConsistency==='REPEATED_READBACK_ONLY'&&m?.writeAcknowledged===3&&m?.readbacks===6&&m?.readbackPasses===2&&r.sessionCloseAcknowledged===true:
    r.status==='FAILED'&&r.atomicityVerified===false&&r.executeAuthorized===false&&r.error===expected&&m?.writeAttempts===0&&m?.writeAcknowledged===0;
  const metrics=m?Object.fromEntries(['commands','snapshots','cliElapsedMs','digestChecks','digestElapsedMs','processElapsedMs','writeAttempts','writeAcknowledged','readbacks','readbackPasses','errors','retries'].map(k=>[k,typeof m[k]==='number'&&Number.isFinite(m[k])&&m[k]>=0?m[k]:null])):null;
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
function checkLocal(){
  const [major,minor]=process.versions.node.split('.').map(Number);
  if(process.platform!=='win32'||major!==22||minor<16)throw Error('WINDOWS_NODE22_REQUIRED');
  const path=join(root,'native-fixture-approval.local.json');
  try{lstatSync(path);}catch(e){if(e.code!=='ENOENT')throw e;writeFileSync(path,readFileSync(join(root,'native-fixture-approval.template.json')),{flag:'wx'});throw Error('LOCAL_CONFIG_CREATED');}
  if(!lstatSync(path).isFile())throw Error('LOCAL_APPROVAL_REQUIRED');
  const a=JSON.parse(readLimited(path,8192).toString('utf8').replace(/^\uFEFF/,''));
  if(!a||Object.keys(a).sort().join(',')!=='fixtureOnly,path,sha256,versionOutput'||a.fixtureOnly!==true||typeof a.path!=='string'||!isAbsolute(a.path)||typeof a.sha256!=='string'||!(/^[0-9a-f]{64}$/.test(a.sha256))||typeof a.versionOutput!=='string'||!a.versionOutput.trim()||a.versionOutput.length>200||/[\u0000-\u001f\u007f]/.test(a.versionOutput))throw Error('LOCAL_APPROVAL_REQUIRED');
  const canonical=realpathSync(a.path);
  if(canonical!==a.path||basename(canonical).toLowerCase()!=='agent-browser.exe')throw Error('NATIVE_EXECUTABLE_DENIED');
  if(createHash('sha256').update(readLimited(canonical,128*1024*1024)).digest('hex')!==a.sha256)throw Error('NATIVE_DIGEST_MISMATCH');
  return Object.freeze(a);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const start=performance.now(),controller=new AbortController();const cancel=()=>controller.abort();
  process.once('SIGINT',cancel);process.once('SIGTERM',cancel);
  const report={schemaVersion:1,packageVersion:'0.1.5',mode:'windows-native-fixture',platform:process.platform,nodeVersion:process.versions.node,executeAuthorized:false,atomicityVerified:false,modelCallsFromProgram:0,externalModelCalls:'NOT_OBSERVED',environment:{chrome:'OPERATOR_CONFIRMATION_REQUIRED',networkIsolation:'OPERATOR_CONFIRMATION_REQUIRED'},status:'SUITE_FAILED',results:[]};
  try{
    const args=process.argv.slice(2);if(args.length!==1||!['--check','--isolated-fixture'].includes(args[0]))throw Error('ISOLATED_TEST_CONFIRMATION_REQUIRED');
    const a=checkLocal();report.environment.chromeDiscovery=[process.env.ProgramFiles,process.env['ProgramFiles(x86)'],process.env.LOCALAPPDATA].filter(Boolean).some(p=>existsSync(join(p,'Google','Chrome','Application','chrome.exe')))?'STANDARD_LOCATION_FOUND':'NOT_FOUND_IN_STANDARD_LOCATIONS';report.environment.approvedBinaryDigest='MATCH';report.environment.cliVersion='NOT_RUN';
    if(args[0]==='--check'){report.status='PREFLIGHT_PASSED';}
    else{report.environment.isolationAcknowledgedByOperator=true;Object.assign(report,await runSuite(a,controller.signal));report.environment.cliVersion=report.results.some(r=>r.metrics?.commands>1)?'MATCHED_FOR_PAGE_OPERATIONS':'NOT_CONFIRMED';if(report.environment.cliVersion==='MATCHED_FOR_PAGE_OPERATIONS'){const match=/^(?:agent-browser\s+)?(v?\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.-]+)?)$/.exec(a.versionOutput);report.environment.version=match?.[1]??'NONSTANDARD_OUTPUT_REDACTED';}}
  }catch(e){report.error=safeCode(e?.message);process.exitCode=2;}
  finally{process.removeListener('SIGINT',cancel);process.removeListener('SIGTERM',cancel);}
  report.durationMs=Math.round(performance.now()-start);
  // 每次新建报告，不覆盖之前的实际证据。仅固定安全目录，无任意输出路径参数。
  try{const dir=join(root,'reports');mkdirSync(dir,{recursive:true});if(!lstatSync(dir).isDirectory()||lstatSync(dir).isSymbolicLink()||realpathSync(dir)!==dir)throw Error('REPORT_DIRECTORY_UNSAFE');const name=`fixture-${randomUUID()}.json`;writeFileSync(join(dir,name),JSON.stringify(report,null,2)+'\n',{flag:'wx'});console.log(`Report: reports/${name}`);}catch{console.error('REPORT_WRITE_FAILED');process.exitCode=2;}
  console.log(JSON.stringify(report,null,2));
  if(report.status!=='SUITE_PASSED'&&report.status!=='PREFLIGHT_PASSED')process.exitCode=process.exitCode||1;
}
