// M1 reference/semantic validation only. Does not lower v2 knowledge or authorize execution.
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {joinScope,locatorOk,cssOk} from './business-locator.mjs';
import {validateAsset,validateStructure,fail} from './business-knowledge-schema.mjs';
import {readCatalog,revisionPath,readBytes,parseJson,hash,idOk,putCandidate} from './business-workspace.mjs';
const key=r=>r.kind+':'+r.id;
const need=(x,c='KNOWLEDGE_SEMANTIC_INVALID')=>{if(!x)fail(c)};
const same=(a,b)=>key(a)===key(b);
const distinct=xs=>need(new Set(xs).size===xs.length,'KNOWLEDGE_CONFLICT');
const index=xs=>{distinct(xs.map(x=>x.id));return new Map(xs.map(x=>[x.id,x]))};
const get=(m,k)=>{need(m.has(k),'KNOWLEDGE_REFERENCE_MISSING');return m.get(k)};
const forbidden=/提交|审批|保存|删除|发布|生效|撤销|支付|付款|转账|确认创建|确认新增|submit|approve|save|delete|publish|activate|pay|transfer|send|authorize/i;
export function validateAuthRole(l,kind){
 const input=['username','password','captcha'].includes(kind);
 for(const x of [l,...(l.fallback??[])])if(x.role)need(input?['textbox','searchbox'].includes(x.role):x.role==='button','AUTH_CONTROL_TYPE_MISMATCH');
}
const safeClick=l=>need(l&&!forbidden.test((l.name??'').replace(/\s+/g,''))&&!forbidden.test(l.css??''),'KNOWLEDGE_ACTION_DENIED');
const exactType=(v,t)=>t==='boolean'?typeof v==='boolean':t==='number'?typeof v==='number':t==='integer'?Number.isInteger(v):['string-array','date-range','datetime-range'].includes(t)?Array.isArray(v)&&v.every(x=>typeof x==='string')&&(!t.endsWith('range')||v.length===2):t==='enum'?['string','number'].includes(typeof v):typeof v==='string';
const sorted=x=>Array.isArray(x)?x.map(sorted):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,sorted(x[k])])):x;
export const canonicalHash=x=>hash(JSON.stringify(sorted(x)));
const ordered=xs=>[...xs].sort((a,b)=>key(a)<key(b)?-1:key(a)>key(b)?1:a.revision-b.revision);
export function resolveKnowledge(root,system,business,{selection=[],candidate=false,entryKind='business',includeRecords=false}={}){
 need(['auth','navigation','page','component','business'].includes(entryKind),'INVALID_ASSET_ID');
 need(idOk(system)&&idOk(business),'INVALID_ASSET_ID');const c=readCatalog(root,system);
 need(Array.isArray(selection)&&selection.length<=1000&&(!selection.length||candidate),'KNOWLEDGE_SELECTION_INVALID');
 const picks=new Map(c.active.map(r=>[key(r),{...r,candidate:false}]));
 distinct(selection.map(key));for(const r of selection){validateStructure(r,'contentRef');picks.set(key(r),{...r,candidate:true})}
 const records=new Map(),visiting=new Set(),gaps=[];
 function read(r,allowCandidate){
  const k=key(r);const files=[revisionPath(root,system,r.kind,r.id,r.revision,false),...(allowCandidate?[revisionPath(root,system,r.kind,r.id,r.revision,true)]:[])].filter(existsSync);
  need(files.length,'KNOWLEDGE_REFERENCE_MISSING');const raw=readBytes(files[0]);for(const p of files.slice(1))need(readBytes(p).equals(raw),'KNOWLEDGE_REVISION_IMMUTABLE');
  const a=validateAsset(parseJson(raw));need(a.systemId===system,'KNOWLEDGE_CROSS_SYSTEM');need(key(a)===k&&a.revision===r.revision,'KNOWLEDGE_CONFLICT');
  const contentHash=hash(raw);if(r.contentHash)need(contentHash===r.contentHash,'KNOWLEDGE_HASH_MISMATCH');
  return {asset:a,ref:{kind:a.kind,id:a.id,revision:a.revision,contentHash}};
 }
 function visit(r){
  const k=key(r);if(visiting.has(k))fail('KNOWLEDGE_REFERENCE_CYCLE');if(records.has(k))return records.get(k).asset;
  const p=picks.get(k);need(p,'KNOWLEDGE_REFERENCE_MISSING');visiting.add(k);
  const rec=read(p,p.candidate);const a=rec.asset;
  const refs=[];function collect(x){if(Array.isArray(x))x.forEach(collect);else if(x&&typeof x==='object'){if(Object.keys(x).length===2&&Object.hasOwn(x,'kind')&&Object.hasOwn(x,'id')&&['auth','navigation','page','component','business'].includes(x.kind))refs.push(x);else Object.values(x).forEach(collect)}}
  collect(a.data);for(const ref of refs)visit(ref);
  visiting.delete(k);records.set(k,rec);
  if(a.verification.gaps.length)gaps.push({kind:a.kind,id:a.id,revision:a.revision,gaps:a.verification.gaps.length});
  return a;
 }
 const b=visit({kind:entryKind,id:business});
 // Selection is an overlay: every referenced asset is frozen, no global cross-system fallback.
 const asset=r=>get(records,key(r)).asset;
 const page=r=>asset(r).data;
 const scope=r=>{const p=page(r);return p.scopeMode==='descendant'?joinScope(scope(p.parent),p.scope):p.scope};
 const loc=(p,k)=>{need(Object.hasOwn(p.locators,k),'KNOWLEDGE_REFERENCE_MISSING');return p.locators[k]};
 const marker=(r,m)=>{if(m.expected==='text-match')need(typeof m.pattern==='string'&&m.pattern.startsWith('^')&&m.pattern.endsWith('$'),'KNOWLEDGE_PATTERN_INVALID');if(m.namePattern!==undefined)need(m.namePattern.startsWith('^')&&m.namePattern.endsWith('$'),'KNOWLEDGE_PATTERN_INVALID');return loc(page(r),m.target)};
 const validLoc=(l,s)=>need(locatorOk(l,s),'KNOWLEDGE_LOCATOR_INVALID');
 const comp=r=>asset(r).data;
 distinct([...records.values()].filter(x=>x.asset.kind==='page').map(x=>x.asset.data.pageRef));
 for(const {asset:a} of records.values()){
  const d=a.data;
  if(a.kind==='page'){
   const sc=scope(a);if(sc)need(cssOk(sc),'KNOWLEDGE_LOCATOR_INVALID');for(const l of [...d.features,...Object.values(d.locators)])validLoc(l,sc);
   for(const row of [...Object.values(d.rows??{}),...Object.values(d.formRows??{})]){loc(d,row.table);if(row.action)validLoc(row.action,joinScope(sc,row.rowsCss))}
  }
  if(a.kind==='auth'){
   const l=d.login;const p=page(l.page);distinct(Object.values(l.controls));for(const [kind,k] of Object.entries(l.controls))validateAuthRole(loc(p,k),kind);safeClick(loc(p,l.controls.login));if(l.controls.captchaRequest)safeClick(loc(p,l.controls.captchaRequest));
   if(l.captchaReady)marker(l.page,l.captchaReady);for(const k of ['success','failure','expired'])if(l[k])marker(l[k].page,l[k].marker);
   if(d.logout){validateAuthRole(loc(page(d.logout.page),d.logout.control),'logout');if(d.logout.confirm)validateAuthRole(loc(page(d.logout.confirm.page),d.logout.confirm.marker.target),'confirm');for(const k of ['confirm','success'])if(d.logout[k])marker(d.logout[k].page,d.logout[k].marker)}
  }
  if(a.kind==='navigation'){
   let prev=d.entry;distinct(d.steps.map(x=>x.id));for(const st of d.steps){need(same(prev,st.from));const p=page(st.from);if(st.kind==='row-click'){need(Object.hasOwn(p.rows??{},st.target),'KNOWLEDGE_REFERENCE_MISSING');safeClick(p.rows[st.target].action)}else{const l=loc(p,st.target);if(st.kind==='search')need(same(st.from,st.to)&&['textbox','searchbox'].includes(l.role));else safeClick(l)}if(st.wait)marker(st.to,st.wait);prev=st.to}need(same(prev,d.exit));
  }
  if(a.kind==='component'){
   distinct(d.slots);for(const k of [...Object.keys(d.slotDefaults??{}),d.targetSlot,d.readback.targetSlot,...(d.readback.endSlot?[d.readback.endSlot]:[])])need(d.slots.includes(k),'KNOWLEDGE_REFERENCE_MISSING');
   const dy=d.dynamic;if(dy){for(const k of [dy.associationSlot,dy.searchSlot,dy.exactInput?.readySlot,dy.exactInput?.rejectSlot,dy.exactInput?.loadingSlot].filter(Boolean))need(d.slots.includes(k),'KNOWLEDGE_REFERENCE_MISSING');if(dy.commitEvidence==='verified-exact-input')need(d.readback.targetSlot!==dy.searchSlot)}
  }
 }
 function result(stageCount=0){
  const refs=ordered([...records.values()].map(r=>r.ref));
  for(const ref of refs){const p=picks.get(key(ref));need(read(p,p.candidate).ref.contentHash===ref.contentHash,'KNOWLEDGE_SOURCE_CHANGED')}
  const contentDigest=canonicalHash({schemaVersion:2,systemId:system,entryKind,entryId:business,assets:refs});
  need(canonicalHash(readCatalog(root,system))===canonicalHash(c),'KNOWLEDGE_CATALOG_CHANGED');
  return {status:'KNOWLEDGE_STRUCTURE_VALID',schemaVersion:2,systemId:system,...(entryKind==='business'?{businessId:business}:{kind:entryKind,id:business}),assets:refs,contentDigest,gaps,stageCount,...(includeRecords?{records:[...records.values()].map(r=>structuredClone(r.asset))}:{}),readiness:'NOT_ASSESSED',executionAuthorized:false,modelCallsFromProgram:0,cliCalls:0};
 }
 if(entryKind!=='business')return result();
 const d=b.data,fields=index(d.fields),writes=d.fields.filter(f=>f.mode==='write'),params=index([...writes,...(d.lookupInputs??[]),...(d.expectedInputs??[])]);
 for(const p of [...(d.lookupInputs??[]),...(d.expectedInputs??[])])need(!fields.has(p.id),'KNOWLEDGE_CONFLICT');
 let current=asset(d.auth).data.login.success.page;for(const r of d.navigation){const n=asset(r).data;need(same(current,n.entry));for(const st of n.steps)if(st.rowKeyParam)need((d.lookupInputs??[]).some(p=>p.id===st.rowKeyParam),'KNOWLEDGE_REFERENCE_MISSING');current=n.exit}need(same(current,d.preparePage));
 for(const f of d.fields){
  distinct(f.dependsOn);for(const dep of f.dependsOn)get(fields,dep);
  const fpage=f.page??d.preparePage,sc=joinScope(scope(fpage),f.fieldScope);
  if(f.verification.gaps.length)gaps.push({kind:'binding',id:f.id,gaps:f.verification.gaps.length});
  if(f.mode==='write'){
   if(f.constraints?.min!==undefined&&f.constraints?.max!==undefined)need(f.constraints.min<=f.constraints.max);if(f.constraints?.minLength!==undefined&&f.constraints?.maxLength!==undefined)need(f.constraints.minLength<=f.constraints.maxLength);
   const c=comp(f.component),slots={...c.slotDefaults,...f.slots};need(c.fieldTypes.includes(f.type));
   need(c.readback.method!=='checked'||f.type==='boolean');need(c.readback.method!=='titles'||f.type==='string-array');need(c.readback.method!=='range'||(['date-range','datetime-range'].includes(f.type)&&c.readback.endSlot));
   if(f.values?.mapping)need(f.values.mapping.every(x=>exactType(x.input,f.type)));need(Object.keys(slots).length===c.slots.length&&c.slots.every(k=>Object.hasOwn(slots,k)),'KNOWLEDGE_SLOT_INVALID');for(const l of Object.values(slots))validLoc(l,sc|| (f.rowRef?'.row-probe':undefined));
   if(c.dynamic?.commitEvidence==='verified-exact-input')need(canonicalHash(slots[c.readback.targetSlot])!==canonicalHash(slots[c.dynamic.searchSlot]));
   for(const m of [f.values?.mapping,f.choices])if(m){distinct(m.map(x=>JSON.stringify(x.input??x.option)));for(const x of m)if(x.slot)need(c.slots.includes(x.slot),'KNOWLEDGE_SLOT_INVALID')}
   if(f.wait)validLoc(f.wait.locator,sc);
  }else{
   const o=f.observation;validLoc(o.locator,sc|| (f.rowRef?'.row-probe':undefined));if(o.endLocator)validLoc(o.endLocator,sc);if(o.settled)validLoc(o.settled.locator,sc);
   need(o.method!=='checked'||f.type==='boolean');need(o.method!=='titles'||f.type==='string-array');need(o.method!=='range'||['date-range','datetime-range'].includes(f.type));
   const ex=o.expected;if(ex.source==='literal')need(exactType(ex.expected,f.type));
   else{const p=get(params,ex.parameter);if(ex.source==='input')need(p.type===f.type);else{distinct(ex.mapping.map(x=>JSON.stringify(x.input)));need(ex.mapping.every(x=>exactType(x.input,p.type)&&exactType(x.expected,f.type)))}
    if(fields.has(ex.parameter)){const ancestors=new Set();function parents(id,stack=new Set()){need(!stack.has(id),'KNOWLEDGE_REFERENCE_CYCLE');if(ancestors.has(id))return;ancestors.add(id);for(const dep of get(fields,id).dependsOn)parents(dep,new Set([...stack,id]))}for(const dep of f.dependsOn)parents(dep);need(ancestors.has(ex.parameter));}
   }
  }
 }
 if(d.happyPath.verification.gaps.length)gaps.push({kind:'happy-path',id:business,gaps:d.happyPath.verification.gaps.length});
 const stages=d.stages??[...d.fields.map(f=>({id:f.id,kind:'field',page:f.page??d.preparePage,field:f.id,dependsOn:[]})),{id:'__final_readback',kind:'final-readback',page:d.preparePage,fields:d.fields.map(f=>f.id),dependsOn:[]}];
 distinct(stages.map(x=>x.id));const done=new Set(),prior=new Set(),aliases=new Map(),used=new Set();let pending=null;
 for(const [i,st] of stages.entries()){
  distinct(st.dependsOn);need(st.dependsOn.every(x=>prior.has(x))&&same(st.page,current));
  if(pending)need(st.kind==='wait-row'&&st.addStage===pending.id&&st.dependsOn.includes(pending.id),'KNOWLEDGE_ROW_WAIT_REQUIRED');
  if(['field','batch'].includes(st.kind)){
   const ids=st.kind==='field'?[st.field]:st.fields;distinct(ids);
   for(const id of ids){
    const f=get(fields,id);
    if(done.has(id))fail('KNOWLEDGE_SEMANTIC_INVALID','field-repeated.'+st.id+'.'+id);
    if(!f.dependsOn.every(dep=>done.has(dep)))fail('KNOWLEDGE_SEMANTIC_INVALID','field-dependency.'+st.id+'.'+id);
    if(!same(f.page??d.preparePage,current))fail('KNOWLEDGE_SEMANTIC_INVALID','field-page.'+st.id+'.'+id);
    if(f.rowRef)need(aliases.has(f.rowRef)&&same(aliases.get(f.rowRef),current),'KNOWLEDGE_ROW_ALIAS_UNBOUND');
    if(st.kind==='batch')need(f.mode==='write'&&['fill','select','check','uncheck'].includes(comp(f.component).operation)&&!f.wait,'KNOWLEDGE_BATCH_INVALID');
   }
   ids.forEach(x=>done.add(x));
  }else if(st.kind==='click'){safeClick(loc(page(current),st.target));current=st.to??current;marker(current,st.wait)}
  else if(st.kind==='add-row'){const p=page(current);safeClick(loc(p,st.target));need(Object.hasOwn(p.formRows??{},st.rowSet)&&!used.has(st.alias),'KNOWLEDGE_ROW_ALIAS_INVALID');used.add(st.alias);pending=st}
  else if(st.kind==='wait-row'){need(pending,'KNOWLEDGE_ROW_WAIT_REQUIRED');aliases.set(pending.alias,current);pending=null}
  else if(st.kind==='final-readback'){distinct(st.fields);need(i===stages.length-1&&st.fields.length===fields.size&&done.size===fields.size&&st.fields.every(x=>done.has(x)),'KNOWLEDGE_FINAL_READBACK_INVALID');for(const f of fields.values())need(same(f.page??d.preparePage,current))}
  prior.add(st.id)
 }
 need(!pending&&stages.at(-1).kind==='final-readback','KNOWLEDGE_FINAL_READBACK_INVALID');
 return result(stages.length);
}
export function importDraftExample(root,example){const list=example.assets;need(Array.isArray(list)&&list.length<=1000);for(const a of list)validateAsset(a);const refs=[];for(const a of list){const result=putCandidate(root,a.systemId,Buffer.from(JSON.stringify(a,null,2)+'\n'));if(a.kind!=='experience')refs.push({kind:a.kind,id:a.id,revision:a.revision,contentHash:result.contentHash})}return refs}

