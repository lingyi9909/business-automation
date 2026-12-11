// M06: compare measured real pilot A/B only; no inferred model counts or synthetic benchmark claims.
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fail} from './business-runtime-assets.mjs';
export function comparePilot(input){
 if(!input||input.sameBusiness!==true||input.sameInput!==true||input.comparableEnvironment!==true||input.realTestBusiness!==true)fail('COMPARISON_NOT_COMPARABLE');
 const {a,b}=input;
 if(a?.mode!=='V0.2.3_AGENT'||b?.mode!=='V0.3.0_RUNTIME'||a.status!=='FORM_READY'||b.status!=='FORM_READY')fail('COMPARISON_REQUIRES_SUCCESS');
 const valid=v=>Number.isFinite(v)&&v>=0;
 const keys=['modelCalls','cliCalls','snapshots','batches','programElapsedMs','userElapsedMs'];
 for(const r of [a,b])for(const k of keys)if(r[k]!==undefined&&r[k]!==null&&(!valid(r[k])||k.endsWith('Calls')&&!Number.isInteger(r[k])))fail('COMPARISON_METRIC_INVALID',k);
 if(b.modelCallsFromProgram!==0)fail('COMPARISON_MODEL_CALLS_UNKNOWN');
 const results={};for(const k of keys){
  const x=a[k]??null,y=b[k]??null;results[k]={a:x,b:y,reductionPct:x!==null&&y!==null&&x>0?Math.round((x-y)/x*10000)/100:null};
 }
 const x=a.userElapsedMs,y=b.userElapsedMs;
 return {status:'MEASURED_COMPARISON',metrics:results,speedup:valid(x)&&valid(y)&&y>0?Math.round(x/y*100)/100:null,modelCallsFromProgram:0,source:'USER_REPORTED_REAL_TEST_MEASUREMENTS'};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{let n=0;const chunks=[];for await(const chunk of process.stdin){n+=chunk.length;if(n>65536)fail('INPUT_TOO_LARGE');chunks.push(chunk)}const result=comparePilot(JSON.parse(Buffer.concat(chunks).toString('utf8')));console.log(JSON.stringify(result))}
 catch(e){console.error(JSON.stringify({status:'STOPPED',error:e.code??'INPUT_INVALID'}));process.exitCode=1}
}
