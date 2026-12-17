import React,{useState,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {Button,Drawer,Form,Input,InputNumber,Select,DatePicker,Table,Modal,Tabs,Popover} from 'antd';
import 'antd/dist/reset.css';
const qs=new URLSearchParams(location.search),mode=qs.get('mode')||'request-captcha',fault=qs.get('fault');
function App(){
 const [screen,setScreen]=useState('login'),[requested,setRequested]=useState(false),[failure,setFailure]=useState(false),[search,setSearch]=useState(''),[submittedSearch,setSubmittedSearch]=useState(''),[menuOpen,setMenuOpen]=useState(false),[result,setResult]=useState(''),[drawer,setDrawer]=useState(false),[modal,setModal]=useState(false),[popup,setPopup]=useState(false),[tab,setTab]=useState('summary'),[selected,setSelected]=useState(''),[query,setQuery]=useState('list original'),[user,setUser]=useState(''),[pass,setPass]=useState(''),[captcha,setCaptcha]=useState(''),[tableReady,setTableReady]=useState(false);
 const [form]=Form.useForm();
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
 <Tabs activeKey={tab} onChange={setTab} items={[{key:'summary',label:'Summary',children:<p>Summary area</p>},{key:'records',label:'Records',children:<section data-testid="records"><h2>Records view</h2><Button onClick={()=>setResult('table')}>Open table</Button>{result==='table'&&<section data-testid="table-shell" data-ready={String(tableReady)}><h3>Table view</h3><Table pagination={false} columns={[{title:'Name',dataIndex:'name'}]} dataSource={[{key:'one',name:'Existing record'}]}/><Button onClick={()=>setModal(true)}>Inspect record</Button><Button onClick={()=>{form.resetFields();setSelected('');setDrawer(true)}}>Add record</Button></section>}</section>}]}/>
 </section>}
 </>}
 <Modal title="Record details" open={modal} onCancel={()=>setModal(false)} footer={<Button onClick={()=>setModal(false)}>Return to list</Button>}><p data-testid="modal-info">Read only record</p></Modal>
 <Drawer title="Prepare form" open={drawer} width={650} onClose={()=>setDrawer(false)}><div data-testid="form"><h2>Prepare fields</h2><Popover open={popup} content={<div data-testid="popup"><p>Read only note</p><Button onClick={()=>setPopup(false)}>Close note</Button></div>} trigger="click"><Button onClick={()=>setPopup(!popup)}>Show note</Button></Popover>
 <Form form={form} layout="vertical">
 <Form.Item label="Name" name="name"><Input placeholder={screen==='A'?'Alpha name':'Beta name'} onChange={()=>{if(fault==='container-lost')setResult('gone')}}/></Form.Item>
 <Form.Item label="Amount" name="amount"><InputNumber id="demo-amount"/></Form.Item>
 <Form.Item label="Category"><Select value={selected||undefined} onChange={setSelected} options={['Alpha','Beta'].map(x=>({value:x,label:x}))}/></Form.Item>
 <Form.Item label="Date" name="date"><DatePicker format="YYYY-MM-DD"/></Form.Item>
 <Form.Item label="Enabled" name="enabled" valuePropName="checked"><input type="checkbox" aria-label="Enabled"/></Form.Item>
 </Form></div></Drawer>
 </main>
}
createRoot(document.getElementById('root')).render(<App/>);
