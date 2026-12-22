// M4 batch 1: local, read-only knowledge discovery. Index entries are hints,
// not evidence or execution authorization. Detailed reads are always explicit.
import {existsSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {assetDirs,idOk,systemRoot,revisionPath,readBytes,parseJson,hash,safePath,readCatalog} from './business-workspace.mjs';
import {validateAsset,validateStructure,fail} from './business-knowledge-schema.mjs';
import {resolveKnowledge,validateExperience} from './business-knowledge.mjs';
const key=r=>r.kind+':'+r.id;
const same=(a,b)=>key(a)===key(b)&&a.revision===b.revision;
const cmp=(a,b)=>key(a).localeCompare(key(b),'en')||a.revision-b.revision;
const check=(ok,code='INVALID_ARGUMENTS')=>{if(!ok)fail(code)};
function exact(root,system,kind,id,revision,expectedHash){
 const paths=[revisionPath(root,system,kind,id,revision),revisionPath(root,system,kind,id,revision,true)].filter(existsSync);
 check(paths.length,'KNOWLEDGE_REFERENCE_MISSING');
 const raw=readBytes(paths[0]);for(const p of paths.slice(1))check(raw.equals(readBytes(p)),'KNOWLEDGE_REVISION_IMMUTABLE');
 const asset=validateAsset(parseJson(raw)),contentHash=hash(raw);
 check(asset.systemId===system,'KNOWLEDGE_CROSS_SYSTEM');
 check(asset.kind===kind&&asset.id===id&&asset.revision===revision,'KNOWLEDGE_CONFLICT');
 if(expectedHash!==undefined)check(contentHash===expectedHash,'KNOWLEDGE_HASH_MISMATCH');
 return {asset,ref:{kind,id,revision,contentHash}};
}
function catalog(root,system){
 const p=join(systemRoot(root,system),'catalog.json');
 return existsSync(p)?readCatalog(root,system):null;
}
function enumerate(root,system,kind){
 const out=new Map();
 for(const candidate of [false,true]){
  if(candidate&&kind==='experience')continue;
  const p=safePath(join(systemRoot(root,system),...(candidate?['candidates']:[]),assetDirs[kind]));
  if(!existsSync(p))continue;
  for(const e of readdirSync(p,{withFileTypes:true})){
   check(!e.isSymbolicLink(),'UNSAFE_ASSET_PATH');if(!e.isDirectory()||!idOk(e.name))continue;
   for(const f of readdirSync(safePath(join(p,e.name)),{withFileTypes:true})){
    check(!f.isSymbolicLink(),'UNSAFE_ASSET_PATH');if(!f.isFile()||!/^r[1-9]\d*\.json$/.test(f.name))continue;
    const revision=Number(f.name.slice(1,-5));revisionPath(root,system,kind,e.name,revision,candidate);
    const r={kind,id:e.name,revision},k=key(r)+':'+revision;
    const old=out.get(k);out.set(k,{...r,storedAs:old?'both':candidate?'candidate':'history'});
    check(out.size<=10000,'KNOWLEDGE_INDEX_LIMIT');
   }
  }
 }
 return [...out.values()];
}
function summary(root,system,r,c){
 const {asset:a,ref}=exact(root,system,r.kind,r.id,r.revision);
 const active=c?.active.some(x=>same(x,r))??false;
 const proof=r.kind==='business'&&active?c.verifiedBusinesses.find(x=>x.businessId===r.id):undefined;
 const d=a.data;
 // Deliberately omit locators, values, free-text observations, raw reports and Markdown.
 return {...ref,source:active?'catalog-active':r.storedAs==='candidate'?'candidate':'history',
  readiness:proof?'PROOF_PRESENT_NOT_CHECKED':'NOT_ASSESSED',gapCount:a.verification.gaps.length,
  ...(r.kind==='business'?{fieldCount:d.fields.length,bindingGapCount:d.fields.reduce((n,f)=>n+f.verification.gaps.length,0),happyPathGapCount:d.happyPath.verification.gaps.length}:{}),
  ...(r.kind==='experience'?{subject:d.subject,outcome:d.outcome,mode:d.mode,recordStatus:a.verification.status,evidenceClass:d.evidenceClass??'UNCLASSIFIED',revoked:c?.revokedEvidence?.some(x=>x.id===r.id&&x.revision===r.revision&&x.contentHash===ref.contentHash)??false}:{}),
  ...(proof?{admissionDigest:proof.admissionDigest}:{}),executionAuthorized:false};
}
export function knowledgeIndex(root,system,{kind='all',offset=0,limit=50}={}){
 check(kind==='all'||Object.hasOwn(assetDirs,kind));
 check(Number.isSafeInteger(offset)&&offset>=0&&Number.isSafeInteger(limit)&&limit>=1&&limit<=100);
 const c=catalog(root,system);
 const rows=(kind==='all'?Object.keys(assetDirs):[kind]).flatMap(k=>enumerate(root,system,k)).sort(cmp);
 check(rows.length<=10000,'KNOWLEDGE_INDEX_LIMIT');
 const page=rows.slice(offset,offset+limit).map(r=>summary(root,system,r,c));
 return {status:'KNOWLEDGE_INDEX',systemId:system,generation:c?.generation??null,total:rows.length,offset,nextOffset:offset+page.length<rows.length?offset+page.length:null,assets:page,executionAuthorized:false};
}
export function knowledgeDetail(root,system,kind,id,revision,expectedHash){
 const {asset,ref}=exact(root,system,kind,id,revision,expectedHash);
 // Experience reads validate all referenced bytes and report hashes; do not return the raw report.
 if(kind==='experience')validateExperience(root,system,id,revision);
 return {status:'KNOWLEDGE_DETAIL',systemId:system,ref,asset,executionAuthorized:false};
}
export function discoverKnowledge(root,system,business,selection=[]){
 check(idOk(business));check(Array.isArray(selection)&&selection.length<=1000,'KNOWLEDGE_SELECTION_INVALID');
 for(const r of selection)validateStructure(r,'contentRef');
 check(new Set(selection.map(key)).size===selection.length,'KNOWLEDGE_CONFLICT');
 const c=catalog(root,system);
 const available=c?.active??[];
 const publicRefs=available.filter(r=>r.kind!=='business').sort(cmp);
 const drafts=enumerate(root,system,'business').filter(r=>r.id===business).sort(cmp).slice(-20).map(r=>summary(root,system,r,c));
 const chosen=selection.find(r=>r.kind==='business'&&r.id===business);
 const active=available.find(r=>r.kind==='business'&&r.id===business);
 const proofPresent=!!active&&c.verifiedBusinesses.some(p=>p.businessId===business);
 let closure=null,unresolved=[];
 if(chosen||active){
  try{
   closure=resolveKnowledge(root,system,business,{candidate:selection.length>0,selection});
   unresolved=closure.gaps;
  }catch(e){
   if(!['KNOWLEDGE_REFERENCE_MISSING','KNOWLEDGE_SLOT_INVALID','KNOWLEDGE_SEMANTIC_INVALID','KNOWLEDGE_LOCATOR_INVALID','KNOWLEDGE_ROW_ALIAS_UNBOUND','KNOWLEDGE_FINAL_READBACK_INVALID'].includes(e.code))throw e;
   unresolved=[{code:e.code}];
  }
 }else unresolved=[{kind:'business',id:business,code:'BUSINESS_KNOWLEDGE_MISSING'}];
 const assets=closure?.assets??[];
 const reused=assets.filter(r=>available.some(a=>same(a,r))&&hash(readBytes(revisionPath(root,system,r.kind,r.id,r.revision)))===r.contentHash);
 const updated=assets.filter(r=>!reused.some(a=>same(a,r))&&available.some(a=>key(a)===key(r)));
 const discovered=assets.filter(r=>!reused.some(a=>same(a,r))&&!updated.some(a=>same(a,r)));
 // Prior failure/unknown metadata is exposed through a separate paged experience query.
 // Candidate closure classification is a proposed reuse plan, not measured exploration usage.
 return {status:'KNOWLEDGE_DISCOVERY',systemId:system,businessId:business,generation:c?.generation??null,
  recommendedMode:proofPresent&&!selection.length?'CHECK_STABLE_ADMISSION':chosen?'CHECK_CANDIDATE':'EXPLORE_MISSING',
  activePublic:publicRefs.slice(0,50).map(r=>summary(root,system,r,c)),
  activePublicTotal:publicRefs.length,businessRevisions:drafts,
  closure:closure?{assets,gaps:closure.gaps,contentDigest:closure.contentDigest}:null,
  proposedUsage:{reused,discovered,updated,unresolved},experienceIndexCommand:['knowledge','index',system,'experience'],
  executionAuthorized:false};
}
