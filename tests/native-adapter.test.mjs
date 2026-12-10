import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,realpathSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {runFixture} from '../dist/agent-browser-adapter.js';
import {isSupportedNodeVersion} from '../scripts/windows-fixture-preflight.mjs';
const linux=process.platform==='linux'&&isSupportedNodeVersion(process.versions.node);
const platform={skip:linux?false:'Linux Node >=22.16.0 专用原生进程替身；不是真实 agent-browser'};
const sha=b=>createHash('sha256').update(b).digest('hex');
// 进程替身只模拟 CLI 协议/退出码/挂起，不启动浏览器，不代表真实 CLI 兼容性。
async function withCli(scenario,fn){
  const root=realpathSync(mkdtempSync(join(tmpdir(),'ba-adapter-test-')));
  try{
    const path=join(root,'agent-browser'), log=join(root,'calls.jsonl'), state=join(root,'state.json');
    const code=`#!${process.execPath}
const fs=require('fs');const scenario=${JSON.stringify(scenario)},log=${JSON.stringify(log)},state=${JSON.stringify(state)};
const a=process.argv.slice(2);fs.appendFileSync(log,JSON.stringify(a)+'\\n');
let output;const emit=(data)=>{output={success:true,data};};
if(a.length===3&&a[0]==='--config'&&a[2]==='--version'){console.log('agent-browser test-fixture');process.exit(0);}
if(a[0]!=='--config'||a[2]!=='--session'||a[4]!=='--allowed-domains'||a[5]!=='127.0.0.1'||a[6]!=='--json'||fs.readFileSync(a[1],'utf8')!=='{}')process.exit(19);
if(process.env.AGENT_BROWSER_SESSION||process.env.NODE_OPTIONS)process.exit(20);
let s={url:'',values:{},snap:0,writes:0};try{s=JSON.parse(fs.readFileSync(state,'utf8'));}catch{}
const save=()=>fs.writeFileSync(state,JSON.stringify(s));
function one(argv){const [cmd,x,y]=argv;output=undefined;
if(cmd==='open'){s.url=x;s.values={};save();emit({url:x});}
else if(cmd==='get'&&x==='url'){emit({url:scenario==='changed-url'&&s.writes?'http://127.0.0.1:1/other.html':s.url});}
else if(cmd==='snapshot'){
 if(scenario==='bad-json'){console.log('PRIVATE_UNKNOWN_FORMAT');process.exit(0);}
 s.snap++;save();const refs={e1:{role:'heading',name:'合成业务表单'},e2:{role:'heading',name:s.url.endsWith('/other.html')?'测试区域 B':'测试区域 A'},e3:{role:'textbox',name:'业务编号'},e4:{role:'textbox',name:'业务名称'},e5:{role:'combobox',name:'业务类型'}};
 const n=Number(/form(10|20|30)\\.html$/.exec(s.url)?.[1]??3);for(let i=4;i<=n;i++)refs['e'+(i+2)]={role:i%5===0?'combobox':'textbox',name:'合成字段 '+i};
 if(s.url.endsWith('/duplicate.html'))refs.e6={role:'textbox',name:'业务编号'};
 if(scenario==='missing')delete refs.e4;
 if((scenario==='stale'&&s.snap>=5)||(scenario==='batch-stale'&&s.snap>=2)){refs.e8=refs.e3;delete refs.e3;}
 emit({snapshot:'synthetic',refs});
}
else if(cmd==='fill'||cmd==='select'){
 if(scenario==='reject'||(scenario==='batch-mid-fail'&&s.writes===1)){output={success:false,error:'PRIVATE_REJECTION'};return output;}
 if(scenario==='hang'){setTimeout(()=>{},60000);}
 else {s.writes++;s.values[x]=scenario==='mismatch'?'WRONG':y;save();emit({});}
}
else if(cmd==='get'&&x==='value'){
 if(y==='@e999999999')return {success:false,error:'not found'};const value=s.values[y]??'';emit({value});
 if(scenario==='mutate-after-read'&&!s.mutated){s.mutated=true;s.values[y]='CHANGED_AFTER_READ';save();}
}
else if(cmd==='close'){emit({});}
else process.exit(21);return output;}
if(a[7]==='batch'){
 if(a[8]!=='--bail')process.exit(22);const items=JSON.parse(fs.readFileSync(0,'utf8'));const rows=[];
 for(const command of items){const r=one(command);if(!r){setTimeout(()=>{},60000);break;}rows.push({command,success:r.success,result:r.data??null,error:r.error??null});if(!r.success&&scenario!=='ignore-bail')break;}
 if(scenario==='batch-reorder'&&rows.length>1)[rows[0],rows[1]]=[rows[1],rows[0]];console.log(JSON.stringify(rows));if(rows.some(r=>!r.success))process.exitCode=1;
}else{const r=one(a.slice(7));if(r)console.log(JSON.stringify(r));}
`;
    writeFileSync(path,code,{mode:0o700});
    const approved={path,sha256:sha(code),versionOutput:'agent-browser test-fixture',fixtureOnly:true};
    const calls=()=>{try{return readFileSync(log,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);}catch{return [];}};
    await fn(approved,calls,()=>JSON.parse(readFileSync(state,'utf8')));
  }finally{rmSync(root,{recursive:true,force:true});}
}
const actions=calls=>calls().map(a=>a.length===3?'version':a[7]);
const writes=calls=>actions(calls).filter(a=>a==='fill'||a==='select');
test('候选适配器：原生 CLI 协议替身，命名会话、中文引号特殊字符、三字段实际回读、指标及无正式成功',platform,async()=>{
 await withCli('normal',async(a,calls)=>{
  const r=await runFixture(a);assert.equal(r.status,'FIXTURE_VERIFIED');assert.equal(r.checkpoint,'NONE');assert.equal(r.atomicityVerified,false);assert.equal(r.executeAuthorized,false);assert.equal(r.modelCallsFromProgram,0);assert.equal(r.cleanupStatus,'UNCONFIRMED');assert.equal(r.sessionCloseAcknowledged,true);assert.equal(r.metrics.writeAcknowledged,3);assert.equal(r.metrics.readbacks,6);assert.equal(r.metrics.readbackPasses,2);assert.equal(r.fieldConsistency,'REPEATED_READBACK_ONLY');assert.equal(r.metrics.snapshots,6);assert.equal(r.metrics.digestChecks,r.metrics.commands);assert.ok(r.metrics.processElapsedMs>=0);assert.ok(r.metrics.digestElapsedMs>=0);assert.equal(r.metrics.commands,calls().length);assert.equal(r.metrics.retries,0);
  const commands=calls().filter(x=>x.length>3);assert.equal(new Set(commands.map(x=>x[3])).size,1);assert.equal(commands[0][3],r.session);assert.match(commands[0][8],/^http:\/\/127\.0\.0\.1:\d+\/form\.html$/);assert.deepEqual(commands.filter(x=>x[7]==='fill').map(x=>x[9]),['TEST001','合成 中文 "A&B" 100% (测试)']);assert.equal(commands.at(-1)[7],'close');
 });
});
for(const [page,scenario,code] of [['other','normal','LOCATOR_NOT_FOUND'],['duplicate','normal','LOCATOR_AMBIGUOUS'],['form','missing','LOCATOR_NOT_FOUND'],['form','bad-json','CLI_OUTPUT_UNSUPPORTED']]){
 test(`候选适配器：${page}/${scenario} 预检拒绝且零填写`,platform,async()=>{await withCli(scenario,async(a,calls)=>{const r=await runFixture(a,page);assert.equal(r.status,'FAILED');assert.equal(r.error,code);assert.equal(writes(calls).length,0);assert.ok(!JSON.stringify(r).includes('PRIVATE_'));assert.equal(r.executeAuthorized,false);});});
}
for(const [scenario,code,count] of [['reject','CLI_REJECTED',1],['changed-url','PAGE_MISMATCH',1],['mismatch','VALIDATION_FAILED',3],['stale','STALE_REFERENCE',3]]){
 test(`候选适配器：${scenario} 停止且不返回验收成功`,platform,async()=>{await withCli(scenario,async(a,calls)=>{const r=await runFixture(a);assert.equal(r.status,'FAILED');assert.equal(r.error,code);assert.equal(writes(calls).length,count);assert.ok(!actions(calls).includes('close'));assert.equal(r.cleanupStatus,'UNCONFIRMED');assert.ok(!JSON.stringify(r).includes('PRIVATE_'));});});
}
test('候选适配器：原生进程替身挂起后超时，无后续调用/重试，daemon 清理未知',platform,async()=>{await withCli('hang',async(a,calls)=>{const r=await runFixture(a,'form',{operationTimeoutMs:1000,stageTimeoutMs:15000});assert.equal(r.error,'ACTION_TIMEOUT');assert.equal(writes(calls).length,1);assert.equal(r.metrics.writeAcknowledged,0);assert.equal(r.metrics.retries,0);assert.equal(r.cleanupStatus,'UNCONFIRMED');assert.equal(actions(calls).at(-1),'fill');assert.ok(r.durationMs<12000);});});
test('候选适配器：取消后不启动子进程',platform,async()=>{await withCli('normal',async(a,calls)=>{const controller=new AbortController();controller.abort();const r=await runFixture(a,'form',{signal:controller.signal});assert.equal(r.error,'CANCELLED');assert.equal(calls().length,0);});});
test('候选适配器：版本不一致、摘要变化、禁止任意命令及外部 URL',platform,async()=>{await withCli('normal',async(a,calls)=>{let r=await runFixture({...a,versionOutput:'different'});assert.equal(r.error,'CLI_VERSION_MISMATCH');assert.deepEqual(actions(calls),['version']);r=await runFixture({...a,sha256:'0'.repeat(64)});assert.equal(r.error,'NATIVE_DIGEST_MISMATCH');r=await runFixture({...a,args:['eval','document.body']});assert.equal(r.error,'LOCAL_APPROVAL_REQUIRED');for(const p of ['eval','cdp','playwright','shell','https://example.com','../form']){r=await runFixture(a,p);assert.equal(r.error,'FIXTURE_CONFIG_ONLY');}assert.deepEqual(actions(calls),['version']);});});
test('候选适配器：批准访问器、代理及未批准的其他可执行文件不执行',async()=>{let invoked=false;const bad={get path(){invoked=true;return process.execPath;},sha256:'0'.repeat(64),versionOutput:'test',fixtureOnly:true};assert.equal((await runFixture(bad)).error,'LOCAL_APPROVAL_REQUIRED');assert.equal((await runFixture(new Proxy(bad,{getPrototypeOf(){invoked=true;return Object.prototype;}}))).error,'LOCAL_APPROVAL_REQUIRED');assert.equal(invoked,false);const path=realpathSync(process.execPath);const r=await runFixture({path,sha256:sha(readFileSync(path)),versionOutput:'test',fixtureOnly:true});assert.equal(r.error,'NATIVE_EXECUTABLE_DENIED');assert.equal(r.metrics.commands,0);});
test('候选适配器：阶段截止时间到达后不能返回成功或继续写',platform,async()=>{await withCli('hang',async(a,calls)=>{const r=await runFixture(a,'form',{operationTimeoutMs:5000,stageTimeoutMs:1000});assert.equal(r.error,'STAGE_TIMEOUT');assert.equal(r.status,'FAILED');assert.ok(writes(calls).length<=1);assert.equal(r.metrics.writeAcknowledged,0);assert.ok(!actions(calls).includes('close'));});});
test('候选适配器：在途填写时主动取消，禁止后续操作',platform,async()=>{await withCli('hang',async(a,calls)=>{const c=new AbortController();const poll=setInterval(()=>{if(writes(calls).length)c.abort();},10);try{const r=await runFixture(a,'form',{signal:c.signal,operationTimeoutMs:3000});assert.equal(r.error,'CANCELLED');assert.equal(writes(calls).length,1);assert.equal(r.metrics.writeAcknowledged,0);assert.equal(r.cleanupStatus,'UNCONFIRMED');assert.equal(actions(calls).at(-1),'fill');}finally{clearInterval(poll);}});});
test('候选适配器：模块只公开合成页入口和静态服务器，不公开命令/端口/通用适配器',async()=>{const mod=await import('../dist/agent-browser-adapter.js');assert.deepEqual(Object.keys(mod).sort(),['createFixtureServer','runFixture']);});

