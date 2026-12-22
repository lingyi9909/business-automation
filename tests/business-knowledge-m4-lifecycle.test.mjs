// Protocol-level fixtures only. These simulated records exercise the production
// validators in a temporary workspace. They are NOT autonomous exploration,
// browser evidence, or M4 acceptance results; no records leave this workspace.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtempSync,realpathSync,rmSync,appendFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {initWorkspace,putCandidate,putLocalRecord,readBytes,readCatalog,hash,parseJson,revisionPath} from '../scripts/business-workspace.mjs';
import {canonicalHash,resolveKnowledge} from '../scripts/business-knowledge.mjs';
import {compileKnowledge} from '../scripts/business-knowledge-compile.mjs';
import {example,createKnowledge} from '../fixtures/v033/m3-knowledge.mjs';
import {requiredCoverage,storeExplorationReport as storeReport,sealExplorationReport as sealReport,inspectCandidate as formalInspectCandidate,loadCandidate as formalLoadCandidate} from '../scripts/business-knowledge-admission.mjs';
import {checkDeterministicSuccess,verifyCandidateProof as formalVerifyCandidateProof,runCandidate} from '../scripts/business-knowledge-execution.mjs';
import {inspectStable as formalInspectStable,promote as formalPromote,knowledgeImpact,revokeEvidence,executeStable} from '../scripts/business-knowledge-stability.mjs';
const sys='m3-demo',A='register-a',B='register-b';
const bytes=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
const code=c=>({code:c});
const key=r=>r.kind+':'+r.id;
// Explicit in-process test domain. No formal CLI or browser entry selects it.
const protocol={protocolOnly:true};
const storeExplorationReport=(...args)=>storeReport(...args,protocol);
const sealExplorationReport=(...args)=>sealReport(...args,protocol);
const inspectCandidate=(...args)=>formalInspectCandidate(...args,protocol);
const loadCandidate=(...args)=>formalLoadCandidate(...args,protocol);
const verifyCandidateProof=(...args)=>formalVerifyCandidateProof(...args,protocol);
const inspectStable=(...args)=>formalInspectStable(...args,protocol);
const promote=(root,system,spec,options={})=>formalPromote(root,system,spec,{...options,...protocol});

