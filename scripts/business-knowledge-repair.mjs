// M4 local diagnosis: read an immutable deterministic report and map the
// failed runtime stage back to the exact frozen knowledge closure.
// This module never rewrites knowledge or retries a browser action.
import {join} from 'node:path';
import {readBytes,parseJson,hash,revisionPath,idOk,readCatalog} from './business-workspace.mjs';
import {validateExperience,canonicalHash} from './business-knowledge.mjs';
import {validateStructure,fail} from './business-knowledge-schema.mjs';
import {knowledgeDetail} from './business-knowledge-discovery.mjs';
const need=(x,c='KNOWLEDGE_DIAGNOSIS_INVALID')=>{if(!x)fail(c)};
const eq=(a,b)=>canonicalHash(a)===canonicalHash(b);
export const codeClass=c=>{
 if(/^HTTPS_|^AUTH_CLI_|^KNOWLEDGE_CLI_VERSION_|^NATIVE_|^CLI_(TIMEOUT|FAILED|REJECTED|OUTPUT|NOT_FOUND)|^BATCH_RESULT_|^BROWSER_/.test(c))return 'ENVIRONMENT_OR_CLI';
 if(/^INPUT_|^CONFIRMATION_REQUIRED/.test(c))return 'USER_INPUT_OR_CONFIRMATION';
 if(/^SESSION_|^LOGIN_|^CAPTCHA_|^AUTH_/.test(c))return 'AUTH_OR_SESSION';
 if(/^PAGE_|^STATE_TIMEOUT|^STAGE_TIMEOUT|^CONTROL_SCOPE_LOST|^DROPDOWN_FOCUS_LOST/.test(c))return 'TEMPORARY_OR_PAGE_CHANGE';
 if(/^LOCATOR_|^ROW_IDENTITY_|^ROW_NOT_FOUND|^ROW_NEW_|^ROW_ORIGINAL_/.test(c))return 'LOCATOR_OR_ROW_KNOWLEDGE';
 if(/^DROPDOWN_|^PICKER_|^CONTROL_|^COMPONENT_/.test(c))return 'COMPONENT_OR_BINDING_KNOWLEDGE';
 if(/^OBSERVATION_|^READBACK_|^FIELD_DEPENDENCY_/.test(c))return 'BINDING_OR_BUSINESS_RULE';
 return 'UNRESOLVED'
};
export function diagnoseFailure(root,system,reportId){
 need(idOk(reportId));const file=join(root,'reports',reportId+'.json'),raw=readBytes(file),r=parseJson(raw);
 need(r.evidenceClass==='DETERMINISTIC_RUNTIME'&&r.systemId===system&&r.knowledgeVersion===2&&idOk(r.businessId)&&r.executionMode==='DETERMINISTIC'&&r.status==='STOPPED'&&r.failedStep?.code,'KNOWLEDGE_FAILURE_REPORT_REQUIRED');
 const e=validateExperience(root,system,reportId,1);
 const a=parseJson(readBytes(revisionPath(root,system,'experience',reportId,1))),d=a.data;
 need(e.contentHash===hash(readBytes(revisionPath(root,system,'experience',reportId,1)))&&d.evidenceClass==='DETERMINISTIC_RUNTIME'&&d.reportRef===reportId&&d.reportHash===hash(raw)&&d.outcome==='FAILURE'&&d.mode==='DETERMINISTIC'&&d.admissionDigest===r.admissionDigest&&d.planDigest===r.planDigest,'KNOWLEDGE_HASH_MISMATCH');
 need(Array.isArray(r.knowledgeSources),'KNOWLEDGE_DIAGNOSIS_INVALID');
 for(const x of r.knowledgeSources)validateStructure(x,'contentRef');
 const subject=r.knowledgeSources.find(x=>x.kind==='business'&&x.id===r.businessId);
 need(subject&&eq(subject,d.subject),'KNOWLEDGE_DIAGNOSIS_INVALID');
 const business=knowledgeDetail(root,system,subject.kind,subject.id,subject.revision,subject.contentHash).asset;
 const source=r.stageSources?.[r.failedStep.phase];
 const fieldId=business.data.fields.find(f=>f.id===r.failedStep.step||f.id===source?.field)?.id;
 const field=business.data.fields.find(f=>f.id===fieldId);
 const exact=(ref)=>r.knowledgeSources.find(x=>x.kind===ref?.kind&&x.id===ref?.id);
 const asset=exact(source?.asset)??(r.failedStep.phase==='LOGIN'?exact(business.data.auth):subject);
 const component=field?.component?exact(field.component):undefined;
 const classification=codeClass(r.failedStep.code);
 const knowledgeRelated=['LOCATOR_OR_ROW_KNOWLEDGE','COMPONENT_OR_BINDING_KNOWLEDGE','BINDING_OR_BUSINESS_RULE'].includes(classification);
 // A runtime failure is a hypothesis about stale knowledge, not proof of it.
 const candidateTarget=knowledgeRelated?(field?subject:asset):null;
 const c=readCatalog(root,system);
 const stable=c.verifiedBusinesses.find(x=>x.businessId===r.businessId);
 return {status:'FAILURE_DIAGNOSED',systemId:system,businessId:r.businessId,reportRef:reportId,reportHash:hash(raw),planDigest:r.planDigest,admissionDigest:r.admissionDigest,
  classification,failedStep:r.failedStep,source,asset,fieldId,component,fieldScope:field?.fieldScope,
  directDependencies:field?.dependsOn??[],relatedPage:exact(field?.page??business.data.preparePage),completedStages:r.completedStages??[],
  finalReadbacks:(r.fields??[]).filter(x=>x.final),lastReadbacks:(r.fields??[]).slice(-12),cleanup:r.cleanup,session:r.session,
  nextAction:knowledgeRelated?'LOCAL_EXPLORATION_REQUIRED':classification==='USER_INPUT_OR_CONFIRMATION'?'CORRECT_INPUT':classification==='ENVIRONMENT_OR_CLI'?'CHECK_ENVIRONMENT':'DIAGNOSE_BEFORE_KNOWLEDGE_CHANGE',
  suggestedCandidateTarget:candidateTarget,sharedComponentRequiresImpact:!!component,stableProof:stable?.proof,
  note:'Only confirmed stale knowledge may be revised. Keep original report and revision; inspect exact binding and prerequisite before choosing a new revision.',
  knowledgeMutationAuthorized:false,executionAuthorized:false};
}
function differences(a,b,p='',out=[]){
 if(eq(a??null,b??null))return out;
 if(out.length>=200)return out;
 if(a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)){
  for(const k of [...new Set([...Object.keys(a),...Object.keys(b)])].sort())differences(a[k],b[k],p+'/'+k,out)
 }else if(Array.isArray(a)&&Array.isArray(b)){
  for(let i=0;i<Math.max(a.length,b.length)&&out.length<200;i++)differences(a[i],b[i],p+'/'+i,out)
 }else out.push({path:p||'/',change:a===undefined?'ADDED':b===undefined?'REMOVED':'CHANGED'});
 return out
}
export function knowledgeDiff(root,system,kind,id,from,to){
 const old=knowledgeDetail(root,system,kind,id,from),next=knowledgeDetail(root,system,kind,id,to);
 return {status:'KNOWLEDGE_DIFF',systemId:system,from:old.ref,to:next.ref,changed:differences(old.asset,next.asset),executionAuthorized:false};
}