test('R18: 首次回读后值持续改变但URL及引用不变，第二轮拒绝成功',platform,async()=>{await withCli('mutate-after-read',async(a,calls)=>{const r=await runFixture(a);assert.equal(r.status,'FAILED');assert.equal(r.error,'VALIDATION_FAILED');assert.equal(r.fieldConsistency,'NOT_VERIFIED');assert.equal(r.atomicityVerified,false);assert.equal(r.metrics.readbackPasses,1);assert.equal(writes(calls).length,3);assert.ok(!actions(calls).includes('close'));});});

test('简化合成模式：无预设版本和摘要，固定原生命令及双轮回读，跳过重复版本和摘要检查',platform,async()=>{await withCli('normal',async(a,calls)=>{const r=await runFixture({path:a.path,fixtureOnly:true});assert.equal(r.status,'FIXTURE_VERIFIED');assert.equal(r.metrics.digestChecks,0);assert.equal(r.metrics.digestElapsedMs,0);assert.equal(r.metrics.commands,calls().length);assert.equal(actions(calls)[0],'open');assert.ok(!actions(calls).includes('version'));assert.equal(r.metrics.readbacks,6);assert.equal(r.metrics.writeAcknowledged,3);assert.equal(r.atomicityVerified,false);assert.equal(r.executeAuthorized,false);assert.equal(r.modelCallsFromProgram,0);});});
test('简化合成模式：不开放任意 URL/参数/可执行文件，错误页面零写',platform,async()=>{await withCli('normal',async(a,calls)=>{const policy={path:a.path,fixtureOnly:true};assert.equal((await runFixture(policy,'https://example.com')).error,'FIXTURE_CONFIG_ONLY');assert.equal((await runFixture({...policy,args:['eval']})).error,'LOCAL_APPROVAL_REQUIRED');assert.equal((await runFixture({path:realpathSync(process.execPath),fixtureOnly:true})).error,'NATIVE_EXECUTABLE_DENIED');assert.equal(calls().length,0);const r=await runFixture(policy,'other');assert.equal(r.error,'LOCATOR_NOT_FOUND');assert.equal(writes(calls).length,0);});});