function fixture(t){
 const w=realpathSync(mkdtempSync(join(tmpdir(),'ba-m4-protocol-')));t.after(()=>rmSync(w,{recursive:true,force:true}));initWorkspace(w);
 const ex=structuredClone(example);
 for(const a of ex.assets){a.verification.gaps=[];if(a.kind==='business'){for(const f of a.data.fields)f.verification.gaps=[];a.data.happyPath.verification.gaps=[]}}
 return {w,selection:createKnowledge(w,ex),ex};
}
function simulatedExploration(f,biz,id,selection=f.selection,mutate=()=>{}){
 const c=compileKnowledge(f.w,sys,biz,{candidate:true,selection});
 const resolved=resolveKnowledge(f.w,sys,biz,{candidate:true,selection,includeRecords:true});
 const coverage=requiredCoverage(resolved.records,c.knowledgeSources,biz);
 const last=c.stages.at(-1),methods=new Map(last.reads.map(x=>[x.parameter,x.method])),finalStage=c.stageSources[last.id].stage;
 const stamp=hash(id).slice(0,8),day=String(1+Number.parseInt(stamp.slice(0,2),16)%27).padStart(2,'0');
 const r={systemId:sys,businessId:biz,environment:'test',executionMode:'EXPLORATION',
  status:'FORM_READY',submissionAuthorized:false,cliVersion:'0.45.0',componentVersion:'ant-5',
  addressHash:hash('unit-test-address'),provenance:'PROTOCOL_FIXTURE',evidenceClass:'PROTOCOL_FIXTURE',cliCalls:1,modelCalls:'UNKNOWN',elapsedMs:'UNKNOWN',
  observedAt:`2026-12-${day}T00:00:00Z`,planDigest:c.planDigest,knowledgeSources:c.knowledgeSources,coverage,
  fieldResults:coverage.flatMap(x=>x.parts.filter(p=>p.kind==='binding').map(p=>({id:p.id,result:'VERIFIED',method:methods.get(p.id),stage:finalStage,cliCall:1,actualHash:hash(p.id),expectedHash:hash(p.id)}))),
  stageResults:coverage.flatMap(x=>x.parts.filter(p=>p.kind==='stage').map(p=>({id:p.id,result:'VERIFIED',observation:`simulated unit-test record ${id}`,firstCliCall:1,lastCliCall:1}))),
  login:'VERIFIED',originalRowsUnchanged:true,listUnchanged:true,usage:{reused:[],discovered:c.knowledgeSources,updated:[],unresolved:[]}};
 mutate(r);
 storeExplorationReport(f.w,sys,id,bytes(r));
 return {c,r,evidence:sealExplorationReport(f.w,sys,id).evidence};
}
function admitted(f,biz,id,selection=f.selection){
 const e=simulatedExploration(f,biz,id,selection);
 return inspectCandidate(f.w,sys,biz,{selection,evidence:e.evidence});
}
function simulatedProof(f,a,id,mutate=()=>{}){
 const {compiled:c,manifest:m,environment:e}=a;
 id='ba-run-'+randomUUID();const last=c.stages.at(-1),rows=c.stages.filter(s=>s.rowWait).map(s=>s.rowWait);
 const r={evidenceClass:'PROTOCOL_FIXTURE',taskId:randomUUID(),session:id,knowledgeVersion:2,phase:'FORM_READY',cleanup:'SESSION_RETAINED_FOR_INSPECTION',stageSources:c.stageSources,deterministicCliCalls:1,systemId:sys,businessId:m.businessId,status:'FORM_READY',finalBusinessStatus:'FORM_READY',deterministicStatus:'FORM_READY',
  executionMode:'DETERMINISTIC',login:'VERIFIED',modelCallsFromProgram:0,agentCliCalls:0,agentStatus:'NOT_RUN',submissionAuthorized:false,failedStep:null,metrics:{cliCalls:1,readbacks:last.reads.length,phases:[{kind:'final',stage:'FINAL',readbacks:last.reads.length}],originalRowsVerified:rows.length,rowAdds:rows.map(alias=>({alias,attempts:1,resolved:true,beforeCount:2,afterCount:3}))},
  completedStages:c.stages.map(s=>s.id),notExecuted:[],fields:last.reads.map(x=>({parameter:x.parameter,stage:last.id,method:x.method,final:true,result:'VERIFIED',...(x.observe?{observe:true}:{}),...(x.rowRef?{rowRef:x.rowRef}:{})})),writes:[],
  environment:'test',candidate:true,planDigest:m.planDigest,configDigest:m.planDigest,admissionDigest:m.admissionDigest,addressHash:e.addressHash,componentVersion:e.componentVersion,verifiedCliVersion:e.cliVersion,
  catalogGeneration:readCatalog(f.w,sys).generation,knowledgeSources:m.assets,providedFields:[...c.fields.values(),...(c.extraInputs?.values()??[])].filter(x=>x.mode!=='observe').map(x=>x.id)};
 mutate(r);
 const stored=putLocalRecord(f.w,sys,'report',id,bytes(r));
 const resolved=resolveKnowledge(f.w,sys,m.businessId,{candidate:true,selection:m.assets,includeRecords:true});
 const d={evidenceClass:'PROTOCOL_FIXTURE',subject:m.assets.find(x=>x.kind==='business'),outcome:'SUCCESS',mode:'DETERMINISTIC',environment:'test',observations:['simulated protocol test only'],observedAt:'2026-12-17T00:00:00Z',cliVersion:e.cliVersion,componentVersion:e.componentVersion,reportRef:id,reportHash:stored.contentHash,coverage:requiredCoverage(resolved.records,m.assets,m.businessId),planDigest:m.planDigest,admissionDigest:m.admissionDigest};
 const s=putCandidate(f.w,sys,bytes({schemaVersion:2,kind:'experience',systemId:sys,id,revision:1,verification:{status:'VERIFIED',gaps:[]},data:d}));
 return {businessId:m.businessId,admissionDigest:m.admissionDigest,proof:{kind:'experience',id,revision:1,contentHash:s.contentHash}};
}
function revised(f,ref){
 const a=structuredClone(f.ex.assets.find(x=>key(x)===key(ref)));a.revision++;
 const p=putCandidate(f.w,sys,bytes(a));return {kind:a.kind,id:a.id,revision:a.revision,contentHash:p.contentHash}
}
test('M4 protocol: seal exact records, manifest repeatability and tamper detection',t=>{
 const f=fixture(t),e=simulatedExploration(f,A,'unit-explore-a');
 const x=inspectCandidate(f.w,sys,A,{selection:f.selection,evidence:e.evidence});
 assert.equal(x.inspection.status,'PROTOCOL_READY');assert.notEqual(x.manifest.planDigest,x.manifest.admissionDigest);
 const y=inspectCandidate(f.w,sys,A,{selection:[...f.selection].reverse(),evidence:[...e.evidence].reverse()});
 assert.deepEqual(x.manifest,y.manifest);assert.deepEqual(loadCandidate(f.w,sys,A,x.manifest.admissionDigest).manifest,x.manifest);
 assert.equal(readCatalog(f.w,sys).active.length,0);
 appendFileSync(join(f.w,'reports','unit-explore-a.json'),' ');
 assert.throws(()=>loadCandidate(f.w,sys,A,x.manifest.admissionDigest),code('KNOWLEDGE_HASH_MISMATCH'));
});
test('M4 protocol: business B may reuse exact public evidence, not A bindings',t=>{
 const f=fixture(t),a=simulatedExploration(f,A,'unit-a'),b=simulatedExploration(f,B,'unit-b');
 const publicA=a.evidence.filter(ref=>{
  const d=JSON.parse(readBytes(revisionPath(f.w,sys,'experience',ref.id,ref.revision))).data;
  return d.subject.kind!=='business'&&b.c.knowledgeSources.some(x=>key(x)===key(d.subject)&&x.contentHash===d.subject.contentHash);
 });
 assert.ok(publicA.length);
 const publicKeys=new Set(publicA.map(ref=>key(JSON.parse(readBytes(revisionPath(f.w,sys,'experience',ref.id,ref.revision))).data.subject)));
 const bOnly=b.evidence.filter(ref=>!publicKeys.has(key(JSON.parse(readBytes(revisionPath(f.w,sys,'experience',ref.id,ref.revision))).data.subject)));
 const r=inspectCandidate(f.w,sys,B,{selection:f.selection,evidence:[...publicA,...bOnly]});
 assert.equal(r.inspection.status,'PROTOCOL_READY');
 const businessA=a.evidence.find(ref=>JSON.parse(readBytes(revisionPath(f.w,sys,'experience',ref.id,ref.revision))).data.subject.kind==='business');
 assert.throws(()=>inspectCandidate(f.w,sys,B,{selection:f.selection,evidence:[businessA]}),code('KNOWLEDGE_EVIDENCE_INVALID'));
 const partial=inspectCandidate(f.w,sys,B,{selection:f.selection,evidence:publicA});assert.equal(partial.inspection.status,'STRUCTURE_VALID');
});
test('M4 protocol: candidate proof, promotion, independent binding update, shared impact and rollback',t=>{
 const f=fixture(t),a=admitted(f,A,'unit-a'),b=admitted(f,B,'unit-b');
 const pa=simulatedProof(f,a,'unit-proof-a'),pb=simulatedProof(f,b,'unit-proof-b');
 assert.equal(verifyCandidateProof(f.w,sys,A,pa).report.status,'FORM_READY');
 const first=promote(f.w,sys,{generation:1,proofs:[pa,pb]});assert.equal(first.generation,2);
 assert.equal(inspectStable(f.w,sys,A).inspection.readiness,'PROTOCOL_ONLY');assert.equal(inspectStable(f.w,sys,B).inspection.readiness,'PROTOCOL_ONLY');
 const independent=revised(f,a.manifest.assets.find(x=>x.kind==='business'));
 assert.deepEqual(knowledgeImpact(f.w,sys,[independent]).impacted.map(x=>x.businessId),[A]);
 const common=a.manifest.assets.find(x=>x.kind==='component'&&b.manifest.assets.some(y=>key(x)===key(y)));
 const changed=revised(f,common),selection=f.selection.map(x=>key(x)===key(changed)?changed:x);
 assert.deepEqual(new Set(knowledgeImpact(f.w,sys,[changed]).impacted.map(x=>x.businessId)),new Set([A,B]));
 const a2=admitted(f,A,'unit-a2',selection),b2=admitted(f,B,'unit-b2',selection);
 const pa2=simulatedProof(f,a2,'unit-proof-a2'),pb2=simulatedProof(f,b2,'unit-proof-b2');
 const old=readBytes(join(f.w,'systems',sys,'catalog.json'));
 assert.throws(()=>promote(f.w,sys,{generation:2,proofs:[pa2]}),code('KNOWLEDGE_IMPACT_VERIFICATION_REQUIRED'));
 assert.ok(old.equals(readBytes(join(f.w,'systems',sys,'catalog.json'))));
 assert.equal(promote(f.w,sys,{generation:2,proofs:[pa2,pb2]}).generation,3);
 assert.equal(inspectStable(f.w,sys,A).manifest.admissionDigest,a2.manifest.admissionDigest);
 assert.throws(()=>promote(f.w,sys,{generation:3,previousGeneration:2,proofs:[pa,pb]},{rollback:true}),code('KNOWLEDGE_ROLLBACK_REVALIDATION_REQUIRED'));
 const freshA=simulatedProof(f,a,'unit-rollback-a'),freshB=simulatedProof(f,b,'unit-rollback-b');
 assert.equal(promote(f.w,sys,{generation:3,previousGeneration:2,proofs:[freshA,freshB]},{rollback:true}).generation,4);
 assert.equal(inspectStable(f.w,sys,A).manifest.admissionDigest,a.manifest.admissionDigest);
 revokeEvidence(f.w,sys,{generation:4,evidence:freshA.proof});
 assert.throws(()=>inspectStable(f.w,sys,A),code('KNOWLEDGE_EVIDENCE_REVOKED'));
 assert.equal(inspectStable(f.w,sys,B).inspection.readiness,'PROTOCOL_ONLY');
});
test('M4 protocol: incomplete final proof and non-agent exploration are rejected',t=>{
 const f=fixture(t),a=admitted(f,A,'unit-a');
 const p=simulatedProof(f,a,'unit-bad-proof',r=>{r.fields.pop()});
 assert.throws(()=>verifyCandidateProof(f.w,sys,A,p),code('KNOWLEDGE_PROOF_INVALID'));
 assert.throws(()=>simulatedExploration(f,A,'unit-fixed-driver',f.selection,r=>{r.provenance='NATIVE_TEST_DRIVER';r.evidenceClass='NATIVE_TEST_DRIVER'}),code('KNOWLEDGE_EXPLORATION_PROVENANCE_INVALID'));
});
test('M4 protocol: unresolved happy path or mismatched evidence digest cannot admit',t=>{
 const f=fixture(t);
 assert.throws(()=>simulatedExploration(f,A,'unit-unresolved',f.selection,r=>{r.usage.unresolved=['missing business observation']}),code('KNOWLEDGE_EVIDENCE_INCOMPLETE'));
 const y=simulatedExploration(f,A,'unit-digest'),ref=y.evidence[0];
 const original=JSON.parse(readBytes(revisionPath(f.w,sys,'experience',ref.id,ref.revision)));
 original.id='unit-invalid-digest';original.data.planDigest='0'.repeat(64);
 const saved=putCandidate(f.w,sys,bytes(original));
 assert.throws(()=>inspectCandidate(f.w,sys,A,{selection:f.selection,evidence:[{kind:'experience',id:original.id,revision:1,contentHash:saved.contentHash}]}),code('KNOWLEDGE_EVIDENCE_INVALID'));
});

