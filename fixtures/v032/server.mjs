// Local synthetic fixture only; no real business service or credential storage.
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('./pilot-page.html',import.meta.url));
const server=createServer((req,res)=>{if(req.url?.startsWith('/favicon.ico')){res.writeHead(404);return res.end()}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(html)});
server.listen(0,'127.0.0.1',()=>console.log(server.address().port));
