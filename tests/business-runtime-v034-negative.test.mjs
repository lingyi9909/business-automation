import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,cpSync,rmSync,realpathSync,readFileSync,writeFileSync} from 'node:fs';
import {spawn,spawnSync} from 'node:child_process';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';
import {requestFor} from '../fixtures/v032/pilot-assets.mjs';
import {createAntAssets,dataFor,systemId,businessId} from '../fixtures/v033/pilot-assets.mjs';
import {loadAssets,compileAssets} from '../scripts/business-runtime-assets.mjs';
import {runBusiness} from '../scripts/business-runtime.mjs';
import {nativeTransport} from '../scripts/business-runtime-native.mjs';
const cli=process.env.BA_V034_NATIVE_CLI;
const drawer='.ant-drawer-content',item=label=>drawer+' .ant-form-item:has(label[title="'+label+'"])';
const popup='.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)';
for(const [mode,key,expected] of [
 ['enter-close-drawer','async-org',['LOCATOR_NOT_FOUND','READBACK_MISMATCH','DROPDOWN_SCOPE_LOST','DROPDOWN_NOT_CLOSED','CONTROL_SCOPE_LOST','STATE_TIMEOUT']],
 ['foreign-select','type',['DROPDOWN_FOREIGN_OPEN']],
 ['foreign-picker','date',['POPUP_FOREIGN_OPEN']],
 ['multi-picker','date',['DROPDOWN_SCOPE_AMBIGUOUS','POPUP_FOREIGN_OPEN']],
 ['disabled-date','date',['PICKER_DATE_DISABLED']],
 ['disabled-time','time',['PICKER_TIME_DISABLED']],
 ['covered-virtual','virtual-org',['READBACK_MISMATCH','DROPDOWN_SCOPE_LOST','CLI_FAILED','DROPDOWN_CLICK_FAILED','DROPDOWN_OPTION_NOT_FOUND']]
]){
 test('R46 actual Ant negative '+mode,{skip:!cli,timeout:120000},async t=>{
  const base=realpathSync(mkdtempSync(join(tmpdir(),'ba-v034-negative-')));t.after(()=>rmSync(base,{recursive:true,force:true}));
  mkdirSync(join(base,'business-assets'));cpSync(fileURLToPath(new URL('../business-assets/templates/',import.meta.url)),join(base,'business-assets','templates'),{recursive:true});
  const {biz}=createAntAssets(base);
  const planPath=join(biz,'business-plan.json'),schemaPath=join(biz,'input-schema.json');
  const plan=JSON.parse(readFileSync(planPath,'utf8')),schema=JSON.parse(readFileSync(schemaPath,'utf8'));
  const form=plan.pages.find(p=>p.id==='form');
  const nav=plan.stages.slice(0,7);
  const action=plan.stages.find(s=>s.id==='choose-'+key||s.id==='pick-'+key);
  const final=plan.stages.at(-1);final.reads=final.reads.filter(r=>r.parameter===key);
  schema.fields=schema.fields.filter(f=>f.id===key);
  const before=[];
  if(mode==='foreign-select'){
   form.locators.foreignOpen={css:'.ant-form-item:has(label[title="业务状态"]) .ant-select-selector',role:'combobox'};
   form.locators.foreignReady={css:'.ant-form-item:has(label[title="业务状态"]) .ant-select-open'};
  }else if(mode==='foreign-picker'){
   form.locators.foreignOpen=form.locators['editable-date'];
   form.locators.foreignReady={css:'.ant-form-item:has(label[title="可输入日期"]) .ant-picker-focused'};
  }else if(mode==='multi-picker'){
   form.locators.foreignOpen={role:'button',name:'开启双浮层'};
   form.locators.foreignReady={role:'button',name:'双浮层已开启'};
  }
  if(form.locators.foreignOpen)before.push({id:'foreign-open',page:'form',mode:'single',actions:[{kind:'click',target:'foreignOpen'}],reads:[],timeoutMs:10000,waitState:{target:'foreignReady',expected:'visible'},dependsOn:[]});
  action.timeoutMs=['covered-virtual','enter-close-drawer'].includes(mode)?10000:15000;
  plan.stages=[...nav,...before,action,final];
  for(let i=0;i<plan.stages.length;i++)plan.stages[i].dependsOn=i?[plan.stages[i-1].id]:[];
  writeFileSync(planPath,JSON.stringify(plan));writeFileSync(schemaPath,JSON.stringify(schema));
  const c=compileAssets(loadAssets(base,systemId,businessId));
  const server=spawn(process.execPath,[fileURLToPath(new URL('../fixtures/v033/server.mjs',import.meta.url))],{stdio:['ignore','pipe','pipe']});t.after(()=>server.kill());
  const [first]=await once(server.stdout,'data');const port=Number(first.toString().trim());assert.ok(port>0);
  const address='http://127.0.0.1:'+port+'/?mode='+mode;
  let evidence=null;
  const createTransport=o=>{
   const n=nativeTransport({...o,discover:()=>({approval:{path:cli}})});
   return {...n,invoke(cmd,ms){
    if(cmd[0]==='close'){
     const read=(c)=>{try{return n.invoke(c,2000)}catch{return null}};
     const selected=label=>read(['get','count',item(label)+' .ant-select-selection-item'])?.count;
     const value=label=>read(['get','value',item(label)+' input'])?.value;
     evidence={type:selected('业务类型'),status:selected('业务状态'),virtual:selected('虚拟机构'),date:value('业务日期'),editable:value('可输入日期'),time:value('业务时间'),pickerCount:read(['get','count',popup])?.count,drawerVisible:read(['is','visible',drawer])?.visible??false,listOrg:read(['get','text','section[aria-label="列表查询区域"] .ant-form-item:has(label[title="机构名称"]) .ant-select-selection-item'])?.text};
    }
    return n.invoke(cmd,ms);
   }};
  };
  const value=mode==='covered-virtual'?'机构001':dataFor(0)[key];
  const r=await runBusiness(c,{...requestFor(c,undefined,address),businessData:{[key]:value}},{createTransport});
  console.log('V034_NEGATIVE '+mode+' '+JSON.stringify({status:r.status,failedStep:r.failedStep,evidence,modelCalls:r.modelCallsFromProgram}));
  assert.equal(r.status,'STOPPED');assert.ok(expected.includes(r.failedStep?.code),JSON.stringify(r.failedStep));
  assert.equal(r.modelCallsFromProgram,0);assert.ok(evidence);
  if(mode==='enter-close-drawer'){assert.equal(evidence.drawerVisible,false);assert.equal(evidence.listOrg,'列表机构');assert.equal(r.completedStages.includes('choose-async-org'),false);return}
  assert.equal(evidence.type,0);assert.equal(evidence.status,0);assert.equal(evidence.virtual,0);
  // A pending edit in a disabled time picker may show a transient value; do not treat it as committed.
  assert.equal(evidence.date,'');assert.equal(evidence.editable,'');
  if(mode==='multi-picker')assert.equal(evidence.pickerCount,2);
 });
}
