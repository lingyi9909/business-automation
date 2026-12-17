// Operator-only, read-only native CLI observation. No page writes, navigation, login or raw stdout export.
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync,mkdirSync,lstatSync,realpathSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {createInterface} from 'node:readline/promises';
import {discoverWindowsEnvironment} from './windows-fixture-preflight.mjs';
const fail=code=>{throw Error(code);};
export function scope(session,page){
  if(typeof session!=='string'||!/^ba-explore-[a-z0-9-]{8,64}$/.test(session))fail('EXPLORATION_SESSION_REQUIRED');
  let u;try{u=new URL(page);}catch{fail('INVALID_PAGE');}
  // Exact URL, no credentials/query/hash; query-based routes are deferred.
  if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.search||u.hash||u.href!==page)fail('INVALID_PAGE');
  return Object.freeze({session,page:u.href,host:u.hostname});
}
function decode(text){let r;try{r=JSON.parse(text);}catch{fail('CLI_OUTPUT_UNSUPPORTED');}if(!r||r.success!==true||!r.data||typeof r.data!=='object'||Array.isArray(r.data))fail('CLI_OUTPUT_UNSUPPORTED');return r.data;}
// Only role/name and count; never return raw snapshot, values, URL, session or ref IDs.
export function observe(s,invoke){
  const check=()=>{const d=decode(invoke(['get','url']));if(d.url!==s.page)fail('PAGE_MISMATCH');};
  check();const d=decode(invoke(['snapshot']));check();
  if(typeof d.snapshot!=='string'||!d.refs||typeof d.refs!=='object'||Array.isArray(d.refs)||Object.keys(d.refs).length>1000)fail('CLI_OUTPUT_UNSUPPORTED');
  const counts=new Map();
  for(const [key,r] of Object.entries(d.refs)){
    if(!/^e[1-9][0-9]{0,8}$/.test(key)||!r||typeof r.role!=='string'||typeof r.name!=='string'||r.role.length>80||r.name.length>4096)fail('CLI_OUTPUT_UNSUPPORTED');
    // Accessible names can still contain data: output for operator review only.
    const k=JSON.stringify([r.role,r.name]);counts.set(k,(counts.get(k)??0)+1);
  }
  return {status:'OPERATOR_REVIEW_REQUIRED',modelInputAuthorized:false,executionAuthorized:false,atomicityVerified:false,cliCommands:3,snapshots:1,modelCallsFromProgram:0,observations:[...counts].map(([k,count])=>{const [role,name]=JSON.parse(k);return {role,name,count};})};
}
function nativeInvoker(path,s,dir){const config=join(dir,'agent-browser.json');writeFileSync(config,'{}',{flag:'wx'});const env={};const allow=new Set(['path','systemroot','windir','systemdrive','programfiles','programfiles(x86)','programw6432','localappdata','appdata','userprofile','home','tmp','temp','tmpdir','lang','lc_all']);for(const [k,v] of Object.entries(process.env))if(allow.has(k.toLowerCase())&&v!==undefined)env[k]=v;
  return cmd=>{if(!['get,url','snapshot'].includes(cmd.join(',')))fail('NATIVE_OPERATION_DENIED');const r=spawnSync(path,['--config',config,'--session',s.session,'--allowed-domains',s.host,'--json',...cmd],{shell:false,windowsHide:true,windowsVerbatimArguments:false,cwd:dir,env,encoding:'utf8',timeout:15000,maxBuffer:256*1024,killSignal:'SIGKILL',stdio:['ignore','pipe','pipe']});if(r.error?.code==='ETIMEDOUT')fail('ACTION_TIMEOUT');if(r.error||r.status!==0)fail('CLI_FAILED');return r.stdout;};}
async function main(){if(process.argv.length!==2||!process.stdin.isTTY)fail('OPERATOR_INTERACTIVE_REQUIRED');const rl=createInterface({input:process.stdin,output:process.stdout});let dir;try{
  console.log('Use an existing isolated, authorized test session with synthetic data and no visible credentials. No browser navigation or writes will run.');
  if((await rl.question('Confirm this scope and review output before model use [Y/N]: ')).trim().toUpperCase()!=='Y')fail('OPERATOR_CANCELLED');
  const session=(await rl.question('Existing session (ba-explore-...): ')).trim();const page=(await rl.question('Exact current authorized test URL (no query/hash): ')).trim();const s=scope(session,page);
  let found;try{found=discoverWindowsEnvironment();}catch(e){if(e.message!=='AGENT_BROWSER_NOT_FOUND')throw e;found=discoverWindowsEnvironment((await rl.question('Existing agent-browser.exe full path: ')).trim());}
  dir=mkdtempSync(join(tmpdir(),'ba-observe-'));const r=observe(s,nativeInvoker(found.approval.path,s,dir));
  const reports=resolve(fileURLToPath(new URL('../reports/',import.meta.url)));mkdirSync(reports,{recursive:true});if(!lstatSync(reports).isDirectory()||lstatSync(reports).isSymbolicLink()||realpathSync(reports)!==reports)fail('REPORT_DIRECTORY_UNSAFE');
  const name=`observation-${randomUUID()}.json`;writeFileSync(join(reports,name),JSON.stringify(r,null,2)+'\n',{flag:'wx'});console.log(`Local operator review only: reports/${name}. Accessible names may contain sensitive information. Do not send raw report to model or Git.`);
}finally{rl.close();if(dir)rmSync(dir,{recursive:true,force:true});}}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(JSON.stringify({error:/^[A-Z_]+$/.test(e?.message??'')?e.message:'OBSERVATION_FAILED',executionAuthorized:false}));process.exitCode=1;});
