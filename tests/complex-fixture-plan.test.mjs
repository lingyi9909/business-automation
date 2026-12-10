import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {once} from 'node:events';
import {validateComplexPlan} from '../dist/complex-fixture-plan.js';
import {createFixtureServer} from '../dist/agent-browser-adapter.js';
const text=readFileSync(new URL('../examples/native-fixture/complex-plan.json',import.meta.url),'utf8');
const reject=change=>{const p=JSON.parse(text);change(p);assert.throws(()=>validateComplexPlan(JSON.stringify(p)),/COMPLEX_CONFIG_INVALID/);};
test('T17 config freezes valid stages, data and independent readback binding',()=>{const p=validateComplexPlan(text);assert.equal(p.stages.length,11);assert.ok(Object.isFrozen(p.stages[0].actions[0]));assert.equal(p.stages.at(-1).reads.length,7);});
test('T17 config denies arbitrary command, scripts, selectors and navigation',()=>{reject(p=>p.stages[1].actions[0].kind='eval');reject(p=>p.stages[1].actions[0].argv=['anything']);reject(p=>p.stages[0].nextPage='https://example.com');reject(p=>p.stages[5].locators.date.selector='body');reject(p=>p.stages[1].waitState.target='--fn');});
test('T17 config rejects unordered dependency, duplicate locator, mixed structural batch',()=>{reject(p=>p.stages[2].dependsOn=[]);reject(p=>p.stages[1].locators.extra=p.stages[1].locators.name);reject(p=>p.stages[2].mode='batch');});
test('T17 config rejects missing readback, wrong value binding and skipped verification',()=>{reject(p=>p.stages.at(-1).reads.pop());reject(p=>p.stages.at(-1).reads[0].parameter='extra');reject(p=>p.stages.pop());reject(p=>p.data.radio=false);});
test('T17 complex fixture pages remain local and script-free, no form submit',async()=>{const server=createFixtureServer();server.listen(0,'127.0.0.1');await once(server,'listening');try{const url=`http://127.0.0.1:${server.address().port}`;for(const path of ['/complex-menu.html','/complex-form.html']){const r=await fetch(url+path);assert.equal(r.status,200);assert.match(r.headers.get('content-security-policy'),/script-src 'none'/);assert.match(r.headers.get('content-security-policy'),/form-action 'none'/);assert.doesNotMatch(await r.text(),/<script|<form/i);}assert.equal((await fetch(url+'/complex-form.html',{method:'POST'})).status,405);}finally{server.closeAllConnections();server.close();}});

test('V0111 state schema rejects arbitrary states, unbounded waits and skipped closure',()=>{reject(p=>p.stages[0].afterState.target='https://example.com');reject(p=>p.stages[1].waitState.expected='eval');reject(p=>p.stages[1].waitState.timeoutMs=60000);reject(p=>delete p.stages.at(-1).waitState);reject(p=>delete p.stages.find(s=>s.id==='close-popup').afterState);reject(p=>p.stages.at(-1).waitState.target='#fixture-popup-heading');});
