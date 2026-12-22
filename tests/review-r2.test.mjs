import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {executeMock,taskContext,configDigest} from '../dist/runner.js';
import {MockBrowser} from '../dist/mock.js';
const load=n=>JSON.parse(readFileSync(new URL(`../examples/pilot-business/${n}.json`,import.meta.url),'utf8'));
const setup=()=>{const c=load('config'),t=load('task');return {c,t,b:new MockBrowser(load('mock-page'),taskContext(t))};};
const writes=b=>b.calls.filter(x=>['fill','select'].includes(x.action)).length;
// 故意同步阻塞事件循环：不让 setTimeout 回调有机会先运行。
function block(ms){const end=performance.now()+ms;while(performance.now()<end){/* 故障注入 */}}
function failed(r,code){assert.equal(r.executionStatus,'FAILED');assert.equal(r.checkpoint,'NONE');assert.equal(r.error.code,code);assert.equal(r.cleanupStatus,'CONFIRMED');}
test('R14 首次 capture 同步阻塞80ms，阶段20ms、操作10ms，不填写',async()=>{
  const {c,t,b}=setup();const orig=b.capture.bind(b);let signal;
  b.capture=(l,s)=>{signal=s;block(80);return orig(l,s);};
  const r=await executeMock(c,t,b,{operationTimeoutMs:10,stageTimeoutMs:20});
  failed(r,'STAGE_TIMEOUT');assert.ok(r.durationMs>=80);assert.equal(writes(b),0);assert.equal(signal.aborted,true);
  assert.deepEqual(b.calls.map(x=>x.action),['capture','cancel']);
});
test('R14 单操作同步超时，阶段仍有余量，不填写',async()=>{
  const {c,t,b}=setup();const orig=b.capture.bind(b);let signal;
  b.capture=(l,s)=>{signal=s;block(80);return orig(l,s);};
  const r=await executeMock(c,t,b,{operationTimeoutMs:10,stageTimeoutMs:2000});
  failed(r,'ACTION_TIMEOUT');assert.equal(writes(b),0);assert.equal(signal.aborted,true);
  assert.deepEqual(b.calls.map(x=>x.action),['capture','cancel']);
});
test('R14 最后 confirm 同步超时，不能返回 FORM_READY',async()=>{
  const {c,t,b}=setup();const orig=b.confirm.bind(b);b.confirm=(...a)=>{block(100);return orig(...a);};
  const r=await executeMock(c,t,b,{operationTimeoutMs:50,stageTimeoutMs:2000});
  failed(r,'ACTION_TIMEOUT');assert.equal(writes(b),3);assert.equal(r.evidence.some(e=>e.action==='final-read'),false);
});
test('R14 同步阻塞后抛其他错误仍报告超时',async()=>{
  const {c,t,b}=setup();b.capture=()=>{block(80);throw Error('adapter failure');};
  const r=await executeMock(c,t,b,{operationTimeoutMs:10,stageTimeoutMs:2000});
  failed(r,'ACTION_TIMEOUT');assert.equal(writes(b),0);
});
test('R14 首次填写已发生但同步超时，禁止后续填写且不宣称回滚',async()=>{
  const {c,t,b}=setup();const orig=b.fill.bind(b);b.fill=async(...a)=>{await orig(...a);block(100);};
  const r=await executeMock(c,t,b,{operationTimeoutMs:50,stageTimeoutMs:2000});
  failed(r,'ACTION_TIMEOUT');assert.equal(writes(b),1);assert.equal(b.elements[1].value,'TEST001');assert.equal(r.evidence[0].status,'ATTEMPTED');
});
// R16 当前 Mock 缺省字段保留的边界测试；不代表真实业务允许残留。
function optional(){const {c,t,b}=setup();c.fields.merchantName.required=false;c.steps.splice(1,1);delete t.businessData.merchantName;t.configDigest=configDigest(c);b.elements[2].value='OLD';return {c,t,b:new MockBrowser(b.elements,taskContext(t))};}
test('R16 缺省选填字段无步骤时 Mock 保留原值且不声称已验证',async()=>{
  const {c,t,b}=optional();const r=await executeMock(c,t,b);assert.equal(r.checkpoint,'FORM_READY');assert.equal(b.elements[2].value,'OLD');assert.equal(r.evidence.some(e=>e.target==='merchant.name'),false);
});
test('R16 显式空字符串是输入值，需要映射、填写与回读',async()=>{
  const {c,t,b}=optional();c.steps.push({action:'fill',target:'merchant.name',value:'${businessData.merchantName}'});t.businessData.merchantName='';t.configDigest=configDigest(c);const bound=new MockBrowser(b.elements,taskContext(t));
  const r=await executeMock(c,t,bound);assert.equal(r.checkpoint,'FORM_READY');assert.equal(bound.elements[2].value,'');assert.ok(r.evidence.some(e=>e.target==='merchant.name'&&e.action==='final-read'&&e.verified));
});
