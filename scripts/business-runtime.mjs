// Configuration-driven FORM_READY only. No model invocation or business submit routes.
import {randomUUID} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
import {fail,normalizeInput} from './business-runtime-assets.mjs';
import {nativeTransport} from './business-runtime-native.mjs';
import {captchaFailurePresent,sessionExpired} from './business-explore-core.mjs';
const match=(a,b)=>a.role===b.role&&a.name===b.name;
const own=(o,k)=>Object.hasOwn(o,k);
const writes=new Set(['fill','select','check','uncheck','dynamic-select']);
const opClick=a=>a&&['click','navigate','choose'].includes(a.kind);
function snapshotData(data){
 if(!data||typeof data.snapshot!=='string'||!data.refs||typeof data.refs!=='object'||Array.isArray(data.refs)||Object.keys(data.refs).length>1000)fail('SNAPSHOT_INVALID');
 for(const [k,r] of Object.entries(data.refs))if(!/^e[1-9][0-9]{0,8}$/.test(k)||typeof r?.role!=='string'||typeof r?.name!=='string')fail('SNAPSHOT_INVALID');
 return data;
}
// Native snapshots can retain global refs after a scoped capture, and passive alerts
// can appear in the tree without an actionable ref. Parse structural node attributes only.
function snapshotNodes(s){
 const nodes=[];
 for(const line of s.snapshot.split(/\r?\n/)){
  const m=line.match(/^\s*-\s+(\S+)(?:\s+("(?:[^"\\]|\\.)*"))?(.*)$/);
  if(!m)continue;
  let name='';if(m[2]){try{name=JSON.parse(m[2])}catch{continue}}
  const attrs=m[3].trimStart().match(/^(?:\[[^\]\r\n]*\]\s*)+/)?.[0]??'';
  const ref=attrs.match(/(?:\[|,\s*)ref=(e[1-9][0-9]{0,8})(?=,|\])/)?.[1];
  nodes.push({role:m[1],name,ref});
 }
 return nodes;
}
function scopedRefs(s){
 const ids=new Set(snapshotNodes(s).map(n=>n.ref).filter(k=>k&&own(s.refs,k)));
 return Object.entries(s.refs).filter(([k])=>ids.has(k));
}
const passiveStates=new Set(['present','initialized','authenticated','logged-out','failed','expired']);
function target(s,l,optional=false,namePattern=null){
 const hits=Object.entries(s.refs).filter(([,r])=>match(r,l)||(namePattern&&r.role===l.role&&r.name.length<=1024&&namePattern.test(r.name)));if(hits.length>1)fail('LOCATOR_AMBIGUOUS');if(!hits.length){if(optional)return null;fail('LOCATOR_NOT_FOUND')}return '@'+hits[0][0];
}
const code=e=>{const c=e?.code??e?.message;return typeof c==='string'&&/^[A-Z_]+$/.test(c)?c:'RUNTIME_FAILED'};
const detail=e=>typeof e?.detail==='string'&&/^[a-zA-Z0-9_.-]{1,120}$/.test(e.detail)?e.detail:undefined;
export async function runBusiness(compiled,request,{createTransport=nativeTransport,pause=sleep,clock=()=>performance.now()}={}){
 const started=clock(),session='ba-run-'+randomUUID();
 const report={taskId:randomUUID(),systemId:compiled.systemId,businessId:compiled.businessId,configDigest:compiled.digest,session,
  status:'STOPPED',phase:'PRECHECK',login:'NOT_RUN',identityVerification:'NOT_REQUIRED',navigation:'NOT_RUN',completedStages:[],fields:[],failedStep:null,notExecuted:compiled.stages.map(s=>s.id),writes:[],cleanup:'NOT_NEEDED',modelCallsFromProgram:0,externalModelCalls:null,userElapsedMs:null,
  metrics:{cliCalls:0,browserCommands:0,snapshots:0,batches:0,readbacks:0,cliElapsedMs:0,identityChecks:0},programElapsedMs:0,submissionAuthorized:false};
 let transport,opened=false,deadline=Infinity,where='input';
 const taskDeadline=started+600000;
 const remaining=()=>{const n=Math.ceil(Math.min(deadline,taskDeadline)-clock());if(n<=0)fail('STAGE_TIMEOUT');return Math.min(15000,n)};
 const invoke=c=>transport.invoke(c,remaining());
 const batch=cs=>transport.batch(cs,remaining());
 let input;
 const scope=d=>{
  let u;try{u=new URL(d.url)}catch{fail('PAGE_SCOPE_MISMATCH')}
  if(u.origin!==input.origin||u.username||u.password)fail('PAGE_SCOPE_MISMATCH');return u.href
 };
 function capture(){
  const [a,b,c]=batch([['get','url'],['snapshot'],['get','url']]);const first=scope(a),last=scope(c);if(first!==last)fail('PAGE_CHANGED_DURING_SNAPSHOT');return {...snapshotData(b),url:last}
 }
 function features(s,list){for(const l of list)target(s,l)}
 function predicate(s,m){
  const r=target(s,m.locator,true,m.namePattern);
  // Exact passive tree observations are valid even when the CLI does not assign a ref.
  // A missing ref never authorizes a write or actual visible/enabled/text state read.
  const passive=()=>!m.namePattern&&snapshotNodes(s).some(n=>match(n,m.locator));
  if(m.expected==='absent')return r===null&&!passive();
  if(!r)return passiveStates.has(m.expected)&&passive();
  if(passiveStates.has(m.expected))return true;
  if(m.expected==='text-match'){const v=invoke(['get','text',r]).text;if(typeof v!=='string'||v.length>1024)fail('CLI_OUTPUT_UNSUPPORTED');return m.pattern.test(v)}
  const property=['checked','unchecked'].includes(m.expected)?'checked':['enabled','disabled'].includes(m.expected)?'enabled':'visible';
  const result=invoke(['is',property,r]);if(typeof result[property]!=='boolean')fail('CLI_OUTPUT_UNSUPPORTED');
  return ['unchecked','disabled','hidden'].includes(m.expected)?!result[property]:result[property];
 }
 function rejectLoginFailure(s,captcha=false){
  if(captcha&&captchaFailurePresent(s.refs,s.snapshot))fail('CAPTCHA_REQUEST_FAILED');
  if(compiled.login.failure&&predicate(s,compiled.login.failure))fail('LOGIN_FAILED');
  if(compiled.login.expired&&predicate(s,compiled.login.expired)||sessionExpired(s.refs,s.snapshot))fail('LOGIN_EXPIRED')
 }
 function checkSession(s){
  rejectLoginFailure(s);
  if(target(s,compiled.login.locators.login,true)&&target(s,compiled.login.locators.password,true))fail('LOGIN_EXPIRED');
 }
 async function waitFor(m,verify,limit=m.timeoutMs,page=null){
  const until=Math.min(deadline,clock()+limit);
  for(let i=0;i<=Math.ceil(limit/200);i++){
   if(clock()>=until)break;const s=capture();verify?.(s);
   if((!page||page.features.every(l=>target(s,l,true)!==null))&&predicate(s,m))return s;
   if(clock()>=until)break;await pause(Math.min(200,Math.max(1,until-clock())))
  }
  fail('STATE_TIMEOUT')
 }
 async function waitPage(p,verify){
  const until=deadline;
  for(let i=0;i<300&&clock()<until;i++){
   const s=capture();verify?.(s);if(p.features.every(l=>target(s,l,true)!==null))return s;
   await pause(Math.min(200,Math.max(1,until-clock())))
  }fail('PAGE_FEATURE_MISMATCH')
 }
 function guardWrite(s){if(scope(invoke(['get','url']))!==s.url)fail('PAGE_CHANGED_BEFORE_WRITE')}
 function guardedBatch(s,cs){guardWrite(s);const results=batch(cs);if(scope(invoke(['get','url']))!==s.url)fail('PAGE_CHANGED_AFTER_WRITE');return results}
 function checkReads(s,reads,final=false){
  const active=reads.filter(r=>own(input.data,r.parameter));if(!active.length)return;
  const cs=active.map(r=>r.method==='checked'?['is','checked',target(s,r.locator)]:['get',r.method,target(s,r.locator)]);
  const rows=batch([['get','url'],...cs,['get','url']]);if(scope(rows[0])!==s.url||scope(rows.at(-1))!==s.url)fail('READBACK_PAGE_CHANGED');
  for(let i=0;i<active.length;i++){
   const r=active[i],actual=rows[i+1][r.method==='checked'?'checked':r.method],expected=r.method==='checked'?input.data[r.parameter]:r.compare==='label'?(compiled.displayLabels.get(r.parameter)?.get(input.data[r.parameter])??String(input.data[r.parameter])):String(input.data[r.parameter]);
   report.metrics.readbacks++;const ok=actual===expected;report.fields.push({stage:report.phase,parameter:r.parameter,result:ok?'VERIFIED':'FAILED',final});
   if(!ok){where=r.parameter;fail('READBACK_MISMATCH')}
  }
 }
 // Scope is a verified CSS container; count and visibility are native CLI reads.
 function scopeOpen(selector){
  const count=invoke(['get','count',selector]).count;
  if(!Number.isInteger(count)||count<0)fail('CLI_OUTPUT_UNSUPPORTED');
  if(count>1)fail('DROPDOWN_SCOPE_AMBIGUOUS');
  if(count===0)return false;
  const v=invoke(['is','visible',selector]).visible;
  if(typeof v!=='boolean')fail('CLI_OUTPUT_UNSUPPORTED');
  return v;
 }
 function scopedCapture(selector){
  const [a,b,c]=batch([['get','url'],['snapshot','-s',selector],['get','url']]);
  const first=scope(a),last=scope(c);if(first!==last)fail('PAGE_CHANGED_DURING_SNAPSHOT');
  return {...snapshotData(b),url:last};
 }
 async function poll(fn,error){
  const end=Math.min(deadline,taskDeadline);
  for(let i=0;i<300&&clock()<end;i++){
   let found;try{found=fn()}catch(e){if(e.code==='STAGE_TIMEOUT')fail(error);throw e}if(found)return found;
   await pause(Math.min(200,Math.max(1,end-clock())));
  }
  fail(error);
 }
 async function dynamicSelect(s,a){
  const d=a.dynamic,label=d.labels.get(input.data[a.parameter])??String(input.data[a.parameter]);
  where=a.target+'.open';if(scopeOpen(d.scope))fail('DROPDOWN_ALREADY_OPEN');
  guardWrite(s);invoke(['click',target(s,a.locator)]);
  where=a.target+'.scope';
  let opened=await poll(()=>{const full=capture();checkSession(full);return scopeOpen(d.scope)?full:null},'DROPDOWN_SCOPE_NOT_FOUND');
  if(d.search){
   where=a.target+'.search';
   if(!target(opened,d.search,true))opened=await poll(()=>{const full=capture();checkSession(full);return scopeOpen(d.scope)&&target(full,d.search,true)?full:null},'DROPDOWN_SEARCH_NOT_FOUND');
   guardedBatch(opened,[['fill',target(opened,d.search),label]]);
  }
  where=a.target+'.option';
  const picked=await poll(()=>{
   const full=capture();checkSession(full);if(!scopeOpen(d.scope))return null;
   const scoped=scopedCapture(d.scope);
   const hits=scopedRefs(scoped).filter(([,r])=>r.role===d.optionRole&&r.name===label);
   if(hits.length>1)fail('DROPDOWN_OPTION_AMBIGUOUS');
   if(!hits.length)return null;
   const ref='@'+hits[0][0],visible=invoke(['is','visible',ref]).visible;
   if(typeof visible!=='boolean')fail('CLI_OUTPUT_UNSUPPORTED');
   return visible?{ref,scoped}:null;
  },'DROPDOWN_OPTION_NOT_FOUND');
  // No intervening snapshot: scoped refs are from the current snapshot only.
  guardWrite(picked.scoped);if(!scopeOpen(d.scope))fail('DROPDOWN_SCOPE_LOST');
  invoke(['click',picked.ref]);
  where=a.target+'.close';
  await poll(()=>{const full=capture();checkSession(full);return !scopeOpen(d.scope)?full:null},'DROPDOWN_NOT_CLOSED');
 }
 function actionCommand(s,a){
  if(a.kind==='choose'){const selected=a.choices.find(c=>Object.is(c.option,input.data[a.parameter]));if(!selected)fail('INPUT_INVALID',a.parameter);return ['click',target(s,selected.locator)]}
  const ref=target(s,a.locator);
  if(opClick(a))return ['click',ref];
  if(a.kind==='nav-fill')return ['fill',ref,a.keyword];
  const value=input.data[a.parameter];
  if(['check','uncheck'].includes(a.kind)){
   // A boolean parameter controls the actual state. Radio false cannot be unselected generically.
   if(a.locator.role==='radio'&&value===false)fail('CONFIG_INCOMPLETE','radioFalse');
   return [value?'check':'uncheck',ref];
  }
  return [a.kind,ref,String(value)]
 }
 try{
  input=normalizeInput(compiled,request);
  if(request.mode!==undefined&&request.mode!=='prepare')fail('MODE_INVALID');
  transport=createTransport({address:input.address,origin:input.origin,session,metrics:report.metrics});
  report.phase='LOGIN';where='open';deadline=clock()+120000;opened=true;invoke(['open',input.address]);
  let s=capture();features(s,compiled.login.features);rejectLoginFailure(s,true);
  const l=compiled.login.locators;where='credentials';
  guardedBatch(s,[['fill',target(s,l.username),input.credential.username],['fill',target(s,l.password),input.credential.password]]);
  s=capture();rejectLoginFailure(s,true);where='captchaRequest';
  if(predicate(s,compiled.login.ready))fail('CAPTCHA_STATE_ALREADY_READY');
  guardWrite(s);invoke(['click',target(s,l.captchaRequest)]);
  where='captchaReady';s=await waitFor(compiled.login.ready,x=>rejectLoginFailure(x,true));
  guardedBatch(s,[['fill',target(s,l.captcha),input.credential.captcha]]);
  s=capture();rejectLoginFailure(s,true);if(!predicate(s,compiled.login.ready))fail('CAPTCHA_STATE_LOST');
  where='loginSubmit';if(predicate(s,compiled.login.success))fail('LOGIN_SUCCESS_ALREADY_PRESENT');guardWrite(s);invoke(['click',target(s,l.login)]);
  where='loginResult';s=await waitFor(compiled.login.success,x=>rejectLoginFailure(x));
  checkSession(s);report.login='VERIFIED';
  for(let i=0;i<compiled.stages.length;i++){
   const stage=compiled.stages[i];report.phase=stage.id;where='page';deadline=clock()+stage.timeoutMs;
   s=capture();checkSession(s);features(s,stage.page.features);
   const navigation=opClick(stage.actions[0]);
   if(!stage.dependsOn.every(d=>report.completedStages.includes(d)))fail('STAGE_DEPENDENCY_MISSING');
   const active=stage.actions.filter(a=>!(writes.has(a.kind)||a.kind==='choose')||own(input.data,a.parameter));
   where='actions';
   if(active.length){
    const records=active.filter(a=>writes.has(a.kind)||a.kind==='choose').map(a=>({stage:stage.id,parameter:a.parameter,result:'DISPATCHED'}));report.writes.push(...records);
    const first=active[0];
    if(first.kind==='dynamic-select')await dynamicSelect(s,first);
    else if(first.kind==='nav-press'){
     where=first.target+'.press';const ref=target(s,first.locator);
     if(invoke(['get','value',ref]).value!==first.keyword)fail('NAV_SEARCH_VALUE_MISMATCH');
     guardWrite(s);batch([['focus',ref],['press','Enter']]);
    }else{
     const cs=active.map(a=>{where=a.target??a.parameter;return actionCommand(s,a)});where=first.target??first.parameter??'dispatch';
     if(stage.mode==='batch')guardedBatch(s,cs);
     else {guardWrite(s);invoke(cs[0])}
    }
    for(const row of records)row.result='ACKNOWLEDGED';
   }
   where='wait';
   if(stage.wait)s=await waitFor(stage.wait,checkSession,stage.wait.timeoutMs,stage.actions[0]?.destination??null);
   else if(navigation&&stage.actions[0].destination)s=await waitPage(stage.dest,checkSession);
   else s=capture();
   where='pageAfter';checkSession(s);features(s,stage.dest.features);
   if(navigation&&stage.actions[0].destination)report.navigation='VERIFIED';
   where='readback';checkReads(s,stage.reads,false);
   report.completedStages.push(stage.id);report.notExecuted=compiled.stages.slice(i+1).map(x=>x.id)
  }
  // End on the same authenticated prepared form, not on a logout page.
  where='final';const last=compiled.stages.at(-1);deadline=clock()+last.timeoutMs;s=capture();checkSession(s);features(s,last.dest.features);
  checkReads(s,last.reads,true);s=capture();checkSession(s);features(s,last.dest.features);
  report.phase='FORM_READY';report.status='FORM_READY';report.cleanup='SESSION_RETAINED_FOR_INSPECTION';
 }catch(e){
  report.failedStep={phase:report.phase,step:where,code:code(e),...(detail(e)?{detail:detail(e)}:{})};
  if(compiled.stages.some(s=>s.id===report.phase)&&!report.completedStages.includes(report.phase)){report.notExecuted=report.notExecuted.filter(x=>x!==report.phase);report.incompleteStage=report.phase}
  if(report.phase==='LOGIN'&&report.login!=='VERIFIED')report.login='FAILED';
  if(opened&&transport){try{transport.invoke(['close'],5000);report.cleanup='CLOSED'}catch{report.cleanup='CLOSE_UNCONFIRMED'}}
 }finally{try{transport?.dispose()}catch{}report.programElapsedMs=Math.round(clock()-started)}
 return report;
}
// Explicit follow-up only: FORM_READY must remain visible. Verify logout page and session state.
export async function logoutBusiness(compiled,request,{createTransport=nativeTransport,pause=sleep,clock=()=>performance.now()}={}){
 const start=clock(),metrics={cliCalls:0,browserCommands:0,snapshots:0,batches:0,readbacks:0,cliElapsedMs:0,identityChecks:0};
 const report={status:'STOPPED',phase:'LOGOUT',systemId:compiled.systemId,businessId:compiled.businessId,modelCallsFromProgram:0,metrics,cleanup:'NOT_NEEDED',submissionAuthorized:false};
 let t;
 try{
  if(request?.environment!=='test'||request.confirmDigest!==compiled.digest)fail('CONFIRMATION_REQUIRED');
  let u;try{u=new URL(request.address)}catch{fail('INPUT_INVALID','address')}
  if(!['http:','https:'].includes(u.protocol)||u.username||u.password)fail('INPUT_INVALID','logout');
  const input={address:u.href,origin:u.origin};const session=request.session;
  if(!/^ba-run-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(session??''))fail('SESSION_INVALID');
  if(!compiled.logout)fail('CONFIG_INCOMPLETE','logout-plan');
  t=createTransport({address:input.address,origin:input.origin,session,metrics});
  const scope=d=>{let u;try{u=new URL(d.url)}catch{fail('PAGE_SCOPE_MISMATCH')}if(u.origin!==input.origin)fail('PAGE_SCOPE_MISMATCH');return u.href};
  const cap=()=>{const [a,b,c]=t.batch([['get','url'],['snapshot'],['get','url']],15000);if(scope(a)!==scope(c))fail('PAGE_CHANGED_DURING_SNAPSHOT');return {...snapshotData(b),url:scope(c)}};
  let s=cap();for(const l of compiled.logout.features)target(s,l);
  if(compiled.login.features.every(l=>target(s,l,true)!==null)||sessionExpired(s.refs,s.snapshot))fail('LOGIN_EXPIRED');
  if(scope(t.invoke(['get','url'],15000))!==s.url)fail('PAGE_CHANGED_BEFORE_WRITE');
  t.invoke(['click',target(s,compiled.logout.control)],15000);
  const end=clock()+compiled.logout.success.timeoutMs;let confirmed=false;
  for(let i=0;i<300&&clock()<end;i++){
   s=cap();const success=target(s,compiled.logout.success.locator,true);
   const login=compiled.login.features.every(l=>target(s,l,true)!==null);
   const loggedOut=login&&success;
   if(loggedOut&&(['visible'].includes(compiled.logout.success.expected)?t.invoke(['is','visible',success],15000).visible===true:true)){t.invoke(['close'],5000);report.status='LOGGED_OUT';report.cleanup='CLOSED';break}
   if(!confirmed&&compiled.logout.confirm){const r=target(s,compiled.logout.confirm,true);if(r){confirmed=true;if(scope(t.invoke(['get','url'],15000))!==s.url)fail('PAGE_CHANGED_BEFORE_WRITE');t.invoke(['click',r],15000)}}
   await pause(200)
  }
  if(report.status!=='LOGGED_OUT')fail('LOGOUT_UNKNOWN');
 }catch(e){report.failedStep={code:code(e),...(detail(e)?{detail:detail(e)}:{})}}
 finally{try{t?.dispose()}catch{}report.programElapsedMs=Math.round(clock()-start)}
 return report
}
