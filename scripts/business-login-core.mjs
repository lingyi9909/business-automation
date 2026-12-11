// V0.2.2 increment 1: transport-independent test-only login sequence.
import {captchaReadyMarker,captchaFailurePresent,sessionExpired} from './business-explore-core.mjs';
function fail(code){throw Error(code)}

function unique(refs,l,optional=false){
 if(!l||typeof l.role!=="string"||typeof l.name!=="string")fail("LOCATOR_INVALID");
 const hits=Object.entries(refs).filter(([k,r])=>/^e[1-9]\d{0,8}$/.test(k)&&r?.role===l.role&&r?.name===l.name);
 if(hits.length>1)fail("LOCATOR_AMBIGUOUS");
 if(!hits.length){if(optional)return null;fail("LOCATOR_NOT_FOUND")}
 return "@"+hits[0][0]
}

async function loginCore({plan,credential,origin,parseOrigin,invoke,batch,sleep,now=()=>Date.now(),timeoutMs=15000}){
 if(plan?.environment!=="test"||!credential||!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>60000||typeof parseOrigin!=="function"||parseOrigin(origin)!==origin)fail("TEST_LOGIN_CONFIG_INVALID");
 for(const k of ["username","password","captcha","expectedIdentity"]){const v=credential[k];if(typeof v!=="string"||!v.length||v.length>256||/[\x00-\x1f\x7f]/.test(v)||v.startsWith("-"))fail("CREDENTIAL_INVALID")}
 const loc=plan.locators;
 for(const k of ["username","password","captchaRequest","captcha","login","captchaReady","success","identity"]){if(!loc?.[k]||typeof loc[k].role!=="string"||typeof loc[k].name!=="string")fail("LOGIN_LOCATOR_REQUIRED")}
 if(!Array.isArray(plan.pageFeatures)||plan.pageFeatures.length<2||new Set(plan.pageFeatures.map(x=>JSON.stringify([x?.role,x?.name]))).size<2)fail("LOGIN_FEATURES_REQUIRED");
 let lastSnapshotText='';
 const checkCaptchaFailure=r=>{if(captchaFailurePresent(r,lastSnapshotText))fail('CAPTCHA_REQUEST_FAILED')};
 let cliCalls=0,snapshots=0,batches=0;const start=now();
 const call=async cmd=>{cliCalls++;return await invoke(cmd)};
 const grouped=async cmds=>{cliCalls++;batches++;return await batch(cmds)};
 const scope=async()=>{const d=await call(["get","url"]);if(parseOrigin(d?.url)!==origin)fail("PAGE_SCOPE_MISMATCH")};
 const snapshot=async()=>{await scope();snapshots++;const d=await call(["snapshot"]);await scope();if(!d?.refs||typeof d.refs!=="object"||Array.isArray(d.refs)||Object.keys(d.refs).length>1000)fail("SNAPSHOT_INVALID");lastSnapshotText=typeof d.snapshot==='string'?d.snapshot:'';return d.refs};
 const wait=async predicate=>{const end=now()+timeoutMs;for(let i=0;i<=Math.ceil(timeoutMs/200);i++){const r=await snapshot();if(predicate(r))return r;if(now()>=end)break;await sleep(Math.min(200,Math.max(0,end-now())))}fail("LOGIN_STATE_TIMEOUT")};
 const result=status=>({status,cliCalls,snapshots,batches,durationMs:Math.max(0,now()-start),modelCallsFromProgram:0,executionAuthorized:false});
 const identity=async r=>{const d=await call(["get","text",unique(r,loc.identity)]);await scope();if(d?.text!==credential.expectedIdentity)fail("IDENTITY_MISMATCH")};
 let refs=await snapshot();
 if(unique(refs,loc.success,true)){if(sessionExpired(refs,lastSnapshotText)||unique(refs,loc.login,true))fail("LOGIN_EXPIRED");await identity(refs);return result("AUTHENTICATED_REUSED")}
 if(!captchaReadyMarker(loc.captchaReady))fail("CAPTCHA_NOT_READY");
 checkCaptchaFailure(refs);
 for(const f of plan.pageFeatures)unique(refs,f);
 if(unique(refs,loc.captchaReady,true))fail("CAPTCHA_STATE_ALREADY_READY");
 const user=unique(refs,loc.username),pass=unique(refs,loc.password);
 if(user===pass)fail("LOGIN_LOCATOR_OVERLAP");
 await grouped([["fill",user,credential.username],["fill",pass,credential.password]]);
 refs=await snapshot();checkCaptchaFailure(refs);if(unique(refs,loc.captchaReady,true))fail("CAPTCHA_STATE_ALREADY_READY");await call(["click",unique(refs,loc.captchaRequest)]);
 refs=await wait(r=>{checkCaptchaFailure(r);return Boolean(unique(r,loc.captchaReady,true))});
 await grouped([["fill",unique(refs,loc.captcha),credential.captcha]]);
 refs=await snapshot();checkCaptchaFailure(refs);if(!unique(refs,loc.captchaReady,true))fail("CAPTCHA_STATE_LOST");
 await call(["click",unique(refs,loc.login)]);
 refs=await wait(r=>{if(loc.failure&&unique(r,loc.failure,true))fail("LOGIN_FAILED");if(sessionExpired(r,lastSnapshotText))fail("LOGIN_EXPIRED");const success=Boolean(unique(r,loc.success,true));if(success&&unique(r,loc.login,true))fail("LOGIN_FAILED");return success});
 await identity(refs);return result("AUTHENTICATED_MATCH")
}
export {loginCore};
