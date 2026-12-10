// V0.2.0 第一批：离线草稿脚手架及非执行性校验。无浏览器/模型/凭证调用。
import {existsSync, mkdirSync, lstatSync, readFileSync, writeFileSync, realpathSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const fail=(code)=>{throw Error(code);};
const idOk=s=>typeof s==='string'&&/^[a-z][a-z0-9-]{0,47}$/.test(s)&&!['con','prn','aux','nul','com1','com2','com3','com4','com5','com6','com7','com8','com9','lpt1','lpt2','lpt3','lpt4','lpt5','lpt6','lpt7','lpt8','lpt9'].includes(s);
const jsonNames={system:['system.json','login-plan.json','logout-plan.json'],business:['manifest.json','business-plan.json','input-schema.json','test-cases.json']};
const files={system:jsonNames.system,business:[...jsonNames.business,'SKILL.md','exploration-report.md']};
const loginSteps=['CHECK_SESSION_AND_IDENTITY','VERIFY_LOGIN_PAGE_AND_UNIQUE_FIELDS','FILL_USERNAME_FROM_CREDENTIAL_REF','FILL_PASSWORD_FROM_CREDENTIAL_REF','CLICK_CAPTCHA_REQUEST_ONCE','VERIFY_CAPTCHA_INITIALIZED','FILL_CAPTCHA_FROM_CREDENTIAL_REF','CLICK_LOGIN_ONCE','WAIT_LOGIN_RESULT','VERIFY_TARGET_IDENTITY'];
const logoutSteps=['CHECK_SESSION_AND_IDENTITY','CLICK_LOGOUT_ONCE','CHECK_OPTIONAL_CONFIRMATION','WAIT_LOGOUT_RESULT','VERIFY_LOGGED_OUT'];
function assertId(s){if(!idOk(s))fail('INVALID_ASSET_ID');}
function dir(p){if(!existsSync(p))mkdirSync(p);const s=lstatSync(p);if(!s.isDirectory()||s.isSymbolicLink()||realpathSync(p)!==p)fail('UNSAFE_ASSET_PATH');return p;}
function file(p){const s=lstatSync(p);if(!s.isFile()||s.isSymbolicLink()||s.size>256*1024||realpathSync(p)!==p)fail('UNSAFE_ASSET_PATH');return readFileSync(p,'utf8');}
function asObject(v){if(!v||typeof v!=='object'||Array.isArray(v))fail('INVALID_DRAFT');return v;}
function parse(p){return asObject(JSON.parse(file(p)));}
function ids(s,b){assertId(s);assertId(b);}
function locations(base,s,b){ids(s,b);const assets=dir(join(realpathSync(base),'business-assets'));const local=dir(join(assets,'local'));return {system:join(dir(join(local,'systems')),s),business:join(dir(join(local,'businesses')),b),templates:dir(join(assets,'templates'))};}
function headers(o,kind,s,b){if(o.schemaVersion!==1||o.status!=='DRAFT'||(kind==='system'?o.systemId!==s:o.businessId!==b)||o.systemId!==undefined&&o.systemId!==s||o.executionAuthorized!==undefined&&o.executionAuthorized!==false)fail('DRAFT_ONLY');}
// Reject executable payload keys and plaintext credential keys; not a general secret scanner.
const blocked=new Set(['password','passwd','username','captcha','verificationcode','token','secret','authorization','cookie','script','shell','argv','command','commands','eval','javascript','url','origin','baseurl','loginurl','endpoint']);
function inspect(v,depth=0){if(depth>16)fail('INVALID_DRAFT');if(Array.isArray(v)){if(v.length>1000)fail('INVALID_DRAFT');for(const x of v)inspect(x,depth+1);}else if(v&&typeof v==='object'){for(const [k,x] of Object.entries(v)){if(blocked.has(k.toLowerCase().replace(/[-_]/g,'')))fail('DRAFT_FORBIDDEN_KEY');inspect(x,depth+1);}}else if(typeof v==='string'&&(/(?:https?:\/\/|javascript:|data:text\/html)/i.test(v)||v.length>4096))fail('DRAFT_FORBIDDEN_LITERAL');}
function same(a,b){return Array.isArray(a)&&JSON.stringify(a)===JSON.stringify(b);}
function validateSystem(p,s,b){dir(p);const [system,login,logout]=jsonNames.system.map(n=>parse(join(p,n)));for(const o of [system,login,logout]){headers(o,'system',s,b);inspect(o);}
  if(system.environment!=='test'||system.sessionPolicy!=='TASK_SYSTEM_ENV_USER_BOUND'||system.loginPlan!=='login-plan.json'||system.logoutPlan!=='logout-plan.json'||!idOk(system.credentialRef)||!idOk(system.originRef)||system.credentialRef!==login.credentialRef||!same(login.steps,loginSteps)||!same(logout.steps,logoutSteps)||login.retryPolicy!=='STOP_NO_RETRY'||logout.retryPolicy!=='STOP_NO_RETRY')fail('SYSTEM_CONTRACT_INVALID');
  for(const plan of [login,logout])if(!Array.isArray(plan.pageFeatures)||!Array.isArray(plan.unverified)||!plan.locators||typeof plan.locators!=='object'||Array.isArray(plan.locators))fail('SYSTEM_CONTRACT_INVALID');return system;}
function validateBusiness(p,s,b){dir(p);const [manifest,plan,input,tests]=jsonNames.business.map(n=>parse(join(p,n)));for(const o of [manifest,plan,input,tests]){headers(o,'business',s,b);inspect(o);}
  if(manifest.systemId!==s||plan.systemId!==s||manifest.environment!=='test'||manifest.scope!=='NO_PERSISTENT_BUSINESS_CHANGE'||manifest.executionAuthorized!==false||manifest.plan!=='business-plan.json'||manifest.inputSchema!=='input-schema.json'||!Array.isArray(plan.pages)||!Array.isArray(plan.stages)||!Array.isArray(plan.unverified)||!Array.isArray(input.fields)||!Array.isArray(tests.cases))fail('BUSINESS_CONTRACT_INVALID');
  const allowed=new Set(['navigate','fill','select','check','uncheck','observe','wait','read']);
  for(const stage of plan.stages){asObject(stage);if(!idOk(stage.id)||!Array.isArray(stage.actions)||stage.actions.some(a=>!a||!allowed.has(a.kind)))fail('DRAFT_ACTION_DENIED');}
  for(const name of ['SKILL.md','exploration-report.md'])if(!file(join(p,name)).includes('DRAFT'))fail('DRAFT_ONLY');return manifest;}
export function validateDraft(base,s,b){const loc=locations(base,s,b);if(!existsSync(loc.system)||!existsSync(loc.business))fail('DRAFT_NOT_FOUND');validateSystem(loc.system,s,b);validateBusiness(loc.business,s,b);return {status:'DRAFT_STRUCTURE_VALID',executionAuthorized:false,releaseVerified:false,readiness:'NOT_ASSESSED',secretScan:'NOT_COMPREHENSIVE'};}
export function scaffold(base,s,b){const loc=locations(base,s,b);if(existsSync(loc.business))fail('DRAFT_ALREADY_EXISTS');if(existsSync(loc.system))validateSystem(loc.system,s,b);
  const systemCreated=!existsSync(loc.system);
  for(const kind of ['system','business']){if(kind==='system'&&!systemCreated)continue;mkdirSync(loc[kind]);dir(loc[kind]);for(const n of files[kind]){const text=file(join(dir(join(loc.templates,kind)),n)).replace(/example-system|example-business/g,x=>x==='example-system'?s:b);writeFileSync(join(loc[kind],n),text,{flag:'wx'});}}
  validateDraft(base,s,b);return {status:'DRAFT_CREATED',systemReused:!systemCreated,executionAuthorized:false};}
export function dispatch(args,base=root){if(args[0]==='execute')return {code:2,result:{error:'EXECUTE_MODE_DISABLED',executionAuthorized:false}};if(args.length===1&&args[0]==='status')return {code:0,result:{version:'0.2.0',batch:'1',exploration:'OPERATOR_ASSISTED_DRAFT_ONLY',loginAutomation:'NOT_IMPLEMENTED',executionAuthorized:false}};if(args.length===3&&args[0]==='scaffold')return {code:0,result:scaffold(base,args[1],args[2])};if(args.length===3&&args[0]==='validate')return {code:0,result:validateDraft(base,args[1],args[2])};return {code:2,result:{error:'INVALID_ARGUMENTS',executionAuthorized:false}};}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{const r=dispatch(process.argv.slice(2));console.log(JSON.stringify(r.result));process.exitCode=r.code;}catch(e){const code=/^[A-Z_]+$/.test(e?.message??'')?e.message:'DRAFT_OPERATION_FAILED';console.error(JSON.stringify({error:code,executionAuthorized:false}));process.exitCode=1;}}
