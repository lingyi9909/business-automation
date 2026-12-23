// M4 R60: candidate verification uses the original deterministic runtime.
// Admission validation and report persistence are separate from browser execution.
import {join} from 'node:path';
import {readCatalog,readBytes,putLocalRecord,putCandidate,hash,parseJson,revisionPath,idOk} from './business-workspace.mjs';
import {canonicalHash,resolveKnowledge,validateExperience} from './business-knowledge.mjs';
import {loadCandidate,requiredCoverage} from './business-knowledge-admission.mjs';
import {validateStructure,fail} from './business-knowledge-schema.mjs';
import {normalizeInput} from './business-runtime-assets.mjs';
import {runBusiness,logoutBusiness} from './business-runtime.mjs';
import {readNativeVersion} from './windows-fixture-preflight.mjs';
const need=(v,c='KNOWLEDGE_ADMISSION_INVALID',detail)=>{if(!v)fail(c,detail)};
const equal=(a,b)=>canonicalHash(a)===canonicalHash(b);
const key=r=>r.kind+':'+r.id+':'+r.revision;
const bytes=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
export function checkDeterministicSuccess(compiled,report,{allFields=false,supplied=[]}={}){
 const expected=[...compiled.fields.values()].filter(f=>allFields||f.mode==='observe'||f.required||supplied.includes(f.id)).map(f=>f.id);
 if(!report||!Array.isArray(report.fields)||report.fields.some(f=>!f||typeof f!=='object')||!Array.isArray(report.writes)||report.writes.some(w=>!w||typeof w!=='object'))return false;
 const final=report.fields.filter(f=>f.final),last=compiled.stages.at(-1),reads=new Map(last.reads.map(x=>[x.parameter,x]));
 const rows=compiled.stages.filter(s=>s.rowWait).map(s=>s.rowWait),rowAdds=report.metrics?.rowAdds??[];
 const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
 if(report.knowledgeVersion!==2||report.systemId!==compiled.systemId||report.businessId!==compiled.businessId||report.planDigest!==compiled.planDigest||report.configDigest!==compiled.planDigest||report.phase!=='FORM_READY'||report.cleanup!=='SESSION_RETAINED_FOR_INSPECTION'||!uuid.test(report.taskId??'')||typeof report.session!=='string'||!report.session.startsWith('ba-run-')||!uuid.test(report.session.slice(7))||!Number.isSafeInteger(report.metrics?.cliCalls)||report.metrics.cliCalls<=0||report.deterministicCliCalls!==report.metrics.cliCalls||!Number.isSafeInteger(report.metrics?.readbacks)||report.metrics.readbacks<final.length||!Array.isArray(report.writes))return false;
 if(!report.stageSources||!equal(report.stageSources,compiled.stageSources))return false;
 if(!Array.isArray(report.metrics.phases)||!report.metrics.phases.some(p=>p?.kind==='final'&&p.stage==='FINAL'&&Number.isSafeInteger(p.readbacks)&&p.readbacks===final.length))return false;
 if(rows.length&&(report.metrics.originalRowsVerified!==rows.length||!Array.isArray(rowAdds)||rowAdds.length!==rows.length||!rows.every(alias=>rowAdds.some(x=>x?.alias===alias&&x.attempts===1&&x.resolved===true&&Number.isSafeInteger(x.beforeCount)&&x.afterCount===x.beforeCount+1))))return false;
 return report.status==='FORM_READY'&&report.finalBusinessStatus==='FORM_READY'&&report.deterministicStatus==='FORM_READY'&&report.executionMode==='DETERMINISTIC'&&report.login==='VERIFIED'&&report.modelCallsFromProgram===0&&report.agentCliCalls===0&&report.agentStatus==='NOT_RUN'&&report.submissionAuthorized===false&&report.failedStep===null&&report.metrics?.cliCalls>0&&
  Array.isArray(report.completedStages)&&equal(report.completedStages,compiled.stages.map(s=>s.id))&&Array.isArray(report.notExecuted)&&report.notExecuted.length===0&&
  final.length===expected.length&&new Set(final.map(x=>x.parameter)).size===final.length&&expected.every(id=>final.some(x=>x.parameter===id&&x.result==='VERIFIED'&&x.stage===last.id&&x.method===reads.get(id)?.method&&!!x.observe===!!reads.get(id)?.observe&&(x.rowRef??null)===(reads.get(id)?.rowRef??null)))&&
  report.writes.every(x=>compiled.fields.has(x.parameter)&&compiled.fields.get(x.parameter).mode!=='observe'&&compiled.stages.some(s=>s.id===x.stage&&s.actions.some(a=>a.parameter===x.parameter))&&['ACKNOWLEDGED','ALREADY_SELECTED'].includes(x.result));
}
// V0.3.8-playwright: 与旧 agent-browser 协议检查严格分离，用于 lite 生命周期的 Playwright 执行结果校验。
export function checkPlaywrightSuccess(compiled,report,{allFields=false,supplied=[]}={}){
 const expected=[...compiled.fields.values()].filter(f=>allFields||f.mode==='observe'||f.required||supplied.includes(f.id)).map(f=>f.id);
 if(!report||!Array.isArray(report.fields)||report.fields.some(f=>!f||typeof f!=='object')||!Array.isArray(report.writes)||report.writes.some(w=>!w||typeof w!=='object'))return false;
 const final=report.fields.filter(f=>f.final),last=compiled.stages.at(-1),reads=new Map(last.reads.map(x=>[x.parameter,x]));
 const rows=compiled.stages.filter(s=>s.rowWait).map(s=>s.rowWait),rowAdds=report.metrics?.rowAdds??[];
 const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
 if(report.knowledgeVersion!==2||report.systemId!==compiled.systemId||report.businessId!==compiled.businessId||report.planDigest!==compiled.planDigest||report.configDigest!==compiled.planDigest||report.phase!=='FORM_READY'||report.cleanup!=='CLOSED_AFTER_FORM_READY'||report.executionEngine!=='PLAYWRIGHT_LIBRARY'||!uuid.test(report.taskId??'')||typeof report.session!=='string'||!report.session.startsWith('ba-pw-')||!uuid.test(report.session.slice(6))||report.metrics?.cliCalls!==0||report.deterministicCliCalls!==0||!(report.metrics?.apiCalls>0)||!Number.isSafeInteger(report.metrics?.readbacks)||report.metrics.readbacks<final.length||!Array.isArray(report.writes))return false;
 if(!report.stageSources||!equal(report.stageSources,compiled.stageSources))return false;
 if(!Array.isArray(report.metrics.phases)||!report.metrics.phases.some(p=>p?.kind==='final'&&p.stage==='FINAL'&&Number.isSafeInteger(p.readbacks)&&p.readbacks===final.length))return false;
 if(rows.length&&(report.metrics.originalRowsVerified!==rows.length||!Array.isArray(rowAdds)||rowAdds.length!==rows.length||!rows.every(alias=>rowAdds.some(x=>x?.alias===alias&&x.attempts===1&&x.resolved===true&&Number.isSafeInteger(x.beforeCount)&&x.afterCount===x.beforeCount+1))))return false;
 return report.status==='FORM_READY'&&report.finalBusinessStatus==='FORM_READY'&&report.deterministicStatus==='FORM_READY'&&report.executionMode==='DETERMINISTIC'&&report.login==='VERIFIED'&&report.modelCallsFromProgram===0&&report.agentCliCalls===0&&report.agentStatus==='NOT_RUN'&&report.submissionAuthorized===false&&report.failedStep===null&&
  Array.isArray(report.completedStages)&&equal(report.completedStages,compiled.stages.map(s=>s.id))&&Array.isArray(report.notExecuted)&&report.notExecuted.length===0&&
  final.length===expected.length&&new Set(final.map(x=>x.parameter)).size===final.length&&expected.every(id=>final.some(x=>x.parameter===id&&x.result==='VERIFIED'&&x.stage===last.id&&x.method===reads.get(id)?.method&&!!x.observe===!!reads.get(id)?.observe&&(x.rowRef??null)===(reads.get(id)?.rowRef??null)))&&
  report.writes.every(x=>compiled.fields.has(x.parameter)&&compiled.fields.get(x.parameter).mode!=='observe'&&compiled.stages.some(s=>s.id===x.stage&&s.actions.some(a=>a.parameter===x.parameter))&&['ACKNOWLEDGED','ALREADY_SELECTED'].includes(x.result));
}
function checkEnvironment(admission,request,options){
 const {compiled,manifest,environment}=admission;
 need(request?.environment==='test'&&request.confirmDigest===manifest.admissionDigest,'CONFIRMATION_REQUIRED');
 const input=normalizeInput(compiled,{...request,confirmDigest:compiled.digest});
 need(hash(input.address)===environment.addressHash,'KNOWLEDGE_EVIDENCE_ADDRESS_MISMATCH');
 const version=(options?.getNativeVersion??readNativeVersion)();
 need(typeof version==='string'&&version.replace(/^v/,'')===environment.cliVersion.replace(/^v/,''),'KNOWLEDGE_CLI_VERSION_MISMATCH');
 return {input,version};
}
async function execute(root,admission,request,{candidate,options}){
 const {compiled,manifest,environment}=admission;
 need(admission.evidenceClass==='AGENT_OBSERVATION','KNOWLEDGE_EXPLORATION_PROVENANCE_INVALID');
 const generation=readCatalog(root,manifest.systemId).generation;
 need(generation===admission.catalogGeneration,'KNOWLEDGE_CATALOG_CHANGED');
 // Complete candidate verification must exercise every binding, including optional ones.
 // Stable runs can omit optional parameters according to the original input contract.
 need(request?.environment==='test'&&request.confirmDigest===manifest.admissionDigest,'CONFIRMATION_REQUIRED');
 const normalized=normalizeInput(compiled,{...request,confirmDigest:compiled.digest});
 const supplied=Object.keys(normalized.data);
 if(candidate)for(const f of [...compiled.fields.values(),...(compiled.extraInputs?.values()??[])])if(f.mode!=='observe')need(supplied.includes(f.id),'KNOWLEDGE_CANDIDATE_INPUT_INCOMPLETE',f.id);
 const {version}=checkEnvironment(admission,request,options);
 need(readCatalog(root,manifest.systemId).generation===generation,'KNOWLEDGE_CATALOG_CHANGED');
 const raw=await runBusiness(compiled,{...request,confirmDigest:compiled.digest},options);
 const report={...raw,evidenceClass:'DETERMINISTIC_RUNTIME',environment:'test',admissionDigest:manifest.admissionDigest,candidate,verifiedCliVersion:version,componentVersion:environment.componentVersion,addressHash:environment.addressHash,catalogGeneration:generation,providedFields:supplied.sort()};
 // Never replace a raw STOPPED report or claim success on incomplete final evidence.
 const reportId=raw.session;
 let stored;
 try{stored=putLocalRecord(root,manifest.systemId,'report',reportId,bytes(report))}
 catch{return {...report,status:'UNKNOWN',admissionStatus:'UNKNOWN',originalStatus:report.status,persistenceError:'KNOWLEDGE_REPORT_PERSISTENCE_FAILED'}}
 try{
 const success=checkDeterministicSuccess(compiled,report,{allFields:candidate,supplied});
 const subject=manifest.assets.find(x=>x.kind==='business'&&x.id===manifest.businessId);
 const resolved=resolveKnowledge(root,manifest.systemId,manifest.businessId,{candidate:true,selection:manifest.assets,includeRecords:true});
 need(equal(resolved.assets,manifest.assets),'KNOWLEDGE_SOURCE_CHANGED');
 const coverage=success&&candidate?requiredCoverage(resolved.records,manifest.assets,manifest.businessId):[{target:subject,parts:[{kind:'asset'}]}];
 const experience={schemaVersion:2,kind:'experience',systemId:manifest.systemId,id:reportId,revision:1,verification:{status:'VERIFIED',gaps:[]},data:{evidenceClass:'DETERMINISTIC_RUNTIME',subject,outcome:success?'SUCCESS':'FAILURE',mode:'DETERMINISTIC',environment:'test',observedAt:new Date().toISOString(),cliVersion:version,componentVersion:environment.componentVersion,reportRef:reportId,reportHash:stored.contentHash,coverage,planDigest:manifest.planDigest,admissionDigest:manifest.admissionDigest,observations:[success?'Deterministic final readback verified':'Deterministic run stopped or final evidence incomplete']}};
 const e=putCandidate(root,manifest.systemId,bytes(experience));
 return {...report,...(!success&&report.status==='FORM_READY'?{status:'STOPPED',originalStatus:report.status,error:'KNOWLEDGE_FINAL_EVIDENCE_INCOMPLETE'}:{}),reportRef:reportId,reportHash:stored.contentHash,proof:{kind:'experience',id:reportId,revision:1,contentHash:e.contentHash},admissionStatus:success?(candidate?'DETERMINISTIC_VERIFIED':'STABLE_RUN_VERIFIED'):'FAILED'};
 }catch{return {...report,status:'UNKNOWN',originalStatus:report.status,reportRef:reportId,reportHash:stored.contentHash,admissionStatus:'UNKNOWN',persistenceError:'KNOWLEDGE_EXPERIENCE_PERSISTENCE_FAILED'}}
}
export async function runCandidate(root,system,business,request,options){
 const admission=loadCandidate(root,system,business,request?.confirmDigest);
 return execute(root,admission,request,{candidate:true,options});
}
export function verifyCandidateProof(root,system,business,stableProof,{protocolOnly=false}={}){
 validateStructure(stableProof,'stableProof');need(stableProof.businessId===business);
 const admission=loadCandidate(root,system,business,stableProof.admissionDigest,{protocolOnly}),{compiled,manifest,environment}=admission;
 const ref=stableProof.proof,catalog=readCatalog(root,system);
 need(!(catalog.revokedEvidence??[]).some(x=>equal(x,ref)),'KNOWLEDGE_EVIDENCE_REVOKED');
 const checked=validateExperience(root,system,ref.id,ref.revision);need(checked.contentHash===ref.contentHash,'KNOWLEDGE_HASH_MISMATCH');
 const a=parseJson(readBytes(revisionPath(root,system,'experience',ref.id,ref.revision))),d=a.data;
 need(a.verification.status==='VERIFIED'&&a.verification.gaps.length===0&&d.outcome==='SUCCESS'&&d.mode==='DETERMINISTIC','KNOWLEDGE_PROOF_INVALID');
 need(d.admissionDigest===manifest.admissionDigest&&d.planDigest===manifest.planDigest&&equal(d.subject,manifest.assets.find(x=>x.kind==='business'&&x.id===business)),'KNOWLEDGE_PROOF_INVALID');
 const raw=readBytes(join(root,'reports',d.reportRef+'.json'));need(hash(raw)===d.reportHash,'KNOWLEDGE_HASH_MISMATCH');const r=parseJson(raw);
 need(r.evidenceClass===(protocolOnly?'PROTOCOL_FIXTURE':'DETERMINISTIC_RUNTIME')&&d.evidenceClass===r.evidenceClass&&r.session===d.reportRef&&d.reportRef===ref.id&&r.systemId===system&&r.businessId===business&&r.candidate===true&&r.environment==='test'&&r.planDigest===manifest.planDigest&&r.configDigest===manifest.planDigest&&r.admissionDigest===manifest.admissionDigest&&r.addressHash===environment.addressHash&&r.componentVersion===environment.componentVersion&&r.verifiedCliVersion===d.cliVersion&&d.componentVersion===environment.componentVersion&&d.cliVersion.replace(/^v/,'')===environment.cliVersion.replace(/^v/,''),'KNOWLEDGE_PROOF_INVALID');
 const allInputs=[...compiled.fields.values(),...(compiled.extraInputs?.values()??[])].filter(f=>f.mode!=='observe').map(f=>f.id);
 need(Array.isArray(r.providedFields)&&equal([...r.providedFields].sort(),allInputs.sort()),'KNOWLEDGE_PROOF_INVALID');
 need(equal(r.knowledgeSources,manifest.assets)&&checkDeterministicSuccess(compiled,r,{allFields:true}),'KNOWLEDGE_PROOF_INVALID');
 const resolved=resolveKnowledge(root,system,business,{candidate:true,selection:manifest.assets,includeRecords:true});
 need(equal(d.coverage,requiredCoverage(resolved.records,manifest.assets,business)),'KNOWLEDGE_PROOF_INVALID');
 return {...admission,report:r,stableProof};
}
export async function runStable(root,admission,request,options){
 return execute(root,admission,request,{candidate:false,options});
}

