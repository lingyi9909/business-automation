// Deterministic values: search, candidate and actual selection are separate.
import {fail} from './business-runtime-assets.mjs';
export function expectedValue(rule,value){
 const row=rule?.mapping?.find(x=>Object.is(x.input,value));
 if((rule?.queryMode==='mapped'&&!row?.query)||(rule?.matchMode==='mapped'&&!row)||(rule?.matchMode==='code-name'&&rule.mapping?.length&&!row))fail('INPUT_MAPPING_MISSING');
 const query=rule?.queryMode==='mapped'?row.query:String(value);
 const label=rule?.matchMode==='mapped'?row.label:rule?.matchMode==='code-name'?row?.label??null:String(value);
 return {query,label,value,codeName:rule?.matchMode==='code-name'?rule.codeName:null};
}
export function splitCodeName(text,rule){
 if(typeof text!=='string'||!rule?.separator)return null;
 const parts=text.split(rule.separator).map(x=>x.trim());
 if(parts.length!==2||parts.some(x=>!x))return null;
 return rule.order==='code-name'?{code:parts[0],name:parts[1]}:{name:parts[0],code:parts[1]};
}
export function valueMatches(actual,expected){
 if(!expected.codeName)return actual===expected.label;
 const actualParts=splitCodeName(actual,expected.codeName);
 if(!actualParts||actualParts[expected.codeName.inputPart]!==String(expected.value).trim())return false;
 if(expected.label!==null){const p=splitCodeName(expected.label,expected.codeName);return !!p&&p.code===actualParts.code&&p.name===actualParts.name}
 return true;
}

// A completion marker must bracket the value read. A false -> true change
// during the read is not evidence for the earlier value; sample again.
export function sampleSettledRead(readValue,readMarker){
 if(!readMarker)return {...readValue(),settled:true,sawUnsettled:false};
 const before=readMarker(),value=readValue(),after=readMarker();
 return {...value,settled:before===true&&after===true,sawUnsettled:before!==true||after!==true};
}
