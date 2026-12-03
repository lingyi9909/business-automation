// 仅测试用静态页面服务器，监听回环地址，不是业务后端。无脚本、无数据提交或持久化。
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const routes = new Map(['/form.html','/other.html','/duplicate.html'].map(path =>
  [path, readFileSync(new URL('../examples/native-fixture'+path,import.meta.url))]));
const headers = {'Content-Type':'text/html; charset=utf-8',
  'Content-Security-Policy':"default-src 'none'; script-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",
  'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff'};
export function createFixtureServer() {
  return createServer((req,res) => {
    if (!['GET','HEAD'].includes(req.method)) {res.writeHead(405,{'Allow':'GET, HEAD'}).end();return;}
    const content=routes.get(req.url);
    if (!content) {res.writeHead(404).end();return;}
    res.writeHead(200,headers).end(req.method==='HEAD'?undefined:content);
  });
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  if(process.argv.length!==2){console.error('No arguments accepted');process.exitCode=2;}
  else {const server=createFixtureServer();server.listen(0,'127.0.0.1',()=>console.log(`Fixture only: http://127.0.0.1:${server.address().port}/form.html`));}
}
