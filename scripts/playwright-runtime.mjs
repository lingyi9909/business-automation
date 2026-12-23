// V0.3.8-playwright 确定性执行器：直接调用 Playwright Library。
// 单次业务任务仅创建一个 Browser / BrowserContext / Page，使用 Locator 自动等待、
// 可操作性检查与自动重试断言；无 CLI 子进程、无模型调用、无 agent-browser 回退。
import {randomUUID} from 'node:crypto';
import {selectorFor} from './business-locator.mjs';
import {fail,normalizeInput} from './business-runtime-assets.mjs';
import {expectedValue,valueMatches} from './business-runtime-values.mjs';
import {captchaFailurePresent,sessionExpired} from './business-explore-core.mjs';

const own=(o,k)=>Object.hasOwn(o,k);
const writes=new Set(['fill','select','check','uncheck','dynamic-select','picker']);
const opClick=a=>a&&['click','navigate','choose','row-click'].includes(a.kind);
const pickerText=v=>String(v).replace('T',' ');
const code=e=>{const c=e?.code??e?.message;return typeof c==='string'&&/^[A-Z_]+$/.test(c)?c:'RUNTIME_FAILED'};
const detail=e=>typeof e?.detail==='string'&&/^[a-zA-Z0-9_.-]{1,120}$/.test(e.detail)?e.detail:undefined;
function classify(e){
 const msg=String(e?.message??e??'');
 if(/strict mode violation/i.test(msg))return 'LOCATOR_AMBIGUOUS';
 if(/ERR_CERT_|CERTIFICATE_VERIFY_FAILED|self[- ]signed certificate|unable to verify (?:the first|local issuer) certificate/i.test(msg))return 'HTTPS_CERTIFICATE_ERROR';
 if(/Execution context was destroyed|Cannot find context|Navigation failed because page was closed/i.test(msg))return 'PAGE_CHANGED_DURING_ACTION';
 if(/Target page, context or browser has been closed|browser has been closed/i.test(msg))return 'BROWSER_CLOSED';
 // Playwright 在元素未解析到时也会报 Timeout；与可操作性阻塞区分开，归入定位知识问题。
 if(/waiting for (?:locator|getByRole|getByLabel|getByText|getByTestId|getByPlaceholder)/i.test(msg)&&!/intercepts pointer events|is not stable|is not enabled|is not visible|outside of the viewport/i.test(msg))return 'LOCATOR_NOT_FOUND';
 if(/Timeout .*exceeded/i.test(msg))return code(e)==='STATE_TIMEOUT'?'STATE_TIMEOUT':'ACTION_TIMEOUT';
 return code(e);
}
export function launchOptions(){
 return {channel:'chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']};
}
// Playwright 原生定位器优先级：getByRole > getByLabel > getByTestId > getByText > 稳定 CSS。
// 不使用快照临时引用（e1/e2），不允许 ordinal nth-child。scope 为已验证 CSS 容器；
// frame 为 T05 新增 iframe 作用域（page.frameLocator）。
export function toLocator(page,l){
 if(!l)throw Error('LOCATOR_INVALID');
 const one=x=>{
  const r=x.frame?page.frameLocator(x.frame):page;
  const base=x.scope?r.locator(x.scope):r;
  // 显式选择器属性优先于角色提示；角色定位用于 role+name 声明或匿名角色场景。
  if(x.label){
   // 兼容 Ant Design label[title] 表单项与标准 for/aria-label 关联。
   const byTitle=base.locator((x.container??'.ant-form-item')+':has(label[title="'+x.label+'"]) '+(x.role==='combobox'?'[role="combobox"]':x.role==='spinbutton'?'input[role="spinbutton"]':'input'));
   return byTitle.or(base.getByLabel(x.label,{exact:true}));
  }
  if(x.testid)return base.getByTestId(x.testid);
  if(x.css)return base.locator(x.css);
  if(x.id)return base.locator('[id="'+x.id+'"]');
  if(x.placeholder)return base.getByPlaceholder(x.placeholder,{exact:true});
  if(x.role){
   const name=typeof x.name==='string'&&x.name.length?x.name:undefined;
   // 带 namePattern 的匿名角色由 marker 单独构造正则定位器。
   return base.getByRole(x.role,name?{name,exact:true}:{});
  }
  if(x.name)return base.getByText(x.name,{exact:true});
  throw Error('LOCATOR_INVALID');
 };
 const candidates=[one(l),...(l.fallback??[]).map(f=>one({...f,scope:f.scope??l.scope,frame:f.frame??l.frame}))];
 // locator.or() 在多个候选同时命中时触发 Playwright 严格模式，映射为 LOCATOR_AMBIGUOUS。
 return candidates.reduce((a,b)=>a.or(b));
}

