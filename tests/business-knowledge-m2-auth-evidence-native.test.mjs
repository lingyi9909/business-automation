import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,realpathSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {initWorkspace,putCandidate,hash} from '../scripts/business-workspace.mjs';
import {compileKnowledgeAuth} from '../scripts/business-knowledge-compile.mjs';
import {inspectAuth,verifyAuth,logoutAuth} from '../scripts/business-knowledge-auth.mjs';
import {nativeTransport,NATIVE_OPEN_BUDGET_MS} from '../scripts/business-runtime-native.mjs';
import {example,createKnowledge} from '../fixtures/v033/m2-knowledge.mjs';
const cli=process.env.BA_M2_NATIVE_CLI;
const transport=o=>nativeTransport({...o,discover:()=>({approval:{path:cli}})});
const bytes=a=>Buffer.from(JSON.stringify(a,null,2)+'\n');
test('M2 independent auth entry with actual isolated exploration report, digest and receipt',{skip:!cli,timeout:120000},async t=>{
 const root=realpathSync(mkdtempSync(join(tmpdir(),'ba-m2-evidence-')));t.after(()=>rmSync(root,{recursive:true,force:true}));initWorkspace(root);
 const selection=createKnowledge(root),system='m2-demo',id='password-only';
 // Only this test-local synthetic system is explored. Final candidate bytes precede observations.
 for(const a0 of example.assets.filter(a=>a.kind==='auth'&&a.id===id||a.kind==='page'&&['login-password-only','home'].includes(a.id))){
  const a=structuredClone(a0);a.revision=2;a.verification.gaps=[];if(a.kind==='auth')a.data.logout.verification.gaps=[];
  const out=putCandidate(root,system,bytes(a)),i=selection.findIndex(x=>x.kind===a.kind&&x.id===a.id);selection[i]={kind:a.kind,id:a.id,revision:a.revision,contentHash:out.contentHash};
 }
 const c=compileKnowledgeAuth(root,system,id,{candidate:true,selection});
 const server=spawn(process.execPath,[fileURLToPath(new URL('../fixtures/v033/m2-server.mjs',import.meta.url))],{stdio:['ignore','pipe','pipe']});t.after(()=>server.kill());const [first]=await once(server.stdout,'data'),port=Number(first.toString().trim());assert.ok(port>0);
 const address='http://127.0.0.1:'+port+'/?mode=password-only',origin=new URL(address).origin,session='ba-m2-explore-'+randomUUID();
 const metrics={cliCalls:0,browserCommands:0,cliElapsedMs:0,snapshots:0,batches:0};
 const browser=transport({address,origin,session,metrics});
 const nativeVersion=spawnSync(cli,['--version'],{encoding:'utf8',timeout:5000}).stdout.trim().replace(/^agent-browser\s+/,'');
 const ordinaryBudgetMs=5000;
 let explorationOpenMs=0;const invoke=(...cmd)=>{const start=performance.now();try{return browser.invoke(cmd,cmd[0]==='open'?NATIVE_OPEN_BUDGET_MS:ordinaryBudgetMs)}finally{if(cmd[0]==='open')explorationOpenMs=Math.round(performance.now()-start)}};
 const poll=async(fn)=>{for(let i=0;i<40;i++){if(fn())return;await new Promise(r=>setTimeout(r,100))}assert.fail('actual exploration state timeout')};
 const has=sel=>invoke('get','count',sel).count===1&&invoke('is','visible',sel).visible===true;
 const evidence=[],subject=c.knowledgeSources.find(x=>x.kind==='auth');
 function record(status,parts){
  const rid=status==='AUTHENTICATED'?'observed-login':'observed-logout';
  const report={systemId:system,authId:id,planDigest:c.planDigest,knowledgeSources:c.knowledgeSources,environment:'test',addressHash:hash(new URL(address).href),status,executionMode:'EXPLORATION',identityVerification:'NOT_REQUIRED',submissionAuthorized:false,cliVersion:nativeVersion,...(status==='AUTHENTICATED'?{login:'VERIFIED'}:{logout:'VERIFIED'}),cliCalls:metrics.cliCalls};
  const b=bytes(report);writeFileSync(join(root,'reports',rid+'.json'),b,{flag:'wx'});
  const a={schemaVersion:2,systemId:system,kind:'experience',id:rid,revision:1,verification:{status:'VERIFIED',gaps:[]},data:{subject,outcome:'SUCCESS',mode:'EXPLORATION',environment:'test',observedAt:new Date().toISOString(),cliVersion:nativeVersion,reportRef:rid,reportHash:hash(b),observations:['actual synthetic UI state and native CLI reads verified'],coverage:parts}};
  const saved=putCandidate(root,system,bytes(a));evidence.push({kind:'experience',id:rid,revision:1,contentHash:saved.contentHash});
 }
 try{
  try{invoke('open',address)}catch(e){console.log('R62_OPEN_FAILURE '+JSON.stringify({code:e.code??'UNKNOWN',elapsedMs:explorationOpenMs,budgetMs:NATIVE_OPEN_BUDGET_MS,cliCalls:metrics.cliCalls}));throw e}await poll(()=>has('section[data-testid="login-shell"] #demo-user'));
  assert.equal(invoke('get','attr','#demo-user','type').value,'text');
  assert.equal(invoke('get','attr','input[placeholder="Demo password"]','type').value,'password');
  invoke('fill','#demo-user','demo-user');invoke('fill','input[placeholder="Demo password"]','demo-pass');
  invoke('click','#demo-login');await poll(()=>has('section[data-testid="home"] h1'));
  assert.equal(invoke('get','count','section[data-testid="login-shell"]').count,0);
  record('AUTHENTICATED',c.authEvidenceRequirements.login.map(target=>({target,parts:[{kind:'asset'}]})));
  invoke('click','#demo-logout');await poll(()=>has('section[data-testid="login-shell"] h1'));
  assert.equal(invoke('get','count','section[data-testid="home"]').count,0);
  record('LOGGED_OUT',c.authEvidenceRequirements.logout.map(target=>({target,parts:[{kind:'asset'},...(target.kind==='auth'?[{kind:'logout'}]:[])]})));
 }finally{try{invoke('close')}catch{}browser.dispose()}
 const spec={selection,evidence},inspection=inspectAuth(root,system,id,spec).inspection;
 assert.equal(inspection.status,'READY_FOR_USER_CONFIRMATION');assert.equal(inspection.logoutAvailable,true);
 const req={address,environment:'test',confirmDigest:inspection.digest,credentials:{username:'demo-user',password:'demo-pass'}};
 await assert.rejects(()=>verifyAuth(root,system,id,spec,{...req,confirmDigest:'old'}),{code:'CONFIRMATION_REQUIRED'});
 await assert.rejects(()=>verifyAuth(root,system,id,spec,{...req,address:address+'&changed=1'}),{code:'AUTH_EVIDENCE_ADDRESS_MISMATCH'});
 await assert.rejects(()=>verifyAuth(root,system,id,spec,req,{getNativeVersion:()=> '99.0.0'}),{code:'AUTH_CLI_VERSION_MISMATCH'});
 let r;
 try{
  r=await verifyAuth(root,system,id,spec,req,{createTransport:transport,getNativeVersion:()=>nativeVersion});assert.equal(r.status,'AUTHENTICATED',JSON.stringify(r.failedStep));assert.equal(r.finalBusinessStatus,'NOT_RUN');
  await assert.rejects(()=>logoutAuth(root,system,id,spec,{...req,address:address+'&changed=1',session:r.session}),{code:'AUTH_SESSION_MISMATCH'});
  const out=await logoutAuth(root,system,id,spec,{...req,session:r.session},{createTransport:transport,getNativeVersion:()=>nativeVersion});assert.equal(out.status,'LOGGED_OUT',JSON.stringify(out.failedStep));
  await assert.rejects(()=>logoutAuth(root,system,id,spec,{...req,session:r.session}),{code:'AUTH_SESSION_NOT_FOUND'});
  console.log('M2_AUTH_EVIDENCE '+JSON.stringify({status:'PASS',explorationOpenMs,openBudgetMs:NATIVE_OPEN_BUDGET_MS,ordinaryBudgetMs,explorationCliCalls:metrics.cliCalls,loginCliCalls:r.metrics.cliCalls,logoutCliCalls:out.metrics.cliCalls,confirmationMismatchRejected:true,addressMismatchRejected:true,receiptConsumed:true,finalBusinessStatus:out.finalBusinessStatus,modelCalls:r.modelCallsFromProgram}));
 }finally{if(r?.session)spawnSync(cli,['--session',r.session,'close'],{stdio:'ignore',timeout:5000})}
 // New independent auth task for each negative; same evidence, no recovery/retry of a failed task.
 for(const [label,expected] of [['Simulate session expiry','LOGIN_EXPIRED'],['Open unrelated view','AUTH_PAGE_NOT_READY']]){
  let q,probe;
  try{
   q=await verifyAuth(root,system,id,spec,req,{createTransport:transport,getNativeVersion:()=>nativeVersion});assert.equal(q.status,'AUTHENTICATED');
   probe=transport({address,origin,session:q.session,metrics:{cliCalls:0,browserCommands:0,cliElapsedMs:0,snapshots:0,batches:0}});
   const snap=probe.invoke(['snapshot'],ordinaryBudgetMs);
   const refs=Object.entries(snap.refs).filter(([,v])=>v.role==='button'&&v.name===label);assert.equal(refs.length,1);
   probe.invoke(['click','@'+refs[0][0]],ordinaryBudgetMs);
   const expired=expected==='LOGIN_EXPIRED';
   assert.equal(probe.invoke(['get','count','section[data-testid="home"] h1'],ordinaryBudgetMs).count,0);
   assert.equal(probe.invoke(['get','count','section[data-testid="login-shell"] h1'],ordinaryBudgetMs).count,expired?1:0);
   const out=await logoutAuth(root,system,id,spec,{...req,session:q.session},{createTransport:transport,getNativeVersion:()=>nativeVersion});
   assert.equal(out.status,'STOPPED');assert.equal(out.failedStep.code,expected);assert.equal(out.finalBusinessStatus,'NOT_RUN');
   assert.equal(out.metrics.cliKinds?.click??0,0);
   await assert.rejects(()=>logoutAuth(root,system,id,spec,{...req,session:q.session}),{code:'AUTH_SESSION_NOT_FOUND'});
   console.log('R62_AUTH_NEGATIVE '+JSON.stringify({status:out.status,expected,actual:out.failedStep.code,logoutClicks:out.metrics.cliKinds?.click??0,receiptConsumed:true,modelCalls:out.modelCallsFromProgram}));
  }finally{probe?.dispose();if(q?.session)spawnSync(cli,['--session',q.session,'close'],{stdio:'ignore',timeout:5000})}
 }
});
