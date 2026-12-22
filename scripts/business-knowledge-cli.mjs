// V2 local knowledge management CLI; runtime admission requires explicit verification.
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {existsSync,readdirSync} from 'node:fs';
import {initWorkspace,requireWorkspace,workspacePath,workspaceStatus,migrateLegacy,migrateNotes,backupWorkspace,restoreWorkspace,putCandidate,readBytes,readJson,readCatalog,readHistoricalCatalog,initSystem,activeWorkspace,idOk,assetDirs,revisionPath,hash,safePath} from './business-workspace.mjs';
import {compileKnowledge} from './business-knowledge-compile.mjs';
import {resolveKnowledge,importDraftExample,validateExperience} from './business-knowledge.mjs';
import {diagnoseFailure,knowledgeDiff} from './business-knowledge-repair.mjs';
import {knowledgeImpact,promote,revokeEvidence,inspectStable} from './business-knowledge-stability.mjs';
import {inspectCandidate,storeExplorationReport,sealExplorationReport} from './business-knowledge-admission.mjs';
import {knowledgeIndex,knowledgeDetail,discoverKnowledge} from './business-knowledge-discovery.mjs';
import {fail,schema,validateStructure} from './business-knowledge-schema.mjs';
const base=fileURLToPath(new URL('../',import.meta.url));
export function knowledgeList(root){
 const out=[];for(const systemId of workspaceStatus(root).systems){const c=readCatalog(root,systemId);for(const r of c.active.filter(x=>x.kind==='business'))out.push({systemId,businessId:r.id,revision:r.revision,schemaVersion:2,source:'stable',readiness:c.verifiedBusinesses.some(p=>p.businessId===r.id)?'PROOF_PRESENT_NOT_CHECKED':'NOT_ASSESSED',executionAuthorized:false});const p=path.join(root,'systems',systemId,'candidates','businesses');if(existsSync(p))for(const id of readdirSync(safePath(p),{withFileTypes:true}).filter(x=>x.isDirectory()&&idOk(x.name)).map(x=>x.name))for(const f of readdirSync(safePath(path.join(p,id))).filter(x=>/^r[1-9]\d*\.json$/.test(x))){const revision=Number(f.slice(1,-5));if(c.active.some(x=>x.kind==='business'&&x.id===id&&x.revision===revision))continue;const bytes=readBytes(revisionPath(root,systemId,'business',id,revision,true));out.push({systemId,businessId:id,revision,contentHash:hash(bytes),schemaVersion:2,source:'candidate',readiness:'NOT_ASSESSED',executionAuthorized:false})}}
 return out
}
export function manage(args,installation=base,env=process.env){
 const [area,op,...a]=args,root=workspacePath(env);
 if(area==='workspace'){
  if(op==='init'&&!a.length)return workspaceStatus(initWorkspace(root,installation));
  if(op==='status'&&!a.length){activeWorkspace(installation,env);return workspaceStatus(root)}
  if(op==='restore'&&a.length===1)return restoreWorkspace(a[0],root,installation);
  requireWorkspace(root);activeWorkspace(installation,env);
  if(op==='migrate'){const dryRun=a.includes('--dry-run'),sources=a.filter(x=>x!=='--dry-run');if(sources.length>1||a.length!==sources.length+(dryRun?1:0))fail('INVALID_ARGUMENTS');return migrateLegacy(root,sources[0]??path.join(installation,'business-assets','local'),{dryRun})}
  if(op==='migrate-notes'&&a.length===2)return migrateNotes(root,a[0],a[1]);
  if(op==='backup'&&a.length===1)return backupWorkspace(root,a[0]);
 }
 if(area==='knowledge'){
  requireWorkspace(root);activeWorkspace(installation,env);
  if(op==='init-system'&&a.length===1)return initSystem(root,a[0]);
  if(op==='catalog'&&a.length===1)return readCatalog(root,a[0]);
  if(op==='catalog-history'&&a.length===2)return readHistoricalCatalog(root,a[0],Number(a[1]));
  if(op==='index'&&a.length>=1&&a.length<=4)return knowledgeIndex(root,a[0],{kind:a[1]??'all',offset:Number(a[2]??0),limit:Number(a[3]??50)});
  if(op==='show'&&(a.length===4||a.length===5))return knowledgeDetail(root,a[0],a[1],a[2],Number(a[3]),a[4]);
  if(op==='discover'&&(a.length===2||a.length===3))return discoverKnowledge(root,a[0],a[1],a[2]?readJson(a[2]):[]);
  if(op==='record-exploration'&&a.length===3)return storeExplorationReport(root,a[0],a[1],readBytes(a[2]));
  if(op==='seal-exploration'&&a.length===2)return sealExplorationReport(root,a[0],a[1]);
  if(op==='inspect-candidate'&&a.length===3)return inspectCandidate(root,a[0],a[1],readJson(a[2])).inspection;
  if(op==='impact'&&a.length===2)return knowledgeImpact(root,a[0],readJson(a[1]));
  if(op==='diagnose'&&a.length===2)return diagnoseFailure(root,a[0],a[1]);
  if(op==='diff'&&a.length===5)return knowledgeDiff(root,a[0],a[1],a[2],Number(a[3]),Number(a[4]));
  if(op==='inspect-stable'&&a.length===2)return inspectStable(root,a[0],a[1]).inspection;
  if(op==='promote'&&a.length===2){if(!existsSync(a[1]))fail('INVALID_ARGUMENTS');return promote(root,a[0],readJson(a[1]))}
  if(op==='rollback'&&a.length===2){if(!existsSync(a[1]))fail('INVALID_ARGUMENTS');return promote(root,a[0],readJson(a[1]),{rollback:true})}
  if(op==='revoke-evidence'&&a.length===2)return revokeEvidence(root,a[0],readJson(a[1]));

  if(op==='list'&&!a.length)return {status:'KNOWLEDGE_LIST',assets:knowledgeList(root)};
  if(op==='put'&&a.length===2)return putCandidate(root,a[0],readBytes(a[1]));
  if(op==='validate-experience'&&a.length===3)return validateExperience(root,a[0],a[1],Number(a[2]));
  if(op==='validate-asset'&&a.length===4)return resolveKnowledge(root,a[0],a[2],{entryKind:a[1],candidate:true,selection:readJson(a[3])});
  if(op==='compile'&&(a.length===2||a.length===3)){
   const c=compileKnowledge(root,a[0],a[1],a[2]?{candidate:true,selection:readJson(a[2])}:{});
   return {status:'KNOWLEDGE_COMPILED',planDigest:c.planDigest,compilerVersion:c.compilerVersion,knowledgeSources:c.knowledgeSources,gaps:c.gaps,stages:c.stages.map(s=>({id:s.id,page:s.page.id,destination:s.dest.id,actions:s.actions.map(a=>({kind:a.kind,parameter:a.parameter})),reads:s.reads.map(r=>r.parameter),source:c.stageSources[s.id],readbackMethods:s.reads.map(r=>({field:r.parameter,method:r.method}))})),readiness:'NOT_ASSESSED',executionAuthorized:false,cliCalls:0,modelCallsFromProgram:0};
  }
  if(op==='validate'&&a.length===3){const input=readJson(a[2]);return resolveKnowledge(root,a[0],a[1],{candidate:true,selection:input})}
  if(op==='validate'&&a.length===2)return resolveKnowledge(root,a[0],a[1]);
  if(op==='schema'&&a.length===1){
   const [name]=a;
   if(!Object.hasOwn(schema.$defs,name))fail('KNOWLEDGE_SCHEMA_DEFINITION_UNKNOWN');
   return {status:'KNOWLEDGE_SCHEMA',name,definition:schema.$defs[name],executionAuthorized:false};
  }
  if(op==='template'&&a.length===1){const example=readJson(path.join(installation,'docs','design-v036','workspace-example.json'));const asset=example.assets.find(x=>x.kind===a[0]);if(!asset)fail('INVALID_ASSET_ID');return {status:'DRAFT_TEMPLATE',asset,executionAuthorized:false}}
  if(op==='example'&&!a.length){const example=readJson(path.join(installation,'docs','design-v036','workspace-example.json'));return {status:'EXAMPLE_CANDIDATES_STORED',selection:importDraftExample(root,example),executionAuthorized:false}}
  if(['promote','rollback','run'].includes(op))fail('KNOWLEDGE_EXECUTION_NOT_IMPLEMENTED');
 }
 fail('INVALID_ARGUMENTS')
}
