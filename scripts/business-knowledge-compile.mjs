// V2 lowering uses M1's frozen closure and the original stage compiler.
// Compiling is not admission. No file creation, no synthetic verification, no browser/model.
import {resolveKnowledge,canonicalHash} from './business-knowledge.mjs';
import {joinScope,scopedLocator,locatorOk,selectorFor,cssOk} from './business-locator.mjs';
import {compileStages,fail} from './business-runtime-assets.mjs';
const VERSION='v2-m4.1';
const need=(v,code='KNOWLEDGE_LOWERING_INVALID',detail)=>{if(!v)fail(code,detail)};
const unsupported=detail=>fail('KNOWLEDGE_STRATEGY_NOT_IMPLEMENTED',detail);
const key=r=>r.kind+':'+r.id;
const same=(a,b)=>key(a)===key(b);
const stable=x=>x instanceof Map?Array.from(x.entries(),([k,v])=>[k,stable(v)]):x instanceof RegExp?{regex:x.source,flags:x.flags}:Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.entries(x).filter(([k,v])=>v!==undefined).map(([k,v])=>[k,stable(v)])):x;
function context(root,system,id,options){
 const resolved=resolveKnowledge(root,system,id,{...options,includeRecords:true});
 const assets=new Map(resolved.records.map(a=>[key(a),a]));
 const get=r=>{const a=assets.get(key(r));need(a,'KNOWLEDGE_REFERENCE_MISSING');return a.data};
 const pages=new Map();
 function page(r){
  if(pages.has(key(r)))return pages.get(key(r));const d=get(r),parent=d.parent?page(d.parent):null;
  need(d.scopeMode!=='root'||!parent);need(d.scopeMode==='root'||parent);
  const scope=d.scopeMode==='descendant'?joinScope(parent.scope,d.scope):d.scope;
  // R61: scope is relative only for descendant. readyScope is always a verified
  // document-level selector, independent of scopeMode; never infer from CSS text.
  const readyScope=d.readyScope;
  if(scope)need(cssOk(scope));if(readyScope)need(cssOk(readyScope));
  const p={id:d.pageRef,scope,readyScope,...(d.frame?{frame:d.frame}:{}),features:structuredClone(d.features),locators:structuredClone(d.locators),unverified:[],viewKind:d.viewKind,parentScopes:d.frame?[]:parent?[...new Set([...(parent.parentScopes??[]),parent.scope].filter(Boolean))]:[]};
  pages.set(key(r),p);return p
 }
 // iframe 页面：frame 为文档级选择器，内部定位器不叠加外层页面 scope。
 function scopedPage(r){const p=page(r),parent=p.frame?undefined:p.scope;return {...p,features:p.features.map(l=>scopedLocator(l,parent)),locators:Object.fromEntries(Object.entries(p.locators).map(([k,l])=>[k,scopedLocator(l,parent)]))}}
 function marker(r,m){
  const p=scopedPage(r),l=p.locators[m.target];need(l&&locatorOk(l));const expected=m.expected;
  if(m.namePattern)need(['visible','enabled','disabled','checked','text-match'].includes(expected)&&!selectorFor(l));
  return {locator:l,...(l.frame?{frame:l.frame}:p.frame?{frame:p.frame}:{}),expected,timeoutMs:m.timeoutMs??15000,pattern:m.pattern?new RegExp(m.pattern,'u'):null,namePattern:m.namePattern?new RegExp(m.namePattern,'u'):null,page:p}
 }
 function auth(r){
  const d=get(r),a=d.login,p=scopedPage(a.page);
  need(!same(a.page,a.success.page),'AUTH_SUCCESS_PAGE_INVALID');
  const login={mode:a.mode,page:p,features:p.features,locators:Object.fromEntries(Object.entries(a.controls).map(([k,v])=>[k,p.locators[v]])),ready:a.captchaReady?marker(a.page,a.captchaReady):null,success:marker(a.success.page,a.success.marker),failure:a.failure?marker(a.failure.page,a.failure.marker):null,expired:a.expired?marker(a.expired.page,a.expired.marker):null};
  need(['visible','present','authenticated'].includes(login.success.expected),'AUTH_SUCCESS_MARKER_INVALID');
  if(login.ready)need(['visible','present','enabled','disabled','checked','initialized','text-match'].includes(login.ready.expected),'AUTH_CAPTCHA_MARKER_INVALID');
  for(const m of [login.failure,login.expired])if(m)need(['visible','present','failed','expired','text-match'].includes(m.expected),'AUTH_FAILURE_MARKER_INVALID');
  let logout=null;
  if(d.logout){const o=d.logout,p=scopedPage(o.page),control=p.locators[o.control];need(['visible','present','logged-out'].includes(o.success.marker.expected));need(same(o.success.page,a.page));logout={page:p,features:p.features,control,confirm:o.confirm?marker(o.confirm.page,o.confirm.marker):null,success:marker(o.success.page,o.success.marker)}}
  const references=(rs)=>{const seen=new Set([key(r)]);function visit(q){if(!q||seen.has(key(q)))return;seen.add(key(q));const p=get(q);if(p.parent)visit(p.parent)}for(const q of rs)visit(q);return resolved.assets.filter(x=>seen.has(key(x)))};
  const authEvidenceRequirements={login:references([a.page,a.success.page,a.failure?.page,a.expired?.page]),logout:d.logout?references([d.logout.page,d.logout.confirm?.page,d.logout.success.page]):[],logoutGaps:d.logout?.verification?.gaps??[]};
  return {login,logout,authEvidenceRequirements}
 }
 function finish(compiled){
  const ir=stable({login:compiled.login,logout:compiled.logout,fields:compiled.fields,stages:compiled.stages,displayLabels:compiled.displayLabels,extraInputs:compiled.extraInputs,stageSources:compiled.stageSources});
  const planDigest=canonicalHash({compilerVersion:VERSION,systemId:system,entryKind:options.entryKind??'business',entryId:id,assets:resolved.assets,ir});
  return {...compiled,digest:planDigest,planDigest,knowledgeVersion:2,compilerVersion:VERSION,knowledgeSources:resolved.assets,gaps:resolved.gaps,executionAuthorized:false}
 }
 return {resolved,get,page,scopedPage,auth,pages,finish}
}
export function compileKnowledgeAuth(root,system,id,options={}){
 const c=context(root,system,id,{...options,entryKind:'auth'}),{login,logout,authEvidenceRequirements}=c.auth({kind:'auth',id});
 return c.finish({systemId:system,businessId:null,authId:id,authOnly:true,login,logout,authEvidenceRequirements,fields:new Map(),stages:[],displayLabels:new Map()})
}
export function compileKnowledge(root,system,id,options={}){
 const c=context(root,system,id,options),b=c.get({kind:'business',id}),{login,logout}=c.auth(b.auth);

 c.page(b.preparePage);const stages=[],inputFields=[],reads=new Map(),acts=new Map(),waits=new Map();let seq=0,source=null;const stageSources={};
 function stage(page,actions,rs=[],waitState=null,timeoutMs=30000,mode='single',extra={}){
  const id='m2-'+String(++seq).padStart(3,'0');const prev=stages.at(-1);stageSources[id]=source;stages.push({id,page:page.id,actions,reads:rs,waitState,timeoutMs,mode,dependsOn:prev?[prev.id]:[],reidentify:true,...extra});return id
 }
 function put(page,l){let k;do{k='binding-'+(++seq)}while(Object.hasOwn(page.locators,k));need(locatorOk(l,page.scope));page.locators[k]=l;return k}
 function click(from,to,target,wait,timeout,overlay,kind){
  const a={kind:kind==='navigate'?'navigate':'click',target,...(from.id!==to.id?{pageRef:to.id}:{}),...(overlay?{overlay}:{})};
  if(a.kind==='navigate'&&from.id===to.id)a.kind='click';
  stage(from,[a],[],wait??null,timeout)
 }
 for(const r of b.navigation){
  for(const n of c.get(r).steps){
   source={asset:r,step:n.id};if(n.kind!=='search'&&n.keyword!==undefined||n.kind!=='row-click'&&(n.rowKey!==undefined||n.rowKeyParam!==undefined))need(false);const from=c.page(n.from),to=c.page(n.to);
   if(n.kind==='row-click'){
    const row=c.get(n.from).rows[n.target];need(row&&selectorFor(from.locators[row.table])&&from.scope&&!same(n.from,n.to),'KNOWLEDGE_ROW_TABLE_INVALID');
    stage(from,[{kind:'row-click',target:put(from,row.action),pageRef:to.id,rowKey:n.rowKey,rowKeyParam:n.rowKeyParam,rowSet:{table:row.table,rowsCss:row.rowsCss,maxRows:row.maxRows,identity:row.keyMode==='attribute'?{mode:'attribute-difference',attribute:row.keyAttribute}:{mode:'cell-text-difference',keyCellCss:row.keyCellCss}}}],[],n.wait??null,n.timeoutMs);
   }else if(n.kind==='search'){
    need(n.wait&&same(n.from,n.to));stage(from,[{kind:'nav-fill',target:n.target,keyword:n.keyword}],[],null,n.timeoutMs);stage(from,[{kind:'nav-press',target:n.target,key:'Enter'}],[],n.wait,n.timeoutMs);
   }else click(from,to,n.target,n.wait,n.timeoutMs,n.overlay,n.kind)
  }
 }
 for(const f of b.fields){
  const page=c.page(f.page??b.preparePage);
  if(f.mode==='observe'){
   const o=f.observation;if(f.rowRef&&!['value','text','checked'].includes(o.method))unsupported('row.protected-read');const read={target:put(page,scopedLocator(o.locator,f.fieldScope)),parameter:f.id,method:o.method,observe:true,rowRef:f.rowRef,timeoutMs:o.timeoutMs,...(o.endLocator?{endTarget:put(page,scopedLocator(o.endLocator,f.fieldScope))}:{}),...(o.settled?{settled:{target:put(page,scopedLocator(o.settled.locator,f.fieldScope)),expected:o.settled.expected}}:{})};
   inputFields.push({id:f.id,type:f.type,required:false,mode:'observe',dependsOn:f.dependsOn,expectation:o.expected});
   reads.set(f.id,read);continue
  }
  const recipe=c.get(f.component),slots={...recipe.slotDefaults,...f.slots};
  const slot=k=>{need(Object.hasOwn(slots,k));const l=scopedLocator(slots[k],f.fieldScope);need(locatorOk(l,page.scope));return l};
  const refs=new Map();const slotKey=k=>{if(!refs.has(k))refs.set(k,put(page,slot(k)));return refs.get(k)};
  const a={kind:recipe.operation,target:slotKey(recipe.targetSlot),parameter:f.id,...(f.rowRef?{rowRef:f.rowRef}:{})},rb=recipe.readback;
  if(f.rowRef&&!['fill','select','check','uncheck'].includes(recipe.operation))unsupported('row.component');
  const read={target:slotKey(rb.targetSlot),parameter:f.id,method:rb.method,...(f.rowRef?{rowRef:f.rowRef}:{}),...(rb.endSlot?{endTarget:slotKey(rb.endSlot)}:{})};
  if(rb.compare==='code-name')need(f.values?.matchMode==='code-name');
  if(rb.compare==='set')need(rb.method==='titles');if(rb.compare==='range')need(rb.method==='range');
  if(f.values&&recipe.operation!=='dynamic-select')unsupported('values.nonDynamic');
  if(recipe.operation==='dynamic-select'){
   const d=recipe.dynamic;
   const modern=d.strategy==='type-enter'||d.strategy==='click-then-keyboard'||d.inputMode==='type'||d.ownerRule!=='aria-controls'||d.optionMatch?.source!=='title'||!!d.loadingCss||!!d.activeOptionCss||!!f.values&& (f.values.matchMode==='code-name'||f.values.queryMode!==f.values.matchMode||f.values.mapping?.some(x=>x.query!==undefined&&x.query!==x.label));
   if(d.multiple)need(rb.method==='titles'&&rb.compare==='set'&&f.type==='string-array'&&!modern&&d.closeMode==='verified-escape');
   if(!modern)need(d.closeMode==='auto'||d.multiple&&d.closeMode==='verified-escape');
   if(d.strategy==='keyboard'&&!modern)need(d.inputMode==='fill');
   const selected=slot(rb.targetSlot);need(selected.css&&f.fieldScope,'KNOWLEDGE_SLOT_INVALID');
   need(slot(recipe.targetSlot).scope===selected.scope,'KNOWLEDGE_SLOT_INVALID');
   if(f.values?.matchMode==='mapped')need(rb.compare==='label'&&f.values.mapping?.length);
   else if(f.values?.matchMode==='code-name')need(rb.compare==='code-name');
   else need(rb.compare===(d.multiple?'set':'exact'));
   if(f.values?.queryMode==='mapped')need(f.values.mapping?.length&&f.values.mapping.every(x=>x.query));
   a.dynamic={scope:d.popupCss,optionRole:d.optionRole??'option',optionCss:d.optionCss,selectedCss:selected.css,association:slotKey(d.associationSlot),strategy:d.strategy,...(d.multiple?{multiple:true,removeCss:d.removeCss}:{}),...(d.maxKeys!==undefined?{maxKeys:d.maxKeys}:{}),...(d.inputMode!=='none'?{searchTarget:slotKey(d.searchSlot)}:{}),...(d.scrollCss?{scrollCss:d.scrollCss}:{}),...(d.scrollStep!==undefined?{scrollStep:d.scrollStep}:{}),...(d.maxScroll!==undefined?{maxScroll:d.maxScroll}:{})};
   if(f.values?.matchMode==='mapped'){a.dynamic.labels=f.values.mapping.map(x=>({input:x.input,label:x.label}));read.compare='label'}
   if(modern){
    need(rb.method==='text','KNOWLEDGE_STRATEGY_NOT_IMPLEMENTED','modern.selected-text');
    need(!d.multiple&&d.inputMode!=='none'||!d.multiple&&d.strategy==='click-then-keyboard');
    need(d.closeMode!=='verified-escape','KNOWLEDGE_STRATEGY_NOT_IMPLEMENTED','modern.escape');
    if(d.commitEvidence!=='verified-exact-input')need(d.optionCss&&d.optionMatch&&d.commitEvidence||d.strategy==='click','KNOWLEDGE_STRATEGY_NOT_IMPLEMENTED','modern.option');
    a.dynamic.modern={...d,values:f.values,selectedTarget:slotKey(rb.targetSlot),exactMarkers:d.exactInput?Object.fromEntries(['ready','reject','loading'].filter(k=>d.exactInput[k+'Slot']).map(k=>[k,slotKey(d.exactInput[k+'Slot'])])):{}};
    read.valueRule=f.values;
   }

  }else if(recipe.operation==='picker'){a.picker={...recipe.picker,...(recipe.picker.endSlot?{endTarget:slotKey(recipe.picker.endSlot)}:{})};delete a.picker.endSlot}
  else if(recipe.operation==='choose'){need(f.choices?.length);a.choices=f.choices.map(x=>({option:x.option,target:slotKey(x.slot)}))}
  else if(!['fill','select','check','uncheck'].includes(recipe.operation))unsupported('component.operation');
  if(recipe.operation!=='dynamic-select'&&rb.compare==='label')unsupported('readback.label');
  if(recipe.operation==='picker'&&recipe.picker.mode==='input'&&!recipe.picker.commit)need(false,'KNOWLEDGE_PICKER_COMMIT_REQUIRED');
  if(f.rowRef&&f.wait)unsupported('row.wait');
  if(f.wait)waits.set(f.id,{target:put(page,scopedLocator(f.wait.locator,f.fieldScope)),expected:f.wait.expected,timeoutMs:f.wait.timeoutMs});
  inputFields.push({id:f.id,type:f.type,required:f.required,dependsOn:f.dependsOn,...(f.values?.matchMode==='mapped'?{requireMapped:true}:{}),...(f.values?{valueRule:f.values}:{}),...(f.constraints?{constraints:f.constraints}:{}),...(f.missingPolicy?{missingPolicy:f.missingPolicy}:{})});
  acts.set(f.id,a);reads.set(f.id,read);
 }
 const additions=new Map();
 const program=b.stages??[...b.fields.map(f=>({kind:'field',field:f.id,page:f.page??b.preparePage})),{kind:'final-readback',fields:b.fields.map(f=>f.id),page:b.preparePage}];
 for(const st of program){
  source={asset:{kind:'business',id},stage:st.id??st.kind,field:st.field};const page=c.page(st.page);
  if(st.kind==='field'){const id=st.field;if(waits.has(id))stage(page,[],[],waits.get(id),st.timeoutMs);stage(page,acts.has(id)?[acts.get(id)]:[],[reads.get(id)],null,st.timeoutMs,'single',acts.has(id)?{}:{observe:true})}
  else if(st.kind==='batch'){need(st.fields.every(id=>!waits.has(id)));stage(page,st.fields.map(id=>acts.get(id)),st.fields.map(id=>reads.get(id)),null,st.timeoutMs,'batch')}
  else if(st.kind==='click'){const to=st.to?c.page(st.to):page;let overlay; if(page.id!==to.id){if(['drawer','modal','popup','portal'].includes(to.viewKind))overlay='open';else if(['drawer','modal','popup','portal'].includes(page.viewKind))overlay='close'}click(page,to,st.target,st.wait,st.timeoutMs,overlay,'click')}
  else if(st.kind==='add-row'){
   const rowSet=c.get(st.page).formRows[st.rowSet];need(rowSet&&selectorFor(page.locators[rowSet.table])&&page.scope,'KNOWLEDGE_ROW_TABLE_INVALID');
   additions.set(st.id,{alias:st.alias,page:page.id});
   stage(page,[{kind:'add-row',target:st.target,alias:st.alias,rowSet}],[],null,st.timeoutMs);
  }else if(st.kind==='wait-row'){
   const add=additions.get(st.addStage);need(add&&add.page===page.id,'KNOWLEDGE_ROW_WAIT_REQUIRED');stage(page,[],[],null,st.timeoutMs,'single',{rowWait:add.alias});
  }else if(st.kind==='final-readback')stage(page,[],st.fields.map(id=>reads.get(id)),null,st.timeoutMs);
  else unsupported('business.'+st.kind)
 }
 const compiled=compileStages({systemId:system,businessId:id,knowledgeVersion:2},login,logout,{pages:[...c.pages.values()],stages},{fields:inputFields,extraInputs:[...(b.lookupInputs??[]),...(b.expectedInputs??[])]});
 return c.finish({...compiled,stageSources})
}
