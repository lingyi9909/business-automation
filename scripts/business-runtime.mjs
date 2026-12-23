import {selectorFor,cssOk,scopedLocator} from './business-locator.mjs';
// Configuration-driven FORM_READY only. No model invocation or business submit routes.
import {randomUUID} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
import {fail,normalizeInput} from './business-runtime-assets.mjs';
import {nativeTransport,NATIVE_OPEN_BUDGET_MS,NATIVE_COMMAND_BUDGET_MS} from './business-runtime-native.mjs';
import {expectedValue,valueMatches,sampleSettledRead} from './business-runtime-values.mjs';
import {captchaFailurePresent,sessionExpired} from './business-explore-core.mjs';
const match=(a,b)=>a.role===b.role&&a.name===b.name;
const own=(o,k)=>Object.hasOwn(o,k);
const writes=new Set(['fill','select','check','uncheck','dynamic-select','picker']);
const opClick=a=>a&&['click','navigate','choose','row-click'].includes(a.kind);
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
// One resolver for business and authentication (including logout).
function createResolver({invoke,batch,scope,freshGlobal=false}){
 function countValue(x){const n=x.count;if(!Number.isInteger(n)||n<0)fail('CLI_OUTPUT_UNSUPPORTED');return n}
 function count(sel){return countValue(invoke(['get','count',sel]))}
 function visible(sel){let v;try{v=invoke(['is','visible',sel]).visible}catch(e){if(!sel.startsWith('@')&&['CLI_FAILED','CLI_REJECTED'].includes(code(e))&&count(sel)===0)return false;throw e}if(typeof v!=='boolean')fail('CLI_OUTPUT_UNSUPPORTED');return v}
 function unique(sel,optional=false){const n=count(sel);if(n>1)fail('LOCATOR_AMBIGUOUS');if(n===1&&visible(sel))return sel;if(optional)return null;fail('LOCATOR_NOT_FOUND')}
 let resolvedRole=null;
 function resolve(s,l,optional=false,namePattern=null,attributeOnly=false){
  resolvedRole=null;
  const candidates=[l,...(l.fallback??[]).map(x=>({...x,scope:l.scope}))];
  for(const x of candidates){
   const css=selectorFor(x);
   if(css&&x.scope){const rows=batch([['get','count',x.scope],['get','count',css]]);const a=countValue(rows[0]),b=countValue(rows[1]);if(a>1||b>1)fail('LOCATOR_AMBIGUOUS');if(a===1&&b===1&&(attributeOnly||visible(css)))return css;continue}
   if(x.scope&&!unique(x.scope,true))continue;
   if(css){if(attributeOnly){const n=count(css);if(n>1)fail('LOCATOR_AMBIGUOUS');if(n===1)return css;continue}const r=unique(css,true);if(r)return r;continue}
   if(x.scope){
    const sc=scopedCapture(x.scope);if(freshGlobal&&sc.url!==s.url)fail("PAGE_CHANGED_DURING_SNAPSHOT");const hits=scopedRefs(sc).filter(([,r])=>match(r,x)||(namePattern&&r.role===x.role&&r.name.length<=1024&&namePattern.test(r.name)));
    const seen=hits.map(([id])=>'@'+id).filter(r=>attributeOnly||visible(r));if(seen.length>1)fail('LOCATOR_AMBIGUOUS');if(seen.length===1){resolvedRole=x.role;return seen[0]}
   }else{const fresh=freshGlobal?scopedCapture():s;if(freshGlobal&&fresh.url!==s.url)fail("PAGE_CHANGED_DURING_SNAPSHOT");const r=target(fresh,x,true,namePattern);if(r){resolvedRole=x.role;return r}}
  }
  if(optional)return null;fail('LOCATOR_NOT_FOUND');
 }
 function features(s,list){for(const l of list)resolve(s,l)}
 function pageReady(p){
  // M3 optimization: same observation cycle, read-only native batch.
  // No cache crosses a write, snapshot, poll, page or session; every scope is
  // actually counted and visible. Preserve the V1 code path.
  if(!p.parentScopes)return !p.readyScope||!!unique(p.readyScope,true);
  const scopes=[...new Set([...p.parentScopes,p.scope,p.readyScope].filter(Boolean))];if(scopes.length>64)fail('PAGE_SCOPE_LIMIT');
  if(!scopes.length)return true;
  const counts=batch(scopes.map(x=>['get','count',x])).map(countValue);
  if(counts.some(n=>n>1))fail('LOCATOR_AMBIGUOUS');if(counts.some(n=>n===0))return false;
  let rows;try{rows=batch(scopes.map(x=>['is','visible',x]))}catch(e){
   if(!['CLI_FAILED','CLI_REJECTED','BATCH_RESULT_INCOMPLETE','BATCH_RESULT_MISMATCH'].includes(code(e)))throw e;
   const current=batch(scopes.map(x=>['get','count',x])).map(countValue);
   if(current.some(n=>n>1))fail('LOCATOR_AMBIGUOUS');if(current.some(n=>n===0))return false;throw e
  }
  if(rows.some(r=>typeof r.visible!=='boolean'))fail('CLI_OUTPUT_UNSUPPORTED');return rows.every(r=>r.visible)
 }
 function predicate(s,m){
  const r=resolve(s,m.locator,true,m.namePattern);
  // Exact passive tree observations are valid even when the CLI does not assign a ref.
  // A missing ref never authorizes a write or actual visible/enabled/text state read.
  const passive=()=>!m.namePattern&&!m.locator.scope&&!selectorFor(m.locator)&&snapshotNodes(s).some(n=>match(n,m.locator));
  if(m.expected==='absent')return r===null&&!passive();
  if(!r)return m.expected==='hidden'||passiveStates.has(m.expected)&&passive();
  if(passiveStates.has(m.expected))return true;
  if(m.expected==='text-match'){const v=invoke(['get','text',r]).text;if(typeof v!=='string'||v.length>1024)fail('CLI_OUTPUT_UNSUPPORTED');return m.pattern.test(v)}
  const property=['checked','unchecked'].includes(m.expected)?'checked':['enabled','disabled'].includes(m.expected)?'enabled':'visible';
  const result=invoke(['is',property,r]);if(typeof result[property]!=='boolean')fail('CLI_OUTPUT_UNSUPPORTED');
  return ['unchecked','disabled','hidden'].includes(m.expected)?!result[property]:result[property];
 }
 function scopedCapture(selector){
  const [a,b,c]=batch([['get','url'],selector?['snapshot','-s',selector]:['snapshot'],['get','url']]);
  const first=scope(a),last=scope(c);if(first!==last)fail('PAGE_CHANGED_DURING_SNAPSHOT');
  return {...snapshotData(b),url:last};
 }
 function authControl(s,l,kind,allowDisabled=false){
  const ref=resolve(s,l);
  if(!visible(ref)||!allowDisabled&&invoke(['is','enabled',ref]).enabled!==true)fail('AUTH_CONTROL_NOT_OPERABLE');
  const input=['username','password','captcha'].includes(kind);
  if(ref.startsWith('@')){
   // Ref comes from the latest native snapshot. For scoped roles capture returned its own refs;
   // role itself is already constrained statically, but actual input type is checked below.
   if(input&&!['textbox','searchbox'].includes(resolvedRole)||!input&&resolvedRole!=='button')fail('AUTH_CONTROL_TYPE_MISMATCH');
  }else{
   const matches=x=>count(ref+x)===1;
   if(input){if(!matches(':is(input)')&&!matches(':is(textarea)'))fail('AUTH_CONTROL_TYPE_MISMATCH')}
   else if(!matches(':is(button)')&&!matches('[role="button"]')&&!matches(':is(input)[type="button"]')&&!matches(':is(input)[type="submit"]'))fail('AUTH_CONTROL_TYPE_MISMATCH');
  }
  if(input){
   const type=invoke(['get','attr',ref,'type']).value;
   if(type!==null&&type!==undefined&&!['text','password','email','tel','number','search','url'].includes(type.toLowerCase()))fail('AUTH_CONTROL_TYPE_MISMATCH');
   if(kind!=='password'&&type==='password')fail('AUTH_CONTROL_TYPE_MISMATCH');
   const readonly=invoke(['get','attr',ref,'readonly']).value;if(readonly!==null&&readonly!==undefined)fail('AUTH_CONTROL_NOT_OPERABLE');
  }
  return ref
 }
 return {countValue,count,visible,unique,resolve,features,pageReady,predicate,scopedCapture,authControl}
}

