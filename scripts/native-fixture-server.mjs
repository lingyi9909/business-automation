// 只提供固定静态回环夹具，无浏览器操作通道。
import {createFixtureServer} from '../dist/agent-browser-adapter.js';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
export {createFixtureServer};
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  if(process.argv.length!==2){console.error('No arguments accepted');process.exitCode=2;}
  else {const server=createFixtureServer();server.listen(0,'127.0.0.1',()=>console.log(`Fixture only: http://127.0.0.1:${server.address().port}/form.html`));}
}
