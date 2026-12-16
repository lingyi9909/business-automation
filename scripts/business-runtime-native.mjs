import {cssOk} from './business-locator.mjs';
// Native transport for real test form preparation; follows V0.1.11's JSON protocol.
// No browser JS, raw shell execution, model calls, or persistent credential files.
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {discoverWindowsEnvironment} from './windows-fixture-preflight.mjs';
import {fail,validScope} from './business-runtime-assets.mjs';
const ref=v=>typeof v==='string'&&/^@e[1-9][0-9]{0,8}$/.test(v);
const sel=v=>ref(v)||cssOk(v);
const literal=v=>typeof v==='string'&&v.length<=256&&!v.startsWith('-')&&!/[\x00-\x1f\x7f]/.test(v);
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
function command(c,address){
 if(!Array.isArray(c))fail('NATIVE_COMMAND_INVALID');
 const [a,b,x]=c;
 if(a==='open'&&c.length===2&&b===address)return c;
 if(['close','snapshot'].includes(a)&&c.length===1)return c;
 if(a==='snapshot'&&b==='-s'&&cssOk(x)&&c.length===3)return c;
 if(a==='get'&&b==='count'&&cssOk(x)&&c.length===3)return c;
 if(a==='is'&&b==='visible'&&cssOk(x)&&c.length===3)return c;
 if(a==='press'&&['Enter','Tab','Escape','ArrowDown','ArrowUp','ArrowLeft','ArrowRight','End','Shift+Home','Backspace'].includes(b)&&c.length===2)return c;
 if(a==='wait'&&cssOk(b)&&x==='--state'&&['visible','hidden','detached'].includes(c[3])&&c.length===4)return c;
 if(a==='get'&&b==='url'&&c.length===2)return c;
 if(a==='get'&&['value','text','html'].includes(b)&&sel(x)&&c.length===3)return c;
 if(a==='is'&&['checked','visible','enabled'].includes(b)&&sel(x)&&c.length===3)return c;
 if(a==='get'&&b==='attr'&&sel(x)&&c.length===4&&/^(?:aria-[a-z-]+|title|class|id|readonly|disabled|type)$/.test(c[3]))return c;
 if(a==='scroll'&&['up','down'].includes(b)&&/^\d{1,4}$/.test(x)&&c[3]==='-s'&&cssOk(c[4])&&c.length===5)return c;
 if(a==='scrollintoview'&&sel(b)&&c.length===2)return c;
 if(['click','check','uncheck','focus','hover'].includes(a)&&sel(b)&&c.length===2)return c;
 if(['fill','select'].includes(a)&&sel(b)&&literal(x)&&c.length===3)return c;
 if(a==='type'&&sel(b)){
  const args=c.slice(2);if(args[0]==='--clear')args.shift();
  if(args[0]==='--delay'){args.shift();const delay=args.shift();if(!/^(?:[0-9]|[1-9][0-9]|100)$/.test(delay??''))fail('NATIVE_COMMAND_INVALID')}
  if(args.length===2&&args[0]==='--'&&literal(args[1])&&args[1].length)return c;
 }

 fail('NATIVE_COMMAND_INVALID');
}
// Same cap for runtime and isolated first-open probes; command deadlines remain bounded.
export const NATIVE_OPEN_BUDGET_MS=15000;
export const NATIVE_COMMAND_BUDGET_MS=15000;
export function nativeTransport({address,origin,session,metrics,ignoreHttpsErrors=new URL(address).protocol==='https:',run=spawnSync,discover=discoverWindowsEnvironment}){
 const exe=discover().approval.path;
 const dir=mkdtempSync(join(tmpdir(),'ba-form-ready-'));
 try{writeFileSync(join(dir,'agent-browser.json'),'{}',{flag:'wx',mode:0o600})}catch(e){rmSync(dir,{recursive:true,force:true});throw e}
 const env={};for(const [k,v] of Object.entries(process.env))if(/^(path|systemroot|windir|systemdrive|programfiles(?:\(x86\))?|programw6432|localappdata|appdata|userprofile|home|tmp|temp|tmpdir|lang|lc_all|display|xauthority)$/i.test(k))env[k]=v;
 const prefix=['--config',join(dir,'agent-browser.json'),'--session',session,'--allowed-domains',new URL(origin).hostname,'--json'];
 function raw(args,input,timeoutMs){
  metrics.cliCalls++;const bucket=args[0]==='get'||args[0]==='is'?args[0]+'.'+args[1]:args[0];metrics.cliKinds??={};metrics.cliKinds[bucket]=(metrics.cliKinds[bucket]??0)+1;const start=performance.now();
  const r=run(exe,[...prefix,...(args[0]==='open'?['--headed',...(new URL(address).protocol==='https:'&&ignoreHttpsErrors?['--ignore-https-errors']:[])]:[]),...args],{input,shell:false,windowsHide:true,cwd:dir,env,encoding:'utf8',timeout:Math.max(1,Math.min(args[0]==='open'?NATIVE_OPEN_BUDGET_MS:NATIVE_COMMAND_BUDGET_MS,timeoutMs??NATIVE_COMMAND_BUDGET_MS)),maxBuffer:1024*1024,stdio:[input===undefined?'ignore':'pipe','pipe','pipe']});
  metrics.cliElapsedMs+=Math.round(performance.now()-start);
  if(r.error?.code==='ETIMEDOUT')fail('CLI_TIMEOUT');
  // Classify certificate failures without emitting raw CLI output (which may contain sensitive data).
  const certificateError=value=>typeof value==='string'&&/(?:ERR_CERT_[A-Z_]+|ERR_SSL_PINNED_KEY_NOT_IN_CERT_CHAIN|CERTIFICATE_VERIFY_FAILED|certificate (?:verify failed|has expired|is not trusted|authority invalid)|self[- ]signed certificate|unable to verify (?:the first|local issuer) certificate|unable to get local issuer certificate)/i.test(value);
  let body;try{body=JSON.parse(r.stdout)}catch{}
  if(args[0]==='open'&&(r.status!==0||body?.success===false)&&[body?.error,r.stderr,r.stdout].some(certificateError))fail('HTTPS_CERTIFICATE_ERROR');
  // Only explicit native obstruction diagnostics authorize the M3 fallback.
  // Unknown process errors remain CLI_FAILED; never disclose raw output.
  if(args[0]==='click'&&!r.error&&(r.status!==0||body?.success===false)){
   const msg=typeof body?.error==='string'?body.error:'';
   if(/(?:is covered by <[a-z][a-z0-9-]*> at its click point)/i.test(msg)){const e=Error('CLI_FAILED');e.code='CLI_FAILED';e.nativeClickObstructed=true;throw e}
  }
  if(r.error||r.status!==0)fail('CLI_FAILED');
  if(body===undefined)fail('CLI_OUTPUT_UNSUPPORTED');return body;
 }
 function count(c){metrics.browserCommands++;if(c[0]==='snapshot'){metrics.snapshots++;if(c[1]==='-s')metrics.localSnapshots=(metrics.localSnapshots??0)+1;else metrics.fullSnapshots=(metrics.fullSnapshots??0)+1}}
 return {
  invoke(c,ms){command(c,address);if(c[0]==='press')fail('NATIVE_PRESS_CONTEXT_REQUIRED');count(c);const r=raw(c,undefined,ms);if(r?.success!==true||!object(r.data))fail('CLI_REJECTED');return r.data},
  batch(cs,ms){
   if(!Array.isArray(cs)||cs.length<1||cs.length>64)fail('BATCH_LIMIT');
   for(const [i,c] of cs.entries()){command(c,address);if(c[0]==='press'&&cs[i-1]?.[0]!=='focus'&&!(c[1]==='Shift+Home'&&cs[i-1]?.[0]==='press'&&cs[i-1][1]==='End'&&cs[i-2]?.[0]==='focus')&&!(c[1]==='Backspace'&&cs[i-1]?.[0]==='press'&&cs[i-1][1]==='Shift+Home'&&cs[i-2]?.[0]==='press'&&cs[i-2][1]==='End'&&cs[i-3]?.[0]==='focus'))fail('NATIVE_PRESS_CONTEXT_REQUIRED');if(['open','close','click'].includes(c[0]))fail('NATIVE_BATCH_ACTION_DENIED');count(c)}
   metrics.batches++;const rows=raw(['batch','--bail'],JSON.stringify(cs),ms);
   if(!Array.isArray(rows)||rows.length!==cs.length)fail('BATCH_RESULT_INCOMPLETE');
   return rows.map((r,i)=>{
    if(r?.success!==true||JSON.stringify(r.command)!==JSON.stringify(cs[i]))fail('BATCH_RESULT_MISMATCH');
    // V0.1.11 native CLI returns result; accept data for V0.2.2 compatible installations.
    const result=r.result??r.data;if(!object(result))fail('CLI_OUTPUT_UNSUPPORTED');return result;
   })
  },
  dispose(){rmSync(dir,{recursive:true,force:true})}
 };
}
