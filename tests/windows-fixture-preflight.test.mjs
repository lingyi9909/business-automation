import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDiscovery,pathCandidates,observeTool,isSupportedNodeVersion} from '../scripts/windows-fixture-preflight.mjs';
const path='C:\\Existing Tools\\agent-browser.exe',chrome='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',sha256='a'.repeat(64);
function setup(overrides={}){return createDiscovery({platform:'win32',nodeVersion:'22.16.0',env:{Path:'C:\\Existing Tools',ProgramFiles:'C:\\Program Files'},exists:p=>[path,chrome].includes(p),canonical:p=>p,...overrides});}
test('PATH 自动发现，无批准记录或固定摘要版本，内存配置固定合成模式',()=>{const r=setup()();assert.deepEqual(r.approval,{path,fixtureOnly:true});assert.ok(Object.isFrozen(r.approval));assert.equal(r.environment.agentBrowserDiscovery,'PATH');assert.ok(!JSON.stringify(r.environment).includes(path));});
test('PATH 缺失仅接受操作员提供的绝对 exe 路径，支持带空格引号',()=>{const run=setup({env:{ProgramFiles:'C:\\Program Files'}});assert.throws(()=>run(),/AGENT_BROWSER_NOT_FOUND/);assert.equal(run('"'+path+'"').environment.agentBrowserDiscovery,'OPERATOR_PATH');assert.throws(()=>run('agent-browser.cmd'),/NATIVE_EXECUTABLE_DENIED/);});
test('PATH 优先，非绝对路径与网络路径拒绝，拒绝命令与包装器',()=>{assert.deepEqual(pathCandidates('relative;\\\\server\\share;"C:\\Existing Tools"','agent-browser.exe'),[path]);assert.throws(()=>pathCandidates('C:\\Tools','cmd.exe'),/NATIVE_EXECUTABLE_DENIED/);assert.equal(setup()('C:\\Other\\agent-browser.exe').approval.path,path);const run=setup({env:{},exists:()=>true});for(const p of ['C:\\Tools\\agent-browser.cmd','C:\\Tools\\cmd.exe','\\\\server\\share\\agent-browser.exe','C:\\Tools\\agent-browser.exe & whoami'])assert.throws(()=>run(p),/NATIVE_EXECUTABLE_DENIED/);});
test('元数据仅采集、不匹配，也不暴露原始路径或版本文本',()=>{const r=observeTool(path,{hash:()=>sha256,version:()=> 'agent-browser 9.9.9'});assert.equal(r.sha256,sha256);assert.equal(r.version,'9.9.9');assert.equal(r.fingerprintPolicy,'OBSERVATION_ONLY');assert.ok(!JSON.stringify(r).includes(path));assert.equal(observeTool(path,{hash:()=>sha256,version:()=>path}).version,'NONSTANDARD_OUTPUT_REDACTED');});
test('摘要或版本采集失败不构成启动门槛',()=>{const error=()=>{throw Error('PRIVATE');};const r=observeTool(path,{hash:error,version:error});assert.equal(r.sha256Status,'NOT_AVAILABLE');assert.equal(r.versionStatus,'NOT_AVAILABLE');assert.ok(!JSON.stringify(r).includes('PRIVATE'));});
test('非标准 Chrome 安装仅提示，Node 不支持及 agent-browser 不存在仍拒绝',()=>{assert.equal(setup({exists:p=>p===path})().environment.chromeDiscovery,'NOT_FOUND_IN_STANDARD_LOCATIONS');assert.throws(()=>setup({nodeVersion:'22.15.0'})(),/NODE_VERSION_UNSUPPORTED/);assert.throws(()=>setup({exists:p=>p===chrome})(),/AGENT_BROWSER_NOT_FOUND/);});
test('拒绝重定向为其他程序或非本地路径',()=>{assert.throws(()=>setup({canonical:()=> 'C:\\Tools\\cmd.exe'})(),/NATIVE_EXECUTABLE_DENIED/);assert.throws(()=>setup({canonical:()=> '\\\\server\\share\\agent-browser.exe'})(),/NATIVE_EXECUTABLE_DENIED/);});

test('Node 最低版本边界：22.16.0 起支持正式版本，含 24.18.0',()=>{
  for(const v of ['22.16.0','22.22.0','23.0.0','24.0.0','24.11.1','24.18.0','26.0.0']){
    assert.equal(isSupportedNodeVersion(v),true,v);
    assert.equal(setup({nodeVersion:v})().environment.node,'SUPPORTED',v);
  }
  for(const v of ['18.20.0','20.19.0','21.99.0','22.0.0','22.15.99','22.16','24.18.0-rc.1','invalid','']){
    assert.equal(isSupportedNodeVersion(v),false,v);
    assert.throws(()=>setup({nodeVersion:v})(),/NODE_VERSION_UNSUPPORTED/);
  }
});
test('非 Windows 仍拒绝 Windows 测试启动，不误判 Node 版本',()=>{
  assert.throws(()=>setup({platform:'linux',nodeVersion:'24.18.0'})(),/WINDOWS_REQUIRED/);
});
