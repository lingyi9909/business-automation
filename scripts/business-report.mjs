// Report composition only: no browser or model calls. Keep the original executor report intact.
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const status=new Set(['FORM_READY','STOPPED','UNKNOWN']);
const measurement=v=>Number.isSafeInteger(v)&&v>=0?v:'UNKNOWN';
const record=v=>v&&typeof v==='object'&&!Array.isArray(v);
export function summarizeExecution({deterministicReport=null,agentReport=null,totalModelCalls,totalElapsedMs}={}){
 if(!deterministicReport&&!agentReport)throw Error('REPORT_REQUIRED');
 if(deterministicReport&&(!record(deterministicReport)||!status.has(deterministicReport.status)||deterministicReport.executionMode&&deterministicReport.executionMode!=='DETERMINISTIC'))throw Error('DETERMINISTIC_REPORT_INVALID');
 if(agentReport&&(!record(agentReport)||!status.has(agentReport.status)))throw Error('AGENT_REPORT_INVALID');
 const d=deterministicReport,a=agentReport;
 return {executionMode:d?(a?'HYBRID':'DETERMINISTIC'):'AGENT',deterministicStatus:d?.status??'NOT_RUN',agentStatus:a?.status??'NOT_RUN',finalBusinessStatus:a?.status??d.status,
  deterministicCliCalls:d?measurement(d.metrics?.cliCalls??d.deterministicCliCalls):0,agentCliCalls:a?measurement(a.cliCalls):0,
  deterministicModelCalls:d?measurement(d.modelCallsFromProgram):0,agentModelCalls:a?measurement(a.modelCalls):0,
  deterministicElapsedMs:d?measurement(d.programElapsedMs):0,agentElapsedMs:a?measurement(a.elapsedMs):0,
  totalModelCalls:measurement(totalModelCalls),totalElapsedMs:measurement(totalElapsedMs),deterministicReport:d,agentReport:a};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const chunks=[];let size=0;for await(const chunk of process.stdin){size+=chunk.length;if(size>1024*1024)throw Error('REPORT_TOO_LARGE');chunks.push(chunk)}console.log(JSON.stringify(summarizeExecution(JSON.parse(Buffer.concat(chunks).toString('utf8')))))}catch(e){console.error(JSON.stringify({error:/^[A-Z_]+$/.test(e.message)?e.message:'REPORT_INVALID'}));process.exitCode=1}
}
