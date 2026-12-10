// V0.2.2 candidate. Local credentials are never returned to the model.
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {discoverWindowsEnvironment} from './windows-fixture-preflight.mjs';
import {loginCore} from './business-login-core.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const fail=code=>{throw Error(code)};
const parseOrigin=s=>{try{const u=new URL(s);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.origin:null}catch{return null}};
function decode(s){try{return JSON.parse(s)}catch{fail('CLI_OUTPUT_UNSUPPORTED')}}
function data(row){if(row?.success!==true||!row.data||typeof row.data!=='object'||Array.isArray(row.data))fail('CLI_REJECTED');return row.data}
function read(path){try{return JSON.parse(readFileSync(path,'utf8'))}catch{fail('LOCAL_CONFIG_UNREADABLE')}}
function env(){const o={};const keys=new Set(['path','systemroot','windir','systemdrive','programfiles','programfiles(x86)','programw6432','localappdata','appdata','userprofile','home','tmp','temp','tmpdir','lang','lc_all']);for(const [k,v] of Object.entries(process.env))if(keys.has(k.toLowerCase()))o[k]=v;return o}
export function adaptPlan(system,plan){
 if(system?.environment!=='test'||system.status!=='DRAFT'||plan?.status!=='DRAFT'||plan.systemId!==system.systemId||plan.credentialRef!==system.credentialRef)fail('TEST_LOGIN_CONFIG_INVALID');
 const locators={...plan.locators};
 for(const k of ['captchaReady','success','identity','failure']){const m=plan[k];if(m&&typeof m.target==='string'&&locators[m.target])locators[k]=locators[m.target];else if(k!=='failure')fail('LOGIN_MARKER_REQUIRED');else delete locators[k]}
 if(!['visible','present','initialized'].includes(plan.captchaReady.expected)||!['visible','present','authenticated'].includes(plan.success.expected)||plan.identity.expected!=='identity-match')fail('LOGIN_MARKER_UNSUPPORTED');
 return {environment:'test',pageFeatures:plan.pageFeatures,locators}
}
export function createTransport({exe,session,origin,dir,run=spawnSync}){
 const prefix=['--config',join(dir,'agent-browser.json'),'--session',session,'--allowed-domains',new URL(origin).hostname,'--json'];
 const call=(args,input)=>{const r=run(exe,[...prefix,...args],{input,shell:false,windowsHide:true,cwd:dir,env:env(),encoding:'utf8',timeout:15000,maxBuffer:256*1024,stdio:[input===undefined?'ignore':'pipe','pipe','pipe']});if(r.error||r.status!==0)fail('NATIVE_CLI_FAILED');return decode(r.stdout)};
 return {invoke:async cmd=>{if(!['get,url','snapshot'].includes(cmd.join(','))&&!(cmd[0]==='click'&&cmd.length===2&&/^@e[1-9][0-9]{0,8}$/.test(cmd[1]))&&!(cmd[0]==='get'&&cmd[1]==='text'&&cmd.length===3&&/^@e[1-9][0-9]{0,8}$/.test(cmd[2])))fail('NATIVE_OPERATION_DENIED');return data(call(cmd))},
 batch:async commands=>{if(!Array.isArray(commands)||commands.length<1||commands.length>2||commands.some(c=>!Array.isArray(c)||c.length!==3||c[0]!=='fill'||!/^@e[1-9][0-9]{0,8}$/.test(c[1])||typeof c[2]!=='string'))fail('NATIVE_OPERATION_DENIED');const rows=call(['batch','--bail'],JSON.stringify(commands));if(!Array.isArray(rows)||rows.length!==commands.length)fail('CLI_OUTPUT_UNSUPPORTED');for(let i=0;i<rows.length;i++){if(JSON.stringify(rows[i]?.command)!==JSON.stringify(commands[i]))fail('CLI_OUTPUT_UNSUPPORTED');data(rows[i])}return rows.map(()=>({success:true}))}}
}
async function main(){
 const [id,session,...extra]=process.argv.slice(2);
 if(extra.length||!id||!/^[a-z][a-z0-9-]{0,63}$/.test(id)||!session||!/^ba-explore-[a-z0-9-]{8,64}$/.test(session))fail('USAGE_SYSTEM_ID_SESSION');
 const local=read(join(root,'config','local','systems',id+'.json'));
 const base=join(root,'business-assets','local','systems',id);
 const system=read(join(base,'system.json')),plan=read(join(base,'login-plan.json'));
 if(local?.environment!=='test'||system.systemId!==id||local.systemId!==id||local.credentialRef!==system.credentialRef||parseOrigin(local.origin)!==local.origin)fail('TEST_LOGIN_CONFIG_INVALID');
 const adapted=adaptPlan(system,plan);
 const exe=discoverWindowsEnvironment(local.agentBrowserPath).approval.path;
 const dir=mkdtempSync(join(tmpdir(),'ba-login-'));
 try{writeFileSync(join(dir,'agent-browser.json'),'{}',{flag:'wx',mode:0o600});
 const result=await loginCore({plan:adapted,credential:local.credential,origin:local.origin,parseOrigin,...createTransport({exe,session,origin:local.origin,dir}),sleep});
 console.log(JSON.stringify(result));
 }finally{rmSync(dir,{recursive:true,force:true})}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{const known=new Set(['USAGE_SYSTEM_ID_SESSION','LOCAL_CONFIG_UNREADABLE','TEST_LOGIN_CONFIG_INVALID','LOGIN_MARKER_REQUIRED','LOGIN_MARKER_UNSUPPORTED','WINDOWS_REQUIRED','NODE_VERSION_UNSUPPORTED','AGENT_BROWSER_NOT_FOUND','NATIVE_EXECUTABLE_DENIED','NATIVE_CLI_FAILED','CLI_OUTPUT_UNSUPPORTED','CLI_REJECTED','NATIVE_OPERATION_DENIED','CREDENTIAL_INVALID','LOGIN_LOCATOR_REQUIRED','LOGIN_FEATURES_REQUIRED','PAGE_SCOPE_MISMATCH','SNAPSHOT_INVALID','LOCATOR_INVALID','LOCATOR_AMBIGUOUS','LOCATOR_NOT_FOUND','LOGIN_STATE_TIMEOUT','IDENTITY_MISMATCH','CAPTCHA_STATE_ALREADY_READY','LOGIN_LOCATOR_OVERLAP','CAPTCHA_STATE_LOST','CAPTCHA_NOT_READY','CAPTCHA_REQUEST_FAILED','LOGIN_EXPIRED','LOGIN_FAILED']);console.error(JSON.stringify({status:'STOPPED',error:known.has(e?.message)?e.message:'LOGIN_HELPER_FAILED',executionAuthorized:false}));process.exitCode=1});
