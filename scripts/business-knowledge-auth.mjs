// Local, explicit authentication verification only. No V2 business admission.
import {join} from 'node:path';
import {existsSync,mkdirSync,writeFileSync,unlinkSync} from 'node:fs';
import {readJson,readBytes,parseJson,revisionPath,readCatalog,safePath,hash} from './business-workspace.mjs';
import {validateStructure,fail} from './business-knowledge-schema.mjs';
import {validateExperience,canonicalHash} from './business-knowledge.mjs';
import {compileKnowledgeAuth} from './business-knowledge-compile.mjs';
import {readNativeVersion} from './windows-fixture-preflight.mjs';
import {runBusiness,logoutBusiness} from './business-runtime.mjs';
const need=(v,code)=>{if(!v)fail(code)};
const equal=(a,b)=>canonicalHash(a)===canonicalHash(b);
const key=x=>x.kind+':'+x.id+':'+x.revision;
const sessionOk=x=>typeof x==='string'&&/^ba-run-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
function addressHash(s){let u;try{u=new URL(s)}catch{fail('INPUT_INVALID')}need(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password,'INPUT_INVALID');return hash(u.href)}
export function inspectAuth(root,system,id,spec={}){
 need(spec&&typeof spec==='object'&&!Array.isArray(spec)&&Object.keys(spec).every(k=>['selection','evidence'].includes(k)),'AUTH_SELECTION_INVALID');
 const selection=spec.selection??[],evidence=spec.evidence??[];
 need(Array.isArray(evidence)&&evidence.length<=100,'AUTH_EVIDENCE_INVALID');
 const c=compileKnowledgeAuth(root,system,id,{candidate:selection.length>0,selection});
 const catalog=readCatalog(root,system);
 const coverage=new Set(),logoutCoverage=new Set(),refs=[];let logoutProof=false;
 const auth=c.knowledgeSources.find(x=>x.kind==='auth'&&x.id===id);
 for(const e of evidence){
  validateStructure(e,'evidenceRef');need(!refs.some(x=>key(x)===key(e)),'AUTH_EVIDENCE_INVALID');
  need(!(catalog.revokedEvidence??[]).some(x=>key(x)===key(e)),'AUTH_EVIDENCE_REVOKED');
  const verified=validateExperience(root,system,e.id,e.revision);
  need(verified.contentHash===e.contentHash,'KNOWLEDGE_HASH_MISMATCH');
  const raw=readBytes(revisionPath(root,system,'experience',e.id,e.revision));need(hash(raw)===e.contentHash,'KNOWLEDGE_HASH_MISMATCH');const a=parseJson(raw);const d=a.data;
  need(a.verification.status==='VERIFIED'&&a.verification.gaps.length===0&&d.outcome==='SUCCESS'&&['EXPLORATION','AGENT'].includes(d.mode),'AUTH_EVIDENCE_INVALID');
  need(equal(d.subject,auth),'AUTH_EVIDENCE_INVALID');
  // This validates a locally recorded exploration report's binding and scope, not a claim
  // that a human or model actually observed it. M4 general evidence admission remains unimplemented.
  const reportBytes=readBytes(join(root,'reports',d.reportRef+'.json'));need(hash(reportBytes)===d.reportHash,'KNOWLEDGE_HASH_MISMATCH');const report=parseJson(reportBytes);
  need(report.systemId===system&&report.authId===id&&report.planDigest===c.planDigest&&['AUTHENTICATED','LOGGED_OUT'].includes(report.status)&&(report.executionMode==='AGENT'||d.mode==='EXPLORATION'&&report.executionMode==='EXPLORATION')&&report.submissionAuthorized===false&&report.identityVerification==='NOT_REQUIRED','AUTH_EVIDENCE_INVALID');
  need(report.status==='AUTHENTICATED'?report.login==='VERIFIED':report.logout==='VERIFIED','AUTH_EVIDENCE_INVALID');
  need(report.environment==='test'&&report.cliVersion===d.cliVersion&&/^[a-f0-9]{64}$/.test(report.addressHash??'')&&equal(report.knowledgeSources,c.knowledgeSources),'AUTH_EVIDENCE_INVALID');
  for(const item of d.coverage){need(c.knowledgeSources.some(x=>equal(x,item.target)),'AUTH_EVIDENCE_INVALID');if(item.parts.some(x=>x.kind==='asset'))(report.status==='AUTHENTICATED'?coverage:logoutCoverage).add(key(item.target));if(report.status==='LOGGED_OUT'&&equal(item.target,auth)&&item.parts.some(x=>x.kind==='logout'))logoutProof=true}
  refs.push({...e,addressHash:report.addressHash,status:report.status,cliVersion:d.cliVersion});
 }
 // All exact auth closure assets need evidence. Logout is separate, requires actual logout proof.
 // No stable pointer is created. This is scoped to explicit independent auth verification.
 const req=c.authEvidenceRequirements;
 const noGaps=rs=>!c.gaps.some(g=>rs.some(r=>r.kind===g.kind&&r.id===g.id));
 const ready=noGaps(req.login)&&req.login.every(x=>coverage.has(key(x)));
 const logoutAvailable=ready&&!!c.logout&&logoutProof&&req.logoutGaps.length===0&&noGaps(req.logout)&&req.logout.every(x=>logoutCoverage.has(key(x))||coverage.has(key(x)));
 need(equal(readCatalog(root,system),catalog),'KNOWLEDGE_CATALOG_CHANGED');
 const digest=canonicalHash({planDigest:c.planDigest,explorationEvidence:refs.sort((a,b)=>key(a)<key(b)?-1:key(a)>key(b)?1:0)});
 return {compiled:c,refs,inspection:{status:ready?'READY_FOR_USER_CONFIRMATION':'AUTH_KNOWLEDGE_NOT_READY',systemId:system,authId:id,mode:c.login.mode,planDigest:c.planDigest,digest,knowledgeSources:c.knowledgeSources,gaps:c.gaps,logoutAvailable,requiredCredentials:['username','password',...(c.login.mode==='password-only'?[]:['captcha'])],executionAuthorized:false,authenticationVerificationOnly:true,cliCalls:0,modelCallsFromProgram:0,submissionAuthorized:false}}
}
function verifyVersion(refs,options){
 const current=(options?.getNativeVersion??readNativeVersion)();
 need(typeof current==='string'&&/^v?\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.-]+)?$/.test(current),'AUTH_CLI_VERSION_UNVERIFIED');
 need(refs.every(r=>r.cliVersion.replace(/^v/,'')===current.replace(/^v/,'')),'AUTH_CLI_VERSION_MISMATCH');
 return current
}
function receiptPath(root,session){need(sessionOk(session),'SESSION_INVALID');return safePath(join(root,'reports','auth-sessions',session+'.json'))}
export async function verifyAuth(root,system,id,spec,request,options){
 const {compiled,refs,inspection}=inspectAuth(root,system,id,spec);
 need(inspection.status==='READY_FOR_USER_CONFIRMATION','AUTH_EVIDENCE_REQUIRED');
 need(request?.environment==='test'&&request.confirmDigest===inspection.digest,'CONFIRMATION_REQUIRED');
 const address=addressHash(request.address);
 need(refs.some(r=>r.status==='AUTHENTICATED'&&r.addressHash===address)&&refs.every(r=>r.addressHash===address),'AUTH_EVIDENCE_ADDRESS_MISMATCH');
 // Bind confirmation to plan + evidence, then reuse the original runtime's exact plan digest check.
 const cliVersion=verifyVersion(refs,options);
 const result=await runBusiness(compiled,{...request,confirmDigest:compiled.digest,businessData:{}},options);
 const report={...result,authId:id,verifiedCliVersion:cliVersion,authConfirmDigest:inspection.digest,finalBusinessStatus:'NOT_RUN'};
 if(result.status==='AUTHENTICATED'){
  const file=receiptPath(root,result.session);
  try{mkdirSync(safePath(join(root,'reports','auth-sessions')),{recursive:true});writeFileSync(file,JSON.stringify({systemId:system,authId:id,digest:inspection.digest,planDigest:compiled.planDigest,addressHash:address,session:result.session,ignoreHttpsErrors:request.ignoreHttpsErrors??true})+'\n',{flag:'wx',mode:0o600})}
  catch{report.status='STOPPED';report.deterministicStatus='STOPPED';report.failedStep={phase:'AUTHENTICATED',step:'receipt',code:'AUTH_SESSION_RECEIPT_FAILED'};report.cleanup='SESSION_RETAINED_FOR_MANUAL_CLOSE'}
 }
 return report
}
export async function logoutAuth(root,system,id,spec,request,options){
 const {compiled,refs,inspection}=inspectAuth(root,system,id,spec);
 need(inspection.logoutAvailable,'AUTH_LOGOUT_EVIDENCE_REQUIRED');
 need(request?.environment==='test'&&request.confirmDigest===inspection.digest,'CONFIRMATION_REQUIRED');
 const file=receiptPath(root,request.session);need(existsSync(file),'AUTH_SESSION_NOT_FOUND');const r=readJson(file);
 need(r.systemId===system&&r.authId===id&&r.session===request.session&&r.digest===inspection.digest&&r.planDigest===compiled.planDigest&&r.addressHash===addressHash(request.address),'AUTH_SESSION_MISMATCH');
 verifyVersion(refs,options);
 // Consume the receipt before attempting logout; unknown outcomes cannot be retried blindly.
 unlinkSync(file);
 return {...await logoutBusiness(compiled,{...request,confirmDigest:compiled.digest,ignoreHttpsErrors:r.ignoreHttpsErrors},options),authId:id,planDigest:compiled.planDigest,authConfirmDigest:inspection.digest,finalBusinessStatus:'NOT_RUN'}
}
