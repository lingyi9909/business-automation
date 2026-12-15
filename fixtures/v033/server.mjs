import {build} from 'esbuild';
import {createServer} from 'node:http';
import {fileURLToPath} from 'node:url';
const r=await build({entryPoints:[fileURLToPath(new URL('./app.jsx',import.meta.url))],bundle:true,write:false,outdir:'out',loader:{'.css':'css'},minify:true});
const js=r.outputFiles.find(f=>f.path.endsWith('.js')).contents,css=r.outputFiles.find(f=>f.path.endsWith('.css')).contents;
const server=createServer((req,res)=>{const p=req.url.split('?')[0];if(p==='/app.js'){res.setHeader('Content-Type','application/javascript');return res.end(js)}if(p==='/app.css'){res.setHeader('Content-Type','text/css');return res.end(css)}res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<!doctype html><html><head><link rel="stylesheet" href="/app.css"></head><body><div id="root"></div><script src="/app.js"></script></body></html>')});
server.listen(Number(process.env.BA_ANT_PORT||0),'127.0.0.1',()=>console.log(server.address().port));
