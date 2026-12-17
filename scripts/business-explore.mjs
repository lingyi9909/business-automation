// Native CLI only. All state and credentials remain in local ignored directories.
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,existsSync,rmSync,mkdtempSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {randomUUID,createHash} from 'node:crypto';
import {discoverWindowsEnvironment} from './windows-fixture-preflight.mjs';
import {checkCommand,redactRefs,allowTarget,captchaReadyMarker,captchaFailurePresent,sessionExpired} from './business-explore-core.mjs';
import {validateDraft} from './business-project.mjs';
import {loginCore} from './business-login-core.mjs';
import {adaptPlan} from './business-login.mjs';
import {setTimeout as sleep} from 'node:timers/promises';
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const fail=code=>{throw Error(code)};
const id=s=>typeof s==='string'&&/^[a-z][a-z0-9-]{0,47}$/.test(s)&&!/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(s);
const load=p=>JSON.parse(readFileSync(p,'utf8'));
const save=(p,o)=>writeFileSync(p,JSON.stringify(o,null,2)+'\n',{mode:0o600});
const originOf=s=>{try{const u=new URL(s);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.origin:null}catch{return null}};
const refOk=s=>/^@e[1-9][0-9]{0,8}$/.test(s);
const known=new Set(['INVALID_ARGUMENTS','TEST_SCOPE_INVALID','SESSION_NOT_FOUND','SESSION_STOPPED','LOGIN_REQUIRED','FIELD_ROLE_UNSUPPORTED','EXPLORATION_ACTION_DENIED','STALE_REFERENCE','PERSISTENT_OR_LOGIN_ACTION_DENIED','BUTTON_NOT_CONFIRMED_SAFE','SNAPSHOT_INVALID','CLI_FAILED','CLI_OUTPUT_UNSUPPORTED','PAGE_SCOPE_MISMATCH','CREDENTIAL_INVALID','LOGIN_MARKER_REQUIRED','CAPTCHA_ALREADY_READY','CAPTCHA_NOT_READY','CAPTCHA_REQUEST_FAILED','CAPTCHA_STATE_LOST','LOGIN_EXPIRED','LOGIN_STATE_CHANGED','LOGIN_FAILED','READBACK_PAGE_CHANGED','LOGIN_STATE_TIMEOUT','IDENTITY_MISMATCH','LOGIN_PHASE_INVALID','BATCH_LIMIT','READBACK_MISMATCH','SECRET_IN_INPUT','SESSION_BUSY','WINDOWS_REQUIRED','AGENT_BROWSER_NOT_FOUND','NODE_VERSION_UNSUPPORTED']);
function decode(s){let r;try{r=JSON.parse(s)}catch{fail('CLI_OUTPUT_UNSUPPORTED')}return r}
function data(r){if(r?.success!==true||!r.data||typeof r.data!=='object'||Array.isArray(r.data))fail('CLI_FAILED');return r.data}
function safeEnv(){const o={};for(const [k,v] of Object.entries(process.env))if(/^(path|systemroot|windir|systemdrive|programfiles(?:\(x86\))?|programw6432|localappdata|appdata|userprofile|home|tmp|temp|tmpdir|lang|lc_all)$/i.test(k))o[k]=v;return o}
function native(exe,dir,state,origin,run=spawnSync){
 let currentUrl='',snapshotText='';
 const prefix=['--config',join(dir,'agent-browser.json'),'--session',state.session,'--allowed-domains',new URL(origin).hostname,'--json'];
 const call=(args,input)=>{state.cliCalls++;const r=run(exe,[...prefix,...args],{input,shell:false,windowsHide:true,cwd:dir,env:safeEnv(),encoding:'utf8',timeout:15000,maxBuffer:256*1024,stdio:[input===undefined?'ignore':'pipe','pipe','pipe']});if(r.error||r.status!==0)fail('CLI_FAILED');return decode(r.stdout)};
 const invoke=args=>data(call(args));
 const scope=()=>{const url=invoke(['get','url']).url;if(originOf(url)!==origin)fail('PAGE_SCOPE_MISMATCH');currentUrl=url;return url};
 const snapshot=()=>{scope();state.snapshots++;const d=invoke(['snapshot']);scope();redactRefs(d.refs,[]);snapshotText=typeof d.snapshot==='string'?d.snapshot:'';return d.refs};
 const batch=cmds=>{if(!cmds.length||cmds.length>30)fail('BATCH_LIMIT');state.batches++;const rows=call(['batch','--bail'],JSON.stringify(cmds));if(!Array.isArray(rows)||rows.length!==cmds.length)fail('CLI_OUTPUT_UNSUPPORTED');return rows.map((r,i)=>{if(JSON.stringify(r.command)!==JSON.stringify(cmds[i]))fail('CLI_OUTPUT_UNSUPPORTED');return data(r)})};
 return {invoke,scope,snapshot,batch,currentUrl:()=>currentUrl,snapshotText:()=>snapshotText};
}
export async function explore(argv,{base=root,discover=discoverWindowsEnvironment,run=spawnSync}={}){
 const [op,systemId,session,...args]=argv;
 if(!id(systemId)||!op)fail('INVALID_ARGUMENTS');
 const c=load(join(base,'config','local','systems',systemId+'.json'));
 if(c?.environment!=='test'||c.systemId!==systemId||!id(c.credentialRef)||originOf(c.origin)!==c.origin||originOf(c.startUrl??c.origin)!==c.origin)fail('TEST_SCOPE_INVALID');
 const secrets=['username','password','captcha','expectedIdentity'].map(k=>c.credential?.[k]);
 if(secrets.some(s=>typeof s!=='string'||!s.length||s.length>256||s.startsWith('-')||/[\x00-\x1f\x7f]/.test(s)))fail('CREDENTIAL_INVALID');
 const dir=mkdtempSync(join(tmpdir(),'ba-explore-'));
 let state,path,locked=false;
 try{
 writeFileSync(join(dir,'agent-browser.json'),'{}',{flag:'wx',mode:0o600});
 const exe=discover(c.agentBrowserPath).approval.path;
 const sd=join(base,'config','local','exploration');mkdirSync(sd,{recursive:true});
 if(op==='start'){
 if(session!==undefined)fail('INVALID_ARGUMENTS');
 state={session:'ba-explore-'+randomUUID(),systemId,phase:'LOGIN_PAGE',startedAt:Date.now(),cliCalls:0,snapshots:0,batches:0,readbacks:0,modelCalls:null};
 path=join(sd,state.session+'.json');writeFileSync(path,JSON.stringify(state),{flag:'wx',mode:0o600});
 }else{
 if(!/^ba-explore-[a-z0-9-]{8,64}$/.test(session??''))fail('INVALID_ARGUMENTS');
 path=join(sd,session+'.json');if(!existsSync(path))fail('SESSION_NOT_FOUND');
 writeFileSync(path+'.lock','',{flag:'wx'});locked=true;
 state=load(path);if(state.systemId!==systemId||state.session!==session)fail('SESSION_NOT_FOUND');
 if((['STOPPED','LOGIN_IN_PROGRESS','LOGOUT_IN_PROGRESS'].includes(state.phase))&&op!=='close')fail('SESSION_STOPPED');
 }
 const n=native(exe,dir,state,c.origin,run);
 const refsOut=r=>{const safe=redactRefs(r,secrets);state.lastRefs=safe;return {status:state.phase,session:state.session,refs:safe}};
 const pick=(r,t)=>{if(!refOk(t??'')||!r[t.slice(1)])fail('STALE_REFERENCE');const v=r[t.slice(1)];return {role:v.role,name:v.name}};
 const key=r=>JSON.stringify([r.role,r.name]);
 const sameRef=(rs,desc)=>{const hits=Object.entries(rs).filter(([,r])=>key(r)===key(desc));if(hits.length!==1)fail('LOGIN_MARKER_REQUIRED');return '@'+hits[0][0]};
 const resolveOld=(rs,t)=>{const old=state.lastRefs?.find(x=>x.ref===t);if(!old||old.name.includes('[REDACTED]'))fail('STALE_REFERENCE');return sameRef(rs,old)};
 const compare=(actual,expected)=>actual===expected;
 const checkIdentity=(rs,ref)=>{let target=ref;if(!target&&state.identityLocator){const hits=Object.entries(rs).filter(([,r])=>key(r)===key(state.identityLocator));if(hits.length!==1)fail('IDENTITY_MISMATCH');target='@'+hits[0][0]}if(!target){const hits=Object.entries(rs).filter(([,r])=>r.name===c.credential.expectedIdentity);if(hits.length!==1)fail('IDENTITY_MISMATCH');target='@'+hits[0][0]}const before=n.currentUrl();const text=n.invoke(['get','text',target]).text;if(text!==c.credential.expectedIdentity)fail('IDENTITY_MISMATCH');if(n.scope()!==before)fail('LOGIN_STATE_CHANGED');return true};
 // R31: reuse existing snapshots to detect login invalidation. Recheck identity at
 // navigation/observe/batch boundaries, URL changes and idle intervals, not each stable field.
 const pageKey=()=>createHash('sha256').update(n.currentUrl()).digest('hex');
 const markAuthenticated=()=>{state.authVerifiedAt=Date.now();state.authPageKey=pageKey();};
 const verifySession=(rs,force=false)=>{
  const names=Object.values(rs);
  const knownLogin=state.loginLocators?.login;
  const loginPage=knownLogin&&names.some(r=>key(r)===key(knownLogin));
  const genericLogin=names.some(r=>r.role==='button'&&/^(登录|登陆|log in|sign in)$/i.test(r.name.trim()))&&names.some(r=>r.role==='textbox'&&/密码|password/i.test(r.name));
  if(loginPage||genericLogin||sessionExpired(rs,n.snapshotText()))fail('LOGIN_EXPIRED');
  const changed=state.authPageKey!==pageKey();
  const age=Date.now()-(state.authVerifiedAt??0);
  if(force||changed||age<0||age>=60000){checkIdentity(rs);markAuthenticated();}
 };
 const checkCaptchaFailure=rs=>{if(captchaFailurePresent(rs,n.snapshotText()))fail('CAPTCHA_REQUEST_FAILED')};
 const readback=(actual,expected)=>{state.readbacks++;if(!compare(actual,expected))fail('READBACK_MISMATCH')};
 const metrics=()=>({cliCalls:state.cliCalls,snapshots:state.snapshots,batches:state.batches,readbacks:state.readbacks,modelCalls:null,durationMs:Date.now()-state.startedAt});
 let output;
 if(op==='start'){n.invoke(['open',c.startUrl??c.origin]);output=refsOut(n.snapshot())}
 else if(op==='close'&&args.length===0){n.invoke(['close']);state.phase='CLOSED';output={status:'CLOSED',session:state.session}}
 else if(state.phase==='CLOSED')fail('SESSION_STOPPED');
 else if(op==='observe'&&args.length===0){const rs=n.snapshot();if(state.phase==='AUTHENTICATED')verifySession(rs,true);else if(state.phase==='CAPTCHA_REQUESTED')checkCaptchaFailure(rs);output=refsOut(rs)}
 else if(op==='known-login'&&args.length===0){
 if(state.phase!=='LOGIN_PAGE')fail('LOGIN_PHASE_INVALID');const systemDir=join(base,'business-assets','local','systems',systemId),system=load(join(systemDir,'system.json')),plan=load(join(systemDir,'login-plan.json'));if(system.credentialRef!==c.credentialRef)fail('TEST_SCOPE_INVALID');const adapted=adaptPlan(system,plan);state.phase='LOGIN_IN_PROGRESS';save(path,state);const result=await loginCore({plan:adapted,credential:c.credential,origin:c.origin,parseOrigin:originOf,invoke:n.invoke,batch:n.batch,sleep});state.identityLocator=adapted.locators.identity;state.loginLocators={username:adapted.locators.username,login:adapted.locators.login};state.phase='AUTHENTICATED';const rs=n.snapshot();verifySession(rs,true);output={...refsOut(rs),loginResult:result.status};
 }
 else if(op==='login-start'){
 if(state.phase!=='LOGIN_PAGE'||args.length!==5||new Set(args).size!==5)fail('LOGIN_PHASE_INVALID');
 const rs=n.snapshot();const [u,p,get,code,login]=args.map(a=>pick(rs,resolveOld(rs,a)));
 if(!['textbox','searchbox'].includes(u.role)||p.role!=='textbox'||code.role!=='textbox'||get.role!=='button'||login.role!=='button'||!/验证码|captcha|verification code/i.test(get.name)||!/登录|log in|sign in/i.test(login.name))fail('LOGIN_MARKER_REQUIRED');
 state.loginPageFeatures=[u,login];state.loginLocators={username:u,password:p,captchaRequest:get,captcha:code,login};state.phase='LOGIN_IN_PROGRESS';save(path,state);
 n.batch([['fill',sameRef(rs,u),secrets[0]],['fill',sameRef(rs,p),secrets[1]]]);const after=n.snapshot();checkCaptchaFailure(after);state.beforeKeys=redactRefs(after,secrets).filter(x=>!x.name.includes('[REDACTED]')).map(key);save(path,state);n.invoke(['click',sameRef(after,get)]);state.phase='CAPTCHA_REQUESTED';const requested=n.snapshot();checkCaptchaFailure(requested);output=refsOut(requested);
 }
 else if(op==='login-complete'){
 if(state.phase!=='CAPTCHA_REQUESTED'||args.length!==1)fail('LOGIN_PHASE_INVALID');
 const rs=n.snapshot();checkCaptchaFailure(rs);const marker=pick(rs,resolveOld(rs,args[0]));
 if(!captchaReadyMarker(marker)||state.beforeKeys.includes(key(marker))||Object.values(state.loginLocators).some(x=>key(x)===key(marker)))fail('CAPTCHA_NOT_READY');
 state.phase='LOGIN_IN_PROGRESS';state.captchaReady=marker;save(path,state);
 n.batch([['fill',sameRef(rs,state.loginLocators.captcha),secrets[2]]]);const after=n.snapshot();checkCaptchaFailure(after);if(!Object.values(after).some(r=>key(r)===key(marker)&&captchaReadyMarker(r)))fail('CAPTCHA_STATE_LOST');sameRef(after,marker);n.invoke(['click',sameRef(after,state.loginLocators.login)]);state.phase='LOGIN_SUBMITTED';output=refsOut(n.snapshot());
 }
 else if(op==='login-verify'&&args.length<=1){
 if(state.phase!=='LOGIN_SUBMITTED')fail('LOGIN_PHASE_INVALID');
 const rs=n.snapshot();if(sessionExpired(rs,n.snapshotText())||Object.values(rs).some(r=>key(r)===key(state.loginLocators.login)))fail('LOGIN_FAILED');const target=args.length?resolveOld(rs,args[0]):undefined;checkIdentity(rs,target);if(target)state.identityLocator=pick(rs,target);state.phase='AUTHENTICATED';markAuthenticated();output=refsOut(rs);
 }
 else if(op==='record-login'&&args.length===2){
 if(state.phase!=='AUTHENTICATED'||!state.loginLocators||!state.captchaReady||!Array.isArray(state.beforeKeys)||!id(args[0]))fail('LOGIN_PHASE_INVALID');const rs=n.snapshot();verifySession(rs,true);const success=pick(rs,resolveOld(rs,args[1]));
 if(state.beforeKeys.includes(key(success)))fail('LOGIN_MARKER_REQUIRED');
 const systemDir=join(base,'business-assets','local','systems',systemId),planPath=join(systemDir,'login-plan.json');const old=load(planPath),system=load(join(systemDir,'system.json'));if(old.status!=='DRAFT'||old.systemId!==systemId||system.credentialRef!==c.credentialRef)fail('LOGIN_MARKER_REQUIRED');
 const plan={...old,pageFeatures:state.loginPageFeatures,locators:{...state.loginLocators,ready:state.captchaReady,success,...(state.identityLocator?{identity:state.identityLocator}:{})},captchaReady:{target:'ready',expected:'visible',timeoutMs:15000},success:{target:'success',expected:'visible',timeoutMs:15000},identity:state.identityLocator?{target:'identity',expected:'identity-match'}:null,unverified:['failure marker','expired marker',...(state.identityLocator?[]:['stable identity locator'])]};
 save(planPath,plan);try{validateDraft(base,systemId,args[0])}catch(e){save(planPath,old);throw e}output={...refsOut(rs),loginAsset:'DRAFT_STRUCTURE_VALID',identityLocator:state.identityLocator?'VERIFIED':'UNVERIFIED'};
 }
 else if(op==='reuse-login'&&args.length===0){
 if(state.phase!=='LOGIN_PAGE')fail('LOGIN_PHASE_INVALID');const rs=n.snapshot();verifySession(rs,true);state.phase='AUTHENTICATED';output=refsOut(rs)
 }
 else if(op==='logout'&&args.length===1){
 if(state.phase!=='AUTHENTICATED')fail('LOGIN_REQUIRED');const rs=n.snapshot();verifySession(rs,true);const target=resolveOld(rs,args[0]),r=pick(rs,target);if(!/退出|注销|sign out|log out/i.test(r.name))fail('EXPLORATION_ACTION_DENIED');
 state.logoutLocator=r;state.phase='LOGOUT_IN_PROGRESS';save(path,state);n.invoke(['click',target]);state.phase='LOGOUT_PENDING';output=refsOut(n.snapshot());
 }
 else if(op==='logout-confirm'&&args.length===1){
 if(state.phase!=='LOGOUT_PENDING'||state.logoutConfirmed)fail('LOGIN_PHASE_INVALID');const rs=n.snapshot(),target=resolveOld(rs,args[0]),r=pick(rs,target);if(!Array.isArray(c.safeButtons)||!c.safeButtons.includes(r.name)||!/^(确定|确认|退出|确认退出|OK|Confirm|Sign out|Log out)$/i.test(r.name))fail('BUTTON_NOT_CONFIRMED_SAFE');state.logoutConfirmed=true;state.logoutConfirmLocator=r;save(path,state);n.invoke(['click',target]);output=refsOut(n.snapshot());
 }
 else if(op==='logout-verify'&&args.length===0){
 if(state.phase!=='LOGOUT_PENDING')fail('LOGIN_PHASE_INVALID');const rs=n.snapshot();if(Object.values(rs).some(r=>r.name===secrets[3]||(state.identityLocator&&key(r)===key(state.identityLocator)))||!state.loginLocators)fail('IDENTITY_MISMATCH');sameRef(rs,state.loginLocators.username);sameRef(rs,state.loginLocators.login);state.phase='LOGGED_OUT';output=refsOut(rs)
 }
 else if(op==='record-logout'&&args.length===1){
 if(state.phase!=='LOGGED_OUT'||!state.logoutLocator||!id(args[0]))fail('LOGIN_PHASE_INVALID');const file=join(base,'business-assets','local','systems',systemId,'logout-plan.json'),old=load(file);if(old.status!=='DRAFT'||old.systemId!==systemId)fail('LOGIN_MARKER_REQUIRED');const plan={...old,locators:{logout:state.logoutLocator,...(state.logoutConfirmLocator?{confirm:state.logoutConfirmLocator}:{}),login:state.loginLocators.login},success:{target:'login',expected:'visible',timeoutMs:15000},unverified:['logout page features','failure marker']};save(file,plan);try{validateDraft(base,systemId,args[0])}catch(e){save(file,old);throw e}output={status:state.phase,logoutAsset:'DRAFT_STRUCTURE_VALID'};
 }
 else{
 if(state.phase!=='AUTHENTICATED')fail('LOGIN_REQUIRED');
 const rs=n.snapshot();verifySession(rs,op==='click'||op==='batch');const approved=Array.isArray(c.safeButtons)?c.safeButtons:[];
 const validate=(kind,a)=>{const current=resolveOld(rs,a[0]);const cmd=checkCommand(kind,[current,...a.slice(1)]),r=pick(rs,current);allowTarget(kind,r,approved);if(a.slice(1).some(x=>secrets.some(secret=>x.includes(secret))))fail('SECRET_IN_INPUT');return cmd};
 if(op==='batch'){
 if(!args.length)fail('INVALID_ARGUMENTS');let list;if(args.length===1)list=decode(args[0]);else{if(args.length%3!==0)fail('INVALID_ARGUMENTS');list=[];for(let i=0;i<args.length;i+=3)list.push(args.slice(i,i+3))}if(!Array.isArray(list)||!list.length||list.length>30||list.some(x=>!Array.isArray(x)||x.length!==3||!['fill','select'].includes(x[0])))fail('BATCH_LIMIT');
 const cmds=list.map(x=>validate(x[0],x.slice(1)));if(new Set(cmds.map(x=>x[1])).size!==cmds.length)fail('BATCH_LIMIT');n.batch(cmds);const after=n.snapshot();verifySession(after,true);const readPage=pageKey();const reads=cmds.map(x=>['get','value',sameRef(after,pick(rs,x[1]))]);const values=n.batch(reads);n.scope();if(pageKey()!==readPage){verifySession(n.snapshot(),true);fail('READBACK_PAGE_CHANGED')}for(let i=0;i<values.length;i++)readback(values[i].value,cmds[i][2]);output={...refsOut(after),readback:'VERIFIED',verifiedFields:cmds.length};
 }else{
 const cmd=validate(op,op==='read'?args.slice(0,1):args);if(op==='read'&&(args.length!==2||secrets.some(secret=>args[1].includes(secret))))fail('INVALID_ARGUMENTS');const readPage=pageKey();const result=op==='read'&&['checkbox','radio','switch'].includes(pick(rs,cmd[2]).role)?n.invoke(['is','checked',cmd[2]]):n.invoke(cmd);n.scope();
 if(op==='read'){if(pageKey()!==readPage){verifySession(n.snapshot(),true);fail('READBACK_PAGE_CHANGED')}const v=typeof result.checked==='boolean'?String(result.checked):result.value;if(typeof v!=='string')fail('CLI_OUTPUT_UNSUPPORTED');readback(v,args[1]);output={status:state.phase,ref:args[0],readback:'VERIFIED'}}
 else{const after=n.snapshot();verifySession(after,op==='click');output=refsOut(after)}
 }
 }
 save(path,state);return {...output,metrics:metrics(),executionAuthorized:false};
 }catch(e){if(state&&path&&(locked||op==='start')&&state.phase!=='CLOSED'){if(state.phase!=='STOPPED'){state.lastFailure={code:known.has(e?.message)?e.message:'EXPLORATION_FAILED',operation:op,phase:state.phase,at:Date.now(),...(['READBACK_MISMATCH','READBACK_PAGE_CHANGED'].includes(e?.message)?{readback:'FAILED'}:{})};state.phase='STOPPED';save(path,state)}e.session=state.session;e.diagnostic=state.lastFailure}throw e}
 finally{if(locked&&path)rmSync(path+'.lock',{force:true});rmSync(dir,{recursive:true,force:true})}
}
mainGuard();
function mainGuard(){if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))explore(process.argv.slice(2)).then(result=>console.log(JSON.stringify(result))).catch(e=>{console.error(JSON.stringify({status:'STOPPED',error:known.has(e?.message)?e.message:'EXPLORATION_FAILED',...(typeof e?.session==='string'?{session:e.session}:{}),...(e?.diagnostic?{diagnostic:e.diagnostic}:{}),executionAuthorized:false}));process.exitCode=1})}
