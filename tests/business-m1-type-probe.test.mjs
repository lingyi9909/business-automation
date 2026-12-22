import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const cli=process.env.BA_M1_NATIVE_CLI;
test('M1 actual Ant Select native type/fill/batch/exact input probe',{skip:!cli,timeout:120000},async t=>{
 const server=spawn(process.execPath,[fileURLToPath(new URL('../fixtures/v033/m1-probe-server.mjs',import.meta.url))],{stdio:['ignore','pipe','pipe']});t.after(()=>server.kill());const [first]=await once(server.stdout,'data');const port=Number(first.toString().trim());assert.ok(port>0);
 const session='ba-m1-probe-'+randomUUID(),dir=mkdtempSync(join(tmpdir(),'ba-m1-probe-')),config=join(dir,'agent-browser.json');writeFileSync(config,'{}');t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const evidence=[];let calls=0;
 const invoke=(args,input)=>{calls++;const r=spawnSync(cli,['--config',config,'--session',session,'--allowed-domains','127.0.0.1','--json',...args],{input,encoding:'utf8',shell:false,timeout:15000,maxBuffer:1024*1024});let b;try{b=JSON.parse(r.stdout)}catch{};if(r.status!==0||!b)throw Error(JSON.stringify({args,code:r.status,output:r.stdout?.slice(0,500),stderr:r.stderr?.slice(0,500)}));if(args[0]==='batch'){assert.ok(Array.isArray(b)&&b.every(x=>x.success));return b}assert.equal(b.success,true,JSON.stringify(b));return b.data};
 const sel='.ant-drawer-content input[role="combobox"]',selected='.ant-drawer-content .ant-select-selection-item';
 const text=s=>invoke(['get','text',s]).text,val=s=>invoke(['get','value',s]).value;
 const n=()=>Number(text('[data-testid="capture"]'));const events=()=>text('[data-testid="events"]');
 const wait=async(fn)=>{for(let i=0;i<40;i++){if(fn())return;await new Promise(r=>setTimeout(r,100))}assert.fail('actual state timeout')};
 try{
  invoke(['--headed','open','http://127.0.0.1:'+port+'/']);invoke(['find','role','button','click','--name','Open probe']);await wait(()=>invoke(['is','visible',sel]).visible);
  invoke(['focus',sel]);const before=n();invoke(['fill',sel,'ZZ9']);assert.equal(val(sel),'ZZ9');const afterFill=n();const fillEvents=events(),afterFillSearch=Number(text('[data-testid="searches"]'));
  invoke(['type',sel,'--clear','--','A01']);assert.equal(val(sel),'A01');const afterType=n(),afterTypeSearch=Number(text('[data-testid="searches"]'));console.log('M1_EVENT_PROBE',JSON.stringify({before,afterFill,afterType,fillEvents,typeEvents:events(),afterFillSearch,afterTypeSearch}));assert.equal(afterFill,before);assert.ok(afterType>afterFill||afterTypeSearch>afterFillSearch+1);
  evidence.push({phase:'fill-vs-type',fillKeyDelta:afterFill-before,typeKeyDelta:afterType-afterFill,typeClearValue:val(sel),typeSearchDelta:afterTypeSearch-afterFillSearch,events:events()});
  const batch=invoke(['batch','--bail'],JSON.stringify([['focus',sel],['type',sel,'--clear','--','B02'],['get','value',sel]]));assert.equal(val(sel),'B02');evidence.push({phase:'native-batch-type',success:batch.length===3,value:val(sel)});
  assert.equal(invoke(['get','count','.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option']).count,0);
  const active=invoke(['get','attr',sel,'aria-activedescendant']).value;
  const activeCount=active?invoke(['get','count','[id="'+active+'"]']).count:0;
  assert.equal(activeCount,0);
  assert.equal(invoke(['get','count',sel+':focus']).count,1);
  assert.equal(invoke(['get','count',selected]).count,0);
  invoke(['batch','--bail'],JSON.stringify([['focus',sel],['press','Enter']]));
  await wait(()=>val('[data-testid="linked"]')==='Synthetic Beta');assert.equal(text(selected),'B02 - Synthetic Beta');assert.notEqual(val(sel),text(selected));assert.equal(invoke(['is','visible','.ant-drawer-content']).visible,true);
  evidence.push({phase:'exact-input-enter',visibleOptions:0,activeOptionCount:activeCount,selected:text(selected),search:val(sel),linked:val('[data-testid="linked"]'),drawer:true});
  invoke(['type',sel,'--clear','--','MISSING']);invoke(['batch','--bail'],JSON.stringify([['focus',sel],['press','Enter']]));await wait(()=>text('[data-testid="state"]')==='no-match');assert.equal(text(selected),'B02 - Synthetic Beta');assert.equal(val('[data-testid="linked"]'),'Synthetic Beta');
  evidence.push({phase:'no-match',state:'no-match',selectedUnchanged:true,drawer:true});
  invoke(['type',sel,'--clear','--','CLOSE']);invoke(['batch','--bail'],JSON.stringify([['focus',sel],['press','Enter']]));await wait(()=>!invoke(['is','visible','.ant-drawer-content']).visible);assert.equal(val('input[aria-label="List filter"]'),'unchanged');
  evidence.push({phase:'enter-closes-drawer',drawer:false,listUnchanged:true});
  console.log('M1_TYPE_PROBE '+JSON.stringify({status:'PASS',calls,evidence}));
 }finally{try{invoke(['close'])}catch{}}
})
