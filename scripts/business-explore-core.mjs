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
export {checkCommand,redactRefs,allowTarget};
