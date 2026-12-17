import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,cpSync,rmSync,realpathSync} from 'node:fs';
import {spawn,spawnSync} from 'node:child_process';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';
import {requestFor} from '../fixtures/v032/pilot-assets.mjs';
import {createAntAssets,dataFor,systemId,businessId} from '../fixtures/v033/pilot-assets.mjs';
import {loadAssets,compileAssets} from '../scripts/business-runtime-assets.mjs';
import {runBusiness,logoutBusiness} from '../scripts/business-runtime.mjs';
import {initWorkspace,migrateLegacy} from '../scripts/business-workspace.mjs';
import {nativeTransport} from '../scripts/business-runtime-native.mjs';
const cli=process.env.BA_V033_NATIVE_CLI;
for(const i of Array.from({length:2*Number(process.env.BA_V034_ROUNDS||1)},(_,n)=>n%2)){
test('V033 actual Ant Design full business '+i,{skip:!cli,timeout:600000},async t=>{
 const base=realpathSync(mkdtempSync(join(tmpdir(),'ba-v033-native-')));t.after(()=>rmSync(base,{recursive:true,force:true}));
 mkdirSync(join(base,'business-assets'));cpSync(fileURLToPath(new URL('../business-assets/templates/',import.meta.url)),join(base,'business-assets','templates'),{recursive:true});
 createAntAssets(base,{scopedProbes:process.env.BA_V034_SCOPED==='1',overlayCycles:Number(process.env.BA_V034_OVERLAYS||0)});
 let c=compileAssets(loadAssets(base,systemId,businessId));
 if(process.env.BA_M1_MIGRATED==='1'){const workspace=realpathSync(mkdtempSync(join(tmpdir(),'ba-m1-独立 知识-')));t.after(()=>rmSync(workspace,{recursive:true,force:true}));initWorkspace(workspace);const migration=migrateLegacy(workspace,join(base,'business-assets','local'));const next=compileAssets(loadAssets(join(workspace,'legacy'),systemId,businessId));assert.deepEqual(next,c);console.log('M1_MIGRATED_IR '+JSON.stringify({files:migration.files,digestUnchanged:next.digest===c.digest}));c=next;}
 const server=spawn(process.execPath,[fileURLToPath(new URL('../fixtures/v033/server.mjs',import.meta.url))],{stdio:['ignore','pipe','pipe']});t.after(()=>server.kill());
 const [first]=await once(server.stdout,'data');const port=Number(first.toString().trim());assert.ok(port>0);
 const address=(process.env.BA_ANT_TLS_CERT?'https':'http')+'://127.0.0.1:'+port+'/';
 const strict=process.env.BA_V035_STRICT==='1';
 const launch=[];
 const createTransport=o=>nativeTransport({...o,discover:()=>({approval:{path:cli}}),run:(exe,args,opts)=>{
 const r=spawnSync(exe,args,opts),c=args.slice(7);
 if(c.includes('open'))launch.push({ignore:args.includes('--ignore-https-errors'),session:args[args.indexOf('--session')+1]});
 if(r.status!==0&&['click','scrollintoview','scroll','get','is'].includes(c[0]))console.log('TRACE_FAIL',JSON.stringify({c,status:r.status,stdout:r.stdout?.slice(0,1000),stderr:r.stderr?.slice(0,500)}));
 return r;
 }});
 const options={createTransport};
 let r;
 try{
  r=await runBusiness(c,{...requestFor(c,undefined,address),businessData:dataFor(i),...(strict?{ignoreHttpsErrors:false}:{})},options);
  console.log('V033_NATIVE_REPORT '+i+' '+JSON.stringify(r));
  assert.equal(r.identityVerification,'NOT_REQUIRED');assert.equal(r.metrics.identityChecks,0);assert.equal(r.modelCallsFromProgram,0);
  assert.equal(r.executionMode,'DETERMINISTIC');assert.equal(r.deterministicStatus,r.status);assert.equal(r.agentCliCalls,0);assert.equal(r.deterministicCliCalls,r.metrics.cliCalls);assert.equal(r.totalModelCalls,'UNKNOWN');
  assert.equal(launch.length,1);assert.equal(launch[0].session,r.session);assert.equal(launch[0].ignore,address.startsWith('https:')&&!strict);
  if(strict&&address.startsWith('https:')){assert.equal(r.status,'STOPPED');assert.equal(r.failedStep.code,'HTTPS_CERTIFICATE_ERROR');assert.equal(r.failedStep.step,'open');assert.equal(r.httpsCertificateMode,'VERIFY');return}
  assert.equal(r.status,'FORM_READY',JSON.stringify(r.failedStep));assert.equal(r.identityVerification,'NOT_REQUIRED');assert.equal(r.metrics.identityChecks,0);
  if(process.env.BA_V034_OVERLAYS){for(const k of ['nested-open-','nested-close-','drawer-close-','modal-open-','modal-close-','drawer-open-'])assert.equal(r.completedStages.filter(x=>x.startsWith(k)).length,Number(process.env.BA_V034_OVERLAYS));}
  assert.equal(r.navigation,'VERIFIED');assert.equal(r.fields.filter(x=>x.final&&x.result==='VERIFIED').length,Object.keys(dataFor(i)).length);assert.equal(r.modelCallsFromProgram,0);
  const probe=nativeTransport({address,origin:new URL(address).origin,session:r.session,metrics:{cliCalls:0,browserCommands:0,cliElapsedMs:0,snapshots:0,batches:0},discover:()=>({approval:{path:cli}})});
  try{
   const get=(sel,method='text')=>{const data=probe.invoke(['get',method,sel],5000);assert.equal(typeof data[method],'string');return data[method]};
   for(const [field,expected] of [['机构名称','列表机构'],['业务类型','列表类型'],['业务状态','列表状态']])assert.equal(get('section[aria-label="列表查询区域"] .ant-form-item:has(label[title="'+field+'"]) .ant-select-selection-item'),expected);
   for(const placeholder of ['Start date','End date'])assert.equal(get('section[aria-label="列表查询区域"] .ant-form-item:has(label[title="日期范围"]) input[placeholder="'+placeholder+'"]','value'),'');
   assert.equal(r.cleanup,'SESSION_RETAINED_FOR_INSPECTION');
   assert.equal(r.submissionAuthorized,false);
   console.log('V033_LIST_UNCHANGED '+i+' 5/5');
  }finally{probe.dispose()}
 }finally{if(r?.session)spawnSync(cli,['--session',r.session,'close'],{stdio:'ignore',timeout:5000})}
});
}
