// Entirely synthetic M2 compatible knowledge. Draft, never promoted.
import {importDraftExample} from '../../scripts/business-knowledge.mjs';
const ref=(kind,id)=>({kind,id}),pg=id=>ref('page',id),role=(role,name)=>({role,name}),css=(css,role)=>({css,...(role?{role}:{})}),gaps={gaps:['synthetic fixture; no stable admission']};
const assets=[];
const add=(kind,id,data)=>{const a={schemaVersion:2,systemId:'m2-demo',kind,id,revision:1,verification:structuredClone(gaps),data};assets.push(a);return ref(kind,id)};
const page=(id,viewKind,scope,features,locators,extra={})=>add('page',id,{pageRef:id,viewKind,scopeMode:'root',...(scope?{scope}:{}),features,locators,...extra});
const mark=(target,expected='visible',timeoutMs=7000)=>({target,expected,timeoutMs});
const pm=(id,target,expected)=>({page:pg(id),marker:mark(target,expected)});
for(const mode of ['password-only','fixed-captcha','request-captcha']){
 const id='login-'+mode;
 page(id,'page','section[data-testid="login-shell"]',[role('heading','Demo login')],{heading:role('heading','Demo login'),username:{id:'demo-user'},password:{placeholder:'Demo password',role:'textbox'},login:{id:'demo-login',role:'button'},failure:{testid:'auth-fail'},...(mode!=='password-only'?{captcha:{label:'Captcha',role:'textbox'}}:{}),...(mode==='request-captcha'?{request:{testid:'request-code'},ready:{testid:'captcha-ready'}}:{})});
 add('auth',mode,{login:{page:pg(id),mode,controls:{username:'username',password:'password',login:'login',...(mode!=='password-only'?{captcha:'captcha'}:{}),...(mode==='request-captcha'?{captchaRequest:'request'}:{})},...(mode==='request-captcha'?{captchaReady:mark('ready')}:{}),success:pm('home','heading','authenticated'),failure:pm(id,'failure','failed')},logout:{page:pg('home'),control:'logout',success:pm(id,'heading','logged-out'),verification:structuredClone(gaps)}});
}
// home includes logout as a descendant of authenticated shell; fixture header outside home section.
// logout locator uses root main, while heading scopes identify active home screen.
page('home','page','main',[css('section[data-testid="home"] h1')],{heading:css('section[data-testid="home"] h1'),expand:role('button','Expand menu'),menu:role('button','Business center'),logout:{id:'demo-logout'}});
page('hub','page','section[data-testid="hub"]',[role('heading','Business center')],{search:role('textbox','Menu search'),a:role('button','Register A'),b:role('button','Register B')});
page('list','list','section[data-testid="list"]',[role('heading','Registration list')],{tab:role('tab','Records')},{readyScope:'section[data-testid="list"]'});
page('records','tab','section[data-testid="records"]',[role('heading','Records view')],{table:role('button','Open table'),heading:role('heading','Records view')},{parent:pg('list'),scopeMode:'descendant',readyScope:'section[data-testid="list"] section[data-testid="records"]'});
page('table','table','section[data-testid="table-shell"]',[role('heading','Table view'),css('.ant-table')],{detail:role('button','Inspect record'),add:role('button','Add record')}, {parent:pg('records'),scopeMode:'descendant',readyScope:'section[data-testid="list"] section[data-testid="records"] section[data-testid="table-shell"][data-ready="true"]'});
page('modal','modal','.ant-modal-content:has([data-testid="modal-info"])',[{testid:'modal-info'}],{close:role('button','Return to list')},{parent:pg('table'),scopeMode:'portal',readyScope:'.ant-modal-wrap:not([style*="display: none"]) .ant-modal-content:has([data-testid="modal-info"])'});
page('drawer','drawer','.ant-drawer-content:has([data-testid="form"])',[role('heading','Prepare fields')],{note:role('button','Show note')},{parent:pg('table'),scopeMode:'portal',readyScope:'.ant-drawer-open .ant-drawer-content-wrapper:not(.ant-drawer-content-wrapper-enter):not(.ant-drawer-content-wrapper-leave) .ant-drawer-content:has([data-testid="form"])'});
page('popup','popup','.ant-popover:has([data-testid="popup"]):not(.ant-popover-hidden)',[{testid:'popup'}],{close:role('button','Close note')},{parent:pg('drawer'),scopeMode:'portal',readyScope:'.ant-popover:has([data-testid="popup"]):not(.ant-popover-hidden)'});
const step=(id,from,to,kind,target,extra={})=>({id,from:pg(from),to:pg(to),kind,target,timeoutMs:15000,...extra});
add('navigation','common',{entry:pg('home'),exit:pg('hub'),steps:[step('expand','home','home','click','expand',{wait:mark('menu')}),step('hub','home','hub','navigate','menu')]});
for(const id of ['a','b'])add('navigation','branch-'+id,{entry:pg('hub'),exit:pg('drawer'),steps:[
 step('search','hub','hub','search','search',{keyword:id.toUpperCase(),wait:mark(id)}),step('list','hub','list','navigate',id),step('tab','list','records','navigate','tab'),step('table','records','table','navigate','table'),step('detail','table','modal','click','detail',{overlay:'open'}),step('detail-close','modal','table','click','close',{overlay:'close'}),step('add','table','drawer','click','add',{overlay:'open'}),step('note','drawer','popup','click','note',{overlay:'open'}),step('note-close','popup','drawer','click','close',{overlay:'close'})
]});
const component=(id,family,operation,fieldTypes,slots,targetSlot,readback,extra={})=>add('component',id,{family,operation,fieldTypes,slots,targetSlot,readback,...extra});
component('text','input','fill',['string'],['control'],'control',{method:'value',targetSlot:'control',compare:'exact'});
component('amount','number','fill',['number'],['control'],'control',{method:'value',targetSlot:'control',compare:'exact'},{slotDefaults:{control:{id:'demo-amount',role:'spinbutton'}}});
component('category','select','dynamic-select',['string'],['control','input','selected'],'control',{method:'text',targetSlot:'selected',compare:'exact'},{slotDefaults:{control:css('.ant-select-selector','combobox'),input:role('combobox',''),selected:css('.ant-select-selection-item')},dynamic:{strategy:'click',inputMode:'none',associationSlot:'input',popupCss:'.ant-select-dropdown:not(.ant-select-dropdown-hidden)',ownerRule:'aria-controls',optionRole:'option',optionCss:'.ant-select-item-option',optionMatch:{source:'title',comparison:'exact'},closeMode:'auto',multiple:false}});
component('date','picker','picker',['date'],['control'],'control',{method:'value',targetSlot:'control',compare:'exact'},{picker:{mode:'input',commit:'Tab',scope:'.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)'},slotDefaults:{control:css('input','textbox')}});
component('enabled','checkbox','check',['boolean'],['control'],'control',{method:'checked',targetSlot:'control',compare:'exact'},{slotDefaults:{control:css('input[type="checkbox"]','checkbox')}});
const field=(id,type,recipe,label,slots={})=>({id,type,mode:'write',required:true,component:ref('component',recipe),fieldScope:'.ant-form-item:has(label[title="'+label+'"])',slots,dependsOn:[],verification:structuredClone(gaps)});
for(const id of ['a','b'])add('business','register-'+id,{auth:ref('auth','request-captcha'),navigation:[ref('navigation','common'),ref('navigation','branch-'+id)],preparePage:pg('drawer'),fields:[
 field('name','string','text','Name',{control:{placeholder:id==='a'?'Alpha name':'Beta name',role:'textbox'}}),
 field('amount','number','amount','Amount'),field('category','string','category','Category'),field('date','date','date','Date'),field('enabled','boolean','enabled','Enabled')
 ],happyPath:{expected:'OBSERVED_PREPARE_ONLY',verification:structuredClone(gaps)}});
export const example={assets};
export const createKnowledge=root=>importDraftExample(root,example);
export const dataFor=id=>({name:'Synthetic '+id,amount:id==='a'?12:34,category:id==='a'?'Alpha':'Beta',date:id==='a'?'2027-01-06':'2027-02-07',enabled:id==='a'});
