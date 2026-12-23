// V0.3.7-lite: 轻量知识生命周期。
// 三条路径共用同一套 V2 编译器、确定性执行器和最终回读校验：
//   首次探索：自主探索 → 生成知识 → 确定性验证 → 自动保存生效
//   日常执行：识别业务 → 加载知识 → 编译计划 → 确定性执行 → 结果验证
//   局部修正：执行失败 → 精确诊断 → 局部探索 → 最小修改 → 确定性验证 → 自动生效
// 不生成探索证据封存、观察指纹、候选 Manifest、双摘要、独立成功证明资产；
// 不要求人工确认摘要；程序内部模型调用为 0；不用 Agent 声明代替实际执行结果。
import {join} from 'node:path';
import {existsSync} from 'node:fs';
import {readBytes,parseJson,hash,readCatalog,readLite,updateLite,putLocalRecord,initSystem,idOk,revisionPath} from './business-workspace.mjs';
import {canonicalHash,resolveKnowledge} from './business-knowledge.mjs';
import {compileKnowledge} from './business-knowledge-compile.mjs';
import {checkPlaywrightSuccess} from './business-knowledge-execution.mjs';
import {runBusinessPlaywright} from './playwright-runtime.mjs';
import {normalizeInput} from './business-runtime-assets.mjs';
import {codeClass,knowledgeDiff} from './business-knowledge-repair.mjs';
import {discoverKnowledge} from './business-knowledge-discovery.mjs';
import {fail} from './business-knowledge-schema.mjs';
const need=(v,c='KNOWLEDGE_LITE_INVALID',detail)=>{if(!v)fail(c,detail)};
const eq=(a,b)=>canonicalHash(a)===canonicalHash(b);
const key=r=>r?r.kind+':'+r.id:'';
const bytes=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
const sorted=rs=>[...rs].sort((a,b)=>key(a)<key(b)?-1:key(a)>key(b)?1:a.revision-b.revision);
const isObject=v=>v&&typeof v==='object'&&!Array.isArray(v);
const refIndex=rs=>new Map(rs.map(r=>[key(r),r]));
// 候选知识未生效时只存在于 candidates/ 目录；已生效版本位于稳定目录。
function readAssetData(root,system,ref){
 need(ref,'KNOWLEDGE_REFERENCE_MISSING');
 const candidate=revisionPath(root,system,ref.kind,ref.id,ref.revision,true);
 const stable=revisionPath(root,system,ref.kind,ref.id,ref.revision,false);
 const p=existsSync(candidate)?candidate:existsSync(stable)?stable:null;
 need(p,'KNOWLEDGE_REFERENCE_MISSING');
 return parseJson(readBytes(p)).data;
}
function closureOf(root,system,business,{candidate=false,selection=[]}={}){
 const resolved=resolveKnowledge(root,system,business,{candidate,selection,includeRecords:true});
 const compiled=compileKnowledge(root,system,business,{candidate,selection});
 need(eq(resolved.assets,compiled.knowledgeSources),'KNOWLEDGE_SOURCE_CHANGED');
 return {resolved,compiled,refs:sorted(compiled.knowledgeSources)};
}
// 实际执行并校验：唯一的知识有效性判据。成功返回完整确定性报告。
async function verify(root,system,business,{selection,request,options={}}){
 need(isObject(request),'INPUT_INVALID');
 const {compiled,refs}=closureOf(root,system,business,{candidate:true,selection});
 // 底层执行器要求 confirmDigest 绑定编译计划；轻量路径由程序自行注入，
 // 不向用户暴露摘要确认，也不生成候选 Manifest。
 const raw=await runBusinessPlaywright(compiled,{...request,confirmDigest:compiled.digest},options);
 const supplied=Object.keys(normalizeInput(compiled,{...request,confirmDigest:compiled.digest}).data);
 const success=checkPlaywrightSuccess(compiled,raw,{allFields:true,supplied});
 // 终态看似成功但完整字段校验未通过时，落盘为可诊断的 STOPPED 报告，
 // 与 M4 一样不把不完整最终证据当成成功，也不要求已生效知识存在。
 const report={...raw,evidenceClass:'DETERMINISTIC_RUNTIME',environment:'test',lite:true,
  ...(!success&&raw.status==='FORM_READY'?{status:'STOPPED',originalStatus:raw.status,error:'KNOWLEDGE_FINAL_EVIDENCE_INCOMPLETE',
   failedStep:raw.failedStep??{code:'KNOWLEDGE_FINAL_EVIDENCE_INCOMPLETE',phase:raw.phase??'FINAL'}}:{})};
 const reportRef=raw.session;
 let stored;
 try{stored=putLocalRecord(root,system,'report',reportRef,bytes(report))}
 catch{return {status:'UNKNOWN',report,compiled,refs,verified:false,persistenceError:'KNOWLEDGE_REPORT_PERSISTENCE_FAILED'}}
 return {status:success?'FORM_READY':'STOPPED',report,compiled,refs,verified:success,reportRef,reportHash:stored.contentHash};
}
// 共享知识变化的影响范围：仅标记闭包实际引用旧 revision 的业务为待验证。
function markPending(root,system,lite,business,newRefs){
 const old=readCatalog(root,system);
 const next=refIndex(newRefs),upgrades=new Map();
 for(const r of newRefs){
  const prev=old.active.find(x=>key(x)===key(r));
  if(prev&&prev.revision!==r.revision&&prev.revision<r.revision)upgrades.set(key(r),r);
 }
 const out=structuredClone(lite);
 out.businesses??={};
 for(const [id,entry] of Object.entries(out.businesses)){
  if(id===business)continue;
  const hits=(entry.refs??[]).filter(r=>upgrades.has(key(r))&&r.revision<upgrades.get(key(r)).revision);
  if(!hits.length)continue;
  const pendingUpgrade={...(entry.pendingUpgrade??{})};
  for(const r of hits)pendingUpgrade[key(r)]=upgrades.get(key(r));
  out.businesses[id]={...entry,pending:true,pendingUpgrade};
 }
 return out;
}
// 验证成功后自动原子生效：只更新 active 指针与轻量闭包索引，不生成 proof/Manifest。
async function activate(root,system,business,{selection,request,options={}}){
 need(idOk(system)&&idOk(business),'INVALID_ASSET_ID');
 need(Array.isArray(selection)&&selection.length>0&&selection.length<=1000,'KNOWLEDGE_SELECTION_INVALID');
 initSystem(root,system);
 const {compiled,refs}=closureOf(root,system,business,{candidate:true,selection});
 const required=[...compiled.fields.values(),...(compiled.extraInputs?.values()??[])].filter(f=>f.mode!=='observe').map(f=>f.id);
 const supplied=Object.keys(isObject(request?.businessData)?request.businessData:{});
 for(const id of required)need(supplied.includes(id),'KNOWLEDGE_CANDIDATE_INPUT_INCOMPLETE',id);
 const v=await verify(root,system,business,{selection,request,options});
 if(!v.verified)return {status:v.status??'STOPPED',businessId:business,verified:false,admissionStatus:'FAILED',executed:false,report:v.report,reportRef:v.reportRef,reportHash:v.reportHash};
 const catalog=readCatalog(root,system);
 const nextLite=markPending(root,system,readLite(root,system),business,refs);
 const address=typeof request.address==='string'?hash(request.address):undefined;
 nextLite.businesses[business]={refs,planDigest:compiled.planDigest,pending:false,reportRef:v.reportRef,addressHash:address,cliVersion:null,verifiedAt:new Date().toISOString()};
 const {lite}=updateLite(root,system,{expectedGeneration:catalog.generation,lite:nextLite,refs});
 return {status:'KNOWLEDGE_ACTIVATED',businessId:business,verified:true,admissionStatus:'AUTO_ACTIVATED',executed:true,
  planDigest:compiled.planDigest,generation:lite.generation,refs,reportRef:v.reportRef,reportHash:v.reportHash,
  cliCalls:v.report?.metrics?.cliCalls??0,cliSubprocessCalls:v.report?.metrics?.cliSubprocessCalls??0,
  playwrightApiCalls:v.report?.metrics?.apiCalls??0,readbacks:v.report?.metrics?.readbacks??0,programElapsedMs:v.report?.programElapsedMs??0,
  pendingBusinesses:Object.entries(lite.businesses).filter(([id,e])=>id!==business&&e.pending).map(([id])=>id),modelCallsFromProgram:0};
}
export function liteStatus(root,system){
 const c=readCatalog(root,system),l=readLite(root,system);
 return {status:'KNOWLEDGE_LITE_STATUS',systemId:system,generation:c.generation,
  businesses:Object.entries(l.businesses).map(([id,e])=>({businessId:id,verified:true,pending:!!e.pending,refCount:e.refs?.length??0,reportRef:e.reportRef,verifiedAt:e.verifiedAt})),
  pendingBusinesses:Object.entries(l.businesses).filter(([,e])=>e.pending).map(([id])=>id),executionAuthorized:false};
}
export function liteDiscover(root,system,business,selection=[]){
 const d=discoverKnowledge(root,system,business,selection);
 const l=readLite(root,system),entry=l.businesses[business];
 return {status:'KNOWLEDGE_LITE_DISCOVERY',systemId:system,businessId:business,
  active:entry?{refs:entry.refs,planDigest:entry.planDigest,pending:!!entry.pending}:null,
  reusablePublic:d.activePublic,reused:d.proposedUsage.reused,unresolved:d.proposedUsage.unresolved,
  recommendedMode:entry?'EXECUTE_OR_REPAIR':d.recommendedMode==='CHECK_STABLE_ADMISSION'?'EXECUTE_OR_REPAIR':'EXPLORE_MISSING',
  modelCallsFromProgram:0,executionAuthorized:false};
}
// 日常执行：仅加载已验证闭包，编译并确定性执行；无证据、无确认、无模型调用。
// 业务执行结果与共享知识复验结果严格分离：
//   - 用户合法省略可选字段时，始终使用原有效知识执行业务，成功即 FORM_READY；
//     待验证的新知识继续保持 pending，不被部分执行误判为已验证或业务失败。
//   - 仅当本次输入覆盖待验证闭包全部非观察字段时，才用新闭包做完整复验；
//     复验成功清除 pending 并切换闭包，失败保留旧闭包与 pending。
export async function liteRun(root,system,business,request,options={}){
 need(idOk(system)&&idOk(business),'INVALID_ASSET_ID');
 const c=readCatalog(root,system),l=readLite(root,system),entry=l.businesses[business];
 need(entry&&Array.isArray(entry.refs),'KNOWLEDGE_LITE_NOT_ACTIVATED',business);
 const hasUpgrade=!!(entry.pending&&entry.pendingUpgrade);
 const upgradedRefs=hasUpgrade?entry.refs.map(r=>entry.pendingUpgrade[key(r)]??r):null;
 let revalidationEligible=false;
 if(hasUpgrade){
  try{
   const {compiled:next}=closureOf(root,system,business,{candidate:true,selection:upgradedRefs});
   const nextSupplied=Object.keys(normalizeInput(next,{...request,confirmDigest:next.digest}).data);
   const nextRequired=[...next.fields.values(),...(next.extraInputs?.values()??[])].filter(f=>f.mode!=='observe').map(f=>f.id);
   revalidationEligible=nextRequired.every(id=>nextSupplied.includes(id));
  }catch{revalidationEligible=false}
 }
 const autoRevalidated=revalidationEligible;
 const refs=autoRevalidated?upgradedRefs:entry.refs;
 const {compiled}=closureOf(root,system,business,{candidate:true,selection:refs});
 const raw=await runBusinessPlaywright(compiled,{...request,confirmDigest:compiled.digest},options);
 const supplied=Object.keys(normalizeInput(compiled,{...request,confirmDigest:compiled.digest}).data);
 // 日常执行按原始输入契约校验；共享知识复验因已覆盖全部非观察字段，使用完整校验。
 const success=checkPlaywrightSuccess(compiled,raw,{allFields:autoRevalidated,supplied});
 if(success&&autoRevalidated){
  const next=structuredClone(l);next.businesses[business]={...entry,refs,planDigest:compiled.planDigest,pending:false,reportRef:raw.session,verifiedAt:new Date().toISOString()};
  updateLite(root,system,{expectedGeneration:c.generation,lite:next,refs});
 }
 const report={...raw,evidenceClass:'DETERMINISTIC_RUNTIME',environment:'test',lite:true,
  autoRevalidated,autoRevalidationVerified:success&&autoRevalidated,
  revalidationStatus:hasUpgrade?(autoRevalidated?(success?'VERIFIED':'FAILED'):'PENDING_COMPLETE_INPUT'):'NOT_REQUIRED',
  ...(hasUpgrade&&!autoRevalidated?{revalidationDeferredReason:'OPTIONAL_FIELDS_OMITTED'}:{})};
 let stored;
 try{stored=putLocalRecord(root,system,'report',raw.session,bytes(report))}
 catch{return {...report,status:'UNKNOWN',persistenceError:'KNOWLEDGE_REPORT_PERSISTENCE_FAILED'}}
 return {...report,status:success?'FORM_READY':'STOPPED',admissionStatus:success?'STABLE_RUN_VERIFIED':'FAILED',reportRef:raw.session,reportHash:stored.contentHash,modelCallsFromProgram:0};
}
export function liteInspect(root,system,business){
 need(idOk(system)&&idOk(business),'INVALID_ASSET_ID');
 const l=readLite(root,system),entry=l.businesses[business];
 need(entry&&Array.isArray(entry.refs),'KNOWLEDGE_LITE_NOT_ACTIVATED',business);
 const {compiled}=closureOf(root,system,business,{candidate:true,selection:entry.refs});
 return {status:'KNOWLEDGE_LITE_READY',lite:true,systemId:system,businessId:business,
  digest:compiled.planDigest,planDigest:compiled.planDigest,pending:!!entry.pending,
  fields:[...compiled.fields.values()].map(f=>({id:f.id,mode:f.mode??'write',type:f.type,required:f.required,constraints:f.constraints,missingPolicy:f.missingPolicy})),
  extraInputs:[...(compiled.extraInputs?.values()??[])],
  stages:compiled.stages.map(s=>({id:s.id,source:compiled.stageSources[s.id],actions:s.actions.map(a=>({kind:a.kind,parameter:a.parameter})),reads:s.reads.map(r=>r.parameter),readbackMethods:s.reads.map(r=>({field:r.parameter,method:r.method}))})),
  logoutAvailable:!!compiled.logout,submissionAuthorized:false,modelCallsFromProgram:0};
}
// 精确诊断：直接读取失败报告与轻量闭包，不依赖 M4 的 experience 证明资产。
export function liteDiagnose(root,system,reportRef){
 need(idOk(reportRef),'INVALID_ARGUMENTS');
 const raw=readBytes(join(root,'reports',reportRef+'.json')),r=parseJson(raw);
 need(r.systemId===system&&r.knowledgeVersion===2&&r.status==='STOPPED'&&r.failedStep?.code,'KNOWLEDGE_FAILURE_REPORT_REQUIRED');
 const l=readLite(root,system),entry=l.businesses[r.businessId];
 // 报告里的 knowledgeSources 是本次实际执行的知识闭包：首次探索候选失败时
 // lite.json 尚无该业务，候选修订也可能尚未生效；诊断必须基于这批真实执行的引用。
 const executedRefs=Array.isArray(r.knowledgeSources)&&r.knowledgeSources.length?r.knowledgeSources:entry?.refs;
 need(Array.isArray(executedRefs)&&executedRefs.length,'KNOWLEDGE_LITE_NOT_ACTIVATED',r.businessId);
 const refs=refIndex(executedRefs);
 const source=r.stageSources?.[r.failedStep.phase];
 const business=refs.get(key({kind:'business',id:r.businessId}));
 const b=readAssetData(root,system,business);
 const fieldId=b.fields.find(f=>f.id===r.failedStep.step||f.id===source?.field)?.id;
 const field=b.fields.find(f=>f.id===fieldId);
 const asset=refs.get(key(source?.asset))??(r.failedStep.phase==='LOGIN'?refs.get(key(b.auth)):business);
 const component=field?.component?refs.get(key(field.component)):undefined;
 const classification=codeClass(r.failedStep.code);
 const knowledgeRelated=['LOCATOR_OR_ROW_KNOWLEDGE','COMPONENT_OR_BINDING_KNOWLEDGE','BINDING_OR_BUSINESS_RULE'].includes(classification);
 return {status:'FAILURE_DIAGNOSED',lite:true,systemId:system,businessId:r.businessId,reportRef,reportHash:hash(raw),
  knowledgeSource:Array.isArray(r.knowledgeSources)&&r.knowledgeSources.length?'EXECUTED_CLOSURE':'ACTIVE_CLOSURE',
  classification,failedStep:r.failedStep,source,asset,fieldId,component,fieldScope:field?.fieldScope,
  directDependencies:field?.dependsOn??[],relatedPage:refs.get(key(field?.page??b.preparePage)),
  completedStages:r.completedStages??[],session:r.session,cleanup:r.cleanup,
  nextAction:knowledgeRelated?'LOCAL_EXPLORATION_REQUIRED':classification==='USER_INPUT_OR_CONFIRMATION'?'CORRECT_INPUT':classification==='ENVIRONMENT_OR_CLI'?'CHECK_ENVIRONMENT':'DIAGNOSE_BEFORE_KNOWLEDGE_CHANGE',
  suggestedCandidateTarget:knowledgeRelated?(field?business:asset):null,
  sharedComponentRequiresImpact:!!component,knowledgeMutationAuthorized:false,executionAuthorized:false};
}
export function liteImpact(root,system,refs){
 const l=readLite(root,system),changed=refIndex(refs),impacted=[];
 for(const [id,e] of Object.entries(l.businesses)){
  const hits=(e.refs??[]).filter(r=>changed.has(key(r))&&changed.get(key(r)).revision!==r.revision);
  if(hits.length)impacted.push({businessId:id,changed:hits,pending:!!e.pending});
 }
 return {status:'KNOWLEDGE_LITE_IMPACT',systemId:system,generation:readCatalog(root,system).generation,impacted,executionAuthorized:false};
}
export {activate as liteActivate,knowledgeDiff as liteDiff};