// 新路径仅 CLI 协议替身证据，不代表真实 Windows/agent-browser。
test('T16 batch: 固定 stdin 原生命令、12次进程、双轮回读、4次快照',platform,async()=>{await withCli('normal',async(a,calls)=>{const r=await runFixture({path:a.path,fixtureOnly:true},'form',{strategy:'batch'});assert.equal(r.status,'FIXTURE_VERIFIED',JSON.stringify(r));assert.equal(r.metrics.commands,12);assert.equal(r.metrics.snapshots,4);assert.equal(r.metrics.batchCalls,7);assert.equal(r.metrics.readbacks,6);assert.equal(r.metrics.writeAcknowledged,3);assert.equal(r.atomicityVerified,false);assert.equal(r.metrics.commands,calls().length);});});
for(const [scenario,page,code] of [['normal','other','LOCATOR_NOT_FOUND'],['normal','duplicate','LOCATOR_AMBIGUOUS'],['changed-url','form','PAGE_MISMATCH'],['mutate-after-read','form','VALIDATION_FAILED'],['batch-reorder','form','CLI_OUTPUT_UNSUPPORTED']])test('T16 batch 拦截 '+scenario+'/'+page,platform,async()=>{await withCli(scenario,async(a,calls)=>{const r=await runFixture({path:a.path,fixtureOnly:true},page,{strategy:'batch'});assert.equal(r.error,code,JSON.stringify(r));assert.equal(r.status,'FAILED');if(page!=='form'||scenario==='batch-reorder')assert.equal(r.metrics.writeAttempts,0);assert.ok(!actions(calls).includes('close'));});});
test('T16 batch 能力探测：实际结构化失败结果必须证明 bail 截断',platform,async()=>{await withCli('normal',async(a)=>{const r=await runFixture({path:a.path,fixtureOnly:true},'form',{strategy:'batch-probe'});assert.equal(r.status,'FIXTURE_VERIFIED',JSON.stringify(r));});await withCli('ignore-bail',async(a,calls)=>{const r=await runFixture({path:a.path,fixtureOnly:true},'form',{strategy:'batch-probe'});assert.equal(r.error,'BATCH_BAIL_UNVERIFIED');assert.ok(!actions(calls).includes('close'));});});
for(const n of [10,20,30])test('T16 '+n+'字段静态扩展回读',platform,async()=>{await withCli('normal',async(a)=>{const r=await runFixture({path:a.path,fixtureOnly:true},'form'+n,{strategy:'batch'});assert.equal(r.status,'FIXTURE_VERIFIED',JSON.stringify(r));assert.equal(r.metrics.writeAcknowledged,n);assert.equal(r.metrics.readbacks,n*2);});});
test('T16 warm: 同会话重开、每轮独立指标',platform,async()=>{await withCli('normal',async(a,calls)=>{const r=await runFixture({path:a.path,fixtureOnly:true},'form',{strategy:'batch',warmRuns:2});assert.equal(r.status,'FIXTURE_VERIFIED',JSON.stringify(r));assert.equal(r.samples.length,3);assert.equal(r.metrics.readbacks,18);assert.equal(new Set(calls().map(x=>x[3])).size,1);assert.equal(calls().filter(x=>x[7]==='open').length,3);});});

