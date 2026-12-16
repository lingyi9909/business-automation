// 合成测试专用：查找已安装原生工具，元数据只观测、不授权；不读取任何批准文件。
import {realpathSync,lstatSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {win32 as w,join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {readLimited} from '../dist/config.js';
const fail=code=>{throw Error(code);};
const localPath=p=>typeof p==='string'&&p.length<=4096&&/^[A-Za-z]:\\/.test(p)&&!/[\u0000-\u001f\u007f<>"|?*]/.test(p)&&!p.slice(2).includes(':');
const equalPath=(a,b)=>w.normalize(a).toLowerCase()===w.normalize(b).toLowerCase();
const versionPattern=/^(?:agent-browser\s+)?(v?\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.-]+)?)$/;
export const safeVersion=text=>typeof text==='string'&&versionPattern.exec(text)?.[1]||'NONSTANDARD_OUTPUT_REDACTED';
export function pathCandidates(pathValue,name){
  if(!['agent-browser.exe','chrome.exe'].includes(name))fail('NATIVE_EXECUTABLE_DENIED');
  return [...new Set(String(pathValue??'').split(';').map(p=>p.trim().replace(/^"(.*)"$/,'$1')).filter(localPath).map(p=>w.join(p,name)))];
}
function regularCanonical(p){
  if(!localPath(p))fail('NATIVE_EXECUTABLE_DENIED');
  const s=lstatSync(p);if(!s.isFile()||s.isSymbolicLink())fail('NATIVE_EXECUTABLE_DENIED');
  const canonical=realpathSync(p);if(!equalPath(p,canonical))fail('NATIVE_EXECUTABLE_DENIED');return canonical;
}
function existing(p){try{lstatSync(p);return true;}catch(e){if(e.code==='ENOENT'||e.code==='ENOTDIR')return false;throw e;}}
function chromeCandidates(env){return [...pathCandidates(env.Path??env.PATH,'chrome.exe'),...[env.ProgramFiles,env['ProgramFiles(x86)'],env.ProgramW6432,env.LOCALAPPDATA].filter(localPath).map(p=>w.join(p,'Google','Chrome','Application','chrome.exe'))];}
// 与 package.json engines 一致：接受 22.16.0 起的正式版本，不限制 major。
export function isSupportedNodeVersion(version){
  if(typeof version!=='string'||!/^\d+\.\d+\.\d+$/.test(version))return false;
  const [major,minor]=version.split('.').map(Number);
  return major>22||(major===22&&minor>=16);
}
// 仅在 PATH 未找到时接受操作员输入的本地原生 exe 路径；不解释 Shell 语法。
export function createDiscovery({platform,nodeVersion,env,exists,canonical}){
  return (fallback)=>{
    if(platform!=='win32')fail('WINDOWS_REQUIRED');
    if(!isSupportedNodeVersion(nodeVersion))fail('NODE_VERSION_UNSUPPORTED');
    const detected=pathCandidates(env.Path??env.PATH,'agent-browser.exe').find(exists);
    const selected=detected??(typeof fallback==='string'?fallback.trim().replace(/^"(.*)"$/,'$1'):undefined);
    if(!selected)fail('AGENT_BROWSER_NOT_FOUND');
    if(!localPath(selected)||w.basename(selected).toLowerCase()!=='agent-browser.exe')fail('NATIVE_EXECUTABLE_DENIED');
    if(!exists(selected))fail('AGENT_BROWSER_NOT_FOUND');
    const p=canonical(selected);
    if(!localPath(p)||w.basename(p).toLowerCase()!=='agent-browser.exe')fail('NATIVE_EXECUTABLE_DENIED');
    const chrome=chromeCandidates(env).some(p=>{try{return exists(p)&&!!canonical(p);}catch{return false;}});
    return {approval:Object.freeze({path:p,fixtureOnly:true}),environment:{node:'SUPPORTED',chromeDiscovery:chrome?'FOUND_PATH_OR_STANDARD_LOCATION':'NOT_FOUND_IN_STANDARD_LOCATIONS',chrome:'OPERATOR_CONFIRMATION_REQUIRED',networkIsolation:'OPERATOR_CONFIRMATION_REQUIRED',agentBrowserDiscovery:detected?'PATH':'OPERATOR_PATH',authorizationMode:'OPERATOR_CONFIRMED_FIXTURE_ONLY'}};
  };
}
export function discoverWindowsEnvironment(fallback){return createDiscovery({platform:process.platform,nodeVersion:process.versions.node,env:process.env,exists:existing,canonical:regularCanonical})(fallback);}
function digest(p){return createHash('sha256').update(readLimited(p,128*1024*1024)).digest('hex');}
function probeVersion(p){
  const dir=mkdtempSync(join(tmpdir(),'ba-preflight-'));
  try{
    const config=join(dir,'agent-browser.json');writeFileSync(config,'{}',{flag:'wx'});
    const env={};const allowed=new Set(['path','systemroot','windir','systemdrive','programfiles','programfiles(x86)','programw6432','localappdata','appdata','userprofile','home','tmp','temp','tmpdir','lang','lc_all']);
    for(const [k,v] of Object.entries(process.env))if(allowed.has(k.toLowerCase())&&v!==undefined)env[k]=v;
    const r=spawnSync(p,['--config',config,'--version'],{shell:false,windowsHide:true,windowsVerbatimArguments:false,cwd:dir,env,encoding:'utf8',timeout:5000,killSignal:'SIGKILL',maxBuffer:65536,stdio:['ignore','pipe','pipe']});
    if(r.error||r.status!==0||typeof r.stdout!=='string')fail('CLI_VERSION_PROBE_FAILED');
    return r.stdout.trim();
  }finally{rmSync(dir,{recursive:true,force:true});}
}
// 可选诊断：失败不阻塞页面测试；不返回原始版本文本或本地路径，不做匹配。
export function readNativeVersion(){return safeVersion(probeVersion(discoverWindowsEnvironment().approval.path))}
export function observeTool(path,{hash=digest,version=probeVersion}={}){
  const start=performance.now(),out={fingerprintPolicy:'OBSERVATION_ONLY',sha256:null,version:null,sha256Status:'NOT_AVAILABLE',versionStatus:'NOT_AVAILABLE'};
  try{const value=hash(path);if(typeof value==='string'&&/^[0-9a-f]{64}$/.test(value)){out.sha256=value;out.sha256Status='COLLECTED';}}catch{}
  try{out.version=safeVersion(version(path));out.versionStatus=out.version==='NONSTANDARD_OUTPUT_REDACTED'?'REDACTED':'COLLECTED';}catch{}
  return {...out,observationElapsedMs:Math.round(performance.now()-start),versionProbeAttempts:1};
}
