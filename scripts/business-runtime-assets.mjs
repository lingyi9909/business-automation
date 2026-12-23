import {locatorOk,cssOk,scopedLocator} from './business-locator.mjs';
// V0.3.0: load existing local DRAFT assets and compile only the verified prepare-only subset.
// Do not interpret LOGIN.md/SKILL.md as executable instructions. They are knowledge and digest inputs.
import {readFileSync,existsSync,lstatSync,realpathSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {validateDraft} from './business-project.mjs';
export const fail=(code,detail)=>{const e=Error(code);e.code=code;if(detail)e.detail=detail;throw e};
const idOk=s=>typeof s==='string'&&/^[a-z][a-z0-9-]{0,47}$/.test(s)&&! /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(s);
const own=(o,k)=>o&&Object.hasOwn(o,k);
const known=v=>v!==null&&v!==undefined&&v!=='UNVERIFIED';
const validLoc=locatorOk;
const needed=(v,where)=>{if(!v)fail('CONFIG_INCOMPLETE',where)};
const writes=new Set(['fill','select','check','uncheck']);
const clicks=new Set(['click','navigate','choose']);
const states=new Set(['visible','present','absent','hidden','enabled','disabled','checked','unchecked','initialized','authenticated','logged-out','failed','expired','text-match']);
const forbidden=/提交|审批|保存|删除|发布|生效|撤销|支付|付款|转账|确认创建|确认新增|submit|approve|save|delete|publish|activate|pay|transfer|send|authorize/i;
function safeClick(l,where){needed(validLoc(l),where);if(forbidden.test((l.name??'').replace(/\s+/g,'')))fail('PERSISTENT_ACTION_DENIED',where)}
function readDoc(p){const st=lstatSync(p);if(!st.isFile()||st.isSymbolicLink()||st.size>256*1024||realpathSync(p)!==p)fail('UNSAFE_ASSET_PATH');return readFileSync(p,'utf8')}
function features(list,where){needed(Array.isArray(list)&&list.length>=1&&list.every(l=>validLoc(l))&&new Set(list.map(l=>JSON.stringify(l))).size===list.length,where)}
function loc(map,key,where){needed(known(key)&&own(map,key)&&validLoc(map[key]),where);return map[key]}
function marker(m,map,where,allowIdentity=false,allowDynamicName=false){
 needed(m&&known(m)&&known(m.target)&&known(m.expected),where);
 const l=loc(map,m.target,where);
 needed(states.has(m.expected)||(allowIdentity&&m.expected==='identity-match'),where);
 const timeoutMs=m.timeoutMs??15000;needed(Number.isInteger(timeoutMs)&&timeoutMs>=1&&timeoutMs<=60000,where);
 let pattern=null;if(m.expected==='text-match'){needed(typeof m.pattern==='string'&&m.pattern.length<=128&&m.pattern.startsWith('^')&&m.pattern.endsWith('$'),where+'.pattern');try{pattern=new RegExp(m.pattern,'u')}catch{fail('CONFIG_INCOMPLETE',where+'.pattern')}}
 let namePattern=null;
 if(m.namePattern!==undefined){
  needed(allowDynamicName&&typeof m.namePattern==='string'&&m.namePattern.length<=128&&m.namePattern.startsWith('^')&&m.namePattern.endsWith('$'),where+'.namePattern');
  // A dynamic locator alone is not evidence of initialization: still read an actual state/text.
  needed(['visible','enabled','disabled','checked','text-match'].includes(m.expected),where+'.namePatternState');
  try{namePattern=new RegExp(m.namePattern,'u')}catch{fail('CONFIG_INCOMPLETE',where+'.namePattern')}
 }
 return {locator:l,expected:m.expected,timeoutMs,pattern,namePattern};
}
function noUnknown(list,where){needed(Array.isArray(list)&&list.length===0,where)}
// Only a single CSS scope; no selector lists, executable text or temporary refs.
export const validScope=s=>typeof s==='string'&&s.length<=160&&/^[#.\[]/.test(s)&&/^[\p{L}\p{N}_#.\[\]="' :()\-]+$/u.test(s)&&!/@e[0-9]+/.test(s);
const navField=l=>['textbox','searchbox'].includes(l.role);
export function listAssets(base){
 const dir=join(realpathSync(base),'business-assets','local','businesses');
 if(!existsSync(dir))return [];
 return readdirSync(dir,{withFileTypes:true}).filter(e=>e.isDirectory()&&idOk(e.name)).map(e=>{
  try{const m=JSON.parse(readDoc(join(dir,e.name,'manifest.json')));if(m.businessId!==e.name||!idOk(m.systemId))return null;
   return {systemId:m.systemId,businessId:m.businessId,version:m.version,status:m.status};
  }catch{return null}
 }).filter(Boolean);
}
export function loadAssets(base,systemId,businessId){
 if(!idOk(systemId)||!idOk(businessId))fail('INVALID_ASSET_ID');
 // Existing structure validator retains DRAFT-only, references, credential key and path checks.
 const root=realpathSync(base);validateDraft(root,systemId,businessId);
 const sys=join(root,'business-assets','local','systems',systemId),biz=join(root,'business-assets','local','businesses',businessId);
 const docs={};const hash=createHash('sha256');
 for(const [dir,names] of [[sys,['system.json','LOGIN.md','login-plan.json','logout-plan.json']],[biz,['manifest.json','business-plan.json','input-schema.json','SKILL.md','test-cases.json','exploration-report.md']]]){
  for(const name of names){if(!existsSync(join(dir,name)))fail('CONFIG_INCOMPLETE',name);const raw=readDoc(join(dir,name));hash.update(name+'\0'+raw+'\0');docs[name]=name.endsWith('.json')?JSON.parse(raw):raw}
 }
 return {systemId,businessId,digest:hash.digest('hex'),docs};
}
export function compileAssets(assets){
 const {docs}=assets;const login=docs['login-plan.json'],logout=docs['logout-plan.json'],plan=docs['business-plan.json'],input=docs['input-schema.json'],tests=docs['test-cases.json'];
 // Explicitly do not auto-promote structural DRAFT validation into execution readiness.
 // Ignore only explicit old identity-only notes; preserve all evidence on disk.
 const identityOnly=v=>typeof v==='string'&&/^(?:identity|identity-match|login\.identity|username match|用户名匹配|身份校验|登录身份校验|身份读取|用户名读取)(?:\s*(?:未验证|不可读取|不可用))?$/i.test(v.trim());
 noUnknown(login.unverified.filter(v=>!identityOnly(v)),'login-plan.unverified');features(login.pageFeatures,'login.pageFeatures');
 const l={features:login.pageFeatures,locators:{}};
 for(const k of ['username','password','captchaRequest','captcha','login'])l.locators[k]=loc(login.locators,k,'login.'+k);
 for(const k of ['username','password','captcha'])needed(l.locators[k].role==='textbox','login.'+k);
 for(const k of ['captchaRequest','login'])needed(l.locators[k].role==='button','login.'+k);
 needed(new Set(Object.values(l.locators).map(x=>JSON.stringify(x))).size===5,'login.distinctControls');
 l.ready=marker(login.captchaReady,login.locators,'login.captchaReady',false,true);
 // Require a positive state transition; no fixed Chinese/English success text regex.
 needed(['visible','present','enabled','disabled','checked','initialized','text-match'].includes(l.ready.expected),'login.captchaReady.transition');
 l.success=marker(login.success,login.locators,'login.success');needed(['visible','present','authenticated'].includes(l.success.expected),'login.success');
 // Legacy identity metadata is accepted by the structure validator but is not used for execution.
 l.failure=known(login.failure)?marker(login.failure,login.locators,'login.failure'):null;
 l.expired=known(login.expired)?marker(login.expired,login.locators,'login.expired'):null;
 for(const m of [l.failure,l.expired])if(m)needed(['visible','present','failed','expired','text-match'].includes(m.expected),'login.failureOrExpired');
 // Logout is optional for FORM_READY; report missing separately, never silently guess.
 let out=null;try{
  noUnknown(logout.unverified.filter(v=>!identityOnly(v)),'logout.unverified');features(logout.pageFeatures,'logout.pageFeatures');
  const control=loc(logout.locators,'logout','logout.control');needed(/退出|注销|sign out|log out/i.test(control.name),'logout.control');
  const confirm=known(logout.locators.confirm)?loc(logout.locators,'confirm','logout.confirm'):null;
  if(confirm)needed(/^(确定|确认|退出|确认退出|OK|Confirm|Sign out|Log out)$/i.test(confirm.name),'logout.confirm');
  const success=marker(logout.success,logout.locators,'logout.success');needed(['visible','present','logged-out'].includes(success.expected),'logout.success');
  out={features:logout.pageFeatures,control,confirm,success};
 }catch(e){if(e.code!=='CONFIG_INCOMPLETE')throw e}
 noUnknown(plan.unverified,'business-plan.unverified');
 needed(tests.cases.some(c=>c.id==='happy-path'&&c.verified===true&&c.expected==='OBSERVED_PREPARE_ONLY'),'test-cases.happy-path');
 return compileStages(assets,l,out,plan,input);
}
// Shared stage compiler: callers establish source provenance separately.
// No v1 document or happy-path evidence is created by v2 lowering.
export function compileStages(assets,l,out,plan,input){
 needed(input.fields.length>0&&plan.pages.length>0&&plan.stages.length>0,'business-plan');
 const fields=new Map(input.fields.map(f=>[f.id,f]));
 for(const f of fields.values()){
  needed(['string','number','integer','boolean','enum','date','time','datetime','string-array','date-range','datetime-range'].includes(f.type)&&typeof f.required==='boolean','field.'+f.id);
  if(f.missingPolicy!==undefined)needed(['reject','ignore','preserve'].includes(f.missingPolicy),'field.'+f.id+'.missingPolicy');
  if(f.constraints!==undefined){needed(f.constraints&&Object.values(f.constraints).every(known),'field.'+f.id+'.constraints');
   if(f.constraints.pattern!==undefined){try{new RegExp(f.constraints.pattern,'u')}catch{fail('CONFIG_INCOMPLETE','field.'+f.id+'.pattern')}}
  }
  if(f.type==='enum')needed(Array.isArray(f.constraints?.enum)&&f.constraints.enum.length>0&&f.constraints.enum.every(x=>typeof x==='string'||typeof x==='number'),'field.'+f.id+'.enum');
 }
 const pages=new Map(plan.pages.map(p=>[p.id,{...p}]));
 for(const p of pages.values()){
  if(p.readyScope!==undefined)needed(p.scope&&cssOk(p.readyScope),'page.'+p.id+'.readyScope');
  if(p.scope){needed(cssOk(p.scope),'page.'+p.id+'.scope');const parent=p.frame?undefined:p.scope;
   p.features=p.features.map(l=>scopedLocator(l,parent));p.locators=Object.fromEntries(Object.entries(p.locators).map(([k,l])=>[k,scopedLocator(l,parent)]));}
  // iframe 页面：frame 为文档级选择器，向下透传给所有定位器/特征，不叠加外层页面 scope。
  if(p.frame){const withFrame=l=>({...l,frame:l.frame??p.frame});
   p.features=p.features.map(withFrame);p.locators=Object.fromEntries(Object.entries(p.locators).map(([k,l])=>[k,withFrame(l)]));}
  features(p.features,'page.'+p.id+'.features');noUnknown(p.unverified,'page.'+p.id+'.unverified')
 }
 const stages=[];const written=new Set();const displayLabels=new Map();
 for(const s of plan.stages){
  const where='stage.'+s.id;const page=pages.get(s.page);needed(page&&['single','batch'].includes(s.mode),where);if(s.unverified!==undefined)noUnknown(s.unverified,where+'.unverified');
  needed(s.dependsOn.every(known),where+'.dependsOn');
  const timeoutMs=s.timeoutMs??30000;needed(Number.isInteger(timeoutMs)&&timeoutMs>=1&&timeoutMs<=60000,where+'.timeoutMs');
  const passive=s.actions.filter(a=>['observe','wait','read'].includes(a.kind));
  for(const a of passive){if(a.kind==='wait')needed(known(s.waitState)&&s.waitState.target===a.target,where+'.wait');if(a.kind==='read')needed(s.reads.some(r=>r.target===a.target&&r.parameter===a.parameter),where+'.read')}
  const actions=s.actions.filter(a=>!['observe','wait','read'].includes(a.kind)).map(a=>{
   if(['nav-fill','nav-press'].includes(a.kind)){
    const locator=loc(page.locators,a.target,where+'.target');
    needed(navField(locator)&&!forbidden.test(locator.name)&&s.mode==='single'&&!written.size,where+'.searchContext');
    needed(!known(a.parameter)&&!known(a.pageRef),where+'.searchContext');
    if(a.kind==='nav-fill'){
     needed(typeof a.keyword==='string',where+'.keyword');try{scalar(a.keyword,where+'.keyword')}catch{fail('CONFIG_INCOMPLETE',where+'.keyword')}
     return {...a,locator,destination:null};
    }
    const prev=stages.at(-1),before=prev?.actions[0];
    needed(a.key==='Enter'&&before?.kind==='nav-fill'&&prev.page.id===page.id&&before.target===a.target&&s.dependsOn.includes(prev.id)&&known(s.waitState),where+'.searchContext');
    return {...a,locator,keyword:before.keyword,destination:null};
   }
   if(a.kind==='dynamic-select'){
    const f=fields.get(a.parameter),locator=loc(page.locators,a.target,where+'.target'),d=a.dynamic;
    needed(f&&['string','number','integer','enum','string-array'].includes(f.type)&&s.mode==='single'&&!known(a.pageRef)&&cssOk(d?.scope)&&typeof d.optionRole==='string'&&d.optionRole.trim(),where+'.dynamic');
    safeClick(locator,where);
    const search=known(d.searchTarget)?loc(page.locators,d.searchTarget,where+'.searchTarget'):null;
    if(search)needed(['textbox','searchbox','combobox'].includes(search.role)&&!forbidden.test(search.name),where+'.searchTarget');
    const labels=new Map();
    for(const m of d.labels??[]){
     needed(typeof m.input==='string'||typeof m.input==='number',where+'.labels');
     needed(!labels.has(m.input)&&typeof m.label==='string'&&m.label.length>0,where+'.labels');
     try{scalar(m.label,where+'.labels')}catch{fail('CONFIG_INCOMPLETE',where+'.labels')}
     labels.set(m.input,m.label);
    }
    needed(!displayLabels.has(a.parameter),where+'.duplicateDynamicParameter');displayLabels.set(a.parameter,labels);
    needed(s.reads.some(r=>r.parameter===a.parameter),where+'.dynamicReadback');written.add(a.parameter);
    needed(!!d.multiple===(f.type==='string-array'),where+'.multiple');if(d.multiple)needed(cssOk(d.selectedCss)&&cssOk(d.removeCss)&&labels.size===0,where+'.multipleReadback');
    if(d.optionCss)needed(cssOk(d.optionCss)&&cssOk(d.selectedCss)&&(!d.scrollCss||cssOk(d.scrollCss)),where+'.optionCss');
    if(d.strategy==='keyboard')needed(d.association&&search&&d.optionCss,where+'.keyboardAssociation');
    if(d.multiple)needed(d.optionCss&&d.association&&locator.scope&&s.reads.some(r=>r.parameter===a.parameter&&r.method==='titles'),where+'.multipleContract');
    const modern=d.modern;
    if(modern){needed(assets.knowledgeVersion===2&&cssOk(d.selectedCss),where+'.modern');if(modern.ownerCss)needed(cssOk(modern.ownerCss),where+'.owner');}
    return {...a,locator,dynamic:{...d,search,association:d.association?loc(page.locators,d.association,where+'.association'):null,labels,...(modern?{modern:{...modern,selectedLocator:loc(page.locators,modern.selectedTarget,where+'.selected'),markers:Object.fromEntries(Object.entries(modern.exactMarkers).map(([k,v])=>[k,loc(page.locators,v,where+'.marker')]))}}:{})},destination:null};
   }
   if(a.kind==='picker'){
    const f=fields.get(a.parameter),locator=loc(page.locators,a.target,where+'.target'),p=a.picker;
    needed(f&&['date','time','datetime','date-range','datetime-range'].includes(f.type)&&s.mode==='single'&&s.reads.some(r=>r.parameter===a.parameter),where+'.picker');
    needed(p.mode==='input'||p.mode==='panel'&&cssOk(p.scope),where+'.pickerMode');
    if(f.type.endsWith('-range'))needed(p.endTarget,where+'.pickerEnd');
    written.add(a.parameter);return {...a,locator,picker:{...p,type:f.type,end:p.endTarget?loc(page.locators,p.endTarget,where+'.pickerEnd'):null},destination:null};
   }
   if(a.kind==='choose'){
    const f=fields.get(a.parameter);needed(f?.type==='enum'&&s.mode==='single'&&s.actions.filter(a=>!['observe','wait','read'].includes(a.kind)).length===1,where+'.choose');
    const choices=(a.choices??[]).map(c=>{const locator=loc(page.locators,c.target,where+'.choice');safeClick(locator,where);needed(['option','radio','button','menuitem'].includes(locator.role),where+'.choiceRole');return {option:c.option,locator,target:c.target}});
    needed(choices.length===f.constraints.enum.length&&f.constraints.enum.every(v=>choices.filter(c=>Object.is(c.option,v)).length===1),where+'.choices');
    needed(known(s.waitState)||s.reads.some(r=>r.parameter===a.parameter),where+'.choiceEvidence');written.add(a.parameter);
    return {...a,choices,destination:null};
   }
   if(a.kind==='add-row'||a.kind==='row-click'){
    needed(assets.knowledgeVersion===2&&s.mode==='single'&&s.actions.length===1,where+'.row');
    const locator=loc(page.locators,a.target,where+'.target');safeClick(locator,where);
    const r=a.rowSet,table=loc(page.locators,r.table,where+'.table');
    needed(cssOk(r.rowsCss)&&(!r.identity.keyCellCss||cssOk(r.identity.keyCellCss))&&(!r.identity.featureCss||cssOk(r.identity.featureCss)),where+'.rowSet');
    const destination=a.kind==='row-click'?pages.get(a.pageRef):null;if(a.kind==='row-click')needed(destination&&!!a.rowKey!==!!a.rowKeyParam,where+'.rowKey');return {...a,locator,rowSet:{...r,table},destination}
   }
   const target=loc(page.locators,a.target,where+'.target');
   if(clicks.has(a.kind)){safeClick(target,where);needed(s.mode==='single'&&s.actions.filter(a=>!['observe','wait','read'].includes(a.kind)).length===1,where+'.singleClick');needed(!known(a.parameter),where+'.clickParameter')}
   else if(writes.has(a.kind)){
    const f=fields.get(a.parameter);needed(f&&!['string-array','date-range','datetime-range'].includes(f.type),where+'.parameter');written.add(a.parameter);
    if(['check','uncheck'].includes(a.kind))needed(f.type==='boolean'&&['checkbox','radio','switch'].includes(target.role),where+'.boolean');
    if(a.kind==='fill')needed((target.css||target.id||target.testid||target.placeholder||target.label||['textbox','spinbutton','searchbox','combobox'].includes(target.role))&&f.type!=='boolean',where+'.fill');
    if(a.kind==='select')needed(['combobox','listbox'].includes(target.role)&&f.type!=='boolean',where+'.select');
   }else fail('CONFIG_INCOMPLETE',where+'.unsupportedAction');
   const destination=known(a.pageRef)?pages.get(a.pageRef):null;
   if(a.kind==='navigate')needed(destination,where+'.destination');
   if(known(a.pageRef))needed(destination&&clicks.has(a.kind),where+'.destination');
   if(a.overlay)needed(a.kind==='click'&&destination&&destination.id!==page.id&&(a.overlay==='open'?destination.scope&&destination.readyScope:a.overlay==='close'&&page.scope&&page.readyScope),where+'.overlay');
   return {...a,locator:target,destination};
  });
  if(s.mode==='batch')needed(actions.length>0&&actions.length<=30&&actions.every(a=>writes.has(a.kind)&&(!a.locator.scope||a.locator.css||a.locator.id||a.locator.testid||a.locator.placeholder||a.locator.label)&&!a.locator.fallback)&&new Set(actions.map(a=>JSON.stringify(a.locator))).size===actions.length,where+'.batch');
  if(s.mode==='single')needed(actions.length<=1,where+'.single');
  const dest=actions[0]?.destination??page;
  needed(s.reads.length<=62,where+'.readbackLimit');const reads=s.reads.map(r=>{const f=fields.get(r.parameter);needed(f,where+'.readParameter');const target=loc(dest.locators,r.target,where+'.readTarget');const method=r.method??(f.type==='boolean'?'checked':'value');needed(method==='titles'?f.type==='string-array':method==='range'?f.type.endsWith('-range')&&r.endTarget:method==='checked'?f.type==='boolean'&&['checkbox','radio','switch'].includes(target.role):method==='text'?f.type!=='boolean':method==='value'&&f.type!=='boolean'&&(target.css||target.id||target.testid||target.placeholder||target.label||['textbox','spinbutton','searchbox','combobox','listbox'].includes(target.role)),where+'.readRole');if(f.type==='string-array')needed(method==='titles'&&!!target.css,where+'.arrayRead');if(f.type.endsWith('-range'))needed(method==='range',where+'.rangeRead');if(r.compare==='label')needed(method!=='checked'&&displayLabels.has(r.parameter),where+'.labelRead');return {...r,locator:target,type:f.type,method,end:r.endTarget?loc(dest.locators,r.endTarget,where+'.readEnd'):null,...(r.settled?{settled:marker(r.settled,dest.locators,where+'.settled')}: {})}});
  let wait=null;if(s.waitState!==undefined&&s.waitState!==null){needed(known(s.waitState),where+'.wait');needed(!known(s.waitState.pageRef)||s.waitState.pageRef===dest.id,where+'.waitPage');wait=marker(s.waitState,dest.locators,where+'.wait')}
  if(['click','navigate'].includes(actions[0]?.kind))needed(actions[0].destination||wait,where+'.clickEvidence');
  stages.push({id:s.id,page,dest,mode:s.mode,actions,reads,wait,timeoutMs,dependsOn:s.dependsOn,reidentify:s.reidentify===true,...(s.observe?{observe:true}:{}),...(s.rowWait?{rowWait:s.rowWait}:{})});
 }
 // Final readback covers every declared input, including dependent fields overwritten during navigation.
 needed(stages.some(s=>s.actions.some(a=>['navigate','row-click'].includes(a.kind)&&a.destination)),'business-plan.navigation');
 const final=stages.at(-1);needed(final.reads.length<=62,'final.readbackLimit');const finalParams=new Set(final.reads.map(r=>r.parameter));
 for(const f of fields.values())needed((written.has(f.id)||assets.knowledgeVersion===2&&f.mode==='observe'&&stages.some(s=>s.observe&&s.reads.some(r=>r.parameter===f.id)))&&finalParams.has(f.id),'field.'+f.id+'.finalReadback');
 needed(final.reads.length===finalParams.size&&new Set(final.reads.map(r=>JSON.stringify([r.rowRef??null,r.locator]))).size===final.reads.length,'final.readbackUnique');
 return {...assets,login:l,logout:out,fields,stages,displayLabels,...(assets.knowledgeVersion===2?{extraInputs:new Map((input.extraInputs??[]).map(f=>[f.id,f]))}:{})};
}
function scalar(v,where){if(typeof v!=='string'||!v.length||v.length>256||v.startsWith('-')||/[\x00-\x1f\x7f]/.test(v))fail('INPUT_INVALID',where);return v}
function dateOk(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===v}
function timeOk(v){return /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(v)}
function datetimeOk(v){const parts=v.split('T');return parts.length===2&&dateOk(parts[0])&&timeOk(parts[1])}
export function normalizeInput(compiled,request){
 if(!request||typeof request!=='object'||Array.isArray(request)||request.confirmDigest!==compiled.digest||request.environment!=='test')fail('CONFIRMATION_REQUIRED');
 let u;try{u=new URL(request.address)}catch{fail('INPUT_INVALID','address')}
 if(!['http:','https:'].includes(u.protocol)||u.username||u.password)fail('INPUT_INVALID','address');
 if(request.ignoreHttpsErrors!==undefined&&typeof request.ignoreHttpsErrors!=='boolean')fail('INPUT_INVALID','ignoreHttpsErrors');
 const c=request.credentials;const credential={};for(const k of ['username','password',...((compiled.login.mode??'request-captcha')==='password-only'?[]:['captcha'])])credential[k]=scalar(c?.[k],'credentials.'+k);
 const supplied=request.businessData;if(!supplied||typeof supplied!=='object'||Array.isArray(supplied))fail('INPUT_INVALID','businessData');
 for(const k of Object.keys(supplied))if((!compiled.fields.has(k)&&!compiled.extraInputs?.has(k))||compiled.fields.get(k)?.mode==='observe')fail('INPUT_INVALID','unknownField');
 const data=Object.create(null);
 for(const f of [...compiled.fields.values(),...(compiled.extraInputs?.values()??[])]){
  if(f.mode==='observe')continue;
  const v=supplied[f.id],where='field.'+f.id;
  if(v===undefined||v===null){if(f.required||f.missingPolicy==='reject')fail('INPUT_MISSING',where);continue}
  if(f.type==='boolean'){if(typeof v!=='boolean')fail('INPUT_INVALID',where)}
  else if(['number','integer'].includes(f.type)){if(typeof v!=='number'||!Number.isFinite(v)||f.type==='integer'&&!Number.isSafeInteger(v))fail('INPUT_INVALID',where);scalar(String(v),where)}
  else if(f.type==='enum'){if(!f.constraints?.enum?.some(x=>Object.is(x,v)))fail('INPUT_INVALID',where);scalar(String(v),where)}
  else if(f.type==='string-array'){if(!Array.isArray(v)||v.length>30||new Set(v).size!==v.length)fail('INPUT_INVALID',where);for(const x of v)scalar(x,where)}
  else if(f.type.endsWith('-range')){if(!Array.isArray(v)||v.length!==2||!v.every(x=>typeof x==='string'&&(f.type==='date-range'?dateOk(x):datetimeOk(x)))||v[0]>v[1])fail('INPUT_INVALID',where)}
  else {if(!(f.type==='string'&&v===''&&f.constraints?.minLength===0))scalar(v,where);if(f.type==='date'&&!dateOk(v)||f.type==='time'&&!timeOk(v)||f.type==='datetime'&&!datetimeOk(v))fail('INPUT_INVALID',where)}
  const x=f.constraints??{};
  if(x.enum&&!x.enum.some(item=>Object.is(item,v))||typeof v==='number'&&(x.min!==undefined&&v<x.min||x.max!==undefined&&v>x.max)||typeof v==='string'&&(x.minLength!==undefined&&v.length<x.minLength||x.maxLength!==undefined&&v.length>x.maxLength||x.pattern!==undefined&&!new RegExp(x.pattern,'u').test(v)))fail('INPUT_INVALID',where);
  data[f.id]=v;
 }
 const expected=Object.create(null);
 if(compiled.knowledgeVersion===2)for(const f of compiled.fields.values()){
  if(f.mode==='observe'){
   const ex=f.expectation;let v;
   if(ex.source==='literal')v=ex.expected;
   else{if(!own(data,ex.parameter))fail('INPUT_MISSING',f.id);v=ex.source==='input'?data[ex.parameter]:ex.mapping.find(x=>Object.is(x.input,data[ex.parameter]))?.expected}
   if(v===undefined)fail('INPUT_MAPPING_MISSING',f.id);expected[f.id]=structuredClone(v)
  }
  if(own(data,f.id)||f.mode==='observe'){
   if(f.dependsOn?.some(d=>!own(data,d)&&compiled.fields.get(d)?.mode!=='observe'))fail('INPUT_DEPENDENCY_MISSING',f.id);
   if(f.requireMapped&&!compiled.displayLabels.get(f.id)?.has(data[f.id]))fail('INPUT_MAPPING_MISSING',f.id);
   if(f.valueRule?.queryMode==='mapped'&&!f.valueRule.mapping?.some(x=>Object.is(x.input,data[f.id])&&x.query))fail('INPUT_MAPPING_MISSING',f.id);
   if(f.valueRule?.matchMode==='code-name'&&f.valueRule.mapping?.length&&!f.valueRule.mapping.some(x=>Object.is(x.input,data[f.id])))fail('INPUT_MAPPING_MISSING',f.id)
  }
 }

 for(const stage of compiled.stages)for(const a of stage.actions){if(a.locator?.role==='radio'&&data[a.parameter]===false)fail('INPUT_INVALID','field.'+a.parameter+'.radioFalse');if(a.kind==='uncheck'&&data[a.parameter]===true)fail('INPUT_INVALID','field.'+a.parameter+'.uncheckTrue')}
 return {address:u.href,origin:u.origin,credential,data,expected,ignoreHttpsErrors:u.protocol==='https:'&&request.ignoreHttpsErrors!==false};
}
