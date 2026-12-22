// M4 R60: stable admission, shared-closure impact, explicit atomic promotion,
// rollback and evidence revocation. No independent executor.
import {join} from 'node:path';
import {readCatalog,readHistoricalCatalog,readBytes,parseJson,systemRoot,revisionPath,hash,updateCatalog} from './business-workspace.mjs';
import {validateStructure,fail} from './business-knowledge-schema.mjs';
import {canonicalHash,validateExperience} from './business-knowledge.mjs';
import {knowledgeDetail} from './business-knowledge-discovery.mjs';
import {verifyCandidateProof,runStable} from './business-knowledge-execution.mjs';
const need=(x,c='KNOWLEDGE_PROMOTION_INVALID',detail)=>{if(!x)fail(c,detail)};
const eq=(a,b)=>canonicalHash(a)===canonicalHash(b);
const key=r=>r.kind+':'+r.id;
const sorted=rs=>[...rs].sort((a,b)=>key(a)<key(b)?-1:key(a)>key(b)?1:0);
const isObject=x=>x&&typeof x==='object'&&!Array.isArray(x);
function snapshot(root,system){
 const c=readCatalog(root,system),raw=readBytes(join(systemRoot(root,system),'catalog.json'));
 need(eq(c,parseJson(raw)),'KNOWLEDGE_CATALOG_CHANGED');
 return {catalog:c,expectedHash:hash(raw)};
}
function manifest(root,system,business,proof){
 validateStructure(proof,'stableProof');need(proof.businessId===business);
 const m=validateStructure(parseJson(readBytes(join(systemRoot(root,system),'manifests',proof.admissionDigest+'.json'))),'candidateManifest');
 need(m.systemId===system&&m.businessId===business&&m.admissionDigest===proof.admissionDigest,'KNOWLEDGE_PROOF_INVALID');
 return m;
}
function activeClosure(root,system,catalog,business){
 const proof=catalog.verifiedBusinesses.find(x=>x.businessId===business);
 need(proof,'KNOWLEDGE_STABLE_PROOF_REQUIRED',business);
 const m=manifest(root,system,business,proof);
 for(const ref of m.assets){
  const active=catalog.active.find(x=>key(x)===key(ref));
  need(active?.revision===ref.revision,'KNOWLEDGE_STABLE_CLOSURE_MISMATCH',business);
  need(hash(readBytes(revisionPath(root,system,ref.kind,ref.id,ref.revision)))===ref.contentHash,'KNOWLEDGE_HASH_MISMATCH');
 }
 return {proof,manifest:m};
}
export function inspectStable(root,system,business,{protocolOnly=false}={}){
 const c=readCatalog(root,system);
 const old=activeClosure(root,system,c,business);
 const verified=verifyCandidateProof(root,system,business,old.proof,{protocolOnly});
 need(eq(verified.manifest,old.manifest)&&eq(readCatalog(root,system),c),'KNOWLEDGE_CATALOG_CHANGED');
 return {...verified,catalogGeneration:c.generation,inspection:{...verified.inspection,candidate:false,readiness:protocolOnly?'PROTOCOL_ONLY':'STABLE',stableProof:old.proof,executionAuthorized:false}};
}
export async function executeStable(root,system,business,request,options){
 const admitted=inspectStable(root,system,business);
 need(request?.confirmDigest===admitted.manifest.admissionDigest,'CONFIRMATION_REQUIRED');
 return runStable(root,admitted,request,options);
}
export function knowledgeImpact(root,system,selection){
 need(Array.isArray(selection)&&selection.length<=1000,'KNOWLEDGE_SELECTION_INVALID');
 for(const r of selection){validateStructure(r,'contentRef');knowledgeDetail(root,system,r.kind,r.id,r.revision,r.contentHash)}
 need(new Set(selection.map(key)).size===selection.length,'KNOWLEDGE_CONFLICT');
 const c=readCatalog(root,system);
 const changed=selection.filter(r=>c.active.find(x=>key(x)===key(r))?.revision!==r.revision);
 const impacted=[];
 for(const r of c.active.filter(x=>x.kind==='business')){
  const {manifest:m}=activeClosure(root,system,c,r.id);
  const changes=changed.filter(x=>m.assets.some(y=>key(x)===key(y)));
  if(changes.length)impacted.push({businessId:r.id,changed:changes});
 }
 return {status:'KNOWLEDGE_IMPACT',systemId:system,generation:c.generation,changed,impacted,executionAuthorized:false};
}
export function promote(root,system,spec,{rollback=false,protocolOnly=false}={}){
 need(isObject(spec)&&Object.keys(spec).every(k=>['generation','proofs',...(rollback?['previousGeneration']:[])].includes(k)));
 need(Number.isSafeInteger(spec.generation)&&Array.isArray(spec.proofs)&&spec.proofs.length>0&&spec.proofs.length<=1000);
 const {catalog:c,expectedHash}=snapshot(root,system);
 need(c.generation===spec.generation,'KNOWLEDGE_CATALOG_CHANGED');
 for(const p of spec.proofs)validateStructure(p,'stableProof');
 need(new Set(spec.proofs.map(p=>p.businessId)).size===spec.proofs.length,'KNOWLEDGE_CONFLICT');
 const verified=spec.proofs.map(p=>verifyCandidateProof(root,system,p.businessId,p,{protocolOnly}));
 const replacements=new Map();
 for(const x of verified)for(const r of x.manifest.assets){
  const prev=replacements.get(key(r));need(!prev||eq(prev,r),'KNOWLEDGE_PROMOTION_CONFLICT');replacements.set(key(r),r)
 }
 if(rollback){
  need(Number.isSafeInteger(spec.previousGeneration)&&spec.previousGeneration<c.generation,'KNOWLEDGE_ROLLBACK_INVALID');
  const old=readHistoricalCatalog(root,system,spec.previousGeneration);
  for(const x of verified){
   need(old.verifiedBusinesses.some(p=>p.businessId===x.manifest.businessId&&p.admissionDigest===x.manifest.admissionDigest),'KNOWLEDGE_ROLLBACK_INVALID');
   need(x.report.catalogGeneration===c.generation,'KNOWLEDGE_ROLLBACK_REVALIDATION_REQUIRED');
  }
 }
 const impacted=knowledgeImpact(root,system,[...replacements.values()]);
 const provided=new Set(spec.proofs.map(p=>p.businessId));
 for(const x of impacted.impacted)need(provided.has(x.businessId),'KNOWLEDGE_IMPACT_VERIFICATION_REQUIRED',x.businessId);
 const nextActive=new Map(c.active.map(r=>[key(r),r]));
 for(const r of replacements.values())nextActive.set(key(r),{kind:r.kind,id:r.id,revision:r.revision});
 // Every candidate proof must match the same proposed active revision mapping.
 for(const x of verified)for(const r of x.manifest.assets)need(nextActive.get(key(r))?.revision===r.revision,'KNOWLEDGE_PROMOTION_CONFLICT');
 const nextProofs=new Map(c.verifiedBusinesses.map(p=>[p.businessId,p]));
 for(const p of spec.proofs)nextProofs.set(p.businessId,p);
 const next={...c,generation:c.generation+1,active:sorted([...nextActive.values()]),verifiedBusinesses:[...nextProofs.values()].sort((a,b)=>a.businessId.localeCompare(b.businessId,'en'))};
 const updated=updateCatalog(root,system,{expectedGeneration:c.generation,expectedHash,next,refs:[...replacements.values()]});
 return {status:protocolOnly?(rollback?'PROTOCOL_ROLLED_BACK':'PROTOCOL_PROMOTED'):(rollback?'KNOWLEDGE_ROLLED_BACK':'KNOWLEDGE_PROMOTED'),systemId:system,generation:updated.generation,businesses:spec.proofs.map(p=>p.businessId),impacted:impacted.impacted,executionAuthorized:false};
}
export function revokeEvidence(root,system,spec){
 need(isObject(spec)&&Object.keys(spec).every(k=>['generation','evidence'].includes(k))&&Number.isSafeInteger(spec.generation));
 validateStructure(spec.evidence,'evidenceRef');
 const {catalog:c,expectedHash}=snapshot(root,system);need(c.generation===spec.generation,'KNOWLEDGE_CATALOG_CHANGED');
 const ref=spec.evidence,checked=validateExperience(root,system,ref.id,ref.revision);
 need(checked.contentHash===ref.contentHash,'KNOWLEDGE_HASH_MISMATCH');
 if((c.revokedEvidence??[]).some(x=>eq(x,ref)))return {status:'EVIDENCE_ALREADY_REVOKED',generation:c.generation,executionAuthorized:false};
 const next={...c,generation:c.generation+1,revokedEvidence:[...(c.revokedEvidence??[]),ref]};
 const updated=updateCatalog(root,system,{expectedGeneration:c.generation,expectedHash,next});
 return {status:'EVIDENCE_REVOKED',generation:updated.generation,evidence:ref,executionAuthorized:false}
}
