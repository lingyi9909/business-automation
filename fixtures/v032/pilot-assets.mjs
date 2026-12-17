// Synthetic representative fixture. Not a real business verification or approval.
import {scaffold} from '../../scripts/business-project.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
export const systemId='pilot-system',businessId='pilot-dynamic';
const l=(role,name)=>({role,name});
export function createV032Assets(base,{search=true,mapping=true,menu='search'}={}){
 scaffold(base,systemId,businessId);
 const sys=join(base,'business-assets','local','systems',systemId),biz=join(base,'business-assets','local','businesses',businessId);
 const edit=(dir,name,patch)=>{const p=join(dir,name);const o=JSON.parse(readFileSync(p,'utf8'));Object.assign(o,patch);writeFileSync(p,JSON.stringify(o,null,2)+'\n')};
 const login={username:l('textbox','用户名'),password:l('textbox','密码'),captcha:l('textbox','验证码'),captchaRequest:l('button','获取验证码'),login:l('button','登录'),home:l('heading','测试系统首页'),error:l('alert','登录失败'),expired:l('alert','会话已过期')};
 edit(sys,'login-plan.json',{pageFeatures:[login.username,login.login],locators:login,captchaReady:{target:'captchaRequest',expected:'disabled',namePattern:'^重发 \\([0-9]+\\)$',timeoutMs:8000},success:{target:'home',expected:'present',timeoutMs:8000},failure:{target:'error',expected:'present'},expired:{target:'expired',expected:'present'},unverified:[]});
 const loginPath=join(sys,'login-plan.json'),lp=JSON.parse(readFileSync(loginPath,'utf8'));delete lp.identity;writeFileSync(loginPath,JSON.stringify(lp,null,2)+'\n');
 edit(sys,'logout-plan.json',{pageFeatures:[l('heading','业务准备页')],locators:{logout:l('button','退出登录'),login:login.login},success:{target:'login',expected:'present',timeoutMs:8000},unverified:[]});
 writeFileSync(join(sys,'LOGIN.md'),'# DRAFT 系统登录与退出知识\n仅用于合成测试：登录后出现首页标题，无可读用户名；按钮改名并禁用表示初始化完成。\n');
 const home={id:'home',pageRef:'home-page',features:[login.home],locators:{search:l('textbox','业务搜索'),result:l('heading','测试业务'),expand:l('button','业务菜单'),menu:l('button','测试业务'),plain:l('generic','测试业务')},unverified:[]};
 const form={id:'form',pageRef:'form-page',features:[l('heading','业务准备页')],locators:{name:l('textbox','名称'),category:l('combobox','类别'),categorySearch:l('textbox','筛选类别'),categoryValue:l('button','已选类别'),child:l('combobox','子类别'),childReady:l('heading','子类别已加载')},unverified:[]};
 const stages=[];
 const stage=(id,page,actions,reads=[],waitState=null)=>{const x={id,page,dependsOn:stages.length?[stages.at(-1).id]:[],mode:'single',actions,reads,...(waitState?{waitState}:{}),timeoutMs:8000};stages.push(x);return x};
 if(menu==='search'){
  stage('search-fill','home',[{kind:'nav-fill',target:'search',keyword:'测试业务'}]);
  stage('search-enter','home',[{kind:'nav-press',target:'search',key:'Enter'}],[],{target:'result',expected:'present',timeoutMs:8000});
  stage('navigate','home',[{kind:'navigate',target:'result',pageRef:'form'}]);
 }else if(menu==='multi'){
  stage('expand','home',[{kind:'click',target:'expand'}],[],{target:'menu',expected:'present',timeoutMs:8000});
  stage('navigate','home',[{kind:'navigate',target:'menu',pageRef:'form'}]);
 }else{
  stage('navigate','home',[{kind:'navigate',target:'plain',pageRef:'form'}]);
 }
 const categoryRead={target:'categoryValue',parameter:'category',method:'text',compare:'label'};
 stage('category','form',[{kind:'dynamic-select',target:'category',parameter:'category',dynamic:{scope:'#dynamic-options',optionRole:'option',...(search?{searchTarget:'categorySearch'}:{}),...(mapping?{labels:[{input:'org-7',label:'机构甲'}]}:{})}}],[categoryRead],{target:'childReady',expected:'present',timeoutMs:8000});
 const stable=stage('stable','form',[{kind:'fill',target:'name',parameter:'name'},{kind:'select',target:'child',parameter:'child'}],[{target:'name',parameter:'name'},{target:'child',parameter:'child'}]);stable.mode='batch';
 stage('verify','form',[],[{target:'name',parameter:'name'},categoryRead,{target:'child',parameter:'child'}]);
 edit(biz,'business-plan.json',{pages:[home,form],stages,unverified:[],deferred:['真实提交、审批（不在 FORM_READY 范围）']});
 edit(biz,'input-schema.json',{fields:[{id:'name',type:'string',required:true},{id:'category',type:'string',required:true},{id:'child',type:'enum',required:true,constraints:{enum:['C1','C2']}}]});
 edit(biz,'test-cases.json',{cases:[{id:'happy-path',expected:'OBSERVED_PREPARE_ONLY',verified:true}]});
 return {sys,biz};
}
export const requestFor=(compiled,category='org-7',address='https://test.invalid/login')=>({environment:'test',address,credentials:{username:'test-user',password:'SECRET-PW',captcha:'FIXED-CODE'},confirmDigest:compiled.digest,businessData:{name:'SYNTHETIC-A',category,child:'C1'}});