test('T16 batch stale refs detected after grouped writes; no readback/retry',platform,async()=>{await withCli('batch-stale',async(a,calls)=>{const r=await runFixture({path:a.path,fixtureOnly:true},'form',{strategy:'batch'});assert.equal(r.error,'STALE_REFERENCE');assert.equal(r.metrics.readbacks,0);assert.equal(r.metrics.retries,0);assert.ok(!actions(calls).includes('close'));});});
test('T16 mid-batch failure: no subsequent write or CLI retry',platform,async()=>{await withCli('batch-mid-fail',async(a,calls,state)=>{const r=await runFixture({path:a.path,fixtureOnly:true},'form',{strategy:'batch'});assert.equal(r.status,'FAILED');assert.equal(r.error,'CLI_EXIT_FAILED');assert.equal(state().writes,1);assert.equal(r.metrics.writeAcknowledged,0);assert.equal(r.metrics.retries,0);assert.equal(actions(calls).at(-1),'batch');});});
test('T16 batch timeout: no subsequent CLI or success',platform,async()=>{await withCli('hang',async(a,calls)=>{const r=await runFixture({path:a.path,fixtureOnly:true},'form',{strategy:'batch',operationTimeoutMs:800,stageTimeoutMs:15000});assert.equal(r.error,'ACTION_TIMEOUT');assert.equal(r.status,'FAILED');assert.equal(r.metrics.retries,0);assert.equal(actions(calls).at(-1),'batch');});});
