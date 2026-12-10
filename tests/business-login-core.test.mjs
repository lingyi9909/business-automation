import test from 'node:test';
import assert from 'node:assert/strict';
import {loginCore} from '../scripts/business-login-core.mjs';
function fixture(mode="ok"){
 const locators=Object.fromEntries(["username","password","captchaRequest","captcha","login","captchaReady","success","identity","failure"].map(k=>[k,{role:"button",name:k}]));
 let stage=0,t=0;const actions=[];
 const refs=()=>{let keys=stage===2?["success","identity"]:stage===3?["failure"]:["username","password","captchaRequest","captcha","login",...(stage===1||mode==="ready"?["captchaReady"]:[])];if(mode==="ambiguous")keys.push("username");return Object.fromEntries(keys.map((k,i)=>["e"+(i+1),locators[k]]))};
 const invoke=async cmd=>{actions.push(cmd);if(cmd[0]==="get"&&cmd[1]==="url")return {url:mode==="outside"?"https://other.test/":"https://authorized.test/login"};if(cmd[0]==="snapshot")return {refs:refs()};if(cmd[0]==="click"){if(stage===0){if(mode!=="timeout")stage=1}else if(stage===1)stage=mode==="failed"?3:2;return {}}if(cmd[1]==="text")return {text:mode==="wrong"?"wrong":"fixture-user"};throw Error("unexpected")};
 const batch=async cmds=>{actions.push(["batch",...cmds]);return cmds.map(()=>({}))};
 return {input:{origin:"https://authorized.test",parseOrigin:s=>typeof s==="string"?s.split("/").slice(0,3).join("/"):null,plan:{environment:"test",pageFeatures:[locators.username,locators.login],locators},credential:{username:"fixture-user",password:"fixture-pass",captcha:"fixture-code",expectedIdentity:"fixture-user"},invoke,batch,now:()=>t,sleep:async ms=>{t+=ms},timeoutMs:400},actions}
}
for(const [mode,expected] of [["ok","AUTHENTICATED_MATCH"],["ambiguous","LOCATOR_AMBIGUOUS"],["ready","CAPTCHA_STATE_ALREADY_READY"],["outside","PAGE_SCOPE_MISMATCH"],["timeout","LOGIN_STATE_TIMEOUT"],["failed","LOGIN_FAILED"],["wrong","IDENTITY_MISMATCH"]])test(mode,async()=>{const {input,actions}=fixture(mode);if(mode==="ok"){assert.equal((await loginCore(input)).status,expected);assert.equal(actions.filter(a=>a[0]==="click").length,2);}else await assert.rejects(loginCore(input),{message:expected});if(mode==="timeout")assert.equal(actions.some(a=>a[0]==="batch"&&a.some(x=>Array.isArray(x)&&x.includes("fixture-code"))),false);});
