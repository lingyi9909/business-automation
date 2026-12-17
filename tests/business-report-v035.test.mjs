import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeExecution} from '../scripts/business-report.mjs';
const failed=()=>({status:'STOPPED',executionMode:'DETERMINISTIC',failedStep:{phase:'LOGIN',step:'open',code:'HTTPS_CERTIFICATE_ERROR'},metrics:{cliCalls:2},modelCallsFromProgram:0,programElapsedMs:700});
test('R50 hybrid success preserves original deterministic failure and measurements',()=>{
 const d=failed(),before=JSON.stringify(d),a={status:'FORM_READY',cliCalls:23,verifiedFields:12};
 const r=summarizeExecution({deterministicReport:d,agentReport:a});
 assert.equal(r.executionMode,'HYBRID');assert.equal(r.deterministicStatus,'STOPPED');assert.equal(r.finalBusinessStatus,'FORM_READY');assert.equal(r.deterministicCliCalls,2);assert.equal(r.agentCliCalls,23);assert.equal(r.deterministicModelCalls,0);assert.equal(r.agentModelCalls,'UNKNOWN');assert.equal(r.totalModelCalls,'UNKNOWN');assert.equal(r.totalElapsedMs,'UNKNOWN');assert.equal(JSON.stringify(r.deterministicReport),before);assert.equal(JSON.stringify(d),before);
});
test('R50 deterministic success does not imply zero total model calls',()=>{const r=summarizeExecution({deterministicReport:{...failed(),status:'FORM_READY'}});assert.equal(r.executionMode,'DETERMINISTIC');assert.equal(r.finalBusinessStatus,'FORM_READY');assert.equal(r.agentStatus,'NOT_RUN');assert.equal(r.agentCliCalls,0);assert.equal(r.totalModelCalls,'UNKNOWN')});
test('R50 agent only and unknown measurements',()=>{const r=summarizeExecution({agentReport:{status:'FORM_READY'},totalModelCalls:5,totalElapsedMs:2000});assert.equal(r.executionMode,'AGENT');assert.equal(r.deterministicStatus,'NOT_RUN');assert.equal(r.agentCliCalls,'UNKNOWN');assert.equal(r.totalModelCalls,5);assert.equal(r.totalElapsedMs,2000)});
test('R50 failed or unknown agent does not claim final success',()=>{for(const status of ['STOPPED','UNKNOWN'])assert.equal(summarizeExecution({deterministicReport:failed(),agentReport:{status}}).finalBusinessStatus,status)});
test('R50 invalid mode and unsupported status rejected',()=>{assert.throws(()=>summarizeExecution({}));assert.throws(()=>summarizeExecution({deterministicReport:{status:'FORM_READY',executionMode:'HYBRID'}}));assert.throws(()=>summarizeExecution({agentReport:{status:'SUCCESS'}}))});
