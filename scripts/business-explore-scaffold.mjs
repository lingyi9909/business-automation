// V0.3.8-playwright R77: 程序辅助探索脚手架。
// 仅生成/校验未验证的 V2 结构模板与已有公共知识索引，降低模型直接编写完整 Schema 的负担；
// 绝不预置业务知识、不代替真实 Playwright CLI 探索、不把模板视为已验证资产。
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseJson,readBytes,idOk,revisionPath} from './business-workspace.mjs';
import {validateAsset} from './business-knowledge-schema.mjs';
import {fail} from './business-runtime-assets.mjs';
const V={gaps:['agent-scaffold-unverified: fill from real Playwright CLI observation']};
const ref=(kind,id)=>({kind,id});
const asset=(system,kind,id,data)=>({schemaVersion:2,systemId:system,kind,id,revision:1,verification:structuredClone(V),data});
function loadSelection(root,system,file){
 const refs=file?parseJson(readBytes(resolve(file))):[];
 const out=[];
 for(const r of refs){
  const p=revisionPath(root,system,r.kind,r.id,r.revision,true);
  const q=revisionPath(root,system,r.kind,r.id,r.revision,false);
  const data=parseJson(readBytes(p)).data;
  out.push({ref:{kind:r.kind,id:r.id,revision:r.revision,contentHash:r.contentHash},data});
 }
 return out;
}
function publicSummary(items){
 const reusable=items.filter(x=>['auth','navigation','page','component'].includes(x.ref.kind)).map(x=>({
  ref:x.ref,kind:x.ref.kind,id:x.ref.id,
  ...(x.ref.kind==='component'?{operation:x.data.operation,slots:x.data.slots,targetSlot:x.data.targetSlot,readback:x.data.readback}:{}),
  ...(x.ref.kind==='page'?{pageRef:x.data.pageRef,viewKind:x.data.viewKind,scope:x.data.scope,locators:Object.keys(x.data.locators??{})}:{}),
  ...(x.ref.kind==='navigation'?{entry:x.data.entry,exit:x.data.exit,steps:(x.data.steps??[]).map(s=>s.id)}:{}),
  ...(x.ref.kind==='auth'?{mode:x.data.login?.mode,logout:!!x.data.logout}:{})
 }));
 return {status:'SCAFFOLD_PUBLIC',reusable,modelCallsFromProgram:0,executionAuthorized:false};
}
function template(system,kind,id,items){
 if(!idOk(system)||!idOk(id))fail('INVALID_ASSET_ID');
 const pages=items.filter(x=>x.ref.kind==='page').map(x=>x.ref.id);
 const components=items.filter(x=>x.ref.kind==='component').map(x=>x.ref.id);
 const auths=items.filter(x=>x.ref.kind==='auth').map(x=>x.ref.id);
 const navigations=items.filter(x=>x.ref.kind==='navigation').map(x=>x.ref.id);
 const preparePage=pages[0]??'page-login';
 let data;
 if(kind==='page')data={pageRef:id,viewKind:'page',scopeMode:'root',scope:'body',features:[{role:'heading',name:'REPLACE_FROM_OBSERVATION'}],locators:{}};
 else if(kind==='component')data={family:'input',operation:'fill',fieldTypes:['string'],slots:['control'],targetSlot:'control',readback:{method:'value',targetSlot:'control',compare:'exact'}};
 else if(kind==='business'){
  // 仅提供 Schema 合法的结构骨架，所有字段/导航/定位均为未验证占位符，须由真实 Playwright CLI 观察替换。
  const field='field-placeholder';
  data={auth:ref('auth',auths[0]??'auth-placeholder'),navigation:[ref('navigation',navigations[0]??'navigation-placeholder')],
   preparePage:ref('page',preparePage),
   fields:[{id:field,type:'string',mode:'write',required:true,component:ref('component',components[0]??'component-placeholder'),
    slots:{control:{css:'[data-placeholder="control"]'}},dependsOn:[],verification:structuredClone(V)}],
   happyPath:{expected:'OBSERVED_PREPARE_ONLY',verification:structuredClone(V)},
   stages:[{id:field,kind:'field',page:ref('page',preparePage),field,dependsOn:[],timeoutMs:15000},
    {id:'verify',kind:'final-readback',page:ref('page',preparePage),fields:[field],dependsOn:[],timeoutMs:15000}]};
 }
 else fail('INVALID_ARGUMENTS');
 const out=asset(system,kind,id,data);
 validateAsset(out);
 return {status:'SCAFFOLD_TEMPLATE',asset:out,available:{pages,components,auths},modelCallsFromProgram:0,executionAuthorized:false};
}
export async function main(argv=process.argv.slice(2)){
 const [op,system,kind,id,file]=argv;
 const root=process.env.BA_WORKSPACE||process.cwd();
 if(op==='public'&&idOk(system))return publicSummary(loadSelection(root,system,file));
 if(op==='template'&&idOk(system)&&['page','component','business'].includes(kind)&&idOk(id))
  return template(system,kind,id,loadSelection(root,system,file));
 if(op==='validate'&&idOk(system)&&typeof kind==='string'){
  const out=parseJson(readBytes(resolve(kind)));validateAsset(out);
  return {status:'SCAFFOLD_VALID',kind:out.kind,id:out.id,modelCallsFromProgram:0,executionAuthorized:false};
 }
 fail('INVALID_ARGUMENTS');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 main().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{
  console.error(JSON.stringify({status:'STOPPED',error:e.code??e.message,detail:e.detail}));process.exitCode=1
 });
}
