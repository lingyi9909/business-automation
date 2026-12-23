// The reviewed v2 schema uses a bounded Draft 2020-12 subset. Fail closed on new keywords.
// No dependency, no code generation, no browser or model calls.
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {locatorOk,cssOk} from './business-locator.mjs';
export const fail=(code,detail)=>{const e=Error(code);e.code=code;e.detail=detail;throw e};
export const schema=JSON.parse(readFileSync(new URL('../docs/design-v036/knowledge.schema.json',import.meta.url),'utf8'));
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const keywords=new Set(['$defs','$id','$ref','$schema','title','type','properties','required','additionalProperties','propertyNames','const','enum','oneOf','anyOf','allOf','not','if','then','else','items','minItems','maxItems','minLength','maxLength','minimum','maximum','maxProperties','pattern','format']);
function audit(s){for(const [k,v] of Object.entries(s)){if(!keywords.has(k))fail('SCHEMA_KEYWORD_UNSUPPORTED',k);if(['properties','$defs'].includes(k))Object.values(v).forEach(audit);else if(['oneOf','anyOf','allOf'].includes(k))v.forEach(audit);else if(['not','if','then','else','items','additionalProperties','propertyNames'].includes(k)&&object(v))audit(v);}}
audit(schema);
function valid(s,v,depth=0){
 if(depth>100)fail('SCHEMA_DEPTH_EXCEEDED');
 const sub=(x,y)=>valid(x,y,depth+1);
 if(s.$ref){const m=/^#\/\$defs\/([A-Za-z0-9]+)$/.exec(s.$ref);if(!m||!Object.hasOwn(schema.$defs,m[1]))fail('SCHEMA_REFERENCE_UNSUPPORTED');if(!sub(schema.$defs[m[1]],v))return false}
 if(Object.hasOwn(s,'const')&&!isDeepStrictEqual(s.const,v)||s.enum&&!s.enum.some(x=>isDeepStrictEqual(x,v)))return false;
 if(s.type&&!({object:object(v),array:Array.isArray(v),string:typeof v==='string',number:typeof v==='number'&&Number.isFinite(v),integer:Number.isInteger(v),boolean:typeof v==='boolean',null:v===null})[s.type])return false;
 if(s.allOf&&!s.allOf.every(x=>sub(x,v))||s.anyOf&&!s.anyOf.some(x=>sub(x,v))||s.oneOf&&s.oneOf.filter(x=>sub(x,v)).length!==1||s.not&&sub(s.not,v))return false;
 if(s.if){const b=sub(s.if,v)?s.then:s.else;if(b&&!sub(b,v))return false}
 if(object(v)){
  if(s.required?.some(k=>!Object.hasOwn(v,k))||Object.keys(v).length>(s.maxProperties??Infinity))return false;
  for(const [k,x] of Object.entries(v)){if(s.propertyNames&&!sub(s.propertyNames,k))return false;const prop=s.properties&&Object.hasOwn(s.properties,k)?s.properties[k]:s.additionalProperties;if(prop===false||object(prop)&&!sub(prop,x))return false}
 }
 if(Array.isArray(v)&&(v.length<(s.minItems??0)||v.length>(s.maxItems??Infinity)||s.items&&!v.every(x=>sub(s.items,x))))return false;
 if(typeof v==='number'&&(v<(s.minimum??-Infinity)||v>(s.maximum??Infinity)))return false;
 if(typeof v==='string'){
  const n=[...v].length;if(n<(s.minLength??0)||n>(s.maxLength??Infinity)||s.pattern&&!new RegExp(s.pattern,'u').test(v))return false;
  if(s.format==='date-time'&&(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i.test(v)||!Number.isFinite(Date.parse(v))))return false;
  if(s.format&&s.format!=='date-time')fail('SCHEMA_FORMAT_UNSUPPORTED');
 }
 return true;
}
export function validateStructure(v,def){const s=def?schema.$defs[def]:schema;if(!s||!valid(s,v))fail('KNOWLEDGE_SCHEMA_INVALID',def??v?.kind);return v}
const suspicious=/(?:https?:\/\/|javascript:|data:text\/html|\b(?:password|passwd|username|captcha|token|secret|cookie|api[-_]?key)\s*[:=]\s*[^\s]+|\bBearer\s+[^\s]+)/i;
const cssKeys=new Set(['css','scope','readyScope','frame','fieldScope','container','popupCss','ownerCss','optionCss','activeOptionCss','scrollCss','removeCss','emptyStateCss','loadingCss','rowsCss','keyCellCss','featureCss']);
const locKeys=new Set(['role','name','css','id','testid','placeholder','label','container','scope','frame','fallback']);
export function semanticBasics(v){
 function visit(x,k='',depth=0){
  if(depth>40)fail('KNOWLEDGE_DEPTH_EXCEEDED');
  if(typeof x==='string'){if(suspicious.test(x)||/@e\d+/.test(x))fail('KNOWLEDGE_FORBIDDEN_LITERAL');if((cssKeys.has(k)||k==='id')&&/\brc_select_\d+\b/.test(x))fail('KNOWLEDGE_LOCATOR_INVALID');if(cssKeys.has(k)&&(!cssOk(x)||/^\s*[+~]/.test(x)))fail('KNOWLEDGE_LOCATOR_INVALID');if(['pattern','namePattern'].includes(k)){try{new RegExp(x,'u')}catch{fail('KNOWLEDGE_PATTERN_INVALID')}}}
  else if(Array.isArray(x))x.forEach(y=>visit(y,k,depth+1));
  else if(object(x)){
   // Locator context may gain scope from a field/page; check actual scope at closure resolution.
   if(Object.keys(x).length&&Object.keys(x).every(y=>locKeys.has(y))&&['css','testid','role','placeholder','label','fallback'].some(y=>Object.hasOwn(x,y))&&!locatorOk(x,'.scope-probe'))fail('KNOWLEDGE_LOCATOR_INVALID');
   for(const [key,y] of Object.entries(x)){if(['__proto__','constructor','prototype'].includes(key))fail('KNOWLEDGE_CONFLICT');visit(y,key,depth+1)}
  }
 }
 visit(v);return v
}
export function validateAsset(v){validateStructure(v);return semanticBasics(v)}
