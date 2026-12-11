import { fail } from './types.js';

// 独立合成测试配置，不修改 Mock 的强原子 BrowserAdapter 契约。
// 仅允许固定本地页面、结构化原生命令及确定的合成选择器；无任意 CLI/URL/脚本。
export type ComplexPage = 'complex-menu'|'complex-form';
export type ComplexLocator = {role:string;name:string} | {selector:string};
export type ComplexAction = {kind:'fill'|'select';target:string;parameter:string} | {kind:'click'|'check'|'uncheck';target:string;parameter?:string};
export type ComplexRead = {kind:'value'|'checked';target:string;parameter:string};
export type StateCondition = {target:string;expected:'visible'|'hidden'|'page';timeoutMs:number};
export type ComplexStage = {id:string;page:ComplexPage;dependsOn:string[];features:string[];locators:Record<string,ComplexLocator>;mode:'single'|'batch'|'verify';timeoutMs:number;actions:ComplexAction[];reads:ComplexRead[];waitState?:StateCondition;afterState?:StateCondition;nextPage?:ComplexPage};
export type ComplexPlan = {schemaVersion:1;fixtureOnly:true;data:Record<string,string|boolean>;stages:ComplexStage[]};
const bad=():never=>fail('COMPLEX_CONFIG_INVALID','COMPLEX_CONFIG_INVALID');
const obj=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=='object'||Array.isArray(v))return bad();return v as Record<string,unknown>;};
const exact=(v:Record<string,unknown>,required:string[],optional:string[]=[])=>{if(required.some(k=>!Object.hasOwn(v,k))||Object.keys(v).some(k=>!required.includes(k)&&!optional.includes(k)))bad();};
const key=(v:unknown):string=>typeof v==='string'&&/^[a-z][a-z0-9-]{0,39}$/.test(v)?v:bad();
const page=(v:unknown):ComplexPage=>v==='complex-menu'||v==='complex-form'?v:bad();
const name=(v:unknown):string=>typeof v==='string'&&v.length>0&&v.length<=128&&!/[\u0000-\u001f\u007f]/.test(v)?v:bad();
const selectorSet=new Set(['#fixture-date','#fixture-time','#fixture-extra','#fixture-popup-heading','#fixture-form-heading','#fixture-confirmed','#fixture-popup']);
export function fixtureSelector(v:unknown):string{if(typeof v!=='string'||!selectorSet.has(v))return bad();return v;}
const roleSet=new Set(['heading','link','button','textbox','combobox','checkbox','radio']);
const arr=(v:unknown,max:number):unknown[]=>Array.isArray(v)&&v.length<=max?v:bad();
export function validateComplexPlan(raw:string):Readonly<ComplexPlan>{
  // 只接收有界 JSON 文本；解析后独立冻结，禁止运行期改写。
  if(typeof raw!=="string"||Buffer.byteLength(raw)>64000)bad();let parsed:unknown;try{parsed=JSON.parse(raw);}catch{return bad();}
  const freeze=(v:unknown,depth=0):unknown=>{if(depth>12)bad();if(v&&typeof v==='object'){for(const k of Object.keys(v)){if(['__proto__','constructor','prototype'].includes(k))bad();freeze((v as Record<string,unknown>)[k],depth+1);}Object.freeze(v);}return v;};
  const p=obj(freeze(parsed));exact(p,['schemaVersion','fixtureOnly','data','stages']);if(p.schemaVersion!==1||p.fixtureOnly!==true)bad();
  const data=obj(p.data);if(!Object.keys(data).length||Object.keys(data).length>32)bad();
  for(const [k,v] of Object.entries(data)){key(k);if(typeof v!=='boolean'&&(typeof v!=='string'||!v.length||v.length>256||v.startsWith('-')||/[\u0000-\u001f\u007f]/.test(v)))bad();}
  const stages=arr(p.stages,20);if(!stages.length)bad();const ids=new Set<string>();let expected:ComplexPage='complex-menu';
  const written=new Map<string,{kind:string;signature:string}>();
  const signatureOf=(l:Record<string,unknown>)=>l.selector?String(l.selector):String(l.role)+'|'+String(l.name);const observed=new Set<string>();
  for(const item of stages){
    const s=obj(item);exact(s,['id','page','dependsOn','features','locators','mode','timeoutMs','actions','reads'],['waitState','afterState','nextPage']);
    const id=key(s.id);if(ids.has(id)||page(s.page)!==expected)bad();
    const deps=arr(s.dependsOn,20).map(key);if(new Set(deps).size!==deps.length||deps.some(d=>!ids.has(d))||(ids.size>0&&!deps.includes([...ids].at(-1)!)))bad();ids.add(id);
    const loc=obj(s.locators);if(!Object.keys(loc).length||Object.keys(loc).length>40)bad();const signatures=new Set<string>();
    for(const [k,x] of Object.entries(loc)){key(k);const l=obj(x);let signature:string;if(Object.hasOwn(l,'selector')){exact(l,['selector']);signature=fixtureSelector(l.selector);}else{exact(l,['role','name']);if(typeof l.role!=='string'||!roleSet.has(l.role))bad();signature=l.role+'|'+name(l.name);}if(signatures.has(signature))bad();signatures.add(signature);}
    const features=arr(s.features,10).map(key);if(features.length<2||new Set(features).size!==features.length||features.some(k=>!Object.hasOwn(loc,k)||obj(loc[k]).role!=='heading'))bad();
    if(typeof s.timeoutMs!=='number'||!Number.isInteger(s.timeoutMs)||s.timeoutMs<1000||s.timeoutMs>120000)bad();
    const actions=arr(s.actions,30),reads=arr(s.reads,30);if(!['single','batch','verify'].includes(String(s.mode)))bad();
    if(s.mode==='verify'?(actions.length!==0||!reads.length):(reads.length!==0||!actions.length||(s.mode==='single'&&actions.length!==1)))bad();
    const state=(raw:unknown,after:boolean)=>{const w=obj(raw);exact(w,['target','expected','timeoutMs']);if(typeof w.timeoutMs!=='number'||!Number.isInteger(w.timeoutMs)||w.timeoutMs<100||w.timeoutMs>15000||w.timeoutMs>Number(s.timeoutMs))bad();
      if(w.expected==='page'){if(!after||w.target!==s.nextPage||page(w.target)!=='complex-form')bad();}
      else if(w.expected==='visible'){if(after||!['#fixture-form-heading','#fixture-extra','#fixture-popup-heading','#fixture-confirmed'].includes(fixtureSelector(w.target)))bad();}
      else if(w.expected==='hidden'){if(w.target!=='#fixture-popup'||s.page!=='complex-form')bad();}
      else bad();};
    if(s.waitState!==undefined)state(s.waitState,false);if(s.afterState!==undefined)state(s.afterState,true);
    if(s.nextPage!==undefined&&(s.afterState===undefined||obj(s.afterState).expected!=='page'))bad();
    if(s.id==='close-popup'&&(s.afterState===undefined||obj(s.afterState).expected!=='hidden'))bad();
    if(s.mode==='verify'&&(s.waitState===undefined||obj(s.waitState).expected!=='hidden'||obj(s.waitState).target!=='#fixture-popup'))bad();
    const targets=new Set<string>();
    for(const x of actions){const a=obj(x),k=key(a.target);if(!Object.hasOwn(loc,k)||features.includes(k)||targets.has(k))bad();targets.add(k);const l=obj(loc[k]);
      if(a.kind==='fill'||a.kind==='select'){
        exact(a,['kind','target','parameter']);const param=key(a.parameter);if(!Object.hasOwn(data,param)||typeof data[param]!=='string'||(a.kind==='select'?l.role!=='combobox':l.role!=='textbox'&&!l.selector))bad();
        if(l.selector==='#fixture-date'&&!/^\d{4}-\d{2}-\d{2}$/.test(String(data[param])))bad();if(l.selector==='#fixture-time'&&!/^\d{2}:\d{2}$/.test(String(data[param])))bad();
        if(l.selector&&!['#fixture-date','#fixture-time'].includes(String(l.selector)))bad();if(s.mode==='batch'&&l.selector)bad();
        if(written.has(param))bad();written.set(param,{kind:'value',signature:signatureOf(l)});
      }else{exact(a,['kind','target'],['parameter']);if(!['click','check','uncheck'].includes(String(a.kind))||s.mode!=='single'||!['checkbox','radio','button','link'].includes(String(l.role)))bad();if(a.kind!=='click'&&!['checkbox','radio'].includes(String(l.role)))bad();if(a.kind==='uncheck'&&l.role==='radio')bad();
        if(a.parameter!==undefined){const param=key(a.parameter);if(a.kind==='click'||!Object.hasOwn(data,param)||data[param]!== (a.kind==='check')||written.has(param))bad();written.set(param,{kind:'checked',signature:signatureOf(l)});}}

    }
    for(const x of reads){const r=obj(x);exact(r,['kind','target','parameter']);const k=key(r.target),param=key(r.parameter);if(!Object.hasOwn(loc,k)||features.includes(k)||targets.has(k)||!Object.hasOwn(data,param)||observed.has(param))bad();targets.add(k);const l=obj(loc[k]);if(r.kind==='value'){if(written.get(param)?.kind!=='value'||written.get(param)?.signature!==signatureOf(l)||typeof data[param]!=='string'||!['textbox','combobox'].includes(String(l.role))&&!['#fixture-date','#fixture-time'].includes(String(l.selector)))bad();}else if(r.kind==='checked'){if(written.get(param)?.kind!=='checked'||written.get(param)?.signature!==signatureOf(l)||typeof data[param]!=='boolean'||!['checkbox','radio'].includes(String(l.role)))bad();}else bad();observed.add(param);}
    if(s.nextPage!==undefined){const next=page(s.nextPage);if(s.page!=='complex-menu'||next!=='complex-form'||s.mode!=='single'||obj(actions[0]).kind!=='click'||obj(loc[key(obj(actions[0]).target)]).role!=='link')bad();expected=next;}
    if(s.mode==='verify'&&item!==stages.at(-1))bad();
  }
  if(expected!=='complex-form'||obj(stages.at(-1)).mode!=='verify'||Object.keys(data).some(k=>!observed.has(k)))bad();
  return p as unknown as Readonly<ComplexPlan>;
}
