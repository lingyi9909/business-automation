// Synthetic, anonymized contract example only. Not an actual business asset or approval.
import {scaffold} from '../../scripts/business-project.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
export const systemId='pilot-system',businessId='pilot-form';
const l=(role,name)=>({role,name});
export function createPilotAssets(base){
 scaffold(base,systemId,businessId);
 const sys=join(base,'business-assets','local','systems',systemId),biz=join(base,'business-assets','local','businesses',businessId);
 function edit(dir,name,patch){const p=join(dir,name);writeFileSync(p,JSON.stringify({...JSON.parse(readFileSync(p,'utf8')),...patch},null,2)+'\n')}
 const login={username:l('textbox','用户名'),password:l('textbox','密码'),captcha:l('textbox','验证码'),captchaRequest:l('button','获取验证码'),login:l('button','登录'),ready:l('status','请求初始化完成'),identity:l('status','当前身份'),home:l('heading','测试系统首页'),error:l('alert','登录失败'),expired:l('alert','会话已过期')};
 edit(sys,'login-plan.json',{pageFeatures:[login.username,login.login],locators:login,captchaReady:{target:'captchaRequest',expected:'disabled',timeoutMs:3000},success:{target:'home',expected:'present',timeoutMs:3000},identity:{target:'identity',expected:'identity-match'},failure:{target:'error',expected:'present'},expired:{target:'expired',expected:'present'},unverified:[]});
 edit(sys,'logout-plan.json',{pageFeatures:[login.identity,l('heading','业务准备页')],locators:{logout:l('button','退出登录'),confirm:l('button','确认退出'),login:login.login},success:{target:'login',expected:'present',timeoutMs:3000},unverified:[]});
 writeFileSync(join(sys,'LOGIN.md'),'# DRAFT 系统登录与退出知识\n仅供脱敏模拟测试：获取按钮从可用变为禁用表示已完成初始化；登录后出现首页及当前身份。不得用于真实业务，需实际验证并由用户确认。\n');
 const home={id:'home',pageRef:'home-page',features:[login.home,login.identity],locators:{menu:l('menuitem','测试业务')},unverified:[]};
 const form={id:'form',pageRef:'form-page',features:[l('heading','业务准备页'),login.identity],locators:{name:l('textbox','名称'),amount:l('spinbutton','金额'),category:l('combobox','类别'),child:l('combobox','子类别'),childReady:l('status','子类别已加载'),enabled:l('checkbox','启用'),radio:l('radio','标准模式'),date:l('textbox','业务日期'),time:l('textbox','业务时间'),dialog:l('button','打开说明'),dialogReady:l('heading','说明弹窗'),closeDialog:l('button','关闭说明')},unverified:[]};
 const action=(kind,target,parameter)=>({kind,target,parameter});
 const read=(target,parameter=target)=>({target,parameter});
 const stable=['name','amount','enabled','radio','date','time'];
 const stages=[
 {id:'navigate',page:'home',dependsOn:[],mode:'single',actions:[{kind:'navigate',target:'menu',pageRef:'form'}],reads:[]},
 {id:'parent',page:'form',dependsOn:['navigate'],mode:'single',actions:[action('select','category','category')],waitState:{target:'childReady',expected:'present',timeoutMs:3000},reads:[read('category')]},
 {id:'stable',page:'form',dependsOn:['parent'],mode:'batch',actions:[action('fill','name','name'),action('fill','amount','amount'),action('select','child','child'),action('check','enabled','enabled'),action('check','radio','radio'),action('fill','date','date'),action('fill','time','time')],reads:[...stable,'child'].map(x=>read(x))},
 {id:'dialog',page:'form',dependsOn:['stable'],mode:'single',actions:[{kind:'click',target:'dialog'}],waitState:{target:'dialogReady',expected:'present',timeoutMs:3000},reads:[]},
 {id:'close-dialog',page:'form',dependsOn:['dialog'],mode:'single',actions:[{kind:'click',target:'closeDialog'}],waitState:{target:'dialogReady',expected:'absent',timeoutMs:3000},reads:[]},
 {id:'verify',page:'form',dependsOn:['close-dialog'],mode:'single',actions:[],reads:[...stable,'category','child'].map(x=>read(x))}
 ];
 edit(biz,'business-plan.json',{pages:[home,form],stages,unverified:[]});
 const fields=[{id:'name',type:'string',required:true,constraints:{maxLength:40}},{id:'amount',type:'integer',required:true,constraints:{min:0,max:100000}},{id:'category',type:'enum',required:true,constraints:{enum:['A','B']}},{id:'child',type:'enum',required:true,constraints:{enum:['A1','B1']}},{id:'enabled',type:'boolean',required:true},{id:'radio',type:'boolean',required:true},{id:'date',type:'date',required:true},{id:'time',type:'time',required:true}];
 edit(biz,'input-schema.json',{fields});
 edit(biz,'test-cases.json',{cases:[{id:'happy-path',expected:'OBSERVED_PREPARE_ONLY',verified:true}]});
 return {sys,biz,fields,stages}
}
