import test from 'node:test';
import assert from 'node:assert/strict';
import {checkCommand,redactRefs,allowTarget,captchaReadyMarker,captchaFailurePresent,sessionExpired} from '../scripts/business-explore-core.mjs';
test('exploration core 1',()=>assert.equal((()=>checkCommand("fill",["@e1","demo"]).join(",")==="fill,@e1,demo")(),true));
test('exploration core 2',()=>assert.equal((()=>{try{checkCommand("eval",["x"]);return false}catch{return true}})(),true));
test('exploration core 3',()=>assert.equal((()=>{try{checkCommand("fill",["@e1","--evil"]);return false}catch{return true}})(),true));
test('exploration core 4',()=>assert.equal((()=>redactRefs({e1:{role:"button",name:"abc秘密xyz",value:"raw"}},["秘密"])[0].name==="abc[REDACTED]xyz")(),true));
test('exploration core 5',()=>assert.equal((()=>!JSON.stringify(redactRefs({e1:{role:"textbox",name:"字段",value:"secret"}},[])).includes("secret"))(),true));
test('exploration core 6',()=>assert.equal((()=>{try{allowTarget("click",{role:"button",name:"提交"},["提交"]);return false}catch{return true}})(),true));
test('exploration core 7',()=>assert.equal((()=>{try{allowTarget("click",{role:"button",name:"未知"},[]);return false}catch{return true}})(),true));
test('exploration core 8',()=>assert.equal((()=>{allowTarget("click",{role:"menuitem",name:"业务管理"});return true})(),true));
test('exploration core 9',()=>assert.equal((()=>{allowTarget("click",{role:"button",name:"打开筛选"},["打开筛选"]);return true})(),true));

test('R29 supported success phrases must have completion semantics',()=>{for(const name of ['验证码已初始化','验证码获取成功','获取验证码成功','成功发送短信验证码','Verification code sent successfully','Captcha is ready'])assert.ok(captchaReadyMarker({role:'status',name}),name);for(const name of ['获取验证码','验证码','获取验证码中','验证码未初始化','请求失败，请稍后再试','欢迎使用系统','验证码发送失败','验证码准备中','Captcha request pending'])assert.equal(captchaReadyMarker({role:'status',name}),false,name);assert.equal(captchaReadyMarker({role:'button',name:'验证码已初始化'}),false)});
test('R29 failure text overrides even positive marker',()=>{assert.ok(captchaFailurePresent({e1:{role:'status',name:'验证码已初始化'},e2:{role:'alert',name:'错误提示'}}));assert.ok(captchaFailurePresent({},'- alert: Request failed'));assert.equal(captchaFailurePresent({e1:{role:'status',name:'验证码发送成功'}}),false)});
test('R31 distinguish explicit session expiry from page labels',()=>{assert.ok(sessionExpired({},'- alert: 会话已过期，请重新登录'));assert.ok(sessionExpired({e1:{role:'alert',name:'Session expired'}}));assert.equal(sessionExpired({e1:{role:'heading',name:'会话过期时间设置'},e2:{role:'menuitem',name:'未登录用户统计'}}),false)});