export async function logoutAdmitted(root,admission,request,options){
 const {manifest,compiled,environment,inspection}=admission;
 need(admission.evidenceClass==='AGENT_OBSERVATION','KNOWLEDGE_EXPLORATION_PROVENANCE_INVALID');
 need(inspection.logoutAvailable,'KNOWLEDGE_LOGOUT_EVIDENCE_REQUIRED');
 need(request?.environment==='test'&&request.confirmDigest===manifest.admissionDigest,'CONFIRMATION_REQUIRED');
 const session=request.session;need(typeof session==='string'&&/^ba-run-[a-f0-9-]{36}$/.test(session)&&idOk(session),'SESSION_INVALID');
 const raw=readBytes(join(root,'reports',session+'.json')),r=parseJson(raw);
 const e=parseJson(readBytes(revisionPath(root,manifest.systemId,'experience',session,1)));
 need(e.data.evidenceClass==='DETERMINISTIC_RUNTIME'&&r.evidenceClass==='DETERMINISTIC_RUNTIME'&&e.data.reportHash===hash(raw)&&e.data.admissionDigest===manifest.admissionDigest&&e.data.outcome==='SUCCESS'&&r.status==='FORM_READY'&&r.session===session&&r.admissionDigest===manifest.admissionDigest&&r.systemId===manifest.systemId&&r.businessId===manifest.businessId,'KNOWLEDGE_SESSION_MISMATCH');
 let address;try{address=new URL(request.address).href}catch{fail('INPUT_INVALID')}
 need(hash(address)===environment.addressHash,'KNOWLEDGE_EVIDENCE_ADDRESS_MISMATCH');
 const version=(options?.getNativeVersion??readNativeVersion)();need(typeof version==='string'&&version.replace(/^v/,'')===environment.cliVersion.replace(/^v/,''),'KNOWLEDGE_CLI_VERSION_MISMATCH');
 // An immutable attempt marker makes logout single-attempt, including unknown outcomes.
 const attempt='logout-'+session.slice(7);
 // Refuse duplicate attempt rather than idempotently opening another logout action.
 putLocalRecord(root,manifest.systemId,'report',attempt,bytes({systemId:manifest.systemId,businessId:manifest.businessId,session,admissionDigest:manifest.admissionDigest,status:'LOGOUT_ATTEMPT',attemptedAt:new Date().toISOString()}),{exclusive:true});
 const result=await logoutBusiness(compiled,{...request,confirmDigest:compiled.digest,ignoreHttpsErrors:r.httpsCertificateMode==='IGNORE_TEST_CERTIFICATE_ERRORS'},options);
 const out={...result,session,environment:'test',admissionDigest:manifest.admissionDigest};
 const saved=putLocalRecord(root,manifest.systemId,'report','out-'+session.slice(7),bytes(out));return {...out,reportHash:saved.contentHash}
}