test('R68 protocol-only records cannot enter formal candidate, stable or promotion routes',async t=>{
 const f=fixture(t),e=simulatedExploration(f,A,'unit-isolation');
 assert.throws(()=>storeReport(f.w,sys,'formal-import',bytes(e.r)),code('KNOWLEDGE_EXPLORATION_PROVENANCE_INVALID'));
 assert.throws(()=>sealReport(f.w,sys,'unit-isolation'),code('KNOWLEDGE_EXPLORATION_PROVENANCE_INVALID'));
 assert.throws(()=>formalInspectCandidate(f.w,sys,A,{selection:f.selection,evidence:e.evidence}),code('KNOWLEDGE_EXPLORATION_PROVENANCE_INVALID'));
 const a=inspectCandidate(f.w,sys,A,{selection:f.selection,evidence:e.evidence}),p=simulatedProof(f,a,'unit-proof');
 assert.throws(()=>formalLoadCandidate(f.w,sys,A,a.manifest.admissionDigest),code('KNOWLEDGE_EXPLORATION_PROVENANCE_INVALID'));
 assert.throws(()=>formalPromote(f.w,sys,{generation:1,proofs:[p]}),code('KNOWLEDGE_EXPLORATION_PROVENANCE_INVALID'));
 await assert.rejects(runCandidate(f.w,sys,A,{confirmDigest:a.manifest.admissionDigest}),code('KNOWLEDGE_EXPLORATION_PROVENANCE_INVALID'));
 assert.equal(promote(f.w,sys,{generation:1,proofs:[p]}).status,'PROTOCOL_PROMOTED');
 assert.throws(()=>formalInspectStable(f.w,sys,A),code('KNOWLEDGE_EXPLORATION_PROVENANCE_INVALID'));
 await assert.rejects(executeStable(f.w,sys,A,{confirmDigest:a.manifest.admissionDigest}),code('KNOWLEDGE_EXPLORATION_PROVENANCE_INVALID'));
});
test('R68 method, final-stage and readback ordinal must match compiled field',t=>{
 const f=fixture(t);
 for(const [id,mutation] of [
  ['unit-wrong-method',r=>{r.fieldResults.find(x=>x.id==='enabled').method='value'}],
  ['unit-wrong-stage',r=>{r.fieldResults[0].stage='other-stage'}],
  ['unit-wrong-ordinal',r=>{r.cliCalls=2;r.fieldResults[0].cliCall=2}]
 ]){
  assert.throws(()=>simulatedExploration(f,A,id,f.selection,mutation),code('KNOWLEDGE_EVIDENCE_READBACK_MISMATCH'));
 }
 const a=admitted(f,A,'unit-method-proof');
 const bad=simulatedProof(f,a,'unit-bad-method',r=>{r.fields.find(x=>x.parameter==='enabled').method='value'});
 assert.throws(()=>verifyCandidateProof(f.w,sys,A,bad),code('KNOWLEDGE_PROOF_INVALID'));
 const missingRows=simulatedProof(f,a,'unit-missing-rows',r=>{delete r.metrics.originalRowsVerified});
 assert.throws(()=>verifyCandidateProof(f.w,sys,A,missingRows),code('KNOWLEDGE_PROOF_INVALID'));
});
test('R69 unchanged knowledge reuses exact historical evidence and admits repeatably',t=>{
 const f=fixture(t),a=admitted(f,A,'unit-r69-history');
 const again=inspectCandidate(f.w,sys,A,{selection:f.selection,evidence:a.manifest.explorationEvidence});
 assert.equal(again.inspection.status,'PROTOCOL_READY');
 assert.equal(again.manifest.admissionDigest,a.manifest.admissionDigest);
 assert.equal(again.manifest.explorationEvidence.length,a.manifest.explorationEvidence.length);
});
test('R69 rewriting only digest, sources and coverage cannot associate old observations with a revised recipe',t=>{
 const f=fixture(t),base=simulatedExploration(f,A,'unit-r69-original');
 const common=f.selection.find(x=>x.kind==='component'&&x.id==='exact');
 const changed=revised(f,common),selection=f.selection.map(x=>key(x)===key(changed)?changed:x);
 const c=compileKnowledge(f.w,sys,A,{candidate:true,selection});
 const resolved=resolveKnowledge(f.w,sys,A,{candidate:true,selection,includeRecords:true});
 const reassociated={...base.r,planDigest:c.planDigest,knowledgeSources:c.knowledgeSources,coverage:requiredCoverage(resolved.records,c.knowledgeSources,A),usage:{reused:[],discovered:c.knowledgeSources,updated:[],unresolved:[]}};
 storeExplorationReport(f.w,sys,'unit-r69-reassociated',bytes(reassociated));
 assert.throws(()=>sealExplorationReport(f.w,sys,'unit-r69-reassociated'),code('KNOWLEDGE_EVIDENCE_REASSOCIATED'));
});
test('R69 fresh local observation for a revised shared recipe admits candidate proof',t=>{
 const f=fixture(t),base=admitted(f,A,'unit-r69-a-base'),b=admitted(f,B,'unit-r69-b-base');
 assert.equal(promote(f.w,sys,{generation:1,proofs:[simulatedProof(f,base,'unit-r69-promote-a'),simulatedProof(f,b,'unit-r69-promote-b')]}).generation,2);
 const common=f.selection.find(x=>x.kind==='component'&&x.id==='exact');
 const changed=revised(f,common),selection=f.selection.map(x=>key(x)===key(changed)?changed:x);
 assert.deepEqual(new Set(knowledgeImpact(f.w,sys,[changed]).impacted.map(x=>x.businessId)),new Set([A,B]));
 const freshA=simulatedExploration(f,A,'unit-r69-a-fresh',selection);
 const freshB=simulatedExploration(f,B,'unit-r69-b-fresh',selection);
 const a2=inspectCandidate(f.w,sys,A,{selection,evidence:freshA.evidence});
 const b2=inspectCandidate(f.w,sys,B,{selection,evidence:freshB.evidence});
 assert.equal(a2.inspection.status,'PROTOCOL_READY');assert.equal(b2.inspection.status,'PROTOCOL_READY');
 assert.equal(verifyCandidateProof(f.w,sys,A,simulatedProof(f,a2,'unit-r69-proof-a')).report.status,'FORM_READY');
 assert.equal(verifyCandidateProof(f.w,sys,B,simulatedProof(f,b2,'unit-r69-proof-b')).report.status,'FORM_READY');
 for(const e of [...freshA.evidence,...freshB.evidence].filter(r=>r.id.startsWith('ev-'))){
  const d=parseJson(readBytes(revisionPath(f.w,sys,'experience',e.id,e.revision))).data;
  const report=parseJson(readBytes(join(f.w,'reports',d.reportRef+'.json')));
  assert.equal(d.observationFingerprint,canonicalHash({systemId:report.systemId,businessId:report.businessId,observedAt:report.observedAt,cliCalls:report.cliCalls,addressHash:report.addressHash,fieldResults:report.fieldResults,stageResults:report.stageResults}));
 }
 assert.notDeepEqual(base.manifest.explorationEvidence,a2.manifest.explorationEvidence);
 assert.notDeepEqual(b.manifest.explorationEvidence,b2.manifest.explorationEvidence);
});
test('R69 sealing the same report repeatedly is idempotent across public evidence groups',t=>{
 const f=fixture(t),first=simulatedExploration(f,A,'unit-r69-reseal');
 const second=sealExplorationReport(f.w,sys,'unit-r69-reseal');
 assert.deepEqual(second.evidence,first.evidence);
 assert.equal(second.reportHash,hash(readBytes(join(f.w,'reports','unit-r69-reseal.json'))));
 const a=inspectCandidate(f.w,sys,A,{selection:f.selection,evidence:second.evidence});
 assert.equal(a.inspection.status,'PROTOCOL_READY');
});
test('R69 changing only observedAt cannot reassociate old observations to a revised recipe',t=>{
 const f=fixture(t),base=simulatedExploration(f,A,'unit-r69-timestamp-original');
 const common=f.selection.find(x=>x.kind==='component'&&x.id==='exact');
 const changed=revised(f,common),selection=f.selection.map(x=>key(x)===key(changed)?changed:x);
 const c=compileKnowledge(f.w,sys,A,{candidate:true,selection});
 const resolved=resolveKnowledge(f.w,sys,A,{candidate:true,selection,includeRecords:true});
 const reassociated={...base.r,observedAt:'2027-01-01T00:00:00Z',planDigest:c.planDigest,knowledgeSources:c.knowledgeSources,coverage:requiredCoverage(resolved.records,c.knowledgeSources,A),usage:{reused:[],discovered:c.knowledgeSources,updated:[],unresolved:[]}};
 storeExplorationReport(f.w,sys,'unit-r69-timestamp-reassociated',bytes(reassociated));
 assert.throws(()=>sealExplorationReport(f.w,sys,'unit-r69-timestamp-reassociated'),code('KNOWLEDGE_EVIDENCE_REASSOCIATED'));
});
test('R69 audit: reordering field/stage results cannot reassociate old observations',t=>{
 const f=fixture(t),base=simulatedExploration(f,A,'unit-r69-audit-order-original');
 const common=f.selection.find(x=>x.kind==='component'&&x.id==='exact');
 const changed=revised(f,common),selection=f.selection.map(x=>key(x)===key(changed)?changed:x);
 const c=compileKnowledge(f.w,sys,A,{candidate:true,selection});
 const resolved=resolveKnowledge(f.w,sys,A,{candidate:true,selection,includeRecords:true});
 const reordered={...base.r,
  fieldResults:[...base.r.fieldResults].reverse(),
  stageResults:[...base.r.stageResults].reverse(),
  planDigest:c.planDigest,knowledgeSources:c.knowledgeSources,coverage:requiredCoverage(resolved.records,c.knowledgeSources,A),
  usage:{reused:[],discovered:c.knowledgeSources,updated:[],unresolved:[]}};
 assert.ok(base.r.fieldResults.length>1&&base.r.stageResults.length>1,'fixture needs multiple results to reorder');
 storeExplorationReport(f.w,sys,'unit-r69-audit-order',bytes(reordered));
 assert.throws(()=>sealExplorationReport(f.w,sys,'unit-r69-audit-order'),code('KNOWLEDGE_EVIDENCE_REASSOCIATED'));
});
test('R69 audit: changing only cliCalls total cannot reassociate old observations',t=>{
 const f=fixture(t),base=simulatedExploration(f,A,'unit-r69-audit-cli-original');
 const common=f.selection.find(x=>x.kind==='component'&&x.id==='exact');
 const changed=revised(f,common),selection=f.selection.map(x=>key(x)===key(changed)?changed:x);
 const c=compileKnowledge(f.w,sys,A,{candidate:true,selection});
 const resolved=resolveKnowledge(f.w,sys,A,{candidate:true,selection,includeRecords:true});
 const inflated={...base.r,cliCalls:base.r.cliCalls+1000,
  planDigest:c.planDigest,knowledgeSources:c.knowledgeSources,coverage:requiredCoverage(resolved.records,c.knowledgeSources,A),
  usage:{reused:[],discovered:c.knowledgeSources,updated:[],unresolved:[]}};
 storeExplorationReport(f.w,sys,'unit-r69-audit-cli',bytes(inflated));
 assert.throws(()=>sealExplorationReport(f.w,sys,'unit-r69-audit-cli'),code('KNOWLEDGE_EVIDENCE_REASSOCIATED'));
});
test('R69 historical-format evidence re-seals idempotently without adding fingerprint fields',t=>{
 const f=fixture(t),first=simulatedExploration(f,A,'unit-r69-legacy-format');
 // Simulate pre-R69 evidence: drop the newer fingerprint field from the sealed
 // assets while keeping the original bytes, revision and contentHash stable.
 const before=new Map();
 for(const ref of first.evidence){
  const p=revisionPath(f.w,sys,'experience',ref.id,ref.revision);
  const a=parseJson(readBytes(p));
  delete a.data.observationContentFingerprint;
  const legacy=bytes(a);writeFileSync(p,legacy);
  before.set(ref.id,{p,bytes:legacy,contentHash:hash(legacy)});
 }
 const second=sealExplorationReport(f.w,sys,'unit-r69-legacy-format');
 assert.equal(second.evidence.length,first.evidence.length);
 for(const ref of second.evidence){
  const old=before.get(ref.id);assert.ok(old,'unexpected evidence id');
  assert.equal(ref.contentHash,old.contentHash);
  assert.deepEqual(readBytes(old.p),old.bytes);
 }
 const a=inspectCandidate(f.w,sys,A,{selection:f.selection,evidence:second.evidence});
 assert.equal(a.inspection.status,'PROTOCOL_READY');
});
