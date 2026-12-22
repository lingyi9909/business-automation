import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleSettledRead} from '../scripts/business-runtime-values.mjs';
test('R64 marker transition between old value read and marker read is not settled',()=>{
 let marker=false,value='Expected';
 const order=[];
 const first=sampleSettledRead(()=>{order.push('value');const old=value;value='Wrong';marker=true;return {state:'PRESENT',ok:old==='Expected',actual:old}},()=>{order.push('marker');return marker});
 assert.deepEqual(order,['marker','value','marker']);
 assert.equal(first.ok,true);assert.equal(first.settled,false);assert.equal(first.sawUnsettled,true);
 const second=sampleSettledRead(()=>({state:'PRESENT',ok:value==='Expected',actual:value}),()=>marker);
 assert.equal(second.ok,false);assert.equal(second.settled,true);
 assert.equal(first.ok&&first.settled||second.ok&&second.settled,false);
});
test('R64 settled same value is accepted only after a complete settled sample',()=>{
 let marker=false;
 const first=sampleSettledRead(()=>{marker=true;return {state:'PRESENT',ok:true}},()=>marker);
 assert.equal(first.settled,false);
 const next=sampleSettledRead(()=>({state:'PRESENT',ok:true}),()=>marker);
 assert.equal(next.ok&&next.settled,true);
});
test('R64 marker disappearing during read and no-marker read',()=>{
 let marker=true;const r=sampleSettledRead(()=>{marker=false;return {ok:true}},()=>marker);
 assert.equal(r.settled,false);assert.equal(r.sawUnsettled,true);
 assert.deepEqual(sampleSettledRead(()=>({ok:true}),null),{ok:true,settled:true,sawUnsettled:false});
});
