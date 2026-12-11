function checkCommand(op,args){
 const ref=s=>typeof s==="string"&&/^@e[1-9]\d{0,8}$/.test(s);
 const literal=s=>typeof s==="string"&&s.length>0&&s.length<=256&&!s.startsWith("-")&&!/[\x00-\x1f\x7f]/.test(s);
 if(op==="snapshot"&&args.length===0)return ["snapshot"];
 if(op==="read"&&args.length===1&&ref(args[0]))return ["get","value",args[0]];
 if(op==="click"&&args.length===1&&ref(args[0]))return ["click",args[0]];
 if(["check","uncheck"].includes(op)&&args.length===1&&ref(args[0]))return [op,args[0]];
 if(["fill","select"].includes(op)&&args.length===2&&ref(args[0])&&literal(args[1]))return [op,...args];
 throw Error("EXPLORATION_ACTION_DENIED");
}

function redactRefs(refs,secrets){
 if(!refs||typeof refs!=="object"||Array.isArray(refs)||Object.keys(refs).length>1000)throw Error("SNAPSHOT_INVALID");
 const clean=s=>{let v=s;for(const secret of secrets.filter(s=>typeof s==="string"&&s.length).sort((a,b)=>b.length-a.length))v=v.split(secret).join("[REDACTED]");return v};
 return Object.entries(refs).map(([key,r])=>{if(!/^e[1-9]\d{0,8}$/.test(key)||typeof r?.role!=="string"||typeof r.name!=="string"||r.name.length>4096)throw Error("SNAPSHOT_INVALID");return {ref:"@"+key,role:clean(r.role),name:clean(r.name)}});
}

function allowTarget(op,raw,approvedButtons=[]){
 if(!raw||typeof raw.role!=="string"||typeof raw.name!=="string")throw Error("STALE_REFERENCE");
 if(/提交|审批|授权通过|保存|删除|确认提交|支付|发送|发布|生效|撤销|submit|approve|save|delete|publish|pay|send|authorize|login|sign in|登录|验证码|password|密码/i.test(raw.name))throw Error("PERSISTENT_OR_LOGIN_ACTION_DENIED");
 if(op==="click"&&!["link","menuitem","tab","option","combobox","treeitem"].includes(raw.role)&&!approvedButtons.includes(raw.name))throw Error("BUTTON_NOT_CONFIRMED_SAFE");
 if(["fill","select","check","uncheck","read"].includes(op)&&!["textbox","searchbox","spinbutton","combobox","listbox","checkbox","radio","switch","slider"].includes(raw.role))throw Error("FIELD_ROLE_UNSUPPORTED");
}
// R29: positive evidence must describe completion of this captcha request, not merely a new element.
// Support explicit Chinese/English status messages; unknown widgets stay unverified.
const captchaSuccess=[
 /^(?:短信)?验证码(?:已(?:成功)?(?:初始化|发送|生成|获取)|(?:初始化|发送|生成|获取)(?:已)?成功|已就绪|准备就绪)$/,
 /^(?:成功(?:获取|发送|生成|初始化)(?:短信)?验证码|(?:获取|发送|生成|初始化)(?:短信)?验证码成功)$/,
 /^(?:captcha|verification code|sms code|one-time code)\s+(?:is ready|(?:has been\s+)?(?:successfully\s+)?(?:initialized|sent|generated)(?:\s+successfully)?)$/i
];
function captchaReadyMarker(marker){
 if(!marker||!['status','alert','text','paragraph','generic','heading'].includes(marker.role)||typeof marker.name!=='string')return false;
 const name=marker.name.trim().replace(/[。！!.\s]+$/,'').replace(/\s+/g,' ');
 return captchaSuccess.some(re=>re.test(name))&&!/未|失败|错误|异常|超时|重试|not\b|fail|error/i.test(name);
}
function observedText(refs,snapshot=''){
 return [...Object.values(refs??{}).map(r=>typeof r?.name==='string'?r.name:''),typeof snapshot==='string'?snapshot:''].join('\n');
}
function captchaFailurePresent(refs,snapshot=''){
 const text=observedText(refs,snapshot);
 if(Object.values(refs??{}).some(r=>r?.role==='alert'&&/(?:错误|失败|异常|出错|无法|未成功|超时|重试|不可用|\berror\b|\bfail(?:ed|ure)?\b|try again|timed out)/i.test(r.name??'')))return true;
 return /(?:验证码|请求|获取|发送|初始化|生成|操作|服务|网络|系统)[^\n。！？!;；]{0,24}(?:失败|错误|异常|超时|未成功|不可用|失效|过期|无效)|请稍后(?:再试|重试)|稍后重试|出错了|网络繁忙|(?:^|[\s:："'「])(?:错误|失败|异常)(?:[\s"。！!：:]|$)|(?:captcha|verification code|sms code|request|send|initialization|network|server)[^\n.!?;]{0,48}\b(?:failed|failure|error|timed out|unavailable|not successful)\b|\b(?:try again later|please retry|request failed|error occurred)\b/i.test(text);
}
function sessionExpired(refs,snapshot=''){
 return /(?:登录|登陆|会话|认证|身份验证|登录状态)\s*(?:已|已经)?\s*(?:失效|过期|超时)(?=$|[\s\x22\x27。！!，,；;：:])|请(?:先|重新)登录|(?:^|[\s:："\x27])(?:尚未登录|未登录)(?=$|[\s"。！!，,；;：:])|(?:session|login|authentication)\s+(?:has\s+)?(?:expired|timed out|invalid)|\b(?:not authenticated|not logged in|please (?:log|sign) in again|login required)\b/i.test(observedText(refs,snapshot));
}
export {checkCommand,redactRefs,allowTarget,captchaReadyMarker,captchaFailurePresent,sessionExpired};
