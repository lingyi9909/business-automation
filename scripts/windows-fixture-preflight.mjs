// 仅用于 Windows 合成测试启动；不接受业务配置、命令或可覆盖的信任目录。
import {realpathSync, lstatSync, mkdtempSync, writeFileSync, rmSync} from 'node:fs';
import {win32 as w, join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {readLimited} from '../dist/config.js';

// 固定受管理的 Windows 本地信任根；不从 PATH、环境变量、项目目录或用户输入读取批准记录。
export const TRUSTED_RECORD = 'C:\\ProgramData\\BusinessAutomation\\trusted-agent-browser.json';
const fail = code => { throw Error(code); };
const localPath = p => typeof p==='string' && p.length<=4096 && /^[A-Za-z]:\\/.test(p) && !/[\u0000-\u001f\u007f<>"|?*]/.test(p) && !p.slice(2).includes(':');
const equalPath = (a,b) => w.normalize(a).toLowerCase()===w.normalize(b).toLowerCase();
const versionPattern = /^(?:agent-browser\s+)?(v?\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.-]+)?)$/;
export const safeVersion = text => versionPattern.exec(text)?.[1]??'NONSTANDARD_OUTPUT_REDACTED';
export function parseTrustedRecord(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).sort().join(',')!=='path,schemaVersion,sha256,versionOutput'||raw.schemaVersion!==1||!localPath(raw.path)||w.basename(raw.path).toLowerCase()!=='agent-browser.exe'||typeof raw.sha256!=='string'||!/^[a-f0-9]{64}$/.test(raw.sha256)||typeof raw.versionOutput!=='string'||!raw.versionOutput.trim()||raw.versionOutput!==raw.versionOutput.trim()||raw.versionOutput.length>200||/[\u0000-\u001f\u007f]/.test(raw.versionOutput))fail('TRUSTED_APPROVAL_INVALID');
  return Object.freeze({path:raw.path,sha256:raw.sha256,versionOutput:raw.versionOutput});
}
// PATH 中仅查找明确的本地绝对路径与原生 exe，不执行 where、包装器、相对路径或网络文件。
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
function loadRecord(){
  if(!existing(TRUSTED_RECORD))fail('TRUSTED_APPROVAL_REQUIRED');
  try{
    // 固定信任目录及文件不得通过重解析点重定向；Windows ACL 由企业管理员部署及审核。
    for(const p of [w.dirname(w.dirname(TRUSTED_RECORD)),w.dirname(TRUSTED_RECORD)]){
      const s=lstatSync(p);if(!s.isDirectory()||s.isSymbolicLink()||!equalPath(p,realpathSync(p)))fail('TRUSTED_APPROVAL_INVALID');
    }
    return JSON.parse(readLimited(regularCanonical(TRUSTED_RECORD),8192).toString('utf8').replace(/^\uFEFF/,''));
  }catch{fail('TRUSTED_APPROVAL_INVALID');}
}
function digest(p){return createHash('sha256').update(readLimited(p,128*1024*1024)).digest('hex');}
function probeVersion(p){
  // 与现有适配器相同的固定版本参数及干净配置；不传递模型、代理或注入变量。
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
function chromeCandidates(env){
  return [...pathCandidates(env.Path??env.PATH,'chrome.exe'),...[env.ProgramFiles,env['ProgramFiles(x86)'],env.ProgramW6432,env.LOCALAPPDATA].filter(localPath).map(p=>w.join(p,'Google','Chrome','Application','chrome.exe'))];
}
// 依赖注入只供单元测试验证顺序；真实启动固定调用 discoverWindowsEnvironment()，不接受用户传入依赖。
export function createDiscovery({platform,nodeVersion,env,record,exists,canonical,hash,version}){
  return ()=>{
    const [major,minor]=nodeVersion.split('.').map(Number);
    if(platform!=='win32'||major!==22||minor<16)fail('WINDOWS_NODE22_REQUIRED');
    const approved=parseTrustedRecord(record());
    const detected=pathCandidates(env.Path??env.PATH,'agent-browser.exe').find(exists);
    // PATH 有冲突时拒绝，不能跳过未批准的候选；PATH 未配置才使用独立记录中的已批准路径。
    const selected=detected??approved.path;
    if(!exists(selected))fail('AGENT_BROWSER_NOT_FOUND');
    const p=canonical(selected);
    if(!localPath(p)||w.basename(p).toLowerCase()!=='agent-browser.exe'||!equalPath(p,approved.path))fail('NATIVE_EXECUTABLE_DENIED');
    if(hash(p)!==approved.sha256)fail('NATIVE_DIGEST_MISMATCH');
    const chrome=chromeCandidates(env).some(p=>{try{return exists(p)&&!!canonical(p);}catch{return false;}});
    if(!chrome)fail('CHROME_NOT_FOUND');
    const actual=version(p);
    if(actual!==approved.versionOutput)fail('CLI_VERSION_MISMATCH');
    if(hash(p)!==approved.sha256)fail('NATIVE_DIGEST_MISMATCH');
    // fixtureOnly 由程序生成。无可编辑运行 JSON；可信记录始终独立，实际版本探测后再次校验摘要。
    return {approval:Object.freeze({path:p,sha256:approved.sha256,versionOutput:actual,fixtureOnly:true}),environment:{node:'SUPPORTED',chromeDiscovery:'FOUND_PATH_OR_STANDARD_LOCATION',chrome:'OPERATOR_CONFIRMATION_REQUIRED',networkIsolation:'OPERATOR_CONFIRMATION_REQUIRED',approvedBinaryDigest:'MATCH',cliVersion:'MATCH',version:safeVersion(actual),agentBrowserDiscovery:detected?'PATH':'APPROVED_PATH_FALLBACK'}};
  };
}
export function discoverWindowsEnvironment(){
  return createDiscovery({platform:process.platform,nodeVersion:process.versions.node,env:process.env,record:loadRecord,exists:existing,canonical:regularCanonical,hash:digest,version:probeVersion})();
}
