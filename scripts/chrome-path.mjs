// V0.3.8-playwright 统一 Chrome 路径口径：T01 预检、CLI 探索、Library 执行与 Windows 离线检查共用。
// 优先级：BA_CHROME_PATH > CHROME_PATH > 平台默认 Chrome 安装位置；不下载浏览器。
import {existsSync} from 'node:fs';
import {join} from 'node:path';
export function chromeCandidates(){
 const platform=process.platform==='win32'
  ? ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe','C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',join(process.env.LOCALAPPDATA??'','Google\\Chrome\\Application\\chrome.exe')]
  : process.platform==='darwin'
   ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
   : ['/usr/bin/google-chrome','/usr/bin/chromium'];
 return [...new Set([process.env.BA_CHROME_PATH,process.env.CHROME_PATH,...platform].filter(Boolean))];
}
export function chromeExecutable(){return chromeCandidates().find(p=>{try{return existsSync(p)}catch{return false}})??null}
export function explicitChrome(){
 return [process.env.BA_CHROME_PATH,process.env.CHROME_PATH].filter(Boolean).find(p=>{try{return existsSync(p)}catch{return false}})??null;
}
export function launchOptions(){
 const executablePath=explicitChrome();
 return {channel:'chrome',...(executablePath?{executablePath}:{}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--no-proxy-server']};
}
// Playwright CLI 守护进程通过 PLAYWRIGHT_MCP_EXECUTABLE_PATH 复用同一路径。
export function cliEnv(env={}){
 const executablePath=explicitChrome();
 return executablePath?{...env,PLAYWRIGHT_MCP_EXECUTABLE_PATH:executablePath}:env;
}
