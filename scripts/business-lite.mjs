// V0.3.7-lite CLI：首次探索激活、日常确定性执行、诊断与影响查询。
// 所有业务参数与登录凭证仅经 stdin JSON；不写入文件、Git 或命令行参数。
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {activeWorkspace,readJson,idOk} from './business-workspace.mjs';
import {liteActivate,liteRun,liteInspect,liteDiscover,liteDiagnose,liteStatus,liteImpact,liteDiff} from './business-knowledge-lite.mjs';
import {fail} from './business-knowledge-schema.mjs';
const base=resolve(fileURLToPath(new URL('../',import.meta.url)));
async function stdinJson(){
 let size=0;const chunks=[];for await(const chunk of process.stdin){size+=chunk.length;if(size>64*1024)fail('INPUT_TOO_LARGE');chunks.push(chunk)}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{fail('INPUT_JSON_INVALID')}
}
export async function main(argv=process.argv.slice(2)){
 const [op,s,b,...extra]=argv;
 if(op==='version')return {version:'0.3.8-playwright',lifecycle:'VERIFY_TO_ACTIVATE',executionEngine:'PLAYWRIGHT_LIBRARY',modelCallsFromProgram:0};
 const w=activeWorkspace(base);
 if(!w)fail('WORKSPACE_NOT_INITIALIZED');
 if(op==='status'&&idOk(s)&&!b&&!extra.length)return liteStatus(w,s);
 if(op==='discover'&&idOk(s)&&idOk(b)&&extra.length<=1)return liteDiscover(w,s,b,extra.length?readJson(extra[0]):[]);
 if(op==='inspect'&&idOk(s)&&idOk(b)&&!extra.length)return liteInspect(w,s,b);
 if(op==='activate'&&idOk(s)&&idOk(b)&&extra.length===1)return liteActivate(w,s,b,{selection:readJson(extra[0]),request:await stdinJson()});
 if(op==='run'&&idOk(s)&&idOk(b)&&!extra.length)return liteRun(w,s,b,await stdinJson());
 if(op==='diagnose'&&idOk(s)&&idOk(b)&&!extra.length)return liteDiagnose(w,s,b);
 if(op==='impact'&&idOk(s)&&extra.length===1)return liteImpact(w,s,readJson(extra[0]));
 if(op==='diff'&&idOk(s)&&extra.length===4)return liteDiff(w,s,b,Number(extra[0]),Number(extra[1]));
 fail('INVALID_ARGUMENTS');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 main().then(r=>{console.log(JSON.stringify(r));if(['STOPPED','UNKNOWN'].includes(r.status))process.exitCode=1}).catch(e=>{
  if(process.env.BA_PW_TRACE==='1')console.error('LITE_ERROR',e?.stack??e);
  const c=e.code??e.message;console.error(JSON.stringify({status:'STOPPED',phase:'PRECHECK',executionMode:process.argv[2]==='run'?'DETERMINISTIC':'NOT_APPLICABLE',deterministicStatus:process.argv[2]==='run'?'STOPPED':'NOT_RUN',finalBusinessStatus:'STOPPED',deterministicCliCalls:0,agentCliCalls:0,agentStatus:'NOT_RUN',totalModelCalls:'UNKNOWN',totalElapsedMs:'UNKNOWN',error:typeof c==='string'&&/^[A-Z_]+$/.test(c)?c:'LITE_OPERATION_FAILED',detail:typeof e.detail==='string'&&/^[a-zA-Z0-9_.-]{1,120}$/.test(e.detail)?e.detail:undefined,modelCallsFromProgram:0,submissionAuthorized:false}));process.exitCode=1
 });
}
