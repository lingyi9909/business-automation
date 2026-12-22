// CLI: list/inspect (no browser), run/logout (stdin JSON). No secret command-line arguments.
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {listAssets,loadAssets,compileAssets,fail} from './business-runtime-assets.mjs';
import {inspectAuth,verifyAuth,logoutAuth} from './business-knowledge-auth.mjs';
import {activeWorkspace,legacyBase,readCatalog,readJson,idOk} from './business-workspace.mjs';
import {knowledgeList} from './business-knowledge-cli.mjs';
import {inspectCandidate,loadCandidate} from './business-knowledge-admission.mjs';
import {inspectStable,executeStable} from './business-knowledge-stability.mjs';
import {runCandidate,logoutAdmitted} from './business-knowledge-execution.mjs';
import {liteInspect,liteRun} from './business-knowledge-lite.mjs';
import {readLite} from './business-workspace.mjs';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {runBusiness,logoutBusiness} from './business-runtime.mjs';
const base=resolve(fileURLToPath(new URL('../',import.meta.url)));
async function stdinJson(){
 let size=0;const chunks=[];for await(const chunk of process.stdin){size+=chunk.length;if(size>64*1024)fail('INPUT_TOO_LARGE');chunks.push(chunk)}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{fail('INPUT_JSON_INVALID')}
}
async function main(){
 const [op,s,b,...extra]=process.argv.slice(2);
 const w=activeWorkspace(base);
 if(op==='list'&&!s&&!b&&!extra.length){const v1=w?(existsSync(join(w,'legacy','business-assets','local'))?listAssets(join(w,'legacy')):[]):listAssets(base);return {status:'ASSET_LIST',assets:[...v1.map(a=>({...a,schemaVersion:1,source:'legacy'})),...(w?knowledgeList(w):[])]};}
 if(['inspect-auth','verify-login','logout-auth'].includes(op)){
  if(!w||!idOk(s)||!idOk(b)||extra.length>1)fail('INVALID_ARGUMENTS');
  const spec=extra.length?readJson(extra[0]):{};
  if(op==='inspect-auth')return inspectAuth(w,s,b,spec).inspection;
  const request=await stdinJson();
  return op==='verify-login'?verifyAuth(w,s,b,spec,request):logoutAuth(w,s,b,spec,request);
 }
 if(w&&idOk(s)&&idOk(b)&&extra[0]==='--candidate'){
  if(op==='inspect'&&extra.length===2)return inspectCandidate(w,s,b,readJson(extra[1])).inspection;
  if(op==='run'&&extra.length===1)return runCandidate(w,s,b,await stdinJson());
  if(op==='logout'&&extra.length===1){const request=await stdinJson();return logoutAdmitted(w,loadCandidate(w,s,b,request.confirmDigest),request)}
  fail('INVALID_ARGUMENTS');
 }
 if(!['inspect','run','logout'].includes(op)||!s||!b||extra.length)fail('INVALID_ARGUMENTS');
 if(!/^[a-z][a-z0-9-]{0,47}$/.test(s)||!/^[a-z][a-z0-9-]{0,47}$/.test(b))fail('INVALID_ASSET_ID');
 if(w&&existsSync(join(w,'systems',s,'catalog.json'))&&readCatalog(w,s).active.some(x=>x.kind==='business'&&x.id===b)){
  const lite=readLite(w,s);
  if(lite.businesses[b]){
   if(op==='inspect')return liteInspect(w,s,b);
   if(op==='run')return liteRun(w,s,b,await stdinJson());
  }
  if(op==='inspect')return inspectStable(w,s,b).inspection;
  if(op==='run')return executeStable(w,s,b,await stdinJson());
  if(op==='logout')return logoutAdmitted(w,inspectStable(w,s,b),await stdinJson());
 }
 const legacy=w?join(w,'legacy'):base;
 if(w&&existsSync(join(w,'systems',s,'candidates','businesses',b))&&!existsSync(join(legacy,'business-assets','local','businesses',b,'manifest.json')))fail('KNOWLEDGE_EXECUTION_NOT_IMPLEMENTED');
 const compiled=compileAssets(loadAssets(legacyBase(base),s,b));
 if(op==='inspect')return {status:'READY_FOR_USER_CONFIRMATION',systemId:s,businessId:b,digest:compiled.digest,mode:'FORM_READY_ONLY',
  fields:[...compiled.fields.values()].map(f=>({id:f.id,type:f.type,required:f.required,constraints:f.constraints,missingPolicy:f.missingPolicy})),
  stages:compiled.stages.map(x=>({id:x.id,mode:x.mode,actions:x.actions.map(a=>({kind:a.kind,target:a.target,parameter:a.parameter})),reads:x.reads.map(r=>r.parameter)})),logoutAvailable:!!compiled.logout,submissionAuthorized:false};
 const request=await stdinJson();return op==='run'?runBusiness(compiled,request):logoutBusiness(compiled,request);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 main().then(r=>{console.log(JSON.stringify(r));if(['STOPPED','UNKNOWN'].includes(r.status))process.exitCode=1}).catch(e=>{
  const c=e.code??e.message;console.error(JSON.stringify({status:'STOPPED',phase:'PRECHECK',executionMode:process.argv[2]==='run'?'DETERMINISTIC':'NOT_APPLICABLE',deterministicStatus:process.argv[2]==='run'?'STOPPED':'NOT_RUN',finalBusinessStatus:'STOPPED',deterministicCliCalls:0,agentCliCalls:0,agentStatus:'NOT_RUN',totalModelCalls:'UNKNOWN',totalElapsedMs:'UNKNOWN',error:typeof c==='string'&&/^[A-Z_]+$/.test(c)?c:'RUNTIME_FAILED',...(typeof e.detail==='string'&&/^[a-zA-Z0-9_.-]{1,120}$/.test(e.detail)?{detail:e.detail}:{}),modelCallsFromProgram:0,submissionAuthorized:false}));process.exitCode=1
 });
}
