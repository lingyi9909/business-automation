import React,{useState,useEffect,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {Button,Drawer,Form,Input,InputNumber,Select,DatePicker,Table,Modal,Tabs,Popover} from 'antd';
import 'antd/dist/reset.css';
const qs=new URLSearchParams(location.search),mode=qs.get('mode')||'request-captcha',fault=qs.get('fault');
const names={A01:'Synthetic Alpha',B02:'Synthetic Beta',C03:'Synthetic Gamma'};
const exactOptions=Object.entries(names).map(([value,name])=>({value,label:value+' - '+name}));
const virtualOptions=Array.from({length:240},(_,i)=>({value:'V'+String(i+1).padStart(3,'0'),label:'V'+String(i+1).padStart(3,'0')+' - Virtual '+String(i+1).padStart(3,'0')}));
function AsyncChoice({label,virtual=false,covered=false}){
 const [query,setQuery]=useState(''),[options,setOptions]=useState(virtual?virtualOptions:exactOptions),[loading,setLoading]=useState(false),[value,setValue]=useState(virtual&&fault==='already-selected'?'V001':undefined);
 useEffect(()=>{if(!query){setOptions(virtual?virtualOptions:exactOptions);setLoading(false);return}setOptions([]);setLoading(true);const t=setTimeout(()=>{const src=virtual?virtualOptions:exactOptions;let hits=src.filter(o=>o.label.startsWith(query+' - ')||o.label.endsWith(' - '+query));
 if(fault==='wrong-active'&&label==='Active code'&&hits.length)hits=[exactOptions.find(o=>o.value!==hits[0].value),...hits];
 if(fault==='duplicate-code'&&label==='Active code'&&hits.length)hits=[...hits,{value:'duplicate',label:query+' - Different name'}];
 if(fault==='duplicate-name'&&label==='Active code'&&hits.length)hits=[...hits,{value:'duplicate',label:'Z99 - '+query}];
 if(fault==='wrong-separator'&&label==='Active code')hits=hits.map(o=>({...o,label:o.label.replace(' - ',' / ')}));
 if(fault==='virtual-duplicate'&&virtual&&hits.length)hits=[...hits,{value:'duplicate-virtual',label:query+' - Duplicate'}];
 if(fault==='virtual-disabled'&&virtual)hits=hits.map(o=>({...o,disabled:true}));
 setOptions(hits);setLoading(false)},260);return()=>clearTimeout(t)},[query,virtual]);
 return <>{virtual&&fault==='virtual-foreign'&&query&&!loading&&<Select open options={[{value:'foreign',label:'Foreign'}]}/>}<Form.Item label={label}><Select showSearch virtual={virtual} listHeight={128} filterOption={false} value={value} searchValue={query} options={options} onSearch={setQuery} onChange={v=>{setValue(v);setQuery('')}} notFoundContent={<span data-testid="search-empty">No data</span>} popupRender={menu=><div style={{position:'relative'}}>{menu}{loading&&<span data-testid="search-loading">Loading</span>}{covered&&query&&!loading&&<div aria-label="Virtual cover" style={{position:'absolute',inset:0,zIndex:20,background:'transparent'}}/>}</div>}/></Form.Item></>
}
function Complex({onClose,branch,driftSignal}){
 const rowObserve=fault?.startsWith('r64-'),timers=useRef(new Map());
 const [query,setQuery]=useState('OLD'),[chosen,setChosen]=useState(),[linked,setLinked]=useState(fault==='old-value'?'Synthetic Alpha':'Old name'),[state,setState]=useState('idle'),[rows,setRows]=useState([{key:'old-a',identity:'Old A',name:'original-a',amount:11},{key:'old-b',identity:'Old B',name:'original-b',amount:22}]),[adds,setAdds]=useState(0);const focusTrap=useRef(null);
 useEffect(()=>{if(driftSignal&&fault==='row-drift')setRows(old=>old.map(r=>r.new?{...r,name:'Drifted line'}:r))},[driftSignal]);
 useEffect(()=>{if(!query||state!=='searching')return;const t=setTimeout(()=>{setState(Object.hasOwn(names,query)||query==='CLOSE'?'ready':fault==='probe-missing'?'ready':'reject');if(fault==='focus-lost')focusTrap.current?.focus()},250);return()=>clearTimeout(t)},[query,state]);
 const key=e=>{if(e.key!=='Enter')return;e.preventDefault();e.stopPropagation();const q=e.target.value;if(fault==='enter-close'||q==='CLOSE'){onClose();return}if(!Object.hasOwn(names,q)){setState('reject');return}
  setChosen({value:q,label:fault==='wrong-selected'?'Z99 - Wrong':q+' - '+names[q]});setQuery('');setState('linking');
  setTimeout(()=>{setLinked(fault==='linked-empty'?'':fault==='linked-wrong'?'Wrong name':names[q]);setState('linked')},350)
 };
 const add=()=>{setAdds(n=>n+1);if(fault==='linked-drift')setLinked('Drifted name');if(fault==='row-zero')return;if(fault==='row-close'){onClose();return}
  setTimeout(()=>setRows(old=>{const next={key:'new-c',identity:'New C',name:fault==='r64-noop'?'New line 0':'',amount:0,new:true,other:'Existing parent',linked:['r64-normal','r64-rerender','r64-transitive-good','r64-final-drift'].includes(fault)?'Initial':fault==='r64-absent'?undefined:'Expected',mid:'Initial mid',settled:['r64-noop','r64-marker','r64-multi-marker','r64-marker-wrong'].includes(fault),revision:0,changes:0};if(fault==='row-multi')return [next,{...next,key:'new-d',identity:'New D'},...old];if(fault==='row-duplicate')return [{...next,key:'old-a'},...old];if(fault==='row-old-change')return [next,...old.slice(1)];return [next,...old.slice().reverse().map(r=>fault==='row-old-value'?{...r,name:'changed original'}:r)]}),200)
 };
 const update=(key,prop,value)=>{
  setRows(old=>old.map(r=>r.key===key?{...r,[prop]:value,...(rowObserve&&key==='new-c'&&['name','other'].includes(prop)?{settled:false,changes:(r.changes??0)+1,...(fault==='r64-rerender'?{linked:undefined}: {})}:{})}:r));
  if(!rowObserve||key!=='new-c')return;
  if(prop==='amount'&&fault==='r64-final-drift'){setRows(old=>old.map(r=>r.key===key?{...r,linked:'Wrong after amount'}:r));return}
  if(!['name','other'].includes(prop))return;
  if(fault==='r64-stale')return;
  if(fault==='r64-transitive-bad'||fault==='r64-transitive-good')setTimeout(()=>setRows(old=>old.map(r=>r.key===key?{...r,mid:'Expected mid'}:r)),300);
  clearTimeout(timers.current.get(key));
  const wait=['r64-wrong','r64-multi-noop','r64-transitive-bad','r64-marker-wrong'].includes(fault)?2200:900;
  timers.current.set(key,setTimeout(()=>setRows(old=>old.map(r=>r.key===key?{...r,linked:['r64-wrong','r64-multi-noop','r64-transitive-bad','r64-marker-wrong'].includes(fault)?'Wrong after async':'Expected',settled:true,revision:(r.revision??0)+1}:r)),wait));
 };
 return <>
 <Input ref={focusTrap} aria-label="Unrelated focus" value="untouched" readOnly/>{fault==='foreign-popup'&&<Select open={state==='searching'||state==='ready'} options={[{value:'foreign',label:'Foreign'}]}/>}<Form.Item label="Exact code"><Select showSearch labelInValue open={false} filterOption={false} options={[]} value={chosen} searchValue={query} onSearch={q=>{setQuery(fault==='search-mismatch'?'ALTERED':q);setState('searching')}} onInputKeyDown={key}/>{state==='searching'&&<span data-testid="exact-loading">Loading</span>}{state==='ready'&&<span data-testid="exact-ready">Ready</span>}{state==='reject'&&<span data-testid="exact-reject">No match</span>}</Form.Item>
 <Form.Item label="Linked name"><Input key={state==='linked'?'linked':'unlinked'} readOnly value={linked}/>{state==='linked'&&<span data-testid="linked-ready">Linked</span>}</Form.Item>
 <Form.Item label="System state"><Input readOnly value="Prepared"/></Form.Item>
 <AsyncChoice label="Active code"/>
 <AsyncChoice label="Owner code"/>
 {branch==='B'&&<><AsyncChoice label="Virtual code" virtual covered={fault!=='virtual-clear'}/><Form.Item label="Tags"><Select mode="multiple" options={['Tag A','Tag B','Tag C'].map(x=>({value:x,label:x}))}/></Form.Item><Form.Item label="Date range"><DatePicker.RangePicker format="YYYY-MM-DD"/></Form.Item></>}
 <Button disabled={fault==='row-disabled'} onClick={add}>Add detail</Button><span data-testid="add-count">{adds}</span>
 <section data-testid="details"><Table rowKey="key" pagination={false} dataSource={rows} columns={[
 {title:'Identity',render:(_,r)=><span className="row-identity">{r.identity}{r.new&&<i data-testid="new-row"/>}</span>},
 {title:'Line name',render:(_,r)=><Input className="line-name" aria-label="Line name" value={r.name} onChange={e=>update(r.key,'name',e.target.value)}/>},
 {title:'Line amount',render:(_,r)=><InputNumber className="line-amount" value={r.amount} onChange={v=>update(r.key,'amount',v)}/>},
 ...(rowObserve?[
 {title:'Second parent',render:(_,r)=><Input className="line-other" value={r.other??'Existing parent'} onChange={e=>update(r.key,'other',e.target.value)}/>},
 {title:'Read only',render:(_,r)=><>{(!r.new||r.linked!==undefined)&&<Input key={r.revision??0} className="line-linked" readOnly value={r.linked??'Original linked'}/>} {r.settled&&<span data-testid="line-settled">Settled</span>}<span className="line-changes">{r.changes??0}</span></>},
 {title:'Intermediate',render:(_,r)=><Input className="line-mid" readOnly value={r.mid??'Original mid'}/>}
 ]:[])
 ]}/></section>
 </>
}
function App(){
 const [screen,setScreen]=useState('login'),[requested,setRequested]=useState(false),[failure,setFailure]=useState(false),[search,setSearch]=useState(''),[submittedSearch,setSubmittedSearch]=useState(''),[menuOpen,setMenuOpen]=useState(false),[result,setResult]=useState(''),[drawer,setDrawer]=useState(false),[modal,setModal]=useState(false),[popup,setPopup]=useState(false),[tab,setTab]=useState('summary'),[selected,setSelected]=useState(''),[query,setQuery]=useState('list original'),[user,setUser]=useState(''),[pass,setPass]=useState(''),[captcha,setCaptcha]=useState(''),[tableReady,setTableReady]=useState(false),[driftSignal,setDriftSignal]=useState(false);
 const [form]=Form.useForm();
 const [record,setRecord]=useState(null),[recordOpens,setRecordOpens]=useState(0),[reordered,setReordered]=useState(false);
 const baseRecords=[{key:'one',name:'Record Alpha',code:'ID-A'},{key:'two',name:'Record Beta',code:'ID-B'},{key:'three',name:'Record Gamma',code:'ID-C'}];
 const records=(reordered?[baseRecords[2],baseRecords[0],baseRecords[1]]:baseRecords).map((r,i)=>fault==='r65-duplicate-key'&&i===2?{...r,key:'two'}:fault==='r65-duplicate-text'&&i===2?{...r,name:'Record Beta'}:fault==='r65-unidentified'&&i===2?{...r,key:'invalid/key'}:r);
 const inspectRecord=r=>{setRecord(r);setRecordOpens(n=>n+1);setModal(true)};

 useEffect(()=>{setResult('');if(submittedSearch){const t=setTimeout(()=>setResult(submittedSearch),250);return()=>clearTimeout(t)}},[submittedSearch]);
 const logout=()=>{setScreen('login');setRequested(false);setFailure(false);setUser('');setPass('');setCaptcha('')};
 const login=()=>{if(fault==='login-fail'||!user||!pass||mode!=='password-only'&&captcha!=='1234'||mode==='request-captcha'&&!requested){setFailure(true);return}setScreen('home')};
 const isList=screen==='A'||screen==='B';
 useEffect(()=>{setTableReady(false);if(result==='table'&&fault!=='not-ready'){const timer=setTimeout(()=>setTableReady(true),600);return()=>clearTimeout(timer)}},[result]);
 return <main style={{padding:24}}>
 {screen==='login'?<section data-testid="login-shell"><h1>Demo login</h1><Form layout="vertical">
 <Form.Item label="User name">{fault==='wrong-user-control'?<Button id="demo-user">Not input</Button>:<Input id="demo-user" value={user} onChange={e=>setUser(e.target.value)}/>}</Form.Item>
 <Form.Item label="Password"><Input.Password placeholder="Demo password" value={pass} onChange={e=>setPass(e.target.value)}/></Form.Item>
 {mode==='request-captcha'&&<Button data-testid="request-code" disabled={requested} onClick={()=>{if(fault!=='captcha-fail')setRequested(true)}}>Request code</Button>}
 {requested&&<div data-testid="captcha-ready">Code ready</div>}
 {mode!=='password-only'&&<Form.Item label="Captcha"><Input placeholder="Demo code" disabled={mode==='request-captcha'&&!requested} value={captcha} onChange={e=>setCaptcha(e.target.value)}/></Form.Item>}
 <Button id="demo-login" onClick={login}>Sign in</Button>{failure&&<div data-testid="auth-fail">Authentication failed</div>}</Form></section>:
 <>
 <header><Button id="demo-logout" onClick={logout}>Sign out</Button>{screen==='home'&&<><Button onClick={logout}>Simulate session expiry</Button><Button onClick={()=>setScreen('other')}>Open unrelated view</Button></>}</header>
 {screen==='home'&&<section data-testid="home"><h1>Demo home</h1><Button onClick={()=>setMenuOpen(true)}>Expand menu</Button>{menuOpen&&<Button onClick={()=>setScreen('hub')}>Business center</Button>}</section>}
 {screen==='hub'&&<section data-testid="hub"><h1>Business center</h1><Input aria-label="Menu search" value={search} onChange={e=>setSearch(e.target.value)} onPressEnter={()=>setSubmittedSearch(search.trim())}/>{['A','B'].includes(result)&&<Button onClick={()=>setScreen(result)}>Register {result}</Button>}</section>}
 {isList&&<section data-testid="decoy"><section data-testid="records"><h2>Records view</h2><Button disabled>Open table</Button><section data-testid="table-shell" data-ready="true"><h3>Table view</h3><Button disabled>Add record</Button></section></section></section>}
 {isList&&<section data-testid="list"><h1>Registration list</h1><Form layout="vertical"><Form.Item label="Name"><Input value={query} onChange={e=>setQuery(e.target.value)}/></Form.Item></Form>
 <Tabs activeKey={tab} onChange={setTab} items={[{key:'summary',label:'Summary',children:<p>Summary area</p>},{key:'records',label:'Records',children:<section data-testid="records"><h2>Records view</h2><Button onClick={()=>setResult('table')}>Open table</Button>{result==='table'&&<section data-testid="table-shell" data-ready={String(tableReady)}><h3>Table view</h3><Button onClick={()=>setReordered(v=>!v)}>Reorder records</Button>{reordered&&<span data-testid="reorder-ready">Reordered</span>}<Table pagination={false} columns={[{title:'Name',dataIndex:'name',render:v=><span className="existing-name">{v}</span>},{title:'Action',render:(_,r)=> <Button onClick={()=>inspectRecord(r)}>Inspect row</Button>}]} dataSource={records}/><span data-testid="record-opens">{recordOpens}</span><Button onClick={()=>inspectRecord(baseRecords[0])}>Inspect record</Button><Button onClick={()=>{form.resetFields();setSelected(fault==='r64-legacy-selected'?'Alpha':'');setDrawer(true)}}>Add record</Button></section>}</section>}]}/>
 </section>}
 </>}
 <Modal title="Record details" open={modal} onCancel={()=>setModal(false)} footer={<Button onClick={()=>setModal(false)}>Return to list</Button>}><p data-testid="modal-info">Read only record</p><p data-testid="record-identity">{record?.key} | {record?.name} | {record?.code}</p></Modal>
 <Drawer title="Prepare form" open={drawer} width={650} onClose={()=>setDrawer(false)}><div data-testid="form"><h2>Prepare fields</h2><Popover open={popup} content={<div data-testid="popup"><p>Read only note</p><Button onClick={()=>setPopup(false)}>Close note</Button></div>} trigger="click"><Button onClick={()=>setPopup(!popup)}>Show note</Button></Popover>
 <Form form={form} layout="vertical">
 <Form.Item label="Name" name="name"><Input placeholder={screen==='A'?'Alpha name':'Beta name'} onChange={()=>{if(fault==='container-lost')setResult('gone')}}/></Form.Item>
 <Form.Item label="Amount" name="amount"><InputNumber id="demo-amount"/></Form.Item>
 <Form.Item label="Category"><Select value={selected||undefined} onChange={setSelected} options={['Alpha','Beta'].map(x=>({value:x,label:x}))}/></Form.Item>
 <Form.Item label="Date" name="date"><DatePicker format="YYYY-MM-DD"/></Form.Item>
 <Form.Item label="Enabled" name="enabled" valuePropName="checked"><input type="checkbox" aria-label="Enabled" onChange={()=>setDriftSignal(true)}/></Form.Item>
 <Complex branch={screen} driftSignal={driftSignal} onClose={()=>setDrawer(false)}/></Form></div></Drawer>
 </main>
}
createRoot(document.getElementById('root')).render(<App/>);
