// M4 R60 candidate admission: exact immutable configuration closure and evidence.
// This module does not authorize stable catalog changes or run a browser.
import {join} from 'node:path';
import {existsSync,readdirSync,statSync} from 'node:fs';
import {readBytes,parseJson,readCatalog,revisionPath,hash,putLocalRecord,systemRoot,putCandidate,idOk} from './business-workspace.mjs';
import {validateStructure,semanticBasics,fail} from './business-knowledge-schema.mjs';
import {canonicalHash,resolveKnowledge,validateExperience} from './business-knowledge.mjs';
import {compileKnowledge,compileKnowledgeAuth} from './business-knowledge-compile.mjs';
const need=(x,code='KNOWLEDGE_ADMISSION_INVALID',detail)=>{if(!x)fail(code,detail)};
const eq=(a,b)=>canonicalHash(a)===canonicalHash(b);
const key=r=>r.kind+':'+r.id+':'+r.revision;
const sortRefs=rs=>[...rs].sort((a,b)=>key(a)<key(b)?-1:key(a)>key(b)?1:0);
const unique=rs=>new Set(rs.map(key)).size===rs.length;
const partKey=(r,p)=>key(r)+':'+r.contentHash+':'+p.kind+':'+(p.id??'');
const covers=(xs,r,p)=>xs.some(x=>eq(x.target,r)&&x.parts.some(y=>eq(y,p)));
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
const isObject=x=>x&&typeof x==='object'&&!Array.isArray(x);
const part=(kind,id)=>id===undefined?{kind}:{kind,id};
// R69: bind sealed evidence to the exact observation bytes it claims. This
// prevents rewriting an old exploration report's planDigest, knowledgeSources
// and coverage so that historical CLI observations appear to verify a new
// knowledge revision. Unchanged knowledge may still reuse its original report.
const observationFingerprint=r=>canonicalHash({systemId:r.systemId,businessId:r.businessId,observedAt:r.observedAt,cliCalls:r.cliCalls,addressHash:r.addressHash,fieldResults:r.fieldResults??[],stageResults:r.stageResults??[]});
// observedAt is metadata, not an observation. A timestamp-only rewrite must
// not hide the fact that the same field/stage bytes are being rebound.
// Results are observation sets: their array order is presentation, not content,
// and the declared CLI-call total is metadata rather than an observation. Both
// are normalized so reordering results or inflating cliCalls cannot manufacture
// a "new" observation and rebind historical evidence to a revised recipe.
const normalizeResults=xs=>[...(xs??[])].map(x=>canonicalHash(x)).sort();
const observationContentFingerprint=r=>canonicalHash({systemId:r.systemId,businessId:r.businessId,addressHash:r.addressHash,fieldResults:normalizeResults(r.fieldResults),stageResults:normalizeResults(r.stageResults)});
function checkObservationReassociation(root,system,r,subject,reportId,reportHash){
 const expDir=join(systemRoot(root,system),'experience');
 if(!existsSync(expDir))return;
 const fp=observationContentFingerprint(r);
 for(const id of readdirSync(expDir).sort()){
  const dir=join(expDir,id);
  if(!statSync(dir).isDirectory())continue;
  for(const file of readdirSync(dir).sort()){
   if(!/^r[1-9][0-9]*\.json$/.test(file))continue;
   let d;try{d=parseJson(readBytes(join(dir,file))).data}catch{continue}
   if(!d||d.subject===undefined)continue;
   // Re-sealing the exact same stored report is idempotent. Its public-subject
   // evidence groups must not be mistaken for a cross-subject reassociation.
   if(d.reportRef===reportId&&d.reportHash===reportHash)continue;
   let previous=d.observationContentFingerprint;
   if(!previous&&d.reportRef&&d.reportHash){
    try{
     const raw=readBytes(join(root,'reports',d.reportRef+'.json'));
     if(hash(raw)===d.reportHash){const old=parseJson(raw);if(old.businessId===r.businessId&&old.systemId===r.systemId)previous=observationContentFingerprint(old)}
    }catch{}
   }
   if(previous===fp&&(d.planDigest!==r.planDigest||!eq(d.subject,subject)))fail('KNOWLEDGE_EVIDENCE_REASSOCIATED');
  }
 }
}
// Protocol fixtures use a distinct domain and cannot reach the ordinary
// candidate or stable execution entry points. No CLI flag selects this domain.
function checkEvidenceClass(r,protocolOnly){
 need(r.evidenceClass===(protocolOnly?'PROTOCOL_FIXTURE':'AGENT_OBSERVATION')&&r.provenance===(protocolOnly?'PROTOCOL_FIXTURE':'OPENCODE_AGENT'),'KNOWLEDGE_EXPLORATION_PROVENANCE_INVALID');
}
const cliOrdinal=(v,max)=>Number.isSafeInteger(v)&&v>0&&v<=max;
// Bind reported methods to the actual compiler output, not just the enum in
// the schema. A field result is an observed final read, not a write receipt.
function checkBusinessObservations(r,source){
 const target=source.knowledgeSources.find(x=>x.kind==='business'&&x.id===r.businessId);
 need(target,'KNOWLEDGE_EVIDENCE_INVALID');
 const coverage=r.coverage.find(x=>eq(x.target,target)),parts=coverage?.parts??[];
 const final=source.stages.at(-1),finalStage=source.stageSources[final.id]?.stage;
 const reads=new Map(final.reads.map(x=>[x.parameter,x]));
 const stages=new Set(Object.values(source.stageSources).filter(x=>x?.asset?.kind==='business'&&x.asset.id===r.businessId).map(x=>x.stage));
 const fields=parts.filter(p=>p.kind==='binding').map(p=>p.id),claimedStages=parts.filter(p=>p.kind==='stage').map(p=>p.id);
 need((r.fieldResults??[]).length===fields.length&&(r.stageResults??[]).length===claimedStages.length,'KNOWLEDGE_EVIDENCE_INCOMPLETE');
 for(const x of r.fieldResults??[]){
  need(fields.includes(x.id)&&reads.has(x.id)&&x.method===reads.get(x.id).method&&x.stage===finalStage,'KNOWLEDGE_EVIDENCE_READBACK_MISMATCH',x.id);
  const observedStage=r.stageResults?.find(y=>y.id===finalStage);
  if(observedStage)need(x.cliCall>=observedStage.firstCliCall&&x.cliCall<=observedStage.lastCliCall,'KNOWLEDGE_EVIDENCE_READBACK_MISMATCH',x.id);
 }
 for(const x of r.stageResults??[])need(claimedStages.includes(x.id)&&stages.has(x.id),'KNOWLEDGE_EVIDENCE_STAGE_MISMATCH',x.id);
 if(parts.some(p=>p.kind==='happy-path')){
  need(fields.length===reads.size&&claimedStages.length===stages.size&&r.usage.unresolved.length===0,'KNOWLEDGE_EVIDENCE_INCOMPLETE');
 }
}

