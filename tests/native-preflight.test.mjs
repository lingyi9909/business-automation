import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,rmSync,realpathSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {classifyNativeOperation,createNativePreflight,collectNativeHelp} from '../dist/native-preflight.js';
import {createFixtureServer} from '../scripts/native-fixture-server.mjs';
import {isSupportedNodeVersion} from '../scripts/windows-fixture-preflight.mjs';
const linux=process.platform==='linux'&&isSupportedNodeVersion(process.versions.node);
const policy={path:resolve('unavailable','agent-browser'),sha256:'0'.repeat(64)};
const digest=b=>createHash('sha256').update(b).digest('hex');

test('T15 仅允许固定探测意图，拒绝 eval、JS、任意 CLI 和浏览器旁路',async()=>{
  const p=createNativePreflight(policy);
  for(const invalid of ['eval','javascript','--help; whoami','--version','shell','cdp','playwright','puppeteer','selenium','fetch','fill @e1 value', ['version'], {operation:'version',args:['eval']},null]){
    assert.equal(classifyNativeOperation(invalid),'DENIED');
    await assert.rejects(p.run(invalid),{code:'NATIVE_OPERATION_DENIED'});
  }
});
test('T15 未验证页面能力全部 fail closed，不自动降级',async()=>{
  const p=createNativePreflight(policy);
  for(const op of ['open','capture','confirm','find','fill','select','click','wait','read','batch','screenshot','close']){
    assert.equal(classifyNativeOperation(op),'CAPABILITY_UNVERIFIED');
    await assert.rejects(p.run(op),{code:'CAPABILITY_UNVERIFIED'});
  }
});
test('T15 禁止批准记录携带任意命令、shell、额外参数或业务配置',()=>{
  for(const extra of [{args:['eval']},{shell:true},{command:'anything'},{businessData:{}}])assert.throws(()=>createNativePreflight({...policy,...extra}),{code:'NATIVE_APPROVAL_INVALID'});
  assert.throws(()=>createNativePreflight({...policy,path:'agent-browser'}),{code:'NATIVE_APPROVAL_INVALID'});
  assert.throws(()=>createNativePreflight({...policy,sha256:'unverified'}),{code:'NATIVE_APPROVAL_INVALID'});
});
test('T15 拒绝代理及访问器，不执行用户提供的代码',()=>{
  let invoked=false;const get={sha256:policy.sha256,get path(){invoked=true;return policy.path;}};
  assert.throws(()=>createNativePreflight(get),{code:'NATIVE_APPROVAL_INVALID'});
  assert.throws(()=>createNativePreflight(new Proxy(policy,{getPrototypeOf(){invoked=true;return Object.prototype;}})),{code:'NATIVE_APPROVAL_INVALID'});
  assert.equal(invoked,false);
});
test('T15 非 agent-browser 可执行文件即使提供匹配摘要也不得执行',async()=>{
  const exe=realpathSync(process.execPath);const r=await collectNativeHelp({path:exe,sha256:digest(readFileSync(exe))});
  assert.equal(r.status,'FAILED');assert.equal(r.error.code,'NATIVE_EXECUTABLE_DENIED');assert.equal(r.attempts,1);assert.equal(r.evidence.length,0);assert.equal(r.executeAuthorized,false);
});
test('T15 Linux 假 CLI 子进程只收到固定 --version/--help，批准快照不可变',{skip:linux?false:'仅 Linux Node >=22.16.0 子进程夹具'},async()=>{
  const root=realpathSync(mkdtempSync(join(tmpdir(),'native-t15-')));
  try{
    const path=join(root,'agent-browser');
    const script=`#!${process.execPath}\nconsole.log(JSON.stringify(process.argv.slice(2)));\n`;
    writeFileSync(path,script,{mode:0o700});const approved={path,sha256:digest(script)};
    const probe=createNativePreflight(approved);approved.path=process.execPath;approved.sha256='0'.repeat(64);
    for(const [name,flag] of [['version','--version'],['help','--help']]){
      const result=await probe.run(name);assert.deepEqual(JSON.parse(result.localStdout),[flag]);assert.equal(result.exitCode,0);
    }
    const r=await collectNativeHelp({path,sha256:digest(script)});
    assert.equal(r.status,'PROBED');assert.equal(r.attempts,2);assert.equal(r.pageOperations,0);assert.equal(r.executeAuthorized,false);
    writeFileSync(path,script+'\n');const failed=await collectNativeHelp({path,sha256:digest(script)});
    assert.equal(failed.status,'FAILED');assert.equal(failed.error.code,'NATIVE_DIGEST_MISMATCH');assert.equal(failed.attempts,1);assert.equal(failed.evidence.length,0);
  }finally{rmSync(root,{recursive:true,force:true});}
});
test('T15 假 CLI 版本探测失败时不继续帮助探测，不泄露原始错误',{skip:linux?false:'仅 Linux Node >=22.16.0 子进程夹具'},async()=>{
  const root=realpathSync(mkdtempSync(join(tmpdir(),'native-fail-')));
  try{
    const path=join(root,'agent-browser'),script=`#!${process.execPath}\nconsole.error('PRIVATE_FIXTURE_ERROR');process.exit(9);\n`;
    writeFileSync(path,script,{mode:0o700});const r=await collectNativeHelp({path,sha256:digest(script)});
    assert.equal(r.status,'FAILED');assert.equal(r.attempts,1);assert.equal(r.evidence.length,0);assert.ok(!JSON.stringify(r).includes('PRIVATE_FIXTURE_ERROR'));
  }finally{rmSync(root,{recursive:true,force:true});}
});
test('T15 正式执行入口和任意命令均不可用',()=>{
  for(const command of ['execute','resume','verify-release','eval','shell','native','agent-browser','playwright']){
    const p=spawnSync(process.execPath,['dist/cli.js',command],{encoding:'utf8'});assert.equal(p.status,2);
  }
  const p=spawnSync(process.execPath,['scripts/native-preflight.mjs','eval','--help'],{encoding:'utf8'});
  assert.equal(p.status,2);assert.match(p.stderr,/LOCAL_APPROVAL_REQUIRED/);
});
test('M02-C 准备：静态夹具仅回环、无脚本、拒绝提交及未知路径（不是浏览器测试）',async()=>{
  const server=createFixtureServer();server.listen(0,'127.0.0.1');await once(server,'listening');
  try{
    const addr=server.address();assert.equal(addr.address,'127.0.0.1');const root=`http://127.0.0.1:${addr.port}`;
    for(const path of ['/form.html','/other.html','/duplicate.html']){
      const response=await fetch(root+path);assert.equal(response.status,200);assert.match(response.headers.get('content-security-policy'),/script-src 'none'/);assert.match(response.headers.get('content-security-policy'),/form-action 'none'/);
      const html=await response.text();assert.doesNotMatch(html,/<script\b|<form\b|\bon\w+=/i);assert.match(html,/合成业务表单/);
    }
    assert.equal((await fetch(root+'/form.html',{method:'POST',body:'synthetic'})).status,405);
    assert.equal((await fetch(root+'/unknown')).status,404);
    assert.equal((await fetch(root+'/form.html?data=synthetic')).status,404);
  }finally{server.close();await once(server,'close');}
});
