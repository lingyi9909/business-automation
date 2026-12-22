import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Drawer,Button,Select,Input,Form} from 'antd';
import 'antd/dist/reset.css';
// Synthetic fixture only: normal React event handling, no runtime access to application internals.
function App(){
 const [open,setOpen]=useState(false),[search,setSearch]=useState(''),[value,setValue]=useState(),[name,setName]=useState(''),[status,setStatus]=useState('idle'),[keys,setKeys]=useState(0),[searches,setSearches]=useState(0),[captures,setCaptures]=useState(0),[events,setEvents]=useState([]);
 const labels={A01:'Synthetic Alpha',B02:'Synthetic Beta'};
 function key(e){setKeys(k=>k+1);if(e.key!=='Enter')return;e.preventDefault();e.stopPropagation();const q=e.target.value;if(q==='CLOSE'){setOpen(false);return}if(!Object.hasOwn(labels,q)){setStatus('no-match');return}setValue({value:q,label:q+' - '+labels[q]});setSearch('');setName('');setStatus('loading');setTimeout(()=>{setName(labels[q]);setStatus('ready')},240)}
 return <main style={{padding:24}}><Input aria-label="List filter" value="unchanged" readOnly/><Button onClick={()=>setOpen(true)}>Open probe</Button><Drawer open={open} onClose={()=>setOpen(false)} title="Probe drawer" width={600}><Form layout="vertical" onKeyDownCapture={e=>{setCaptures(k=>k+1);setEvents(a=>[...a,e.key].slice(-30))}}>
 <Form.Item label="Probe code"><Select showSearch labelInValue value={value} searchValue={search} open={false} filterOption={false} options={[]} onSearch={q=>{setSearch(q);setSearches(n=>n+1);setStatus('searching')}} onInputKeyDown={key}/></Form.Item>
 <Form.Item label="Linked name"><Input data-testid="linked" readOnly value={name}/></Form.Item>
 <div data-testid="capture">{captures}</div><div data-testid="events">{events.join(",")}</div><div data-testid="keys">{keys}</div><div data-testid="searches">{searches}</div><div data-testid="state">{status}</div>
 </Form></Drawer></main>
}
createRoot(document.getElementById('root')).render(<App/>)