export async function runBusinessPlaywright(compiled,request,{createBrowser,clock=()=>performance.now()}={}){
 if(!createBrowser){const {chromium}=await import('playwright');createBrowser=()=>chromium.launch(launchOptions())}
 const started=clock(),session='ba-pw-'+randomUUID();
 const report={taskId:randomUUID(),systemId:compiled.systemId,businessId:compiled.businessId,configDigest:compiled.digest,session,
  status:'STOPPED',phase:'PRECHECK',login:'NOT_RUN',identityVerification:'NOT_REQUIRED',navigation:'NOT_RUN',completedStages:[],fields:[],failedStep:null,
  notExecuted:compiled.stages.map(s=>s.id),writes:[],cleanup:'NOT_NEEDED',modelCallsFromProgram:0,externalModelCalls:null,userElapsedMs:null,
  metrics:{cliCalls:0,cliSubprocessCalls:0,apiCalls:0,apiElapsedMs:0,browserCommands:0,snapshots:0,batches:0,readbacks:0,identityChecks:0,components:[],phases:[]},
  programElapsedMs:0,submissionAuthorized:false,executionEngine:'PLAYWRIGHT_LIBRARY'};
 if(compiled.knowledgeVersion===2){report.knowledgeVersion=2;report.planDigest=compiled.planDigest;report.knowledgeSources=compiled.knowledgeSources;report.stageSources=compiled.stageSources}
 let browser,context,page,input,deadline=Infinity,where='input',measurement=null;
 const taskDeadline=started+600000;
 const remaining=(cap=30000)=>{const n=Math.ceil(Math.min(deadline,taskDeadline)-clock());if(n<=0)fail('STAGE_TIMEOUT');return Math.min(cap,Math.max(1,n))};
 const sample=()=>({at:clock(),apiCalls:report.metrics.apiCalls,apiElapsedMs:report.metrics.apiElapsedMs,readbacks:report.metrics.readbacks});
 function phaseDelta(before){return {apiCalls:report.metrics.apiCalls-before.apiCalls,apiElapsedMs:Math.round(report.metrics.apiElapsedMs-before.apiElapsedMs),readbacks:report.metrics.readbacks-before.readbacks,elapsedMs:Math.round(clock()-before.at)}}
 function measure(kind,stage){if(measurement)report.metrics.phases.push({kind:measurement.kind,stage:measurement.stage,...phaseDelta(measurement.before)});measurement=kind?{kind,stage,before:sample()}:null}
 async function api(fn,cap){
  report.metrics.apiCalls++;report.metrics.browserCommands++;const t=clock();
  try{return await fn()}catch(e){if(process.env.BA_PW_TRACE==='1')console.error('PW_TRACE',String(e?.message??e).slice(0,500));const c=classify(e);const err=Error(c);err.code=c;err.detail=detail(e);throw err}
  finally{report.metrics.apiElapsedMs+=Math.round(clock()-t)}
 }
 function assertOrigin(){const u=new URL(page.url());if(u.origin!==input.origin)fail('PAGE_SCOPE_MISMATCH')}
 // 自动重试断言：仅用于业务状态/回读的收敛判断，短间隔有界，不替代 Playwright 自动等待。
 async function assertRetry(fn,timeout=remaining(),interval=20){
  const end=Math.min(deadline,taskDeadline,clock()+timeout);
  let last,iterations=0;
  while(true){
   if(++iterations>400)break;
   try{last=await fn();if(last&&last.ok!==false)return last}catch(e){if(['STAGE_TIMEOUT','ACTION_TIMEOUT','BROWSER_CLOSED','PAGE_CHANGED_DURING_ACTION'].includes(classify(e)))throw e;last=e}
   if(clock()>=end)break;
   const wait=Math.min(interval,Math.max(1,end-clock()));
   await new Promise(r=>setTimeout(r,wait));
  }
  return last&&last.ok===false?null:(last??null);
 }
 function markerLocator(m){
  // marker.locator 已由编译器包含 page scope，不再叠加，避免重复作用域。
  if(m.namePattern){
   const base=m.locator.scope?page.locator(m.locator.scope):page;
   return base.getByRole(m.locator.role,{name:m.namePattern});
  }
  return toLocator(page,m.locator);
 }
 async function markerState(m,timeout=remaining(),required=false){
  const loc=markerLocator(m);
  const exp=m.expected;
  const t=Math.min(timeout,remaining());
  const waitState={visible:'visible',hidden:'hidden',present:'attached',absent:'detached'}[exp];
  if(waitState){
   try{await api(()=>loc.waitFor({state:waitState,timeout:t}),t);return true}
   catch(e){if(required)throw e;return false}
  }
  const check=async()=>{
   const count=await api(()=>loc.count(),t);
   if(count>1)fail('LOCATOR_AMBIGUOUS');
   if(count===0)return false;
   if(['checked','unchecked','enabled','disabled','text-match'].includes(exp)){
    if(exp==='text-match'){const text=await api(()=>loc.textContent({timeout:t}),t);return m.pattern.test(String(text??''))}
    const prop=exp==='checked'||exp==='unchecked'?'checked':'enabled';
    const val=await api(()=>prop==='checked'?loc.isChecked({timeout:t}):loc.isEnabled({timeout:t}),t);
    return exp==='unchecked'||exp==='disabled'?val===false:val===true;
   }
   // passive states: authenticated / logged-out / failed / expired / initialized
   return true;
  };
  // 被动状态标记是一次性存在性事实，不需要轮询等待；外部业务流程按需自行有界重试。
  const result=await check();
  return result?true:(required?fail('STATE_TIMEOUT'):false);
 }
 async function pageReady(p,timeout=remaining()){
  if(!p)return true;
  const scopes=[...new Set([...(p.parentScopes??[]),p.scope,p.readyScope].filter(Boolean))];
  if(scopes.length>64)fail('PAGE_SCOPE_LIMIT');
  for(const s of scopes){
   const loc=page.locator(s);
   const ok=await assertRetry(async()=>{
    const n=await api(()=>loc.count(),timeout);
    if(n>1)fail('LOCATOR_AMBIGUOUS');
    if(n===0)return {ok:false};
    return {ok:await api(()=>loc.isVisible(),timeout)};
   },timeout);
   if(!ok)return false;
  }
  for(const f of p.features??[]){if(!await markerState({locator:f,expected:'visible',page:p},Math.min(5000,remaining()),false))return false}
  return true;
 }
 async function checkSession(){
  const l=compiled.login;
  if(!page||page.isClosed())fail('BROWSER_CLOSED');
  assertOrigin();
  const snapText=await api(()=>page.locator('body').innerText({timeout:3000}).catch(()=>''),3000);
  const refs={};if(l.failure&&await markerState(l.failure,400,false))fail('LOGIN_FAILED');
  if(l.expired&&await markerState(l.expired,400,false))fail('LOGIN_EXPIRED');
  if(captchaFailurePresent(refs,snapText))fail('CAPTCHA_REQUEST_FAILED');
  if(sessionExpired(refs,snapText))fail('LOGIN_EXPIRED');
  if(l.page?.features){const loginVisible=await Promise.all(l.page.features.map(f=>markerState({locator:f,expected:'visible',page:l.page},200,false)));if(loginVisible.every(Boolean))fail('LOGIN_EXPIRED')}
 }
 async function readBack(r){
  const v=r.observe?input.expected[r.parameter]:input.data[r.parameter];
  const loc=toLocator(page,r.locator);
  const method=r.method??(r.type==='boolean'?'checked':'value');
  let actual,ok=false;
  if(method==='titles'){
   const titles=await api(()=>loc.evaluateAll(els=>els.map(e=>e.getAttribute('title'))));
   const expected=Array.isArray(v)?v:[v];
   actual=titles;ok=titles.length===expected.length&&expected.every(x=>titles.includes(String(x)));
  }else if(method==='range'){
   const end=toLocator(page,r.end);
   const a=await api(()=>loc.inputValue()),b=await api(()=>end.inputValue());
   actual=[a,b];ok=Array.isArray(v)&&a===pickerText(v[0])&&b===pickerText(v[1]);
  }else if(method==='checked'){
   actual=await api(()=>loc.isChecked());ok=actual===v;
  }else if(method==='text'){
   actual=await api(()=>loc.textContent());
   const expected=r.compare==='label'?(compiled.displayLabels.get(r.parameter)?.get(v)??String(v)):String(v);
   ok=r.valueRule?valueMatches(actual,expectedValue(r.valueRule,v)):String(actual??'').trim()===expected.trim();
  }else{
   actual=await api(()=>loc.inputValue());
   const expected=r.compare==='label'?(compiled.displayLabels.get(r.parameter)?.get(v)??String(v)):String(v);
   ok=r.valueRule?valueMatches(actual,expectedValue(r.valueRule,v)):actual===expected||r.type==='datetime'&&actual===pickerText(v);
  }
  report.metrics.readbacks++;
  return {state:'PRESENT',ok,actual};
 }
 async function assertReadback(r,timeout=remaining()){
  const end=Math.min(deadline,taskDeadline,clock()+timeout);
  let last;
  await checkSession();
  while(true){
   assertOrigin();
   const res=await readBack(r);
   last=res;
   if(res.ok&&(!r.settled||await markerState(r.settled,1000,false))){report.fields.push({stage:report.phase,parameter:r.parameter,result:'VERIFIED',final:false,method:r.method,...(r.observe?{observe:true}:{}),...(r.rowRef?{rowRef:r.rowRef}:{})});return res}
   if(clock()>=end)break;
   await new Promise(r=>setTimeout(r,50));
  }
  report.fields.push({stage:report.phase,parameter:r.parameter,result:'FAILED',final:false,method:r.method,...(r.observe?{observe:true}:{}),...(r.rowRef?{rowRef:r.rowRef}:{})});
  where=r.parameter;fail(r.observe?'OBSERVATION_VALUE_MISMATCH':'READBACK_MISMATCH');
 }
 function wanted(a){
  const v=input.data[a.parameter];
  const m=a.dynamic?.modern;
  if(m?.values)return expectedValue(m.values,v);
  if(a.dynamic?.labels?.size)return {value:v,label:a.dynamic.labels.get(v)??String(v),query:null};
  const label=compiled.displayLabels.get(a.parameter)?.get(v)??String(v);
  return {value:v,label,query:label};
 }
 async function popupOf(a){
  const d=a.dynamic;
  const scope=page.locator(d.scope);
  const n=await api(()=>scope.count());
  if(n>1)fail('DROPDOWN_SCOPE_AMBIGUOUS');
  if(n===0)return null;
  const inputLoc=d.search??d.association;
  if(inputLoc){
   const assoc=toLocator(page,inputLoc);
   const id=await api(()=>assoc.getAttribute('aria-controls')).catch(()=>null);
   if(id&&/^[a-zA-Z0-9_-]+$/.test(id)){
    const linked=page.locator(d.scope+':has([id="'+id+'"])');
    const cnt=await api(()=>linked.count());
    if(cnt===1){
     // 弹层入场动画首帧可能尚未具备可见性，使用有界自动等待而非立即判定外来弹层。
     const shown=await assertRetry(async()=>({ok:await api(()=>linked.isVisible())}),Math.min(3000,remaining()),30);
     if(shown)return linked;
    }
    fail('DROPDOWN_FOREIGN_OPEN');
   }
  }
  return await api(()=>scope.isVisible())?scope:null;
 }
 async function selectedText(a){
  const m=a.dynamic?.modern;
  if(!m)return null;
  const loc=toLocator(page,m.selectedLocator);
  const n=await api(()=>loc.count());
  if(n>1)fail('DROPDOWN_SELECTED_AMBIGUOUS');
  if(n===0)return null;
  return await api(()=>loc.textContent());
 }
 async function scrollToOption(popup,option,scrollCss,maxScroll=8,step=128){
  if(option&&await api(()=>option.count())===1&&await api(()=>option.isVisible()))return option;
  if(!scrollCss)return option;
  const holder=popup.locator(scrollCss);
  if(await api(()=>holder.count())!==1)fail('DROPDOWN_SCOPE_AMBIGUOUS');
  for(let i=0;i<=maxScroll;i++){
   if(option&&await api(()=>option.count())===1&&await api(()=>option.isVisible()))return option;
   await api(()=>holder.hover());
   await api(()=>page.mouse.wheel(0,step));
  }
  return option&&await api(()=>option.count())===1&&await api(()=>option.isVisible())?option:null;
 }
 async function matchOption(popup,a,want){
  const d=a.dynamic,m=d.modern;
  const optCss=m?.optionCss??d.optionCss??'[role="option"]';
  const base=popup.locator(optCss);
  const attr=m?.optionMatch?.source==='title'?'title':m?.optionMatch?.source==='aria-label'?'aria-label':null;
  let option=null;
  if(attr&&want.label!==null&&want.label!==undefined){
   option=popup.locator(optCss+'['+attr+'="'+want.label.replace(/"/g,'\\"')+'"]');
  }else if(attr&&want.codeName){
   const prefix=(want.codeName.order==='code-name')===(want.codeName.inputPart==='code');
   const key=prefix?String(want.value)+want.codeName.separator:want.codeName.separator+String(want.value);
   option=popup.locator(optCss+'['+attr+(prefix?'^=':'$=')+'"'+key.replace(/"/g,'\\"')+'"]');
  }else{
   const role=d.optionRole??'option';
   option=base.getByRole(role,{name:want.label??String(want.value),exact:true});
  }
  const n=await api(()=>option.count());
  if(n>1)fail('DROPDOWN_OPTION_AMBIGUOUS');
  if(n===0)return null;
  const disabled=await api(()=>option.getAttribute('aria-disabled'));
  if(disabled==='true')fail('DROPDOWN_OPTION_DISABLED');
  return await scrollToOption(popup,option,m?.scrollCss??d.scrollCss,m?.maxScroll??d.maxScroll,m?.scrollStep??96);
 }
 async function activeExact(popup,a,want){
  const d=a.dynamic,m=d?.modern;
  const attr=m?.optionMatch?.source==='title'?'title':m?.optionMatch?.source==='aria-label'?'aria-label':null;
  let active;
  if(m?.activeOptionCss){
   active=popup.locator(m.activeOptionCss);
   if(await api(()=>active.count())!==1)return false;
   const actual=attr?await api(()=>active.getAttribute(attr)):await api(()=>active.textContent());
   return valueMatches(actual,want);
  }
  const inputLoc=d.search??d.association;
  const input=inputLoc?toLocator(page,inputLoc):null;
  const id=input?await api(()=>input.getAttribute('aria-activedescendant')).catch(()=>null):null;
  if(!id||!/^[-a-zA-Z0-9_]+$/.test(id))return false;
  active=popup.locator('[id="'+id+'"][role="'+(m?.optionRole??d.optionRole??'option')+'"]');
  if(await api(()=>active.count())!==1)return false;
  // aria-activedescendant 指向独立的无障碍选项节点，其标签在 aria-label 或文本中，
  // 而不是可见候选项的 title 属性。
  const actual=await api(()=>active.getAttribute('aria-label'))??await api(()=>active.getAttribute(attr??'title'))??await api(()=>active.textContent());
  return valueMatches(actual,want);
 }
 async function dynamicSelect(a,stage){
  const d=a.dynamic,m=d.modern,want=wanted(a);
  const control=toLocator(page,a.locator);
  const searchLoc=d.search?toLocator(page,d.search):null;
  const isSelected=async()=>{
   if(m&&m.selectedLocator){const text=await selectedText(a);return text!==null&&valueMatches(text,want)}
   if(d.selectedCss){const tags=page.locator(d.selectedCss);const n=await api(()=>tags.count());return n>0&&valueMatches(await api(()=>tags.first().getAttribute('title')),want)}
   return false;
  };
  if(await isSelected())return false;
  const exact=!!(m&&m.exactMarkers&&Object.keys(m.exactMarkers).length);
  if(await popupOf(a))fail('DROPDOWN_FOREIGN_OPEN');
  where=a.target+'.open';
  if(exact)await api(()=>searchLoc?searchLoc.focus({timeout:remaining()}):control.click({timeout:remaining()}));
  else{
   await api(()=>control.click({timeout:remaining()}));
   const popupReady=await assertRetry(async()=>({ok:!!(await popupOf(a))}),Math.min(8000,remaining()));
   if(!popupReady)fail('DROPDOWN_SCOPE_NOT_FOUND');
  }
  const query=want.query??want.label;
  if(searchLoc&&query!==null&&query!==undefined&&m?.inputMode!=='none'){
   where=a.target+'.search';
   if(m?.inputMode==='type')await api(()=>searchLoc.pressSequentially(String(query),{delay:m.typeDelayMs??0}));
   else await api(()=>searchLoc.fill(String(query)));
  }
  if(exact){
   where=a.target+'.search';
   // exactMarkers 的值为 stage.page.locators 槽位键，须解析为真实定位器后再判断。
   const markerFor=k=>{const slot=m.exactMarkers[k],loc=slot&&stage?.page?.locators?.[slot];return loc?{locator:loc,expected:'visible'}:null};
   const rejectMarker=markerFor('reject'),loadingMarker=markerFor('loading'),readyMarker=markerFor('ready');
   const ready=await assertRetry(async()=>{
    if(rejectMarker&&await markerState(rejectMarker,100,false))fail('DROPDOWN_OPTION_NOT_FOUND');
    if(loadingMarker&&await markerState(loadingMarker,100,false))return {ok:false};
    return {ok:!readyMarker||m.exactInput?.readyMode==='commit-probe'||await markerState(readyMarker,100,false)};
   },Math.min(10000,remaining()));
   if(!ready)fail('DROPDOWN_SEARCH_NOT_READY');
   where=a.target+'.commit';
   if(searchLoc)await api(()=>searchLoc.press('Enter'));
   else await api(()=>control.press('Enter'));
  }else{
   const popup=await popupOf(a);if(!popup)fail('DROPDOWN_SCOPE_LOST');
   where=a.target+'.option';
   const found=await assertRetry(async()=>({ok:!!(await matchOption(popup,a,want))}),Math.min(10000,remaining()));
   if(!found)fail('DROPDOWN_OPTION_NOT_FOUND');
   const target=await matchOption(popup,a,want);
   const keyboard=m?.strategy==='keyboard'||m?.strategy==='type-enter'||d.strategy==='keyboard';
   const activeRequired=m?.commitEvidence==='active-exact'||m?.commitEvidence==='unique-exact-active-owner';
   if(keyboard){
    where=a.target+'.keyboard';
    const input=searchLoc??control;
    if(activeRequired){
     const ready=await assertRetry(async()=>({ok:await activeExact(popup,a,want)}),Math.min(8000,remaining()));
     if(!ready)fail('DROPDOWN_ACTIVE_OPTION_NOT_FOUND');
    }
    await api(()=>input.press('Enter'));
   }else{
    where=a.target+'.click';
    // 声明 click-then-keyboard 的虚拟列表可能被透明遮罩覆盖，短时有界点击后立即走键盘协议。
    const clickTimeout=m?.strategy==='click-then-keyboard'?Math.min(1200,remaining()):remaining();
    try{await api(()=>target.click({timeout:clickTimeout}))}
    catch(e){
     if(classify(e)!=='ACTION_TIMEOUT'||m?.strategy!=='click-then-keyboard')throw e;
     const input=searchLoc??control,limit=m.maxKeys??0;
     let matched=false;
     for(let i=0;i<=limit;i++){
      if(await activeExact(popup,a,want)){matched=true;break}
      if(i===limit)break;
      await api(()=>input.press('ArrowDown'));
     }
     if(!matched)fail('DROPDOWN_ACTIVE_OPTION_NOT_FOUND');
     await api(()=>input.press('Enter'));
    }
   }
  }
  where=a.target+'.readback';
  const verified=await assertRetry(async()=>{
   const r=a.readback;if(r)return {ok:(await readBack(r)).ok};
   return {ok:await isSelected()};
  },Math.min(10000,remaining()));
  if(!verified)fail('READBACK_MISMATCH');
  const open=await popupOf(a);
  if(open&&(m?.closeMode==='verified-blur'||m?.closeMode==='verified-escape')){
   if(m.closeMode==='verified-blur'&&searchLoc)await api(()=>searchLoc.press('Tab'));
   else await api(()=>page.keyboard.press('Escape'));
  }
  return true;
 }
 // 非 modern 的动态下拉框：支持单选、多选集合、清除已有标签与逐项回读。
 async function extendedSelect(a){
  const d=a.dynamic;
  const values=d.multiple?input.data[a.parameter]:[input.data[a.parameter]];
  const labels=values.map(v=>d.labels?.[v]??String(v));
  const selectedSel=a.locator.scope+' '+(d.selectedCss??'.ant-select-selection-item');
  const titles=async()=>await api(()=>page.locator(selectedSel).evaluateAll(els=>els.map(e=>e.getAttribute('title'))));
  const setMatches=(got,want)=>got.length===want.length&&want.every(x=>got.includes(x));
  const current=await titles();
  if(d.multiple?setMatches(current,labels):current.includes(labels[0]))return false;
  if(d.multiple&&current.length){
   await api(()=>toLocator(page,a.locator).hover({timeout:remaining()}));
   if(d.removeCss)await api(()=>page.locator(a.locator.scope+' '+d.removeCss).click({timeout:remaining()}));
   if((await titles()).length)fail('DROPDOWN_CLEAR_FAILED');
  }
  const control=toLocator(page,a.locator);
  for(const label of labels){
   where=a.target+'.open';
   if(!await popupOf(a))await api(()=>control.click({timeout:remaining()}));
   const popup=await assertRetry(async()=>{const p=await popupOf(a);return {ok:!!p,popup:p}},Math.min(8000,remaining()));
   if(!popup?.popup)fail('DROPDOWN_SCOPE_NOT_FOUND');
   where=a.target+'.option';
   const opt=popup.popup.locator((d.optionCss??'.ant-select-item-option')+'[title='+JSON.stringify(label)+']');
   const found=await assertRetry(async()=>({ok:await api(()=>opt.count())===1&&await api(()=>opt.isVisible())}),Math.min(8000,remaining()));
   if(!found)fail('DROPDOWN_OPTION_NOT_FOUND');
   where=a.target+'.click';
   let clicked=false;
   for(let attempt=0;attempt<3;attempt++){
    if((await titles()).includes(label)){clicked=true;break}
    if(!await popupOf(a))fail('DROPDOWN_SCOPE_LOST');
    try{
     await api(()=>opt.click({timeout:Math.min(3000,remaining())}));
     clicked=true;break;
    }catch(e){
     if(classify(e)!=='ACTION_TIMEOUT')throw e;
     if((await titles()).includes(label)){clicked=true;break}
    }
   }
   if(!clicked)fail('DROPDOWN_CLICK_FAILED');
   const ok=await assertRetry(async()=>({ok:(await titles()).includes(label)}),Math.min(6000,remaining()));
   if(!ok)fail('READBACK_MISMATCH');
  }
  where=a.target+'.close';
  if(d.multiple&&await popupOf(a))await api(()=>page.keyboard.press('Escape'));
  const closed=await assertRetry(async()=>({ok:!(await popupOf(a))}),Math.min(6000,remaining()));
  if(!closed)fail('DROPDOWN_NOT_CLOSED');
  if(d.multiple&&!setMatches(await titles(),labels))fail('READBACK_MISMATCH');
  return true;
 }
 async function pickerAction(a){
  const p=a.picker,raw=input.data[a.parameter],values=Array.isArray(raw)?raw:[raw];
  const loc=toLocator(page,a.locator),end=p.end?toLocator(page,p.end):null;
  if(p.mode==='input'){
   for(let i=0;i<values.length;i++){
    const target=i===0?loc:end;
    await api(()=>target.fill(pickerText(values[i])));
    await api(()=>target.press(p.commit??'Tab'));
   }
   return;
  }
  const popup=page.locator(p.scope);
  where=a.target+'.open';
  await api(()=>loc.click({timeout:remaining()}));
  await assertRetry(async()=>({ok:await api(()=>popup.isVisible().catch(()=>false))}),Math.min(8000,remaining()))||fail('PICKER_SCOPE_NOT_FOUND');
  const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  for(let i=0;i<values.length;i++){
   if(i>0&&!await api(()=>popup.isVisible().catch(()=>false)))await api(()=>(end??loc).click({timeout:remaining()}));
   const v=values[i],parts=String(v).split('T');
   if(p.type!=='time'&&parts[0]){
    const date=parts[0],goal=date.slice(0,7);
    for(let step=0;step<150;step++){
     const cell=popup.locator('td[title="'+date+'"].ant-picker-cell-in-view:not(.ant-picker-cell-disabled)');
     if(await api(()=>cell.count())===1&&await api(()=>cell.isVisible())){await api(()=>cell.click());break}
     const header=popup.locator('.ant-picker-date-panel .ant-picker-header-view');
     const text=await api(()=>header.textContent());
     const mth=String(text??'').match(/([A-Za-z]{3})\s*(\d{4})/);
     if(!mth||!months.includes(mth[1]))fail('PICKER_MONTH_UNSUPPORTED');
     const current=mth[2]+'-'+String(months.indexOf(mth[1])+1).padStart(2,'0');
     if(current===goal)fail('PICKER_DATE_DISABLED_OR_MISSING');
     const delta=(Number(goal.slice(0,4))-Number(current.slice(0,4)))*12+Number(goal.slice(5))-Number(current.slice(5));
     const btn=delta>=12?'.ant-picker-header-super-next-btn':delta<=-12?'.ant-picker-header-super-prev-btn':delta>0?'.ant-picker-header-next-btn':'.ant-picker-header-prev-btn';
     await api(()=>popup.locator('.ant-picker-date-panel '+btn).click());
    }
   }
   if(p.type==='time'||p.type.startsWith('datetime')){
    const time=p.type==='time'?v:parts[1];
    if(!time)continue;
    const cols=['hour','minute','second'];
    for(let k=0;k<3;k++){
     const sel=popup.locator('.ant-picker-time-panel-column[data-type="'+cols[k]+'"] li[data-value="'+Number(time.split(':')[k]??0)+'"]:not(.ant-picker-time-panel-cell-disabled)');
     if(await api(()=>sel.count())===0)fail('PICKER_TIME_DISABLED');
     await api(()=>sel.click());
    }
    const ok=popup.locator('.ant-picker-ok button:not([disabled])');
    if(await api(()=>ok.count())===1)await api(()=>ok.click());
   }
  }
  await assertRetry(async()=>({ok:!await api(()=>popup.isVisible().catch(()=>false))}),Math.min(8000,remaining()))||fail('PICKER_NOT_CLOSED');
 }
 async function rowInventory(pageDef,rowSet){
  const table=toLocator(page,rowSet.table.locator??rowSet.table);
  const rows=table.locator(rowSet.rowsCss);
  const n=await api(()=>rows.count());
  if(n>rowSet.maxRows)fail('ROW_LIMIT');
  if(!n)return [];
  const attr=rowSet.identity.attribute??'data-row-key';
  const t=rowSet.table.locator??rowSet.table;
  const tcss=t.css??(t.testid?'[data-testid="'+t.testid+'"]':t.id?'[id="'+t.id+'"]':null);
  const tableSel=tcss?(t.scope?t.scope+' ':'')+tcss:null;
  const prefix=tableSel?tableSel+' ':'';
  const out=[];
  for(let i=0;i<n;i++){
   const row=rows.nth(i);
   const handle=await api(()=>row.getAttribute(attr));
   if(!handle)fail('ROW_IDENTITY_UNSUPPORTED');
   let identity=handle;
   if(rowSet.identity.mode==='cell-text-difference'&&rowSet.identity.keyCellCss){
    identity=String(await api(()=>row.locator(rowSet.identity.keyCellCss).textContent())).trim();
   }
   if(!/^[a-zA-Z0-9_.:-]+$/.test(handle))fail('ROW_IDENTITY_UNSUPPORTED');
   out.push({identity,handle,attribute:attr,scope:prefix+rowSet.rowsCss+'['+attr+'="'+handle+'"]'});
  }
  if(new Set(out.map(r=>r.identity)).size!==n)fail('ROW_IDENTITY_AMBIGUOUS');
  return out;
 }
 const rowAliases=new Map();
 function rowBoundLocator(l,pageDef,scope){
  const base=pageDef.scope??'';
  const relative=l.scope===base?'':l.scope?.startsWith(base+' ')?l.scope.slice(base.length+1):null;
  if(relative===null)fail('ROW_SCOPE_INVALID');
  return {...l,scope:relative?scope+' '+relative:scope};
 }
 async function bindRow(obj,pageDef){
  if(!obj?.rowRef)return obj;
  const entry=rowAliases.get(obj.rowRef);if(!entry||entry.page.id!==pageDef.id)fail('ROW_ALIAS_UNBOUND');
  const scope=entry.row?.scope;
  if(!scope)fail('ROW_ALIAS_UNBOUND');
  const out={...obj,locator:rowBoundLocator(obj.locator,pageDef,scope)};
  if(obj.end)out.end=rowBoundLocator(obj.end,pageDef,scope);
  if(obj.settled?.locator)out.settled={...obj.settled,locator:rowBoundLocator(obj.settled.locator,pageDef,scope)};
  return out;
 }
 async function dispatchAction(a,stage){
  where=a.target??a.parameter??'dispatch';
  if(a.kind==='click'||a.kind==='navigate'){
   const loc=toLocator(page,a.locator);
   await api(()=>loc.click({timeout:remaining()}));
   return;
  }
  if(a.kind==='nav-fill'){await api(()=>toLocator(page,a.locator).fill(a.keyword));return}
  if(a.kind==='nav-press'){
   const loc=toLocator(page,a.locator);
   const val=await api(()=>loc.inputValue());
   if(val!==a.keyword)fail('NAV_SEARCH_VALUE_MISMATCH');
   await api(()=>loc.press('Enter'));
   return;
  }
  if(a.kind==='choose'){
   const choice=a.choices.find(c=>Object.is(c.option,input.data[a.parameter]));
   if(!choice)fail('INPUT_INVALID',a.parameter);
   await api(()=>toLocator(page,choice.locator).click({timeout:remaining()}));
   return;
  }
  if(a.kind==='add-row'){
   const before=await rowInventory(stage.page,a.rowSet);
   rowAliases.set(a.alias,{before,rowSet:a.rowSet,page:stage.page});
   report.metrics.rowAdds??=[];
   report.metrics.rowAdds.push({alias:a.alias,attempts:1,beforeCount:before.length});
   await api(()=>toLocator(page,a.locator).click({timeout:remaining()}));
   return;
  }
  if(a.kind==='row-click'){
   const rows=await rowInventory(stage.page,a.rowSet);
   const key=a.rowKey??String(input.data[a.rowKeyParam]);
   const hit=rows.filter(r=>r.identity===key);
   if(hit.length!==1)fail(hit.length?'ROW_IDENTITY_AMBIGUOUS':'ROW_NOT_FOUND');
   const baseScope=stage.page.scope??'';
   const relative=a.locator.scope===baseScope?'':a.locator.scope.slice(baseScope.length+1);
   const action={...a.locator,scope:relative?hit[0].scope+' '+relative:hit[0].scope};
   await api(()=>toLocator(page,action).click({timeout:remaining()}));
   return;
  }
  const loc=toLocator(page,a.locator);
  if(a.kind==='fill'){await api(()=>loc.fill(String(input.data[a.parameter]),{timeout:remaining()}));return}
  if(a.kind==='select'){await api(()=>loc.selectOption(String(input.data[a.parameter]),{timeout:remaining()}));return}
  if(a.kind==='check'||a.kind==='uncheck'){
   const v=input.data[a.parameter];
   if(a.locator.role==='radio'&&v===false)fail('CONFIG_INCOMPLETE','radioFalse');
   await api(()=>v===false?loc.uncheck({timeout:remaining()}):loc.check({timeout:remaining()}));return;
  }
  if(a.kind==='dynamic-select'){await (a.dynamic?.modern?dynamicSelect:extendedSelect)(a,stage);return}
  if(a.kind==='picker'){await pickerAction(a);return}
  fail('CONFIG_INCOMPLETE','unsupportedAction');
 }
 async function authenticate(){
  const l=compiled.login,mode=l.mode??'request-captcha';
  const authPage=l.page??{features:l.features??[],scope:null,readyScope:null};
  where='loginPage';
  await api(()=>page.goto(input.address,{waitUntil:'domcontentloaded',timeout:remaining(60000)}));
  if(l.success&&await markerState(l.success,300,false)){report.login='VERIFIED';return}
  if(l.features?.length){for(const f of l.features)await markerState({locator:f,expected:'visible',page:authPage},remaining(15000),true)}
  const ctrl=k=>toLocator(page,l.locators[k]);
  const fillCred=async(k)=>{
   where=k;const loc=ctrl(k);
   await api(()=>loc.fill(input.credential[k],{timeout:remaining()}));
  };
  for(const k of ['username','password',...(mode==='fixed-captcha'?['captcha']:[])])await fillCred(k);
  if(mode==='request-captcha'){
   where='captchaRequest';await api(()=>ctrl('captchaRequest').click({timeout:remaining()}));
   where='captchaReady';if(l.ready){const ready=await assertRetry(async()=>({ok:await markerState(l.ready,500,false)}),Math.min(l.ready.timeoutMs??15000,remaining()));if(!ready)fail('CAPTCHA_READY_TIMEOUT')}
   await fillCred('captcha');
  }
  where='loginSubmit';
  await api(()=>ctrl('login').click({timeout:remaining()}));
  where='loginResult';
  if(l.failure&&await markerState(l.failure,300,false))fail('LOGIN_FAILED');
  if(l.success){
   const ok=await assertRetry(async()=>({ok:await markerState(l.success,400,false)}),Math.min(l.success.timeoutMs??15000,remaining()));
   if(!ok)fail('AUTH_SUCCESS_MARKER_NOT_RECOGNIZED');
  }
  report.login='VERIFIED';
 }
 try{
  input=normalizeInput(compiled,request);
  if(request.mode!==undefined&&request.mode!=='prepare')fail('MODE_INVALID');
  browser=await api(()=>createBrowser());
  context=await api(()=>browser.newContext({ignoreHTTPSErrors:input.ignoreHttpsErrors}));
  page=await api(()=>context.newPage());
  report.httpsCertificateMode=new URL(input.address).protocol==='http:'?'NOT_APPLICABLE':input.ignoreHTTPSErrors?'IGNORE_TEST_CERTIFICATE_ERRORS':'VERIFY';
  report.phase='LOGIN';measure('authentication','LOGIN');deadline=clock()+120000;
  await authenticate();
  if(compiled.authOnly){
   report.phase='AUTHENTICATED';report.status='AUTHENTICATED';report.cleanup='CLOSED_AFTER_AUTHENTICATION';report.authId=compiled.authId;
  }else{
   for(let i=0;i<compiled.stages.length;i++){
    const stage=compiled.stages[i];
    measure(compiled.stageSources?.[stage.id]?.asset?.kind==='navigation'?'navigation':stage.actions.length?'field':'readback',stage.id);
    report.phase=stage.id;where='page';deadline=clock()+stage.timeoutMs;
    if(!stage.dependsOn.every(d=>report.completedStages.includes(d)))fail('STAGE_DEPENDENCY_MISSING');
    await checkSession();
    if(!await pageReady(stage.page,Math.min(10000,remaining())))fail('PAGE_NOT_READY');
    const requested=stage.actions.filter(a=>!(writes.has(a.kind)||a.kind==='choose')||own(input.data,a.parameter));
    where='actions';
    for(const a of requested){
     const began=clock(),before=report.metrics.apiCalls;
     try{await dispatchAction(await bindRow(a,stage.page),stage)}
     finally{report.metrics.components.push({stage:stage.id,kind:a.kind,elapsedMs:Math.round(clock()-began),apiCalls:report.metrics.apiCalls-before})}
    }
    if(requested.some(a=>writes.has(a.kind)||a.kind==='choose'))for(const a of requested)report.writes.push({stage:stage.id,parameter:a.parameter,result:'ACKNOWLEDGED'});
    where='wait';
    if(stage.rowWait){
     const p=rowAliases.get(stage.rowWait);if(!p)fail('ROW_ALIAS_UNBOUND');
     const fresh=await assertRetry(async()=>{
      const rows=await rowInventory(stage.page,p.rowSet);
      for(const old of p.before)if(!rows.some(r=>r.identity===old.identity&&r.handle===old.handle))fail('ROW_ORIGINAL_IDENTITY_CHANGED');
      const added=rows.filter(r=>!p.before.some(o=>o.identity===r.identity));
      if(added.length>1)fail('ROW_NEW_AMBIGUOUS');
      return {ok:added.length===1,row:added[0]};
     },Math.min(10000,remaining()));
     if(!fresh?.row)fail('ROW_NEW_NOT_FOUND');
     p.row=fresh.row;
     report.metrics.rowAdds?.find(x=>x.alias===stage.rowWait&&Object.assign(x,{resolved:true,afterCount:p.before.length+1}));
    }else if(stage.wait){
     const ok=await assertRetry(async()=>({ok:await markerState(stage.wait,400,false)}),Math.min(stage.wait.timeoutMs??15000,remaining()));
     if(!ok)fail('STATE_TIMEOUT');
    }else if(stage.observe){
     await assertReadback(stage.reads[0],Math.min(stage.reads[0].timeoutMs??15000,remaining()));
    }
    where='pageAfter';await checkSession();
    if(!await pageReady(stage.dest,Math.min(10000,remaining())))fail('PAGE_NOT_READY');
    if(opClick(stage.actions[0])&&stage.actions[0].destination)report.navigation='VERIFIED';
    where='readback';if(!stage.observe)for(const r of stage.reads.filter(r=>r.observe||own(input.data,r.parameter)))await assertReadback(await bindRow(r,stage.page),Math.min(10000,remaining()));
    report.completedStages.push(stage.id);report.notExecuted=compiled.stages.slice(i+1).map(s=>s.id);
   }
   measure('final','FINAL');where='final';
   const last=compiled.stages.at(-1);deadline=clock()+last.timeoutMs;
   await checkSession();
   if(!await pageReady(last.dest,Math.min(10000,remaining())))fail('PAGE_NOT_READY');
   for(const r of last.reads)if(r.observe||own(input.data,r.parameter)){
    const res=await assertReadback(await bindRow(r,last.dest),Math.min(10000,remaining()));
    report.fields.push({stage:report.phase,parameter:r.parameter,result:res.ok?'VERIFIED':'FAILED',final:true,method:r.method,...(r.observe?{observe:true}:{}),...(r.rowRef?{rowRef:r.rowRef}:{})});
   }
   if(rowAliases.size){
    for(const [alias,p] of rowAliases){
     const rows=await rowInventory(last.dest,p.rowSet);
     for(const old of p.before)if(!rows.some(r=>r.identity===old.identity&&r.handle===old.handle))fail('ROW_ORIGINAL_IDENTITY_CHANGED');
    }
    report.metrics.originalRowsVerified=rowAliases.size;
   }
   report.phase='FORM_READY';report.status='FORM_READY';report.cleanup='CLOSED_AFTER_FORM_READY';
  }
 }catch(e){
  const c=classify(e);
  report.failedStep={phase:report.phase,step:where,code:c,...(detail(e)?{detail:detail(e)}:{})};
  if(compiled.stages.some(s=>s.id===report.phase)&&!report.completedStages.includes(report.phase)){report.notExecuted=report.notExecuted.filter(x=>x!==report.phase);report.incompleteStage=report.phase}
  if(report.phase==='LOGIN'&&report.login!=='VERIFIED')report.login='FAILED';
 }finally{
  measure(null);
  try{await api(()=>browser?.close(),5000);report.cleanup=report.status==='FORM_READY'?'CLOSED_AFTER_FORM_READY':report.status==='AUTHENTICATED'?'CLOSED_AFTER_AUTHENTICATION':'CLOSED'}catch{report.cleanup='CLOSE_UNCONFIRMED'}
  report.programElapsedMs=Math.round(clock()-started);
 }
 return {...report,executionMode:'DETERMINISTIC',deterministicStatus:report.status,finalBusinessStatus:compiled.authOnly?'NOT_RUN':report.status,
  deterministicCliCalls:0,agentCliCalls:0,agentStatus:'NOT_RUN',totalModelCalls:'UNKNOWN',totalElapsedMs:'UNKNOWN'};
}
export async function logoutBusinessPlaywright(compiled,request,{createBrowser,clock=()=>performance.now()}={}){
 if(!createBrowser){const {chromium}=await import('playwright');createBrowser=()=>chromium.launch(launchOptions())}
 const started=clock(),report={status:'STOPPED',phase:'LOGOUT',systemId:compiled.systemId,businessId:compiled.businessId,modelCallsFromProgram:0,
  metrics:{cliCalls:0,cliSubprocessCalls:0,apiCalls:0,apiElapsedMs:0,browserCommands:0,readbacks:0},cleanup:'NOT_NEEDED',submissionAuthorized:false,executionEngine:'PLAYWRIGHT_LIBRARY'};
 let browser;
 try{
  if(request?.environment!=='test'||request.confirmDigest!==compiled.digest)fail('CONFIRMATION_REQUIRED');
  const out=compiled.logout;if(!out)fail('CONFIG_INCOMPLETE','logout-plan');
  const u=new URL(request.address);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)fail('INPUT_INVALID','logout');
  const input={address:u.href,origin:u.origin,ignoreHTTPSErrors:u.protocol==='https:'&&request.ignoreHttpsErrors!==false};
  browser=await createBrowser();
  const context=await browser.newContext({ignoreHTTPSErrors:input.ignoreHTTPSErrors});
  const page=await context.newPage();
  await page.goto(input.address,{waitUntil:'domcontentloaded',timeout:60000});
  report.metrics.apiCalls++;report.metrics.browserCommands++;
  await toLocator(page,out.control).click({timeout:15000});
  const ok=await assertRetry(async()=>({ok:await markerState({...out.success,page:out.success.page},400,false)}),out.success.timeoutMs??15000);
  if(!ok)fail('LOGOUT_UNKNOWN');
  report.status='LOGGED_OUT';report.cleanup='CLOSED';
 }catch(e){report.failedStep={code:classify(e),...(detail(e)?{detail:detail(e)}:{})}}
 finally{try{await browser?.close()}catch{}report.programElapsedMs=Math.round(clock()-started)}
 return report;
}