// Evidence is supplied by the local exploration Agent/operator, not generated
// from configuration. The gate validates integrity, scope and completeness;
// it cannot independently attest to model authorship of a local report.
function checkCoverage(xs){
 need(Array.isArray(xs)&&xs.length>0&&xs.length<=200,'KNOWLEDGE_EVIDENCE_INVALID');
 for(const x of xs)validateStructure(x,'coverage');
 need(unique(xs.map(x=>x.target)),'KNOWLEDGE_EVIDENCE_INVALID');
 for(const x of xs){need(new Set(x.parts.map(p=>p.kind+':'+(p.id??''))).size===x.parts.length,'KNOWLEDGE_EVIDENCE_INVALID');need(x.parts.every(p=>p.kind==='asset'||p.kind==='logout'&&x.target.kind==='auth'||['binding','stage','happy-path'].includes(p.kind)&&x.target.kind==='business'),'KNOWLEDGE_EVIDENCE_INVALID')}
}
export function requiredCoverage(records,refs,business){
 const b=records.find(x=>x.kind==='business'&&x.id===business);need(b);
 return refs.map(r=>{
  const parts=[part('asset')];
  if(r.kind==='business'&&r.id===business){
   parts.push(...b.data.fields.map(f=>part('binding',f.id)));
   parts.push(...(b.data.stages??[]).map(s=>part('stage',s.id)),part('happy-path'));
  }
  return {target:r,parts}
 })
}
// The Agent records observations after actual native CLI exploration and final
// readback. Store no raw URL, values, credentials, snapshots or commands.
export function validateExplorationReport(r){
 const allowed=['systemId','businessId','authId','environment','executionMode','status','submissionAuthorized','cliVersion','componentVersion','addressHash','provenance','cliCalls','modelCalls','elapsedMs','planDigest','knowledgeSources','coverage','fieldResults','stageResults','login','logout','originalRowsUnchanged','listUnchanged','usage','observedAt','evidenceClass'];
 need(isObject(r)&&Object.keys(r).every(k=>allowed.includes(k)),'KNOWLEDGE_EVIDENCE_INVALID');
 semanticBasics(r);
 need(typeof r.observedAt==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(r.observedAt)&&Number.isFinite(Date.parse(r.observedAt)),'KNOWLEDGE_EVIDENCE_INVALID');
 need(r.environment==='test'&&['EXPLORATION','AGENT'].includes(r.executionMode)&&['FORM_READY','AUTHENTICATED','LOGGED_OUT'].includes(r.status)&&r.submissionAuthorized===false,'KNOWLEDGE_EVIDENCE_INVALID');
 need(hex(r.addressHash)&&hex(r.planDigest)&&typeof r.cliVersion==='string'&&/^v?\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.-]+)?$/.test(r.cliVersion)&&typeof r.componentVersion==='string'&&r.componentVersion.length>0&&r.componentVersion.length<=40,'KNOWLEDGE_EVIDENCE_INVALID');
 need((r.evidenceClass==='AGENT_OBSERVATION'&&r.provenance==='OPENCODE_AGENT'||r.evidenceClass==='NATIVE_TEST_DRIVER'&&r.provenance==='NATIVE_TEST_DRIVER'||r.evidenceClass==='PROTOCOL_FIXTURE'&&r.provenance==='PROTOCOL_FIXTURE')&&Number.isSafeInteger(r.cliCalls)&&r.cliCalls>0,'KNOWLEDGE_EVIDENCE_INVALID');
 for(const k of ['modelCalls','elapsedMs'])need(r[k]==='UNKNOWN'||Number.isSafeInteger(r[k])&&r[k]>=0,'KNOWLEDGE_EVIDENCE_INVALID');
 need(Array.isArray(r.knowledgeSources)&&r.knowledgeSources.length<=1000&&unique(r.knowledgeSources),'KNOWLEDGE_EVIDENCE_INVALID');
 for(const x of r.knowledgeSources)validateStructure(x,'contentRef');
 checkCoverage(r.coverage);
 need(r.coverage.every(c=>r.knowledgeSources.some(x=>eq(x,c.target))),'KNOWLEDGE_EVIDENCE_INVALID');
 if(r.usage!==undefined){
  need(isObject(r.usage)&&Object.keys(r.usage).every(k=>['reused','discovered','updated','unresolved'].includes(k)),'KNOWLEDGE_EVIDENCE_INVALID');
  const refs=['reused','discovered','updated'].flatMap(k=>{need(Array.isArray(r.usage[k]),'KNOWLEDGE_EVIDENCE_INVALID');return r.usage[k]});
  for(const x of refs){validateStructure(x,'contentRef');need(r.knowledgeSources.some(y=>eq(x,y)),'KNOWLEDGE_EVIDENCE_INVALID')}
  need(unique(refs)&&refs.length===r.knowledgeSources.length&&Array.isArray(r.usage.unresolved)&&r.usage.unresolved.length<=100&&r.usage.unresolved.every(x=>typeof x==='string'&&x.length<=300),'KNOWLEDGE_EVIDENCE_INVALID');
 }
 const checkResults=(xs,field)=>{need(Array.isArray(xs)&&xs.length<=1000,'KNOWLEDGE_EVIDENCE_INVALID');for(const x of xs){
  need(isObject(x)&&Object.keys(x).every(k=>(field?['id','result','method','actualHash','expectedHash','stage','cliCall']:['id','result','observation','firstCliCall','lastCliCall']).includes(k))&&typeof x.id==='string'&&/^[a-z][a-z0-9-]{0,47}$/.test(x.id)&&x.result==='VERIFIED','KNOWLEDGE_EVIDENCE_INVALID');
  if(field)need(['value','checked','text','titles','range'].includes(x.method)&&hex(x.actualHash)&&x.actualHash===x.expectedHash&&idOk(x.stage)&&cliOrdinal(x.cliCall,r.cliCalls),'KNOWLEDGE_EVIDENCE_INCOMPLETE');
  else need(typeof x.observation==='string'&&x.observation.trim().length>0&&x.observation.length<=300&&cliOrdinal(x.firstCliCall,r.cliCalls)&&cliOrdinal(x.lastCliCall,r.cliCalls)&&x.firstCliCall<=x.lastCliCall,'KNOWLEDGE_EVIDENCE_INCOMPLETE');
 }need(new Set(xs.map(x=>x.id)).size===xs.length,'KNOWLEDGE_EVIDENCE_INVALID')};
 checkResults(r.fieldResults??[],true);checkResults(r.stageResults??[],false);
 if(r.status==='FORM_READY'){
  need(idOk(r.businessId)&&r.login==='VERIFIED'&&r.originalRowsUnchanged===true&&r.listUnchanged===true&&r.usage!==undefined,'KNOWLEDGE_EVIDENCE_INVALID');
  for(const c of r.coverage)if(c.target.kind==='business'){
   need(c.target.id===r.businessId,'KNOWLEDGE_EVIDENCE_INVALID');
   for(const p of c.parts){
    if(p.kind==='binding')need(r.fieldResults?.some(x=>x.id===p.id),'KNOWLEDGE_EVIDENCE_INCOMPLETE');
    if(p.kind==='stage')need(r.stageResults?.some(x=>x.id===p.id),'KNOWLEDGE_EVIDENCE_INCOMPLETE');
   }
  }
 }else need(idOk(r.authId)&&(r.status==='AUTHENTICATED'?r.login==='VERIFIED':r.logout==='VERIFIED')&&r.coverage.every(c=>c.target.kind==='auth'||c.target.kind==='page'),'KNOWLEDGE_EVIDENCE_INVALID');
 return r
}
export function storeExplorationReport(root,system,id,raw,{protocolOnly=false}={}){
 const report=validateExplorationReport(parseJson(raw));
 if(protocolOnly||report.evidenceClass==='PROTOCOL_FIXTURE')checkEvidenceClass(report,protocolOnly);
 need(report.systemId===system,'KNOWLEDGE_CROSS_SYSTEM');
 // Each referenced byte is independently checked before the report is stored.
 for(const ref of report.knowledgeSources){
  const paths=[revisionPath(root,system,ref.kind,ref.id,ref.revision),revisionPath(root,system,ref.kind,ref.id,ref.revision,true)];
  const matches=paths.flatMap(p=>{try{return [readBytes(p)]}catch(e){if(e.code==='ENOENT')return [];throw e}});
  need(matches.length>0&&matches.every(b=>hash(b)===ref.contentHash),'KNOWLEDGE_HASH_MISMATCH');
 }
 const result=putLocalRecord(root,system,'report',id,raw);
 return {status:protocolOnly?'PROTOCOL_REPORT_STORED':'EXPLORATION_REPORT_STORED',evidenceClass:report.evidenceClass,reportRef:id,reportHash:result.contentHash,executionAuthorized:false}
}
// Historical evidence was sealed before observationContentFingerprint existed.
// Re-sealing the same report and subject must return the original immutable
// reference instead of trying to write a new byte layout into revision 1.
function reuseExistingEvidence(root,system,id,reportId,r,raw,g){
 const p=revisionPath(root,system,'experience',id,1);
 let b;try{b=readBytes(p)}catch(e){if(e.code==='ENOENT')return null;throw e}
 const a=parseJson(b);
 if(a.kind!=='experience'||a.systemId!==system||a.revision!==1)return null;
 if(a.verification?.status!=='VERIFIED'||a.verification?.gaps?.length!==0||a.data?.outcome!=='SUCCESS')return null;
 const d=a.data;
 if(d.reportRef!==reportId||d.reportHash!==hash(raw)||!eq(d.subject,g.subject))return null;
 // Validate any fingerprint the historical asset actually has; do not require
 // the newer field, and do not rewrite the historical bytes.
 if(d.observationFingerprint!==undefined&&d.observationFingerprint!==observationFingerprint(r))return null;
 if(d.observationContentFingerprint!==undefined&&d.observationContentFingerprint!==observationContentFingerprint(r))return null;
 return {kind:'experience',id,revision:1,contentHash:hash(b)};
}
// Create exact evidence references from an already stored local Agent report.
// This checks the recorded observations and closure, not model authorship.
export function sealExplorationReport(root,system,reportId,{protocolOnly=false}={}){
 need(idOk(reportId),'INVALID_ASSET_ID');
 const raw=readBytes(join(root,'reports',reportId+'.json')),r=validateExplorationReport(parseJson(raw));
 need(r.systemId===system,'KNOWLEDGE_CROSS_SYSTEM');checkEvidenceClass(r,protocolOnly);
 const business=r.status==='FORM_READY';
 const source=business?compileKnowledge(root,system,r.businessId,{candidate:true,selection:r.knowledgeSources}):compileKnowledgeAuth(root,system,r.authId,{candidate:true,selection:r.knowledgeSources});
 need(source.planDigest===r.planDigest&&eq(sortRefs(source.knowledgeSources),sortRefs(r.knowledgeSources)),'KNOWLEDGE_EVIDENCE_INVALID');
 if(business)checkBusinessObservations(r,source);
 const records=resolveKnowledge(root,system,business?r.businessId:r.authId,{candidate:true,selection:r.knowledgeSources,entryKind:business?'business':'auth',includeRecords:true}).records;
 for(const item of r.coverage){
  const a=records.find(x=>x.kind===item.target.kind&&x.id===item.target.id&&x.revision===item.target.revision);
  need(a,'KNOWLEDGE_EVIDENCE_INVALID');
  for(const p of item.parts){
   if(p.kind==='binding')need(a.kind==='business'&&a.data.fields.some(x=>x.id===p.id),'KNOWLEDGE_EVIDENCE_INVALID');
   if(p.kind==='stage')need(a.kind==='business'&&a.data.stages?.some(x=>x.id===p.id),'KNOWLEDGE_EVIDENCE_INVALID');
   if(p.kind==='happy-path')need(a.kind==='business'&&business,'KNOWLEDGE_EVIDENCE_INVALID');
   if(p.kind==='logout')need(a.kind==='auth'&&r.status==='LOGGED_OUT'&&r.logout==='VERIFIED','KNOWLEDGE_EVIDENCE_INVALID');
  }
 }
 const groups=business?r.coverage.map(x=>({subject:x.target,coverage:[x]})):[{subject:source.knowledgeSources.find(x=>x.kind==='auth'&&x.id===r.authId),coverage:r.coverage}];
 const primary=business?r.knowledgeSources.find(x=>x.kind==='business'&&x.id===r.businessId):groups[0].subject;
 checkObservationReassociation(root,system,r,primary,reportId,hash(raw));
 const evidence=[];
 for(const g of groups){
  need(g.subject,'KNOWLEDGE_EVIDENCE_INVALID');
  const id='ev-'+canonicalHash({reportId,subject:g.subject}).slice(0,36);
  const reused=reuseExistingEvidence(root,system,id,reportId,r,raw,g);
  if(reused){evidence.push(reused);continue}
  const asset={schemaVersion:2,kind:'experience',systemId:system,id,revision:1,verification:{status:'VERIFIED',gaps:[]},data:{evidenceClass:r.evidenceClass,subject:g.subject,outcome:'SUCCESS',mode:r.executionMode,environment:'test',observations:[protocolOnly?'Protocol fixture only; not actual exploration':'Recorded local Agent observations linked to exact configuration and report bytes'],observedAt:r.observedAt,cliVersion:r.cliVersion,componentVersion:r.componentVersion,reportRef:reportId,reportHash:hash(raw),observationFingerprint:observationFingerprint(r),observationContentFingerprint:observationContentFingerprint(r),coverage:g.coverage,planDigest:r.planDigest}};
  const saved=putCandidate(root,system,bytes(asset));evidence.push({kind:'experience',id,revision:1,contentHash:saved.contentHash});
 }
 return {status:protocolOnly?'PROTOCOL_EVIDENCE_RECORDED':'EXPLORATION_EVIDENCE_RECORDED',evidenceClass:r.evidenceClass,systemId:system,reportRef:reportId,reportHash:hash(raw),evidence,executionAuthorized:false};
}
function loadEvidence(root,system,ref,catalog){
 validateStructure(ref,'evidenceRef');
 need(!(catalog.revokedEvidence??[]).some(x=>eq(x,ref)),'KNOWLEDGE_EVIDENCE_REVOKED');
 const v=validateExperience(root,system,ref.id,ref.revision);
 need(v.contentHash===ref.contentHash,'KNOWLEDGE_HASH_MISMATCH');
 const a=parseJson(readBytes(revisionPath(root,system,'experience',ref.id,ref.revision)));
 need(a.verification.status==='VERIFIED'&&a.verification.gaps.length===0&&a.data.outcome==='SUCCESS','KNOWLEDGE_EVIDENCE_INVALID');
 const d=a.data;checkCoverage(d.coverage);
 const raw=readBytes(join(root,'reports',d.reportRef+'.json'));
 need(hash(raw)===d.reportHash,'KNOWLEDGE_HASH_MISMATCH');const report=parseJson(raw);
 need(d.evidenceClass===report.evidenceClass,'KNOWLEDGE_EVIDENCE_INVALID');
 return {d,report}
}
function validateExploration(root,system,business,compiled,ref,catalog,sourceCache,protocolOnly){
 const {d,report:r}=loadEvidence(root,system,ref,catalog);
 need(['EXPLORATION','AGENT'].includes(d.mode)&&d.planDigest===r.planDigest&&d.observedAt===r.observedAt&&d.coverage.some(x=>eq(x.target,d.subject)),'KNOWLEDGE_EVIDENCE_INVALID');
 need(r.systemId===system&&r.environment==='test'&&r.executionMode===d.mode&&r.submissionAuthorized===false&&r.cliVersion===d.cliVersion&&hex(r.addressHash),'KNOWLEDGE_EVIDENCE_INVALID');
 need(typeof d.componentVersion==='string'&&d.componentVersion===r.componentVersion,'KNOWLEDGE_EVIDENCE_INVALID');
 checkEvidenceClass(r,protocolOnly);
 if(d.observationFingerprint!==undefined)need(d.observationFingerprint===observationFingerprint(r),'KNOWLEDGE_EVIDENCE_INVALID');
 if(d.observationContentFingerprint!==undefined)need(d.observationContentFingerprint===observationContentFingerprint(r),'KNOWLEDGE_EVIDENCE_INVALID');
 validateExplorationReport(r);
 checkCoverage(r.coverage);
 need(Array.isArray(r.knowledgeSources)&&unique(r.knowledgeSources),'KNOWLEDGE_EVIDENCE_INVALID');
 for(const x of r.knowledgeSources)validateStructure(x,'contentRef');
 need(r.knowledgeSources.some(x=>eq(x,d.subject))&&compiled.knowledgeSources.some(x=>eq(x,d.subject)),'KNOWLEDGE_EVIDENCE_INVALID');
 const bRef=compiled.knowledgeSources.find(x=>x.kind==='business'&&x.id===business);
 const publicOnly=d.subject.kind!=='business';
 if(d.coverage.some(x=>x.parts.some(p=>p.kind==='logout')))need(r.status==='LOGGED_OUT'&&d.subject.kind==='auth'&&r.logout==='VERIFIED','KNOWLEDGE_EVIDENCE_INVALID');
 if(r.status==='FORM_READY'){
  // Reuse the target compilation only when the complete exact closure matches.
  // Other historical business closures are checked once per inspection; no
  // cache survives the command, and every individual evidence/report hash is
  // still checked by loadEvidence.
  const sorted=sortRefs(r.knowledgeSources);
  const cacheKey=canonicalHash({businessId:r.businessId,assets:sorted});
  let source=r.businessId===business&&eq(sorted,sortRefs(compiled.knowledgeSources))?compiled:sourceCache.get(cacheKey);
  if(!source){source=compileKnowledge(root,system,r.businessId,{candidate:true,selection:r.knowledgeSources});sourceCache.set(cacheKey,source)}
  need(source.planDigest===r.planDigest&&eq(sortRefs(source.knowledgeSources),sorted),'KNOWLEDGE_EVIDENCE_INVALID');
  checkBusinessObservations(r,source);
 }
 if(publicOnly){
  need(['FORM_READY','AUTHENTICATED','LOGGED_OUT'].includes(r.status),'KNOWLEDGE_EVIDENCE_INVALID');
  if(r.status!=='FORM_READY'){
   need(d.subject.kind==='auth'&&(r.status==='AUTHENTICATED'?r.login==='VERIFIED':r.logout==='VERIFIED'),'KNOWLEDGE_EVIDENCE_INVALID');
   const auth=compileKnowledgeAuth(root,system,d.subject.id,{candidate:true,selection:r.knowledgeSources});
   need(auth.planDigest===r.planDigest&&eq(sortRefs(auth.knowledgeSources),sortRefs(r.knowledgeSources)),'KNOWLEDGE_EVIDENCE_INVALID');
   const allowed=r.status==='AUTHENTICATED'?auth.authEvidenceRequirements.login:auth.authEvidenceRequirements.logout;
   need(d.coverage.every(x=>allowed.some(y=>eq(x.target,y))),'KNOWLEDGE_EVIDENCE_INVALID');
  }
  // Public evidence may be reused only for exact public assets, never business bindings.
  need(d.coverage.every(x=>x.target.kind!=='business'&&x.parts.every(p=>p.kind==='asset'||p.kind==='logout')),'KNOWLEDGE_EVIDENCE_INVALID');
 }else{
  need(eq(d.subject,bRef)&&r.businessId===business&&r.status==='FORM_READY'&&(!d.coverage.some(x=>x.parts.some(p=>p.kind==='happy-path'))||r.usage.unresolved.length===0)&&r.planDigest===compiled.planDigest&&eq(sortRefs(r.knowledgeSources),sortRefs(compiled.knowledgeSources)),'KNOWLEDGE_EVIDENCE_INVALID');
 }
 for(const item of d.coverage){
  need(compiled.knowledgeSources.some(x=>eq(x,item.target))&&r.knowledgeSources.some(x=>eq(x,item.target)),'KNOWLEDGE_EVIDENCE_INVALID');
  for(const p of item.parts)need(covers(r.coverage,item.target,p),'KNOWLEDGE_EVIDENCE_INCOMPLETE');
 }
 return {coverage:d.coverage,addressHash:r.addressHash,cliVersion:d.cliVersion,componentVersion:d.componentVersion}
}
export function inspectCandidate(root,system,business,spec,{persist=true,protocolOnly=false}={}){
 need(isObject(spec)&&Object.keys(spec).every(k=>['selection','evidence'].includes(k)),'KNOWLEDGE_SELECTION_INVALID');
 const selection=spec.selection??[],evidence=spec.evidence??[];
 need(Array.isArray(selection)&&Array.isArray(evidence)&&evidence.length<=1000&&unique(evidence),'KNOWLEDGE_SELECTION_INVALID');
 const catalog=readCatalog(root,system);
 const compiled=compileKnowledge(root,system,business,{candidate:true,selection});
 const resolved=resolveKnowledge(root,system,business,{candidate:true,selection,includeRecords:true});
 need(eq(resolved.assets,compiled.knowledgeSources),'KNOWLEDGE_SOURCE_CHANGED');
 const requirements=requiredCoverage(resolved.records,compiled.knowledgeSources,business);
 const common={systemId:system,businessId:business,planDigest:compiled.planDigest,compilerVersion:compiled.compilerVersion,knowledgeSources:compiled.knowledgeSources,gaps:compiled.gaps,executionAuthorized:false,submissionAuthorized:false,cliCalls:0,modelCallsFromProgram:0};
 if(compiled.gaps.length)return {compiled,inspection:{...common,status:'DRAFT',reason:'KNOWLEDGE_GAPS_REQUIRED'}};
 const businessRecord=resolved.records.find(x=>x.kind==='business'&&x.id===business);
 if(!Array.isArray(businessRecord.data.stages)||!businessRecord.data.stages.length)return {compiled,inspection:{...common,status:'DRAFT',reason:'KNOWLEDGE_EXPLICIT_STAGES_REQUIRED'}};
 const covered=new Set(),versions=[],addresses=new Set(),sourceCache=new Map();
 for(const ref of evidence){
  const v=validateExploration(root,system,business,compiled,ref,catalog,sourceCache,protocolOnly);
  for(const x of v.coverage)for(const p of x.parts)covered.add(partKey(x.target,p));
  versions.push({cliVersion:v.cliVersion,componentVersion:v.componentVersion});addresses.add(v.addressHash);
 }
 const missing=requirements.flatMap(x=>x.parts.filter(p=>!covered.has(partKey(x.target,p))).map(p=>({target:x.target,part:p})));
 if(missing.length)return {compiled,inspection:{...common,status:'STRUCTURE_VALID',reason:'KNOWLEDGE_EVIDENCE_INCOMPLETE',missingCoverage:missing}};
 need(addresses.size===1&&versions.every(x=>eq(x,versions[0])),'KNOWLEDGE_EVIDENCE_ENVIRONMENT_MISMATCH');
 const authRef=compiled.knowledgeSources.find(x=>x.kind==='auth');
 const auth=compileKnowledgeAuth(root,system,authRef.id,{candidate:true,selection:compiled.knowledgeSources});
 const logoutAvailable=!!compiled.logout&&auth.authEvidenceRequirements.logoutGaps.length===0&&covered.has(partKey(authRef,part('logout')))&&auth.authEvidenceRequirements.logout.every(r=>covered.has(partKey(r,part('asset'))));
 const refs=sortRefs(evidence),admissionDigest=canonicalHash({planDigest:compiled.planDigest,explorationEvidence:refs});
 const manifest={schemaVersion:2,systemId:system,businessId:business,assets:compiled.knowledgeSources,explorationEvidence:refs,compilerVersion:compiled.compilerVersion,planDigest:compiled.planDigest,admissionDigest};
 validateStructure(manifest,'candidateManifest');need(eq(readCatalog(root,system),catalog),'KNOWLEDGE_CATALOG_CHANGED');
 if(persist)putLocalRecord(root,system,'manifest',admissionDigest,bytes(manifest));
 return {compiled,manifest,evidenceClass:protocolOnly?'PROTOCOL_FIXTURE':'AGENT_OBSERVATION',catalogGeneration:catalog.generation,environment:{addressHash:[...addresses][0],...versions[0]},inspection:{...common,status:protocolOnly?'PROTOCOL_READY':'READY_FOR_USER_CONFIRMATION',evidenceClass:protocolOnly?'PROTOCOL_FIXTURE':'AGENT_OBSERVATION',digest:admissionDigest,admissionDigest,mode:'FORM_READY_ONLY',candidate:true,
  fields:[...compiled.fields.values()].map(f=>({id:f.id,mode:f.mode??'write',type:f.type,required:f.required,constraints:f.constraints,missingPolicy:f.missingPolicy})),
  extraInputs:[...(compiled.extraInputs?.values()??[])],stages:compiled.stages.map(s=>({id:s.id,source:compiled.stageSources[s.id],actions:s.actions.map(a=>({kind:a.kind,parameter:a.parameter})),reads:s.reads.map(r=>r.parameter),readbackMethods:s.reads.map(r=>({field:r.parameter,method:r.method}))})),logoutAvailable}}
}
export function loadCandidate(root,system,business,digest,{protocolOnly=false}={}){
 need(hex(digest),'CONFIRMATION_REQUIRED');
 const raw=readBytes(join(systemRoot(root,system),'manifests',digest+'.json')),m=validateStructure(parseJson(raw),'candidateManifest');
 need(m.systemId===system&&m.businessId===business&&m.admissionDigest===digest,'KNOWLEDGE_ADMISSION_INVALID');
 const result=inspectCandidate(root,system,business,{selection:m.assets,evidence:m.explorationEvidence},{persist:false,protocolOnly});
 need(result.manifest&&eq(result.manifest,m),'KNOWLEDGE_ADMISSION_STALE');
 return result
}
