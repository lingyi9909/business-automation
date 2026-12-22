// M3 adds only synthetic component and business differences to the shared M2 fixture.
import {example as m2} from './m2-knowledge.mjs';
import {importDraftExample} from '../../scripts/business-knowledge.mjs';
const ref=(kind,id)=>({kind,id}),pg=id=>ref('page',id),css=(css,role)=>({css,...(role?{role}:{})}),role=(role,name)=>({role,name}),gaps={gaps:['synthetic candidate']};
const assets=structuredClone(m2.assets).filter(a=>a.kind!=='business').map(a=>({...a,systemId:'m3-demo'}));
const add=(kind,id,data)=>{assets.push({schemaVersion:2,systemId:'m3-demo',kind,id,revision:1,verification:structuredClone(gaps),data});return ref(kind,id)};
const table=assets.find(a=>a.kind==='page'&&a.id==='table').data;
table.locators['existing-table']=css('.ant-table');
table.rows={existing:{table:'existing-table',rowsCss:'.ant-table-row',keyMode:'attribute',keyAttribute:'data-row-key',action:role('button','Inspect row'),maxRows:20}};
const branchB=assets.find(a=>a.kind==='navigation'&&a.id==='branch-b').data;
const detail=branchB.steps.find(x=>x.id==='detail');detail.kind='row-click';detail.target='existing';detail.rowKeyParam='record-key';delete detail.overlay;
const drawer=assets.find(a=>a.kind==='page'&&a.id==='drawer').data;
drawer.locators['add-detail']=role('button','Add detail');drawer.locators.details={testid:'details'};
drawer.formRows={details:{table:'details',rowsCss:'.ant-table-row',identity:{mode:'attribute-difference',attribute:'data-row-key'},maxRows:20}};
const field=(id,type,recipe,label,slots={},extra={})=>({id,type,mode:'write',required:true,component:ref('component',recipe),...(label?{fieldScope:'.ant-form-item:has(label[title="'+label+'"])'}:{}),slots,dependsOn:[],verification:structuredClone(gaps),...extra});
const component=(id,family,operation,fieldTypes,slots,targetSlot,readback,extra={})=>add('component',id,{family,operation,fieldTypes,slots,targetSlot,readback,...extra});
const base={scope:'.ant-select-dropdown:not(.ant-select-dropdown-hidden)'};
const slots={control:css('.ant-select-selector','combobox'),input:role('combobox',''),selected:css('.ant-select-selection-item')};
const shared={strategy:'type-enter',inputMode:'type',searchSlot:'input',associationSlot:'input',popupCss:base.scope,clearMode:'native-clear',typeDelayMs:5,closeMode:'auto',multiple:false};
component('exact','select','dynamic-select',['string'],['control','input','selected','ready','reject','loading'],'control',{method:'text',targetSlot:'selected',compare:'label'},{
 slotDefaults:{...slots,ready:{testid:'exact-ready'},reject:{testid:'exact-reject'},loading:{testid:'exact-loading'}},
 dynamic:{...shared,ownerRule:'verified-input-owner',ownerCss:'.ant-select-focused',commitEvidence:'verified-exact-input',exactInput:{readyMode:'marker',readySlot:'ready',rejectSlot:'reject',loadingSlot:'loading'}}
});
for(const [id,commitEvidence] of [['active','active-exact'],['owner','unique-exact-active-owner'],['virtual','active-exact']]){
 component(id,'select','dynamic-select',['string'],['control','input','selected'],'control',{method:'text',targetSlot:'selected',compare:'code-name'},{
 slotDefaults:slots,dynamic:{...shared,ownerRule:'aria-controls',optionRole:'option',optionCss:'.ant-select-item-option',optionMatch:{source:'title',comparison:'exact'},loadingCss:'[data-testid="search-loading"]',commitEvidence,...(id==='owner'?{activeOptionCss:'.ant-select-item-option-active'}:{}),...(id==='virtual'?{strategy:'click-then-keyboard',maxKeys:8,scrollCss:'.rc-virtual-list-holder',maxScroll:8,scrollStep:128}:{})}
 })
}
component('line-number','number','fill',['number'],['control'],'control',{method:'value',targetSlot:'control',compare:'exact'},{slotDefaults:{control:css('.line-amount input','spinbutton')}});
component('tags','select','dynamic-select',['string-array'],['control','input','selected'],'control',{method:'titles',targetSlot:'selected',compare:'set'},{slotDefaults:{...slots,selected:css('.ant-select-selection-item')},dynamic:{strategy:'click',inputMode:'none',associationSlot:'input',popupCss:base.scope,ownerRule:'aria-controls',optionRole:'option',optionCss:'.ant-select-item-option',optionMatch:{source:'title',comparison:'exact'},closeMode:'verified-escape',multiple:true,removeCss:'.ant-select-clear'}});
component('range','picker','picker',['date-range'],['control','end'],'control',{method:'range',targetSlot:'control',endSlot:'end',compare:'range'},{slotDefaults:{control:css('input[placeholder="Start date"]','textbox'),end:css('input[placeholder="End date"]','textbox')},picker:{mode:'panel',ownerCss:'.ant-picker-focused',scope:'.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)',endSlot:'end'}});
const mapping=[{input:'A01',query:'A01',label:'A01 - Synthetic Alpha'},{input:'B02',query:'B02',label:'B02 - Synthetic Beta'},{input:'C03',query:'C03',label:'C03 - Synthetic Gamma'}];
const codeName={separator:' - ',order:'code-name',inputPart:'code'};
const obs=(id,label,expected,dependsOn=[],settled)=>({id,type:'string',mode:'observe',fieldScope:'.ant-form-item:has(label[title="'+label+'"])',dependsOn,verification:structuredClone(gaps),observation:{locator:css('input','textbox'),method:'value',expected,timeoutMs:5000,...(settled?{settled:{locator:{testid:settled},expected:'visible'}}:{})}});
for(const id of ['a','b']){
 const b=structuredClone(m2.assets.find(x=>x.kind==='business'&&x.id==='register-'+id).data);
 const fields=b.fields.filter(x=>x.id!=='category');
 fields.splice(2,0,field('exact','string','exact','Exact code',{}, {values:{queryMode:'mapped',matchMode:'mapped',mapping}}),
 obs('linked','Linked name',id==='a'?{source:'mapped',parameter:'exact',mapping:mapping.map(m=>({input:m.input,expected:m.label.split(' - ')[1]}))}:{source:'input',parameter:'expected-name'},['exact'],'linked-ready'),
 obs('system-state','System state',{source:'literal',expected:'Prepared'}),
 field('active','string','active','Active code',{}, {values:{queryMode:'input',matchMode:'code-name',codeName},dependsOn:['linked']}),
 field('owner','string','owner','Owner code',{}, {values:{queryMode:'input',matchMode:'code-name',codeName},dependsOn:['linked']}));
 if(id==='b'){b.lookupInputs=[{id:'record-key',type:'string',required:true}];b.expectedInputs=[{id:'expected-name',type:'string',required:true}];fields.push(field('virtual','string','virtual','Virtual code',{}, {values:{queryMode:'input',matchMode:'code-name',codeName}}),field('tags','string-array','tags','Tags'),field('range','date-range','range','Date range'))}
 fields.push(field('line-name','string','text',null,{control:css('.line-name','textbox')},{rowRef:'new-detail'}),field('line-amount','number','line-number',null,{}, {rowRef:'new-detail'}));
 b.fields=fields;
 const stage=(id,kind,extra)=>({id,kind,page:pg('drawer'),dependsOn:[],timeoutMs:15000,...extra});
 b.stages=fields.filter(f=>!f.rowRef).map(f=>stage(f.id,'field',{field:f.id}));
 b.stages.push(stage('add-detail','add-row',{target:'add-detail',effect:'form-local',rowSet:'details',alias:'new-detail'}),{...stage('wait-detail','wait-row',{addStage:'add-detail'}),dependsOn:['add-detail']},stage('row-fields','batch',{fields:['line-name','line-amount']}),stage('verify','final-readback',{fields:fields.map(f=>f.id)}));
 add('business','register-'+id,b)
}
export const example={assets};
export const createKnowledge=(root,ex=example)=>importDraftExample(root,ex);
export function dataFor(id,i=0){const code=mapping[i%3];return {name:'Synthetic '+id+' '+i,amount:20+i,exact:code.input,active:code.input,owner:code.input,date:'2027-01-0'+(i+1),enabled:i%2===0,'line-name':'New line '+i,'line-amount':40+i,...(id==='b'?{'record-key':'one','expected-name':code.label.split(' - ')[1],virtual:'V00'+(i+1),tags:['Tag A','Tag C'],range:['2027-01-06','2027-01-09']}: {})}}
