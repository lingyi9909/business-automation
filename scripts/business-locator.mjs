// Shared declarative locator contract. No browser access or script execution.
export const cssOk=s=>typeof s==='string'&&s.length>0&&s.length<=480&&!/[@]e\d+|[\x00-\x1f\x7f]|[{},;\\]|javascript:|(?:^|[^-])\b(?:nth|first|last)-(?:child|of-type)\b/i.test(s)&&/^[\p{L}\p{N}_#.\[\]="':()\- >+~*^$|]+$/u.test(s);
const str=s=>typeof s==='string'&&s.length>0&&s.length<=160&&!/[\x00-\x1f\x7f"\\]|@e\d+/u.test(s);
export const locatorOk=l=>{
 if(!l||typeof l!=='object'||Array.isArray(l)||Object.keys(l).some(k=>!['role','name','css','id','testid','placeholder','label','container','scope','fallback'].includes(k)))return false;
 if(l.role!==undefined&&!str(l.role)||l.name!==undefined&&(typeof l.name!=='string'||l.name.length>160||/@e\d+/.test(l.name)))return false;
 if(l.scope!==undefined&&!cssOk(l.scope))return false;
 const keys=['css','id','testid','placeholder','label'].filter(k=>l[k]!==undefined);
 if(keys.length>1)return false;
 if(keys[0]==='css'&&!cssOk(l.css)||keys[0]&&keys[0]!=='css'&&!str(l[keys[0]]))return false;
 if(l.container!==undefined&&(!cssOk(l.container)||keys[0]!=='label'))return false;
 if(!keys.length&&(!l.role||typeof l.name!=='string'||(!l.name&&!l.scope)))return false;
 if(l.fallback!==undefined&&(!Array.isArray(l.fallback)||l.fallback.length>3||!l.fallback.every(x=>!x.fallback&&!x.scope&&locatorOk({...x,...(l.scope?{scope:l.scope}:{})}))))return false;
 return true;
};
const q=s=>'"'+s+'"';
export function selectorFor(l,scope=l.scope){
 let s;
 if(l.css)s=l.css;
 else if(l.id)s='[id='+q(l.id)+']';
 else if(l.testid)s='[data-testid='+q(l.testid)+']';
 else if(l.placeholder)s='[placeholder='+q(l.placeholder)+']';
 else if(l.label)s=(l.container??'.ant-form-item')+':has(label[title='+q(l.label)+']) '+(l.role==='combobox'?'[role="combobox"]':l.role==='spinbutton'?'input[role="spinbutton"]':'input');
 return s?(scope?scope+' '+s:s):null;
}
