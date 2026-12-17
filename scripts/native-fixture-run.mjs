// 专用本地合成测试入口；禁止正式业务执行。
import {runFixture} from '../dist/agent-browser-adapter.js';
import {readLimited} from '../dist/config.js';
import {isAbsolute,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2);const controller=new AbortController();
  const cancel=()=>controller.abort();process.once('SIGINT',cancel);process.once('SIGTERM',cancel);
  try{
    if(args.length<1||args.length>2||!isAbsolute(args[0])||!args[0].endsWith('.local.json'))throw Error('policy');
    const policy=JSON.parse(readLimited(args[0],8192).toString('utf8'));
    const r=await runFixture(policy,args[1]??'form',{signal:controller.signal});console.log(JSON.stringify(r,null,2));
    if(r.status!=='FIXTURE_VERIFIED')process.exitCode=1;
  }catch{console.error(JSON.stringify({error:'LOCAL_APPROVAL_REQUIRED',executeAuthorized:false}));process.exitCode=2;}
  finally{process.removeListener('SIGINT',cancel);process.removeListener('SIGTERM',cancel);}
}