export function validateExperience(root,system,id,revision){
 const p=revisionPath(root,system,'experience',id,revision),raw=readBytes(p),a=validateAsset(parseJson(raw));need(a.kind==='experience'&&a.id===id&&a.revision===revision,'KNOWLEDGE_CONFLICT');need(a.systemId===system,'KNOWLEDGE_CROSS_SYSTEM');
 const refs=new Map();
 function exact(r){
  const files=[revisionPath(root,system,r.kind,r.id,r.revision),revisionPath(root,system,r.kind,r.id,r.revision,true)].filter(existsSync);
  need(files.length,'KNOWLEDGE_REFERENCE_MISSING');const b=readBytes(files[0]);for(const f of files.slice(1))need(readBytes(f).equals(b),'KNOWLEDGE_REVISION_IMMUTABLE');
  need(hash(b)===r.contentHash,'KNOWLEDGE_HASH_MISMATCH');const x=validateAsset(parseJson(b));need(x.systemId===system,'KNOWLEDGE_CROSS_SYSTEM');need(x.kind===r.kind&&x.id===r.id&&x.revision===r.revision,'KNOWLEDGE_CONFLICT');refs.set(key(r)+':'+r.revision,r);return x
 }
 const d=a.data;exact(d.subject);if(d.candidate)exact(d.candidate);
 for(const c of d.coverage??[]){const x=exact(c.target);distinct(c.parts.map(p=>p.kind+':'+(p.id??'')));for(const part of c.parts){if(part.kind==='binding')need(x.kind==='business'&&x.data.fields.some(f=>f.id===part.id),'KNOWLEDGE_REFERENCE_MISSING');if(part.kind==='stage')need(x.kind==='business'&&x.data.stages?.some(s=>s.id===part.id),'KNOWLEDGE_REFERENCE_MISSING');if(part.kind==='happy-path')need(x.kind==='business');if(part.kind==='logout')need(x.kind==='auth'&&x.data.logout)}}
 if(d.reportRef||d.reportHash){need(d.reportRef&&d.reportHash,'KNOWLEDGE_REFERENCE_MISSING');const file=join(root,'reports',d.reportRef+'.json');need(existsSync(file),'KNOWLEDGE_REFERENCE_MISSING');need(hash(readBytes(file))===d.reportHash,'KNOWLEDGE_HASH_MISMATCH')}
 return {status:'KNOWLEDGE_STRUCTURE_VALID',kind:'experience',id,revision,contentHash:hash(raw),evidenceClass:d.evidenceClass??'UNCLASSIFIED',references:[...refs.values()],readiness:'NOT_ASSESSED',executionAuthorized:false,cliCalls:0,modelCallsFromProgram:0}
}