export async function runBusiness(compiled,request,{createTransport=nativeTransport,pause=sleep,clock=()=>performance.now()}={}){
 const started=clock(),session='ba-run-'+randomUUID();
 const report={taskId:randomUUID(),systemId:compiled.systemId,businessId:compiled.businessId,configDigest:compiled.digest,session,
  status:'STOPPED',phase:'PRECHECK',login:'NOT_RUN',identityVerification:'NOT_REQUIRED',navigation:'NOT_RUN',completedStages:[],fields:[],failedStep:null,notExecuted:compiled.stages.map(s=>s.id),writes:[],cleanup:'NOT_NEEDED',modelCallsFromProgram:0,externalModelCalls:null,userElapsedMs:null,
  metrics:{cliCalls:0,browserCommands:0,snapshots:0,batches:0,readbacks:0,cliElapsedMs:0,identityChecks:0,fullSnapshots:0,localSnapshots:0,components:[],retries:{pollCycles:0,catchRetries:0,selectFallbacks:0}},programElapsedMs:0,submissionAuthorized:false};
 if(compiled.knowledgeVersion===2){report.knowledgeVersion=2;report.planDigest=compiled.planDigest;report.knowledgeSources=compiled.knowledgeSources;report.stageSources=compiled.stageSources}
 // R63 observational counters only. Each phase is measured once; component
 // deltas are a subset of field phases, not additive to the phase totals.
 const metricKeys=['cliCalls','browserCommands','snapshots','fullSnapshots','localSnapshots','batches','readbacks','cliElapsedMs'];
 const sample=()=>({at:clock(),...Object.fromEntries(metricKeys.map(k=>[k,report.metrics[k]??0])),cliKinds:{...report.metrics.cliKinds}});
 function delta(a){const b=sample();return {...Object.fromEntries(metricKeys.map(k=>[k,b[k]-a[k]])),elapsedMs:Math.round(b.at-a.at),cliKinds:Object.fromEntries(Object.keys(b.cliKinds).map(k=>[k,b.cliKinds[k]-(a.cliKinds[k]??0)]).filter(([,v])=>v))}}
 let measurement=null;
 function measure(kind,stage){if(compiled.knowledgeVersion!==2)return;if(measurement){report.metrics.phases??=[];report.metrics.phases.push({kind:measurement.kind,stage:measurement.stage,...delta(measurement.before)})}measurement=kind?{kind,stage,before:sample()}:null}
 let transport,opened=false,deadline=Infinity,where='input';
 const taskDeadline=started+600000;
 const remaining=(cap=NATIVE_COMMAND_BUDGET_MS)=>{const n=Math.ceil(Math.min(deadline,taskDeadline)-clock());if(n<=0)fail('STAGE_TIMEOUT');return Math.min(cap,n)};
 const invoke=c=>transport.invoke(c,remaining(c[0]==='open'?NATIVE_OPEN_BUDGET_MS:NATIVE_COMMAND_BUDGET_MS));
 const batch=cs=>transport.batch(cs,remaining());
 let input;
 const scope=d=>{
  let u;try{u=new URL(d.url)}catch{fail('PAGE_SCOPE_MISMATCH')}
  if(u.origin!==input.origin||u.username||u.password)fail('PAGE_SCOPE_MISMATCH');return u.href
 };
 function capture(){
  const [a,b,c]=batch([['get','url'],['snapshot'],['get','url']]);const first=scope(a),last=scope(c);if(first!==last)fail('PAGE_CHANGED_DURING_SNAPSHOT');return {...snapshotData(b),url:last}
 }
 const {countValue,count,visible,unique,resolve,features,pageReady,predicate,scopedCapture,authControl}=createResolver({invoke,batch,scope,freshGlobal:compiled.knowledgeVersion===2});
 function rejectLoginFailure(s,captcha=false){
  if(captcha&&captchaFailurePresent(s.refs,s.snapshot))fail('CAPTCHA_REQUEST_FAILED');
  if(compiled.login.failure&&(!compiled.login.mode||compiled.login.failure.page.features.every(l=>resolve(s,l,true)!==null))&&predicate(s,compiled.login.failure))fail('LOGIN_FAILED');
  if(compiled.login.expired&&(!compiled.login.mode||compiled.login.expired.page.features.every(l=>resolve(s,l,true)!==null))&&predicate(s,compiled.login.expired)||sessionExpired(s.refs,s.snapshot))fail('LOGIN_EXPIRED')
 }
 function checkSession(s){
  rejectLoginFailure(s);
  if(compiled.login.mode){if(compiled.login.page.features.every(l=>resolve(s,l,true)!==null))fail('LOGIN_EXPIRED')}else if(target(s,compiled.login.locators.login,true)&&target(s,compiled.login.locators.password,true))fail('LOGIN_EXPIRED');
 }
 async function waitFor(m,verify,limit=m.timeoutMs,page=null){
  const until=Math.min(deadline,clock()+limit);
  for(let i=0;i<=Math.ceil(limit/200);i++){
   if(clock()>=until)break;const s=capture();verify?.(s);
   if((!page||pageReady(page)&&page.features.every(l=>resolve(s,l,true)!==null))&&predicate(s,m))return s;
   if(clock()>=until)break;await pause(Math.min(200,Math.max(1,until-clock())))
  }
  fail('STATE_TIMEOUT')
 }
 async function waitPage(p,verify){
  const until=deadline;
  for(let i=0;i<300&&clock()<until;i++){
   try{const s=capture();verify?.(s);if(pageReady(p)&&p.features.every(l=>resolve(s,l,true)!==null))return s}catch(e){if(compiled.knowledgeVersion!==2||!['STAGE_TIMEOUT','CLI_TIMEOUT'].includes(code(e))||clock()<until-1)throw e;break}
   await pause(Math.min(200,Math.max(1,until-clock())))
  }fail('PAGE_FEATURE_MISMATCH')
 }
 async function closeOverlay(s,stage){
  const a=stage.actions[0],source=stage.page;
  const sel=stage.wait&&selectorFor(stage.wait.locator);
  if(!source.readyScope||!source.scope||a.overlay!=='close'&&sel!==source.scope)fail('CONFIG_INCOMPLETE','overlay.close');
  report.metrics.overlayTransitions??=[];
  const record={stage:stage.id,attempts:0,observations:[]};report.metrics.overlayTransitions.push(record);
  for(let attempt=0;attempt<3;attempt++){
   if(!scopeOpen(source.scope))return;
   // Never dispatch into an entering or leaving overlay. Observe actual state.
   const settled=await poll(()=>!scopeOpen(source.scope)?'hidden':pageReady(source)?'ready':null,'OVERLAY_TRANSITION_UNCERTAIN');
   if(settled==='hidden')return;
   const full=capture(),r=resolve(full,a.locator);const enabled=invoke(['is','enabled',r]).enabled;
   if(enabled!==true)fail('OVERLAY_CLOSE_DISABLED');
   guardWrite(full);
   record.attempts++;
   try{invoke(['click',r])}catch(e){if(!['CLI_FAILED','CLI_REJECTED'].includes(code(e)))throw e;record.observations.push(code(e))}
   // Allow motion to settle, but avoid long native waits on an unacknowledged click.
   // A second click is allowed only on a still visible and settled close control.
   const until=Math.min(deadline,clock()+1200);
   let moving=false;
   while(clock()<until){
    if(!scopeOpen(source.scope)){record.observations.push('HIDDEN');return}
    const ready=pageReady(source);if(!ready)moving=true;
    if(record.observations.at(-1)!==(ready?'VISIBLE_READY':'VISIBLE_MOVING'))record.observations.push(ready?'VISIBLE_READY':'VISIBLE_MOVING');
    await pause(80);
   }
   if(moving){
    await poll(()=>!scopeOpen(source.scope)?'hidden':pageReady(source)?'ready':null,'OVERLAY_TRANSITION_UNCERTAIN');
    if(!scopeOpen(source.scope))return;
   }
  }
  fail('OVERLAY_CLOSE_UNCONFIRMED');
 }
 function guardWrite(s){if(scope(invoke(['get','url']))!==s.url)fail('PAGE_CHANGED_BEFORE_WRITE')}
 function guardedBatch(s,cs){guardWrite(s);const results=batch(cs);if(scope(invoke(['get','url']))!==s.url)fail('PAGE_CHANGED_AFTER_WRITE');return results}
 function pickerText(v){return String(v).replace('T',' ')}
 function setMatches(sel,expected){
  const rows=batch([['get','count',sel],...expected.map(v=>['get','count',sel+'[title='+JSON.stringify(v)+']'])]);
  return countValue(rows[0])===expected.length&&rows.slice(1).every(x=>countValue(x)===1)
 }
 // Row aliases contain observed identities, never a persisted snapshot ref or ordinal.
 const rowAliases=new Map(),rowPending=new Map(),verifiedFields=new Set(),observationBaselines=new Map(),parentEffects=new Map();
 // R64: a dependency may be indirect (write -> observe -> observe).
 // Capture every relevant ancestor before its write, not just the latest direct parent.
 const observationPlans=new Map(),observedAncestors=new Set();
 if(compiled.knowledgeVersion===2){
  const ancestors=(id,out=new Set())=>{for(const dep of compiled.fields.get(id)?.dependsOn??[]){if(out.has(dep))continue;out.add(dep);ancestors(dep,out)}return out};
  for(const st of compiled.stages.filter(x=>x.observe))for(const r of st.reads){
   const parents=[...ancestors(r.parameter)].filter(id=>compiled.fields.get(id)?.mode!=='observe');
   observationPlans.set(r.parameter,{r,page:st.page,parents});parents.forEach(id=>observedAncestors.add(id))
  }
 }
 function rowInventory(s,page,rowSet){
  checkSession(s);if(!pageReady(page))fail('CONTROL_SCOPE_LOST');
  const table=selectorFor(rowSet.table);if(!table||!unique(table,true))fail('ROW_TABLE_NOT_READY');
  if(count(table+' .rc-virtual-list-holder'))fail('ROW_INVENTORY_INCOMPLETE');
  const rows=table+' '+rowSet.rowsCss,n=count(rows);if(n>rowSet.maxRows)fail('ROW_LIMIT');
  if(!n)return [];
  // Native DOM markup is a read of the rendered table, not app state. Extract only
  // candidate safe identity attributes, then independently verify exact row selectors.
  const html=invoke(['get','html',table]).html;if(typeof html!=='string'||html.length>750000)fail('ROW_IDENTITY_UNSUPPORTED');
  const id=rowSet.identity;
  const attrs=id.mode==='attribute-difference'?[id.attribute]:['data-row-key','data-testid'];
  for(const attr of attrs){
   const identities=markup=>[...new Set([...markup.matchAll(/\s(data-row-key|data-testid)="([^"]*)"/g)].filter(m=>m[1]===attr).map(m=>m[2]))].sort();
   const keys=identities(html);
   const out=[];
   for(const key of keys){
    if(!key||key.length>160||!/^[-\p{L}\p{N}_ .:]+$/u.test(key))continue;
    const sel=rows+'['+attr+'='+JSON.stringify(key)+']';if(!cssOk(sel))fail('ROW_IDENTITY_UNSUPPORTED');
    const k=count(sel);if(k>1)fail('ROW_IDENTITY_AMBIGUOUS');if(!k)continue;
    if(!visible(sel))fail('ROW_NOT_VISIBLE');
    let identity=key;
    if(id.mode==='cell-text-difference'){const cell=sel+' '+id.keyCellCss;unique(cell);identity=invoke(['get','text',cell]).text;if(typeof identity!=='string'||!identity.trim()||identity.length>256)fail('ROW_IDENTITY_UNSUPPORTED');identity=identity.trim()}
    const feature=id.mode==='unique-feature'?count(sel+' '+id.featureCss):0;if(feature>1)fail('ROW_IDENTITY_AMBIGUOUS');
    out.push({identity,handle:key,attribute:attr,scope:sel,feature:feature===1});
   }
   const currentHtml=invoke(['get','html',table]).html;
   if(typeof currentHtml!=='string'||currentHtml.length>750000)fail('ROW_IDENTITY_UNSUPPORTED');
   if(count(rows)!==n||JSON.stringify(identities(currentHtml))!==JSON.stringify(keys))fail('ROW_INVENTORY_CHANGED');
   if(out.length!==n)continue;
   if(new Set(out.map(r=>r.identity)).size!==n)fail('ROW_IDENTITY_AMBIGUOUS');
   return out
  }
  fail('ROW_IDENTITY_UNSUPPORTED')
 }
 function rowScope(s,page,alias){
  const entry=rowAliases.get(alias);if(!entry||entry.page.id!==page.id)fail('ROW_ALIAS_UNBOUND');
  const rows=rowInventory(s,page,entry.rowSet);
  for(const old of entry.before)if(!rows.some(r=>r.identity===old.identity&&r.handle===old.handle&&r.attribute===old.attribute))fail('ROW_ORIGINAL_IDENTITY_CHANGED');
  const known=[...entry.before,...[...rowAliases.values()].filter(p=>p.page.id===page.id&&selectorFor(p.rowSet.table)===selectorFor(entry.rowSet.table)).map(p=>p.row)];
  if(rows.some(r=>!known.some(k=>k.identity===r.identity&&k.handle===r.handle&&k.attribute===r.attribute)))fail('ROW_NEW_AMBIGUOUS');
  const hit=rows.filter(r=>r.identity===entry.row.identity&&r.handle===entry.row.handle&&r.attribute===entry.row.attribute);
  if(hit.length!==1)fail('ROW_ALIAS_LOST');return hit[0].scope
 }
 function rowLocator(l,page,scope){
  if(!l)return l;
  // This prefix was produced by compileStages, not guessed from user CSS.
  if(l.scope!==page.scope&&!l.scope?.startsWith(page.scope+' '))fail('ROW_SCOPE_INVALID');
  const relative=l.scope===page.scope?'':l.scope.slice(page.scope.length+1);
  return {...l,scope:relative?scope+' '+relative:scope}
 }
 function bindRow(s,page,obj){
  if(!obj.rowRef)return obj;
  const sel=rowScope(s,page,obj.rowRef);
  return {...obj,locator:rowLocator(obj.locator,page,sel),end:rowLocator(obj.end,page,sel),...(obj.settled?{settled:{...obj.settled,locator:rowLocator(obj.settled.locator,page,sel)}}:{})}
 }
 function protectRows(s,page,alias,rows){
  const fields=compiled.stages.at(-1).reads.filter(r=>r.rowRef===alias);
  return rows.map(row=>({identity:row.identity,values:fields.map(r=>{
   const l=rowLocator(r.locator,page,row.scope),ref=resolve(capture(),l);
   if(!['value','text','checked'].includes(r.method))fail('ROW_PROTECTED_READ_UNSUPPORTED');
   return invoke([r.method==='checked'?'is':'get',r.method,ref])[r.method]
  })}))
 }
 function verifyOriginalRows(s,page){
  for(const [alias,p] of rowAliases){
   if(p.page.id!==page.id)fail('ROW_SCOPE_INVALID');rowScope(s,page,alias);
   const inventory=rowInventory(s,page,p.rowSet);
   const originals=p.before.map(old=>{const r=inventory.find(r=>r.identity===old.identity&&r.handle===old.handle&&r.attribute===old.attribute);if(!r)fail('ROW_ORIGINAL_IDENTITY_CHANGED');return r});
   if(JSON.stringify(protectRows(s,page,alias,originals))!==JSON.stringify(p.protected))fail('ROW_ORIGINAL_VALUE_CHANGED');
  }
 }
 // "Absent" is evidence only when a scoped native CSS count actually proves
 // absence. Hidden/unresolved controls and unbound rows are not value changes.
 function readBound(s,r,optional=false){
  const v=r.observe?input.expected[r.parameter]:input.data[r.parameter];
  if(r.method==='titles'){const sel=selectorFor(r.locator);if(!sel)fail('CONFIG_INCOMPLETE','titles.selector');return {state:'PRESENT',ok:setMatches(sel,v)}}
  function locate(l,now){
   const ref=resolve(now,l,optional);if(ref)return {ref};
   const css=selectorFor(l);
   return {state:css&&!l.fallback?.length&&count(css)===0?'ABSENT':'UNAVAILABLE',ok:false}
  }
  const first=locate(r.locator,s);if(!first.ref)return first;
  if(r.method==='range'){
   const start=invoke(['get','value',first.ref]).value,second=locate(r.end,capture());if(!second.ref)return second;
   const actual=[start,invoke(['get','value',second.ref]).value];return {state:'PRESENT',ok:actual[0]===pickerText(v[0])&&actual[1]===pickerText(v[1]),actual}
  }
  const prop=r.method==='checked'?'checked':r.method,actual=invoke([prop==='checked'?'is':'get',prop,first.ref])[prop];
  if(typeof actual!==(prop==='checked'?'boolean':'string'))fail('CLI_OUTPUT_UNSUPPORTED');
  const expected=prop==='checked'?v:r.compare==='label'?(compiled.displayLabels.get(r.parameter)?.get(v)??String(v)):String(v);
  return {state:'PRESENT',ok:r.valueRule?valueMatches(actual,expectedValue(r.valueRule,v)):actual===expected||r.type==='datetime'&&actual===pickerText(v),actual}
 }
 function readOne(s,r,page,optional=false){return readBound(s,bindRow(s,page,r),optional)}
 function observationSample(s,plan,stagePage){
  if(plan.page.id!==stagePage.id||plan.r.rowRef&&!rowAliases.has(plan.r.rowRef))return {state:'UNCOLLECTED',ok:false,settled:null};
  checkSession(s);if(!pageReady(plan.page))fail('CONTROL_SCOPE_LOST');
  const bound=bindRow(s,plan.page,plan.r);
  const state=readBound(s,bound,true);report.metrics.readbacks++;
  return {...state,settled:bound.settled?predicate(capture(),bound.settled):null}
 }
 function unchangedParent(s,stage,a){
  // Only skip a simple write when its actual target AND declared readback agree.
  // Modern dynamic select performs its own guarded already-selected check.
  if(!['fill','select','check','uncheck'].includes(a.kind))return false;
  const r=stage.reads.find(r=>r.parameter===a.parameter);if(!r)return false;
  const bound=bindRow(s,stage.page,a),ref=resolve(capture(),bound.locator);
  const boolean=['check','uncheck'].includes(a.kind),actual=invoke(boolean?['is','checked',ref]:['get','value',ref])[boolean?'checked':'value'];
  const expected=boolean?input.data[a.parameter]:String(input.data[a.parameter]);
  if(actual!==expected)return false;
  return readOne(capture(),r,stage.page).ok
 }
 function prepareObservations(s,stage,actions){
  const skipped=new Set(),samples=new Map();
  for(const a of actions)if(observedAncestors.has(a.parameter)&&unchangedParent(s,stage,a)){
   skipped.add(a.parameter);parentEffects.set(a.parameter,'UNCHANGED');
   report.metrics.unchangedParents??=[];report.metrics.unchangedParents.push({stage:stage.id,parameter:a.parameter})
  }
  const active=actions.filter(a=>!skipped.has(a.parameter));
  for(const [id,plan] of observationPlans){
   const parents=active.filter(a=>plan.parents.includes(a.parameter)).map(a=>a.parameter);if(!parents.length)continue;
   samples.set(id,{parents,stage:stage.id,...observationSample(capture(),plan,stage.page)})
  }
  return {active,samples}
 }
 function recordObservationEffects(active,samples,unchanged){
  for(const a of active)if(observedAncestors.has(a.parameter))parentEffects.set(a.parameter,unchanged.has(a.parameter)?'UNCHANGED':'DISPATCHED');
  for(const [id,sample] of samples){
   const parents=sample.parents.filter(p=>!unchanged.has(p));if(!parents.length)continue;
   const epochs=observationBaselines.get(id)??[];
   epochs.push({...sample,parents});observationBaselines.set(id,epochs);
   report.metrics.observationBaselines??=[];report.metrics.observationBaselines.push({stage:sample.stage,parameter:id,parents,state:sample.state,matched:sample.state==='PRESENT'?sample.ok:null,settled:sample.settled})
  }
 }
 async function observeField(s,stage){
  const r=stage.reads[0],originalDeadline=deadline,end=Math.min(deadline,clock()+r.timeoutMs);
  where=r.parameter;
  const f=compiled.fields.get(r.parameter),plan=observationPlans.get(r.parameter);
  if(f.dependsOn.some(d=>!verifiedFields.has(d)))fail('DEPENDENCY_NOT_READY');
  const epochs=observationBaselines.get(r.parameter)??[],last=epochs.at(-1);
  const changed=plan.parents.filter(p=>parentEffects.get(p)==='DISPATCHED');
  // A missing capture cannot become a successful baseline. Each actual write
  // ancestor must have an epoch, including when the row was not yet bound.
  if(plan.parents.some(p=>!parentEffects.has(p))||changed.some(p=>!epochs.some(e=>e.parents.includes(p))))fail('OBSERVATION_BASELINE_MISSING');
  let sawDifferent=false,sawUnsettled=false;deadline=end;
  try{for(let i=0;i<300&&clock()<end;i++){
   const now=capture();checkSession(now);if(!pageReady(stage.page))fail('CONTROL_SCOPE_LOST');features(now,stage.page.features);
   // Reidentify the same scoped row on every read. In particular, never
   // combine a pre-completion value with a newly visible completion marker.
   const fresh=()=>{const x=capture();checkSession(x);if(!pageReady(stage.page))fail('CONTROL_SCOPE_LOST');return {x,b:bindRow(x,stage.page,r)}};
   const read=()=>{const {x,b}=fresh();report.metrics.readbacks++;return readBound(x,b,true)};
   const marker=r.settled?()=>{const {x,b}=fresh();return predicate(x,b.settled)}:null;
   const state=r.settled?sampleSettledRead(read,marker):(()=>{const b=bindRow(now,stage.page,r);report.metrics.readbacks++;return {...readBound(now,b,true),settled:true,sawUnsettled:false}})();
   if(state.state==='PRESENT'&&!state.ok)sawDifferent=true;
   const settled=state.settled;
   if(state.sawUnsettled)sawUnsettled=true;
   // A fresh settled marker can prove completion even if the value stayed
   // unchanged. For multiple actual parents, require this aggregate evidence
   // rather than attributing one observed value transition to every parent.
   const freshSettled=!!r.settled&&settled&&(last?.settled===false||sawUnsettled);
   const freshValue=last?.state==='ABSENT'||last?.state==='PRESENT'&&(!last.ok||sawDifferent);
   const evidence=!changed.length?'NO_PARENT_CHANGE':freshSettled?'SETTLED_TRANSITION':changed.length===1&&freshValue?'VALUE_TRANSITION':null;
   if(state.state==='PRESENT'&&state.ok&&settled&&evidence){
    report.fields.push({stage:report.phase,parameter:r.parameter,result:'VERIFIED',final:false,method:r.method,observe:true,...(r.rowRef?{rowRef:r.rowRef}:{})});verifiedFields.add(r.parameter);
    report.metrics.observationEvidence??=[];report.metrics.observationEvidence.push({parameter:r.parameter,stage:report.phase,changedParents:changed,evidence});return
   }
   await pause(Math.min(200,Math.max(1,end-clock())))
  }
  }catch(e){if(!['STAGE_TIMEOUT','CLI_TIMEOUT'].includes(code(e))||clock()<end-1)throw e}finally{deadline=originalDeadline}
  report.fields.push({stage:report.phase,parameter:r.parameter,result:'FAILED',final:false,method:r.method,observe:true,...(r.rowRef?{rowRef:r.rowRef}:{})});fail('OBSERVATION_VALUE_MISMATCH')
 }
 function checkReads(s,reads,final=false,page=null){
  const active=reads.filter(r=>r.observe||own(input.data,r.parameter));if(!active.length)return;
  if(active.some(r=>r.observe||r.rowRef)){
   for(const r of active){const now=capture();checkSession(now);if(!pageReady(page))fail('CONTROL_SCOPE_LOST');features(now,page.features);
    const fresh=()=>{const x=capture();checkSession(x);if(!pageReady(page))fail('CONTROL_SCOPE_LOST');return {x,b:bindRow(x,page,r)}};
    const result=r.settled?sampleSettledRead(()=>{const {x,b}=fresh();return readBound(x,b)},()=>{const {x,b}=fresh();return predicate(x,b.settled)}):{...readOne(now,r,page),settled:true};
    const ok=result.ok&&result.settled;report.metrics.readbacks++;
    report.fields.push({stage:report.phase,parameter:r.parameter,result:ok?'VERIFIED':'FAILED',final,...(compiled.knowledgeVersion===2?{method:r.method}:{}),...(r.observe?{observe:true}:{}),...(r.rowRef?{rowRef:r.rowRef}:{}),...(r.valueRule?.matchMode==='code-name'?{comparison:r.valueRule.codeName.inputPart,mappedLabelVerified:!!r.valueRule.mapping?.find(x=>Object.is(x.input,input.data[r.parameter]))}: {})});
    if(!ok){where=r.parameter;fail(r.observe?'OBSERVATION_VALUE_MISMATCH':'READBACK_MISMATCH')}verifiedFields.add(r.parameter);
   }return
  }
  // Preserve original single native batch for legacy reads.
  const standard=active.filter(r=>!['titles','range'].includes(r.method));
  const scopedRole=standard.some(r=>r.locator.scope&&!selectorFor(r.locator));
  const cs=scopedRole?[]:standard.map(r=>r.method==='checked'?['is','checked',resolve(s,r.locator)]:['get',r.method,resolve(s,r.locator)]);
  const rows=cs.length?batch([['get','url'],...cs,['get','url']]):null;
  if(rows&&(scope(rows[0])!==s.url||scope(rows.at(-1))!==s.url))fail('READBACK_PAGE_CHANGED');
  for(const r of active){
   const v=input.data[r.parameter];let ok;
   if(r.method==='titles'){const sel=selectorFor(r.locator);if(!sel)fail('CONFIG_INCOMPLETE','titles.selector');ok=setMatches(sel,v)}
   else if(r.method==='range'){ok=invoke(['get','value',resolve(s,r.locator)]).value===pickerText(v[0])&&invoke(['get','value',resolve(s,r.end)]).value===pickerText(v[1])}
   else{
    const prop=r.method==='checked'?'checked':r.method;
    const actual=(scopedRole?invoke([r.method==='checked'?'is':'get',prop,resolve(capture(),r.locator)]):rows[standard.indexOf(r)+1])[prop];
    const expected=r.method==='checked'?v:r.compare==='label'?(compiled.displayLabels.get(r.parameter)?.get(v)??String(v)):String(v);
    ok=r.valueRule?valueMatches(actual,expectedValue(r.valueRule,v)):actual===expected||r.type==='datetime'&&actual===pickerText(v);
   }
   report.metrics.readbacks++;report.fields.push({stage:report.phase,parameter:r.parameter,result:ok?'VERIFIED':'FAILED',final,...(compiled.knowledgeVersion===2?{method:r.method}:{}),...(r.valueRule?.matchMode==='code-name'?{comparison:r.valueRule.codeName.inputPart,mappedLabelVerified:!!r.valueRule.mapping?.find(x=>Object.is(x.input,input.data[r.parameter]))}: {})});
   if(!ok){where=r.parameter;fail('READBACK_MISMATCH')}verifiedFields.add(r.parameter);
  }
 }
 // Scope is a verified CSS container; count and visibility are native CLI reads.
 function scopeOpen(selector){
  const count=invoke(['get','count',selector]).count;
  if(!Number.isInteger(count)||count<0)fail('CLI_OUTPUT_UNSUPPORTED');
  if(count>1)fail('DROPDOWN_SCOPE_AMBIGUOUS');
  if(count===0)return false;
  let v;try{v=invoke(['is','visible',selector]).visible}catch(e){if(['CLI_FAILED','CLI_REJECTED'].includes(code(e))&&countValue(invoke(['get','count',selector]))===0)return false;throw e}
  if(typeof v!=='boolean')fail('CLI_OUTPUT_UNSUPPORTED');
  return v;
 }
 async function poll(fn,error){
  const end=Math.min(deadline,taskDeadline);
  for(let i=0;i<300&&clock()<end;i++){
   let found;try{found=fn()}catch(e){if(e.code==='STAGE_TIMEOUT'||e.code==='CLI_TIMEOUT'&&clock()>=end)fail(error);report.metrics.retries.catchRetries++;throw e}if(found){if(i>0)report.metrics.retries.pollCycles++;return found}
   await pause(Math.min(200,Math.max(1,end-clock())));
  }
  fail(error);
 }
 function associatedPopup(a,s){
  const d=a.dynamic;if(!d.association)return d.scope;
  const css=selectorFor(d.association);let ref;if(css&&!d.association.fallback){const n=count(css);if(n>1)fail('LOCATOR_AMBIGUOUS');if(n!==1)return null;ref=css}else ref=resolve(d.association.scope?s:capture(),d.association,true,null,true);if(!ref)return null;const id=invoke(['get','attr',ref,'aria-controls']).value;
  if(typeof id!=='string'||!/^[a-zA-Z0-9_-]+$/.test(id))return null;
  return d.scope+':has([id="'+id+'"])';
 }
 function cssClick(sel){const r=unique(sel);invoke(['scrollintoview',r]);invoke(['click',r])}
 // M3: explicit new interaction protocols, within the existing dynamic-select action.
 async function modernSelect(s,a,page){
  const d=a.dynamic,m=d.modern,want=expectedValue(m.values,input.data[a.parameter]);
  const selected=selectorFor(m.selectedLocator);
  if(!selected)fail('CONFIG_INCOMPLETE','selected');
  const selectedValue=()=>{const n=count(selected);if(n>1)fail('DROPDOWN_SELECTED_AMBIGUOUS');if(n!==1||!visible(selected))return null;const id=invoke(['get','attr',inputCss,'id']).value;if(selected===inputCss||id&&invoke(['get','attr',selected,'id']).value===id)fail('DROPDOWN_SELECTED_IS_SEARCH');return invoke(['get','text',selected]).text};
  const good=()=>valueMatches(selectedValue(),want);
  const guard=()=>{const now=capture();checkSession(now);if(!pageReady(page))fail('CONTROL_SCOPE_LOST');features(now,page.features);if(now.url!==s.url)fail('PAGE_CHANGED_BEFORE_WRITE');return now};
  const inputLoc=d.search??d.association;
  const inputCss=selectorFor(inputLoc)??(inputLoc.scope&&inputLoc.role==='combobox'?inputLoc.scope+' input[role="combobox"]':null);
  if(!inputCss||!cssOk(inputCss))fail('DROPDOWN_INPUT_SCOPE_UNSUPPORTED');
  const inputControl=(now,focused=true)=>{
   const ref=resolve(now,inputLoc);
   if(!unique(inputCss,true))fail('DROPDOWN_INPUT_LOST');
   if(ref!==inputCss){const id=invoke(['get','attr',ref,'id']).value;if(!id||invoke(['get','attr',inputCss,'id']).value!==id)fail('DROPDOWN_INPUT_OWNER_MISMATCH')}
   if(focused&&count(inputCss+':focus')!==1)fail('DROPDOWN_FOCUS_LOST');
   if(!invoke(['is','enabled',inputCss]).enabled)fail('DROPDOWN_INPUT_DISABLED');
   return inputCss
  };
  const activeOwner=()=>{if(m.ownerCss){const owner=a.locator.scope+' '+m.ownerCss;if(!unique(owner,true)||!(count(owner+':has(:focus)')===1||count(owner+':focus')===1))fail('DROPDOWN_OWNER_MISMATCH')}};
  const associationCheck=now=>{
   const ref=resolve(now,d.association,true,null,true);if(!ref)fail('DROPDOWN_INPUT_OWNER_MISMATCH');
   const id=invoke(['get','attr',inputCss,'id']).value,associated=invoke(['get','attr',ref,'id']).value;
   if(selectorFor(d.association)!==inputCss&&(!id||associated!==id))fail('DROPDOWN_INPUT_OWNER_MISMATCH')
  };
  const popupNow=(now,required=true)=>{
   const total=count(d.scope);if(total>1)fail('DROPDOWN_SCOPE_AMBIGUOUS');
   activeOwner();associationCheck(now);
   if(m.ownerRule==='verified-input-owner'||m.ownerRule==='unique-new-active-owner'){
    if(total){
     if(m.ownerRule==='unique-new-active-owner'){const assoc=invoke(['get','attr',inputCss,'aria-controls']).value;if(assoc&&(!/^[-a-zA-Z0-9_]+$/.test(assoc)||count(d.scope+':has([id="'+assoc+'"])')!==1))fail('DROPDOWN_FOREIGN_OPEN');return scopeOpen(d.scope)?d.scope:null}
     const id=invoke(['get','attr',inputCss,'aria-controls']).value;
     // A visible popup needs a verifiable ownership link; otherwise fail closed.
     if(!id||!/^[-a-zA-Z0-9_]+$/.test(id)||count(d.scope+':has([id="'+id+'"])')!==1)fail('DROPDOWN_FOREIGN_OPEN');
     return d.scope+':has([id="'+id+'"])'
    }
    if(required)return null;return null
   }
   const p=associatedPopup(a,now);
   if(total&&(!p||!scopeOpen(p)))fail('DROPDOWN_FOREIGN_OPEN');
   return p&&scopeOpen(p)?p:null
  };
  const marker=k=>m.markers[k]&&resolve(capture(),m.markers[k],true)!==null;
  const checkedInput=(now,checkValue=true)=>{const r=inputControl(now);if(checkValue&&invoke(['get','value',r]).value!==want.query)fail('DROPDOWN_SEARCH_VALUE_MISMATCH');return r};
  let now=guard();if(good()){if(count(d.scope))fail('DROPDOWN_FOREIGN_OPEN');return false}
  const before=selectedValue();
  const exact=m.commitEvidence==='verified-exact-input';
  if(count(d.scope))fail('DROPDOWN_FOREIGN_OPEN');
  const control=resolve(now,a.locator);guardWrite(now);
  if(exact){const r=inputControl(now,false);invoke(['focus',r])}
  else{invoke(['scrollintoview',control]);invoke(['click',control])}
  now=guard();let r=inputControl(now,false);
  // Focus only at the beginning; after typing/each key a stolen focus is an error.
  invoke(['focus',r]);r=inputControl(now);
  if(m.inputMode==='type'){
   const args=['type',r];if(m.clearMode==='native-clear')args.push('--clear');else if(invoke(['get','value',r]).value!=='')fail('DROPDOWN_SEARCH_NOT_EMPTY');
   if(m.typeDelayMs!==undefined)args.push('--delay',String(m.typeDelayMs));args.push('--',want.query);
   guardedBatch(now,[args]);
  }else if(m.inputMode==='fill')guardedBatch(now,[['fill',r,want.query]]);
  const checkValue=m.inputMode!=='none';
  function verify(){const now=guard();checkedInput(now,checkValue);return {now,popup:popupNow(now,!exact)}}
  const sendEnter=(assertReady)=>{
   const {now,popup}=verify();if(assertReady&&!assertReady(popup))fail('DROPDOWN_ACTIVE_OPTION_NOT_FOUND');guardWrite(now);
   // Focus command is required by native batch protocol; it cannot repair a lost focus,
   // because the actual focus has already been proven immediately before this batch.
   report.metrics.selectCommits??=[];const commit={stage:report.phase,evidence:m.commitEvidence,attempts:1};report.metrics.selectCommits.push(commit);
   batch([['focus',inputCss],['press','Enter']]);commit.acknowledged=true;
  };
  if(exact){
   await poll(()=>{verify();if(marker('reject'))fail('DROPDOWN_OPTION_NOT_FOUND');if(marker('loading'))return null;return m.exactInput.readyMode==='commit-probe'||marker('ready')?true:null},'DROPDOWN_SEARCH_NOT_READY');
   sendEnter(()=>{if(marker('reject'))fail('DROPDOWN_OPTION_NOT_FOUND');return !marker('loading')&&(m.exactInput.readyMode==='commit-probe'||marker('ready'))});await poll(()=>{guard();if(marker('reject'))fail('DROPDOWN_OPTION_NOT_FOUND');return good()?true:null},'READBACK_MISMATCH');
  }else{
   const attr=m.optionMatch.source==='title'?'title':m.optionMatch.source==='aria-label'?'aria-label':null;
   const matchSelector=(popup)=>{
    if(!popup)return null;
    const base=popup+' '+m.optionCss;
    if(attr&&want.label!==null){const v=base+'['+attr+'='+JSON.stringify(want.label)+']';if(!cssOk(v))fail('DROPDOWN_MATCH_SELECTOR_UNSUPPORTED');return v}
    if(attr&&want.codeName){
     const prefix=(want.codeName.order==='code-name')===(want.codeName.inputPart==='code');
     const key=prefix?String(want.value)+want.codeName.separator:want.codeName.separator+String(want.value);
     const v=base+'['+attr+(prefix?'^=':'$=')+JSON.stringify(key)+']';if(!cssOk(v))fail('DROPDOWN_MATCH_SELECTOR_UNSUPPORTED');return v
    }
    if(!attr){const sc=scopedCapture(popup),hits=scopedRefs(sc).filter(([,v])=>v.role===m.optionRole&&valueMatches(v.name,want));if(hits.length>1)fail('DROPDOWN_OPTION_AMBIGUOUS');if(!hits.length)return null;const ref='@'+hits[0][0];return valueMatches(invoke(['get','text',ref]).text,want)?ref:null}
    fail('DROPDOWN_MATCH_SELECTOR_UNSUPPORTED')
   };
   const candidate=(popup)=>{const sel=matchSelector(popup);if(!sel)return null;if(!sel.startsWith('@')){const n=count(sel);if(n>1)fail('DROPDOWN_OPTION_AMBIGUOUS');if(!n)return null;const actual=attr?invoke(['get','attr',sel,attr]).value:invoke(['get','text',sel]).text;if(!valueMatches(actual,want))return null}if(invoke(['get','attr',sel,'aria-disabled']).value==='true'||String(invoke(['get','attr',sel,'class']).value??'').split(/\s+/).includes('ant-select-item-option-disabled'))fail('DROPDOWN_OPTION_DISABLED');return sel};
   let found=null,owner=null;
   for(let i=0;i<=(m.maxScroll??0);i++){
    const result=await poll(()=>{const v=verify();if(!v.popup)return null;if(m.loadingCss&&count(v.popup+' '+m.loadingCss))return null;const c=candidate(v.popup);if(c)return {c,popup:v.popup};if(!m.scrollCss)return null;const holders=count(v.popup+' '+m.scrollCss);if(holders>1)fail('DROPDOWN_SCOPE_AMBIGUOUS');return holders===1?{c:null,popup:v.popup}:null},'DROPDOWN_OPTION_NOT_FOUND');
    found=result.c;owner=result.popup;if(found)break;if(i===(m.maxScroll??0)||!m.scrollCss)break;
    const sel=owner+' '+m.scrollCss;unique(sel);invoke(['scroll','down',String(m.scrollStep??96),'-s',sel]);await pause(100)
   }
   if(!found)fail('DROPDOWN_OPTION_NOT_FOUND');
   function activeExact(popup){
    if(m.commitEvidence==='unique-exact-active-owner'){
     const active=popup+' '+m.activeOptionCss;if(count(active)>1)fail('DROPDOWN_ACTIVE_OPTION_AMBIGUOUS');if(count(active)!==1)return false;
     const actual=attr?invoke(['get','attr',active,attr]).value:invoke(['get','text',active]).text;
     return valueMatches(actual,want)
    }
    const id=invoke(['get','attr',inputCss,'aria-activedescendant']).value;if(!id||!/^[-a-zA-Z0-9_]+$/.test(id))return false;
    const active=popup+' [id="'+id+'"][role="'+m.optionRole+'"]';
    if(count(active)!==1)return false;
    const actual=invoke(['get','attr',active,'aria-label']).value??invoke(['get','text',active]).text;
    return valueMatches(actual,want)
   }
   let keyboard=m.strategy==='keyboard'||m.strategy==='type-enter';
   if(!keyboard){
    try{const {popup}=verify();const current=candidate(popup);if(!current)fail('DROPDOWN_OPTION_NOT_FOUND');invoke(['scrollintoview',current]);const checked=verify(),fresh=candidate(checked.popup);if(!fresh)fail('DROPDOWN_OPTION_NOT_FOUND');guardWrite(checked.now);invoke(['click',fresh])}
    catch(e){
     guard();if(good()){keyboard=false}else{
     if(m.strategy!=='click-then-keyboard'||e.nativeClickObstructed!==true||selectedValue()!==before)throw e;
     const retry=verify();if(!retry.popup||!candidate(retry.popup))fail('DROPDOWN_OPTION_NOT_FOUND');
     report.metrics.selectFallbacks??=[];report.metrics.selectFallbacks.push({stage:report.phase,reason:'CLI_CLICK_OBSTRUCTED',strategy:'click-then-keyboard'});report.metrics.retries.selectFallbacks++;keyboard=true}
    }
   }
   if(keyboard){
    let matched=false;
    const limit=m.strategy==='type-enter'?0:m.maxKeys??0;
    for(let i=0;i<=limit;i++){
     const {now,popup}=verify();if(!popup||!candidate(popup))fail('DROPDOWN_OPTION_NOT_FOUND');
     if(activeExact(popup)){matched=true;break}
     if(i===limit)break;guardWrite(now);batch([['focus',inputCss],['press','ArrowDown']]);await pause(100)
    }
    if(!matched)fail('DROPDOWN_ACTIVE_OPTION_NOT_FOUND');
    sendEnter(popup=>!!popup&&!!candidate(popup)&&activeExact(popup));
   }
   await poll(()=>{guard();return good()?true:null},'READBACK_MISMATCH');
  }
  guard();
  if(m.closeMode==='verified-blur'&&count(d.scope)){const now=guard();checkedInput(now,false);guardWrite(now);batch([['focus',inputCss],['press','Tab']])}
  await poll(()=>{guard();return !scopeOpen(d.scope)?true:null},'DROPDOWN_NOT_CLOSED');
  if(!good())fail('READBACK_MISMATCH');
 }
 async function extendedSelect(s,a,page){
  if(a.dynamic.modern)return modernSelect(s,a,page);
  const d=a.dynamic,values=d.multiple?input.data[a.parameter]:[input.data[a.parameter]],labels=values.map(v=>d.labels.get(v)??String(v));
  const selected=selectorFor({css:d.selectedCss,scope:a.locator.scope});
  const has=v=>selected&&count(selected+'[title='+JSON.stringify(v)+']')===1;
  if(d.multiple&&setMatches(selected,labels))return false;
  if(!d.multiple&&selected&&has(labels[0]))return false;
  if(d.multiple&&count(selected)>0){
   // Clear only unwanted tags, identified by exact title, never by ordinal.
   // A clear-all button is allowed only inside the field, then recreate desired set.
   const control=resolve(s,a.locator);invoke(['scrollintoview',control]);invoke(['hover',control]);await pause(120);
   cssClick(a.locator.scope+' '+d.removeCss);
   if(count(selected)!==0)fail('DROPDOWN_CLEAR_FAILED');
  }
  for(const label of labels){
   where=a.target+'.open';
   let full=s;checkSession(full);
   const owned=associatedPopup(a,full);
   if(!owned||!scopeOpen(owned)){if(scopeOpen(d.scope))fail('DROPDOWN_FOREIGN_OPEN');const ref=resolve(full,a.locator);invoke(['scrollintoview',ref]);guardWrite(full);invoke(['click',ref])}
   const popup=await poll(()=>{const p=associatedPopup(a,full);return p&&scopeOpen(p)?p:null},'DROPDOWN_SCOPE_NOT_FOUND');
   if(d.search){where=a.target+'.search';const full=capture();checkSession(full);const r=resolve(full,d.search);guardedBatch(full,[['fill',r,label]]);}
   where=a.target+'.option';let found=null;
   const selector=popup+' '+d.optionCss+'[title='+JSON.stringify(label)+']';
   for(let step=0;step<= (d.maxScroll??0);step++){
    for(let i=0;i< (d.scrollCss?1:20);i++){const counts=batch([['get','count',popup],['get','count',selector]]);if(countValue(counts[0])!==1)fail('DROPDOWN_SCOPE_LOST');const n=countValue(counts[1]);if(n>1)fail('DROPDOWN_OPTION_AMBIGUOUS');if(n===1&&visible(selector)){found=selector;break}await pause(120)}
    if(found)break;
    if(!d.scrollCss||step===(d.maxScroll??0))break;
    const scroll=popup+' '+d.scrollCss;unique(scroll);invoke(['scroll','down',String(d.scrollStep??96),'-s',scroll]);await pause(100);
   }
   if(!found)fail('DROPDOWN_OPTION_NOT_FOUND');
   if(d.strategy==='keyboard'){
    where=a.target+'.keyboard';const r=resolve(capture(),d.association);
    let matched=false;
    for(let step=0;step<=(d.maxKeys??40);step++){
     if(!scopeOpen(popup))fail('DROPDOWN_SCOPE_LOST');
     const id=invoke(['get','attr',r,'aria-activedescendant']).value;
     if(typeof id==='string'&&/^[a-zA-Z0-9_-]+$/.test(id)){
      const active=popup+' [id="'+id+'"][role="option"][aria-label='+JSON.stringify(label)+']';
      if(count(active)===1){matched=true;break}
     }
     if(step===(d.maxKeys??40))break;
     batch([['focus',r],['press','ArrowDown']]);await pause(120);
    }
    if(!matched)fail('DROPDOWN_ACTIVE_OPTION_NOT_FOUND');
    batch([['focus',r],['press','Enter']]);
    await poll(()=>has(label)?true:null,'READBACK_MISMATCH');
    if(d.multiple)await pause(300);
    continue;
   }
   // Native click may race with the Ant popup animation or tag layout reflow.
   // Recheck actual selected state before retry, to avoid toggling a selected tag off.
   let clicked=false;
   for(let attempt=0;attempt<3;attempt++){
    if(has(label)){clicked=true;break}
    if(!scopeOpen(popup))fail('DROPDOWN_SCOPE_LOST');
    const r=unique(selector);invoke(['scrollintoview',r]);await pause(250);
    if(has(label)){clicked=true;break}
    try{invoke(['click',unique(selector)]);clicked=true;break}catch(e){
     if(!['CLI_FAILED','CLI_REJECTED'].includes(code(e)))throw e;
     await pause(300);
     if(has(label)){clicked=true;break}
     if(attempt===2)throw e;
    }
   }
   if(!clicked)fail('DROPDOWN_CLICK_FAILED');
   await poll(()=>has(label)?true:null,'READBACK_MISMATCH');
   if(d.multiple)await pause(300);
  }
  if(d.multiple&&scopeOpen(d.scope)){
   const r=resolve(capture(),d.association??a.locator);batch([['focus',r],['press','Escape']]);
  }
  await poll(()=>!scopeOpen(d.scope)?true:null,'DROPDOWN_NOT_CLOSED');
  if(d.multiple&&!setMatches(selected,labels))fail('READBACK_MISMATCH');
 }
 async function picker(s,a){
  const p=a.picker,raw=input.data[a.parameter],values=Array.isArray(raw)?raw:[raw],locs=[a.locator,p.end];
  if(p.mode==='input'){
   if(p.scope&&scopeOpen(p.scope))fail('POPUP_FOREIGN_OPEN');
   for(let i=0;i<values.length;i++){const r=resolve(capture(),locs[i]);invoke(['scrollintoview',r]);invoke(['fill',r,pickerText(values[i])]);batch([['focus',r],['press',p.commit??'Tab']])}
   if(p.scope)await poll(()=>!scopeOpen(p.scope)?true:null,'PICKER_NOT_CLOSED');return
  }
  const pop=p.scope;
  if(scopeOpen(pop))fail('POPUP_FOREIGN_OPEN');
  const ownerFor=l=>p.ownerCss?selectorFor({css:p.ownerCss,scope:l.scope}):null;
  const confirmOwner=l=>{if(!scopeOpen(pop))fail('POPUP_SCOPE_LOST');const owner=ownerFor(l);if(owner&&!unique(owner,true))fail('POPUP_OWNER_UNCONFIRMED')};
  let owned=false;
  const open=async l=>{
   if(scopeOpen(pop)){if(!owned)fail('POPUP_FOREIGN_OPEN')}
   else {const full=capture();checkSession(full);const r=resolve(full,l);guardWrite(full);invoke(['scrollintoview',r]);invoke(['click',r]);owned=true}
   await poll(()=>scopeOpen(pop)?true:null,'PICKER_SCOPE_NOT_FOUND');
   if(p.ownerCss)await poll(()=>unique(selectorFor({css:p.ownerCss,scope:l.scope}),true),'POPUP_OWNER_UNCONFIRMED');
   await pause(180)
  };
  async function selectDate(date,owner){
   const goal=date.slice(0,7),months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
   for(let i=0;i<150;i++){
    const cell=pop+' td[title="'+date+'"].ant-picker-cell-in-view:not(.ant-picker-cell-disabled)';
    const cells=count(cell);
    if(cells===1&&visible(cell)){confirmOwner(owner);invoke(['scrollintoview',cell]);invoke(['click',cell]);return}
    if(cells>1)fail('LOCATOR_AMBIGUOUS');
    where=a.target+'.date.header';const ym=unique(pop+' .ant-picker-date-panel .ant-picker-header-view'),text=invoke(['get','text',ym]).text,m=text.match(/([A-Za-z]{3})\s*(\d{4})/);
    if(!m||!months.includes(m[1]))fail('PICKER_MONTH_UNSUPPORTED');
    const current=m[2]+'-'+String(months.indexOf(m[1])+1).padStart(2,'0');
    if(current===goal){if(count(pop+' td[title="'+date+'"].ant-picker-cell-in-view.ant-picker-cell-disabled')===1)fail('PICKER_DATE_DISABLED');fail('PICKER_DATE_DISABLED_OR_MISSING')}
    const delta=(Number(goal.slice(0,4))-Number(current.slice(0,4)))*12+Number(goal.slice(5))-Number(current.slice(5));
    where=a.target+'.date.navigate';confirmOwner(owner);cssClick(pop+' .ant-picker-date-panel '+(delta>=12?'.ant-picker-header-super-next-btn':delta<=-12?'.ant-picker-header-super-prev-btn':delta>0?'.ant-picker-header-next-btn':'.ant-picker-header-prev-btn'));
    await pause(100);
   }fail('PICKER_DATE_LIMIT');
  }
  async function selectTime(time,owner){
   confirmOwner(owner);
   const parts=time.split(':');for(let i=0;i<3;i++){
    const sel=pop+' .ant-picker-time-panel-column[data-type="'+['hour','minute','second'][i]+'"] li[data-value="'+Number(parts[i]??0)+'"]:not(.ant-picker-time-panel-cell-disabled)';
    where=a.target+'.time.'+['hour','minute','second'][i];
    const selected=sel+'.ant-picker-time-panel-cell-selected';
    if(count(sel)===0&&count(sel.replace(':not(.ant-picker-time-panel-cell-disabled)','.ant-picker-time-panel-cell-disabled'))===1)fail('PICKER_TIME_DISABLED');
    if(count(selected)===1)continue;
    let chosen=false;
    for(let attempt=0;attempt<3;attempt++){
     confirmOwner(owner);const r=unique(sel);invoke(['scrollintoview',r]);await pause(100);
     if(count(selected)===1){chosen=true;break}
     try{invoke(['click',r])}catch(e){if(!['CLI_FAILED','CLI_REJECTED'].includes(code(e)))throw e}
     const end=Math.min(deadline,clock()+700);
     while(clock()<end){if(count(selected)===1){chosen=true;break}await pause(80)}
     if(chosen)break;
    }
    if(!chosen)fail('PICKER_TIME_SELECTION_UNCONFIRMED')
   }
   where=a.target+'.time.confirm';
   const confirm=pop+' .ant-picker-ok button:not([disabled])';
   for(let attempt=0;attempt<3;attempt++){
    if(!scopeOpen(pop))return;
    confirmOwner(owner);const r=await poll(()=>unique(confirm,true),'PICKER_CONFIRM_DISABLED');
    invoke(['scrollintoview',r]);await pause(300);
    if(!scopeOpen(pop))return;
    try{invoke(['click',unique(confirm)]);await pause(250);return}catch(e){
     if(!['CLI_FAILED','CLI_REJECTED'].includes(code(e)))throw e;
     await pause(350);if(!scopeOpen(pop))return;if(attempt===2)throw e;
    }
   }
  }
  for(let i=0;i<values.length;i++){
   await open(locs[i]);
   const v=values[i],parts=v.split('T');if(p.type!=='time')await selectDate(parts[0],locs[i]);
   if(p.type==='time'||p.type.startsWith('datetime'))await selectTime(p.type==='time'?v:parts[1],locs[i]);
  }
  await poll(()=>!scopeOpen(pop)?true:null,'PICKER_NOT_CLOSED');
 }
 async function dynamicSelect(s,a){
  const d=a.dynamic,label=d.labels.get(input.data[a.parameter])??String(input.data[a.parameter]);
  where=a.target+'.open';if(scopeOpen(d.scope))fail('DROPDOWN_ALREADY_OPEN');
  guardWrite(s);invoke(['click',resolve(s,a.locator)]);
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
  if(a.kind==='choose'){const selected=a.choices.find(c=>Object.is(c.option,input.data[a.parameter]));if(!selected)fail('INPUT_INVALID',a.parameter);return ['click',resolve(s,selected.locator)]}
  const ref=resolve(s,a.locator);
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
 async function authenticate(){
  const l=compiled.login.locators,mode=compiled.login.mode??'request-captcha';
  if(!compiled.login.mode){
  let s=capture();features(s,compiled.login.features);rejectLoginFailure(s,true);
  const l=compiled.login.locators;where='credentials';
  guardedBatch(s,[['fill',resolve(s,l.username),input.credential.username],['fill',resolve(s,l.password),input.credential.password]]);
  s=capture();rejectLoginFailure(s,true);where='captchaRequest';
  if(predicate(s,compiled.login.ready))fail('CAPTCHA_STATE_ALREADY_READY');
  guardWrite(s);invoke(['click',resolve(s,l.captchaRequest)]);
  where='captchaReady';s=await waitFor(compiled.login.ready,x=>rejectLoginFailure(x,true));
  guardedBatch(s,[['fill',resolve(s,l.captcha),input.credential.captcha]]);
  s=capture();rejectLoginFailure(s,true);if(!predicate(s,compiled.login.ready))fail('CAPTCHA_STATE_LOST');
  where='loginSubmit';if(predicate(s,compiled.login.success))fail('LOGIN_SUCCESS_ALREADY_PRESENT');guardWrite(s);invoke(['click',resolve(s,l.login)]);
  where='loginResult';s=await waitFor(compiled.login.success,x=>rejectLoginFailure(x));
  checkSession(s);report.login='VERIFIED';
   return s
  }
  const p=compiled.login.page;
  const onLogin=s=>{if(!pageReady(p))fail('AUTH_PAGE_NOT_READY');features(s,p.features);rejectLoginFailure(s,mode==='request-captcha')};
  const control=(s,k)=>authControl(s,l[k],k);
  where='loginPage';let s=capture();onLogin(s);
  // Validate all presently required controls before entering any credential. Request captcha
  // may legitimately be disabled until initialization; check it immediately before its fill.
  for(const k of ['username','password',...(mode==='fixed-captcha'?['captcha']:[]),'login',...(mode==='request-captcha'?['captchaRequest']:[])]){where=k;const f=capture();onLogin(f);if(k==='login'){authControl(f,l[k],k,true);continue}control(f,k)}
  for(const k of ['username','password',...(mode==='fixed-captcha'?['captcha']:[])]){
   where=k;s=capture();onLogin(s);const r=control(s,k);guardWrite(s);invoke(['fill',r,input.credential[k]]);
  }
  if(mode==='request-captcha'){
   where='captchaRequest';s=capture();onLogin(s);if(predicate(s,compiled.login.ready))fail('CAPTCHA_STATE_ALREADY_READY');
   const r=control(s,'captchaRequest');guardWrite(s);invoke(['click',r]);
   where='captchaReady';try{s=await waitFor(compiled.login.ready,x=>{rejectLoginFailure(x,true)},compiled.login.ready.timeoutMs,p)}catch(e){if(e.code==='STATE_TIMEOUT')fail('CAPTCHA_READY_TIMEOUT');throw e}
   where='captcha';const cr=control(s,'captcha');guardWrite(s);invoke(['fill',cr,input.credential.captcha]);
   s=capture();onLogin(s);if(!predicate(s,compiled.login.ready))fail('CAPTCHA_STATE_LOST');
  }
  where='loginSubmit';s=capture();onLogin(s);if(compiled.login.success.page.features.every(l=>resolve(s,l,true)!==null)&&predicate(s,compiled.login.success))fail('LOGIN_SUCCESS_ALREADY_PRESENT');const r=control(s,'login');guardWrite(s);invoke(['click',r]);
  where='loginResult';try{s=await waitFor(compiled.login.success,x=>rejectLoginFailure(x),compiled.login.success.timeoutMs,compiled.login.success.page)}catch(e){if(e.code==='STATE_TIMEOUT')fail('AUTH_SUCCESS_MARKER_NOT_RECOGNIZED');throw e}
  checkSession(s);if(p.features.every(l=>resolve(s,l,true)!==null))fail('LOGIN_PAGE_STILL_PRESENT');
  report.login='VERIFIED';return s
 }
 try{
  input=normalizeInput(compiled,request);
  if(request.mode!==undefined&&request.mode!=='prepare')fail('MODE_INVALID');
  transport=createTransport({address:input.address,origin:input.origin,session,metrics:report.metrics,ignoreHttpsErrors:input.ignoreHttpsErrors});
  report.httpsCertificateMode=new URL(input.address).protocol==='http:'?'NOT_APPLICABLE':input.ignoreHttpsErrors?'IGNORE_TEST_CERTIFICATE_ERRORS':'VERIFY';
  report.phase='LOGIN';where='open';measure('authentication','LOGIN');deadline=clock()+120000;opened=true;invoke(['open',input.address]);
  let s=await authenticate();
  if(compiled.authOnly){report.phase='AUTHENTICATED';report.status='AUTHENTICATED';report.cleanup='SESSION_RETAINED_FOR_INSPECTION';report.authId=compiled.authId}else{
  for(let i=0;i<compiled.stages.length;i++){
   const stage=compiled.stages[i];measure(compiled.stageSources?.[stage.id]?.asset?.kind==='navigation'?'navigation':stage.actions.length?'field':'readback',stage.id);report.phase=stage.id;where='page';deadline=clock()+stage.timeoutMs;
   // The preceding stage has already captured and checked its destination. Reuse
   // that evidence only within the same explicitly scoped view, with fresh feature
   // and URL checks; scoped role locators always capture their own current subtree.
   const reuse=i>0&&!stage.reidentify&&!!stage.page.scope&&compiled.stages[i-1].dest.id===stage.page.id;
   if(!reuse)s=capture();else {guardWrite(s);report.metrics.reusedSnapshots=(report.metrics.reusedSnapshots??0)+1}
   checkSession(s);features(s,stage.page.features);if(compiled.knowledgeVersion===2&&!pageReady(stage.page))fail('PAGE_NOT_READY');
   const navigation=opClick(stage.actions[0]);
   if(!stage.dependsOn.every(d=>report.completedStages.includes(d)))fail('STAGE_DEPENDENCY_MISSING');
   const requested=stage.actions.filter(a=>!(writes.has(a.kind)||a.kind==='choose')||own(input.data,a.parameter));
   for(const a of requested)if(a.parameter&&compiled.fields.get(a.parameter)?.dependsOn?.some(d=>!verifiedFields.has(d)))fail('DEPENDENCY_NOT_READY');
   const {active,samples}=prepareObservations(s,stage,requested),unchanged=new Set();
   where='actions';
   if(active.length){
    const records=active.filter(a=>writes.has(a.kind)||a.kind==='choose').map(a=>({stage:stage.id,parameter:a.parameter,result:'DISPATCHED'}));report.writes.push(...records);
    const first=active[0];
    if(first.kind==='row-click'){
     const rows=rowInventory(s,stage.page,first.rowSet),key=first.rowKey??String(input.data[first.rowKeyParam]);
     const hit=rows.filter(r=>r.identity===key);if(hit.length!==1)fail(hit.length?'ROW_IDENTITY_AMBIGUOUS':'ROW_NOT_FOUND');
     const target=rowLocator(first.locator,stage.page,hit[0].scope),now=capture();checkSession(now);if(!pageReady(stage.page))fail('CONTROL_SCOPE_LOST');const r=resolve(now,target);guardWrite(now);invoke(['click',r])
    }else if(first.kind==='add-row'){
     const before=rowInventory(s,stage.page,first.rowSet);
     if(first.rowSet.identity.mode==='unique-feature'&&before.some(r=>r.feature))fail('ROW_FEATURE_ALREADY_PRESENT');
     if(rowPending.has(first.alias)||rowAliases.has(first.alias))fail('ROW_ALIAS_DUPLICATE');
     rowPending.set(first.alias,{before,rowSet:first.rowSet,page:stage.page,protected:protectRows(s,stage.page,first.alias,before)});
     const now=capture();checkSession(now);if(!pageReady(stage.page))fail('CONTROL_SCOPE_LOST');const control=resolve(now,first.locator);guardWrite(now);
     report.metrics.rowAdds??=[];report.metrics.rowAdds.push({alias:first.alias,attempts:1,beforeCount:before.length});
     invoke(['click',control]);
    }else if(first.kind==='dynamic-select'||first.kind==='picker'){
     const began=clock(),before=compiled.knowledgeVersion===2?sample():null;
     try{if(first.kind==='picker')await picker(s,first);else if(first.dynamic.optionCss||first.dynamic.modern){if(await extendedSelect(s,first,stage.page)===false&&observedAncestors.has(first.parameter))unchanged.add(first.parameter)}else await dynamicSelect(s,first)}
     finally{report.metrics.components.push({stage:stage.id,kind:first.kind,elapsedMs:Math.round(clock()-began),...(before?delta(before):{})})}
    }
    else if(first.kind==='nav-press'){
     where=first.target+'.press';const ref=resolve(s,first.locator);
     if(invoke(['get','value',ref]).value!==first.keyword)fail('NAV_SEARCH_VALUE_MISMATCH');
     guardWrite(s);batch([['focus',ref],['press','Enter']]);
    }else{
     const groups=active.map(a=>{
      where=a.target??a.parameter;const command=actionCommand(s,bindRow(s,stage.page,a));
      // Clearing via actual keyboard input triggers controlled component change events.
      if(command[0]==='fill'&&command[2]==='')return [['focus',command[1]],['press','End'],['press','Shift+Home'],['press','Backspace']];
      return [command];
     });where=first.target??first.parameter??'dispatch';
     if(first.kind==='click'&&stage.page.readyScope&&(first.overlay==='close'||stage.wait?.expected==='absent'&&selectorFor(stage.wait.locator)===stage.page.scope)){await closeOverlay(s,stage)}
     else if(stage.mode==='batch'||groups[0].length>1){
      let commands=[];for(const group of groups){if(commands.length+group.length>64){guardedBatch(s,commands);commands=[]}commands.push(...group)}if(commands.length)guardedBatch(s,commands);
     }else {guardWrite(s);invoke(groups[0][0])}
    }
    for(const row of records)row.result=unchanged.has(row.parameter)?'ALREADY_SELECTED':'ACKNOWLEDGED';
    recordObservationEffects(active,samples,unchanged);
   }
   where='wait';
   if(stage.rowWait){
    const p=rowPending.get(stage.rowWait);if(!p)fail('ROW_ALIAS_UNBOUND');
    const row=await poll(()=>{const now=capture();let rows;try{rows=rowInventory(now,stage.page,p.rowSet)}catch(e){if(e.code==='ROW_INVENTORY_CHANGED')return null;throw e}
     for(const old of p.before)if(!rows.some(r=>r.identity===old.identity&&r.handle===old.handle&&r.attribute===old.attribute))fail('ROW_ORIGINAL_IDENTITY_CHANGED');
     const fresh=rows.filter(r=>!p.before.some(o=>o.identity===r.identity));
     if(fresh.length>1)fail('ROW_NEW_AMBIGUOUS');
     if(!fresh.length)return null;
     if(p.rowSet.identity.mode==='unique-feature'&&(!fresh[0].feature||rows.filter(r=>r.feature).length!==1))return null;
     return fresh[0]},'ROW_NEW_NOT_FOUND');
    rowAliases.set(stage.rowWait,{...p,row});rowPending.delete(stage.rowWait);
    report.metrics.rowAdds.find(x=>x.alias===stage.rowWait).resolved=true;report.metrics.rowAdds.find(x=>x.alias===stage.rowWait).afterCount=p.before.length+1;
    s=capture()
   }else if(stage.observe){await observeField(s,stage);s=capture()}
   else if(stage.wait)s=await waitFor(stage.wait,checkSession,stage.wait.timeoutMs,stage.actions[0]?.destination??null);
   else if(navigation&&stage.actions[0].destination)s=await waitPage(stage.dest,checkSession);
   else s=capture();
   where='pageAfter';checkSession(s);features(s,stage.dest.features);if(compiled.knowledgeVersion===2&&!pageReady(stage.dest))fail('PAGE_NOT_READY');
   if(navigation&&stage.actions[0].destination)report.navigation='VERIFIED';
   where='readback';if(!stage.observe)checkReads(s,stage.reads,false,stage.dest);
   report.completedStages.push(stage.id);report.notExecuted=compiled.stages.slice(i+1).map(x=>x.id)
  }
  // End on the same authenticated prepared form, not on a logout page.
  measure('final','FINAL');where='final';const last=compiled.stages.at(-1);deadline=clock()+last.timeoutMs;s=capture();checkSession(s);features(s,last.dest.features);
  if(compiled.knowledgeVersion===2&&!pageReady(last.dest))fail('PAGE_NOT_READY');checkReads(s,last.reads,true,last.dest);if(rowAliases.size){verifyOriginalRows(s,last.dest);report.metrics.originalRowsVerified=rowAliases.size}s=capture();checkSession(s);features(s,last.dest.features);if(compiled.knowledgeVersion===2&&!pageReady(last.dest))fail('PAGE_NOT_READY');
  report.phase='FORM_READY';report.status='FORM_READY';report.cleanup='SESSION_RETAINED_FOR_INSPECTION';
  }
 }catch(e){
  report.failedStep={phase:report.phase,step:where,code:code(e),...(detail(e)?{detail:detail(e)}:{})};
  if(compiled.stages.some(s=>s.id===report.phase)&&!report.completedStages.includes(report.phase)){report.notExecuted=report.notExecuted.filter(x=>x!==report.phase);report.incompleteStage=report.phase}
  if(report.phase==='LOGIN'&&report.login!=='VERIFIED')report.login='FAILED';
  if(opened&&transport){try{transport.invoke(['close'],5000);report.cleanup='CLOSED'}catch{report.cleanup='CLOSE_UNCONFIRMED'}}
 }finally{measure(null);try{transport?.dispose()}catch{}report.programElapsedMs=Math.round(clock()-started)}
 return {...report,executionMode:'DETERMINISTIC',deterministicStatus:report.status,finalBusinessStatus:compiled.authOnly?'NOT_RUN':report.status,deterministicCliCalls:report.metrics.cliCalls,agentCliCalls:0,agentStatus:'NOT_RUN',totalModelCalls:'UNKNOWN',totalElapsedMs:'UNKNOWN'};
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
  t=createTransport({address:input.address,origin:input.origin,session,metrics,...(compiled.login.mode?{ignoreHttpsErrors:request.ignoreHttpsErrors!==false}:{})});
  const scope=d=>{let u;try{u=new URL(d.url)}catch{fail('PAGE_SCOPE_MISMATCH')}if(u.origin!==input.origin)fail('PAGE_SCOPE_MISMATCH');return u.href};
  const cap=()=>{const [a,b,c]=t.batch([['get','url'],['snapshot'],['get','url']],15000);if(scope(a)!==scope(c))fail('PAGE_CHANGED_DURING_SNAPSHOT');return {...snapshotData(b),url:scope(c)}};
  const resolver=createResolver({invoke:c=>t.invoke(c,15000),batch:cs=>t.batch(cs,15000),scope,freshGlobal:!!compiled.login.mode});
  const {resolve,features,pageReady,predicate,authControl}=resolver;
  const v2=!!compiled.login.mode;const out=compiled.logout;
  let s=cap();
  const expired=()=> (v2?compiled.login.features.every(l=>resolve(s,l,true)!==null):compiled.login.features.every(l=>target(s,l,true)!==null))||sessionExpired(s.refs,s.snapshot);
  if(v2){if(expired())fail('LOGIN_EXPIRED');if(!pageReady(out.page)||!out.features.every(l=>resolve(s,l,true)!==null))fail('AUTH_PAGE_NOT_READY')}
  else {for(const l of out.features)target(s,l);if(expired())fail('LOGIN_EXPIRED')}
  const r=v2?authControl(s,out.control,'logout'):target(s,out.control);
  if(scope(t.invoke(['get','url'],15000))!==s.url)fail('PAGE_CHANGED_BEFORE_WRITE');
  t.invoke(['click',r],15000);
  const end=clock()+out.success.timeoutMs;let confirmed=false;
  for(let i=0;i<300&&clock()<end;i++){
   s=cap();
   const login=v2?compiled.login.features.every(l=>resolve(s,l,true)!==null):compiled.login.features.every(l=>target(s,l,true)!==null);
   const success=v2?predicate(s,out.success):target(s,out.success.locator,true);
   const loggedOut=login&&success&&(!v2||pageReady(out.success.page)&&!out.features.every(l=>resolve(s,l,true)!==null));
   if(loggedOut&&(v2||(['visible'].includes(out.success.expected)?t.invoke(['is','visible',success],15000).visible===true:true))){t.invoke(['close'],5000);report.status='LOGGED_OUT';report.cleanup='CLOSED';break}
   if(!confirmed&&out.confirm&&(!v2||pageReady(out.confirm.page)&&out.confirm.page.features.every(l=>resolve(s,l,true)!==null))){const q=v2?resolve(s,out.confirm.locator,true):target(s,out.confirm,true);if(q){const click=v2?authControl(s,out.confirm.locator,'confirm'):q;confirmed=true;if(scope(t.invoke(['get','url'],15000))!==s.url)fail('PAGE_CHANGED_BEFORE_WRITE');t.invoke(['click',click],15000)}}
   await pause(200)
  }
  if(report.status!=='LOGGED_OUT')fail('LOGOUT_UNKNOWN');
 }catch(e){report.failedStep={code:code(e),...(detail(e)?{detail:detail(e)}:{})}}
 finally{try{t?.dispose()}catch{}report.programElapsedMs=Math.round(clock()-start)}
 return report
}
