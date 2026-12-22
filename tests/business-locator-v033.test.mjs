import test from 'node:test';
import assert from 'node:assert/strict';
import {locatorOk,selectorFor,cssOk} from '../scripts/business-locator.mjs';
import {mkdtempSync,mkdirSync,cpSync,rmSync,readFileSync,writeFileSync,realpathSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createAntAssets,dataFor,systemId,businessId} from '../fixtures/v033/pilot-assets.mjs';
import {requestFor} from '../fixtures/v032/pilot-assets.mjs';
import {loadAssets,compileAssets,normalizeInput} from '../scripts/business-runtime-assets.mjs';
const scoped='.ant-drawer-content';
test('R38 old role/name and scoped anonymous role',()=>{
 assert.ok(locatorOk({role:'textbox',name:'名称'}));
 assert.ok(locatorOk({role:'combobox',name:'',scope:scoped}));
 assert.equal(locatorOk({role:'combobox',name:''}),false);
});
test('R38 stable ID, testid, placeholder and label-relative CSS share scope',()=>{
 for(const [locator,expected] of [[{id:'business-name'},'[id="business-name"]'],[{testid:'field-a'},'[data-testid="field-a"]'],[{placeholder:'请输入名称'},'[placeholder="请输入名称"]'],[{role:'combobox',label:'机构名称'},'.ant-form-item:has(label[title="机构名称"]) [role="combobox"]']]){
  assert.ok(locatorOk({...locator,scope:scoped}));assert.equal(selectorFor({...locator,scope:scoped}),scoped+' '+expected);
 }
});
test('R38 fallback must inherit scope; rejects ordinal or dynamic refs',()=>{
 assert.ok(locatorOk({css:'.field',scope:scoped,fallback:[{role:'textbox',name:'名称'}]}));
 assert.equal(locatorOk({css:'.field',scope:scoped,fallback:[{css:'.field',scope:'body'}]}),false);
 for(const x of ['@e12','div:nth-child(2)','input,button','div:first-child','div:last-of-type'])assert.equal(cssOk(x),false);
});
function fixture(t){
 const base=realpathSync(mkdtempSync(join(tmpdir(),'ba-v033-contract-')));
 t.after(()=>rmSync(base,{recursive:true,force:true}));
 mkdirSync(join(base,'business-assets'));
 cpSync(fileURLToPath(new URL('../business-assets/templates/',import.meta.url)),join(base,'business-assets/templates'),{recursive:true});
 const dirs=createAntAssets(base);const load=()=>compileAssets(loadAssets(base,systemId,businessId));
 const patch=fn=>{const p=join(dirs.biz,'business-plan.json'),a=JSON.parse(readFileSync(p,'utf8'));fn(a);writeFileSync(p,JSON.stringify(a))};
 return {load,patch};
}
test('R39 compiled Drawer fields and final reads retain scope; popup stays separate',t=>{
 const c=fixture(t).load(),s=c.stages.find(s=>s.id==='choose-org');
 assert.equal(s.actions[0].locator.scope,scoped);
 assert.equal(s.actions[0].dynamic.association.scope,scoped);
 assert.equal(s.reads[0].locator.scope,scoped);
 assert.ok(!s.actions[0].dynamic.scope.startsWith(scoped));
 assert.ok(c.stages.at(-1).reads.every(r=>r.locator.scope===scoped));
});
test('R40 keyboard requires associated search control',t=>{
 const x=fixture(t);x.patch(a=>delete a.stages.find(s=>s.id==='choose-async-org').actions[0].dynamic.association);
 assert.throws(x.load,{message:'CONFIG_INCOMPLETE'});
});
test('R40 virtual scroll bounded',t=>{
 const x=fixture(t);x.patch(a=>a.stages.find(s=>s.id==='choose-virtual-org').actions[0].dynamic.maxScroll=81);
 assert.throws(x.load,{message:'INVALID_DRAFT'});
});
test('R41 array types and ordered real calendar ranges reject invalid input',t=>{
 const c=fixture(t).load(),req={...requestFor(c),businessData:dataFor(0)};
 assert.equal(normalizeInput(c,req).data.tags.length,2);
 for(const p of [{tags:['标签甲','标签甲']},{range:['2027-01-02','2026-12-23']},{date:'2026-02-30'},{time:'24:00:00'},{datetime:'2026-12-12T12:00:00T12:00:00'}])assert.throws(()=>normalizeInput(c,{...req,businessData:{...req.businessData,...p}}),{message:'INPUT_INVALID'});
});
test('R41 range read requires both endpoints',t=>{
 const x=fixture(t);x.patch(a=>{a.stages.find(s=>s.id==='pick-range').reads[0].method='value'});
 assert.throws(x.load,{message:'CONFIG_INCOMPLETE'});
});

test('R45 anonymous locator inherits page scope through draft and compile',t=>{
 const x=fixture(t);x.patch(a=>{a.pages.find(p=>p.id==='form').locators.orgInput={role:'combobox',name:''}});
 assert.equal(x.load().stages.find(s=>s.id==='choose-org').actions[0].dynamic.association.scope,scoped);
});
test('R45 field scope composes with page scope',t=>{
 const x=fixture(t);x.patch(a=>{a.pages.find(p=>p.id==='form').locators.orgInput={role:'combobox',name:'',scope:'.ant-form-item:has(label[title="机构名称"])'}});
 assert.equal(x.load().stages.find(s=>s.id==='choose-org').actions[0].dynamic.association.scope,scoped+' .ant-form-item:has(label[title="机构名称"])');
});
test('R45 anonymous fallback inherits effective field scope',t=>{
 const x=fixture(t);x.patch(a=>{a.pages.find(p=>p.id==='form').locators.orgInput={css:'.missing',role:'combobox',scope:'.ant-form-item:has(label[title="机构名称"])',fallback:[{role:'combobox',name:''}]}});
 const loc=x.load().stages.find(s=>s.id==='choose-org').actions[0].dynamic.association;
 assert.ok(locatorOk(loc));assert.equal(loc.scope,scoped+' .ant-form-item:has(label[title="机构名称"])');assert.equal(loc.fallback[0].name,'');
});

test('R45 sibling relative selectors cannot escape inherited scope',()=>{
 assert.equal(locatorOk({css:'+ .foreign'},scoped),false);
 assert.equal(locatorOk({css:'input',scope:'~ .foreign'},scoped),false);
 assert.equal(locatorOk({css:'.missing',scope:scoped,fallback:[{css:'+ .foreign'}]}),false);
});
