// Assets for actual Ant Design 5 fixture, not user business assets.
import {scaffold} from '../../scripts/business-project.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
export const systemId='ant-system',businessId='ant-drawer';
const l=(role,name)=>({role,name});
const item=label=>'.ant-form-item:has(label[title="'+label+'"])';
const css=(css,role)=>({css,...(role?{role}:{})});
const dropdown='.ant-select-dropdown:not(.ant-select-dropdown-hidden)';
const popup='.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)';
export function createAntAssets(base){
 scaffold(base,systemId,businessId);
 const sys=join(base,'business-assets/local/systems',systemId),biz=join(base,'business-assets/local/businesses',businessId);
 const edit=(dir,name,patch)=>{const p=join(dir,name);const o=JSON.parse(readFileSync(p,'utf8'));Object.assign(o,patch);writeFileSync(p,JSON.stringify(o,null,2)+'\n')};
 const login={username:l('textbox','用户名'),password:l('textbox','密码'),captcha:l('textbox','验证码'),captchaRequest:l('button','获取验证码'),login:l('button','登 录'),home:l('heading','测试系统首页')};
 edit(sys,'login-plan.json',{pageFeatures:[login.username,login.login],locators:login,captchaReady:{target:'captchaRequest',expected:'disabled',namePattern:'^重发 \\([0-9]+\\)$'},success:{target:'home',expected:'present'},failure:null,expired:null,identity:null,unverified:[]});
 const home={id:'home',pageRef:'home-page',features:[login.home],locators:{menu:l('button','业务列表')},unverified:[]};
 const list={id:'list',pageRef:'list-page',features:[l('heading','业务列表页')],locators:{add:l('button','新 增')},unverified:[]};
 const form={id:'form',pageRef:'drawer-page',scope:'.ant-drawer-content',features:[css('h2')],locators:{name:{role:'textbox',placeholder:'请输入名称'},amount:{role:'spinbutton',label:'金额'}},unverified:[]};
 const stages=[],fields=[],reads=[];
 const stage=(id,page,actions,reads=[],waitState)=>{const x={id,page,dependsOn:stages.length?[stages.at(-1).id]:[],mode:'single',actions,reads,timeoutMs:60000,...(waitState?{waitState}:{})};stages.push(x);return x};
 stage('navigate','home',[{kind:'navigate',target:'menu',pageRef:'list'}]);
 stage('open-drawer','list',[{kind:'click',target:'add',pageRef:'form'}]);
 const field=(id,type)=>fields.push({id,type,required:true});
 const read=(target,parameter,method='value',extra={})=>{const r={target,parameter,method,...extra};reads.push(r);return r};
 field('name','string');field('amount','number');
 stage('stable','form',[{kind:'fill',target:'name',parameter:'name'},{kind:'fill',target:'amount',parameter:'amount'}],[read('name','name'),read('amount','amount')]).mode='batch';
 for(const [key,label,search,scroll,multiple] of [['org','机构名称'],['type','业务类型'],['status','业务状态'],['async-org','异步机构',true],['virtual-org','虚拟机构',false,true],['tags','多选机构',false,false,true],['linked','联动字段']]){
  const prefix=item(label),selected=prefix+' .ant-select-selection-item';
  form.locators[key]=css(prefix+' .ant-select-selector','combobox');
  form.locators[key+'Input']={label,role:'combobox'};
  form.locators[key+'Value']=css(selected);
  field(key,multiple?'string-array':'string');
  const rr=read(key+'Value',key,multiple?'titles':'text');
  stage('choose-'+key,'form',[{kind:'dynamic-select',target:key,parameter:key,dynamic:{scope:dropdown,optionRole:'option',association:key+'Input',optionCss:'.ant-select-item-option',selectedCss:selected,...(search?{searchTarget:key+'Input',strategy:'keyboard'}:{}),...(scroll?{scrollCss:'.rc-virtual-list-holder',maxScroll:78}:{}),...(multiple?{multiple:true,removeCss:prefix+' .ant-select-clear'}:{})}}],[rr]);
 }
 for(const [key,label,type] of [['date','业务日期','date'],['time','业务时间','time'],['datetime','业务日期时间','datetime'],['range','日期范围','date-range']]){
  const prefix=item(label);
  form.locators[key]=css(prefix+(type==='date-range'?' input[placeholder="Start date"]':' input'),'textbox');
  if(type==='date-range')form.locators[key+'End']=css(prefix+' input[placeholder="End date"]','textbox');
  field(key,type);
  stage('pick-'+key,'form',[{kind:'picker',target:key,parameter:key,picker:{mode:'panel',scope:popup,...(type==='date-range'?{endTarget:key+'End'}:{})}}],[read(key,key,type==='date-range'?'range':'value',type==='date-range'?{endTarget:key+'End'}:{})]);
 }
 stage('verify','form',[],reads);
 edit(biz,'business-plan.json',{pages:[home,list,form],stages,unverified:[],deferred:['保存及提交不在范围']});
 edit(biz,'input-schema.json',{fields});
 // Fixture only. Actual user assets must contain real observation evidence.
 edit(biz,'test-cases.json',{cases:[{id:'happy-path',expected:'OBSERVED_PREPARE_ONLY',verified:true}]});
 return {sys,biz};
}
export const dataFor=i=>i===0?{name:'业务测试甲',amount:120,org:'机构甲',type:'类型A',status:'启用','async-org':'华北机构','virtual-org':'机构035',tags:['标签甲','标签丙'],linked:'机构甲-A',date:'2027-01-06',time:'08:25:30',datetime:'2026-12-20T09:30:00',range:['2026-12-18','2026-12-22']}:{name:'业务测试乙',amount:380,org:'机构乙',type:'类型B',status:'停用','async-org':'华南机构','virtual-org':'机构047',tags:['标签乙','标签丙'],linked:'机构乙-B',date:'2025-11-09',time:'14:36:20',datetime:'2027-01-03T15:40:05',range:['2026-12-23','2027-01-02']};
