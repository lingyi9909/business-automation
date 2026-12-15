import React,{useState,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {Button,Drawer,Form,Input,InputNumber,Select,DatePicker,TimePicker,Table,Modal,Space,ConfigProvider} from 'antd';
import 'antd/dist/reset.css';
const {RangePicker}=DatePicker;
const testMode=new URLSearchParams(location.search).get('mode');
const opts=(xs)=>xs.map(v=>({value:v,label:v}));
const large=opts(Array.from({length:240},(_,i)=>'机构'+String(i+1).padStart(3,'0')));
function AsyncSelect({value,onChange,onInputKeyDown}){
 const [items,setItems]=useState([]),[q,setQ]=useState('');
 useEffect(()=>{setItems([]);const t=setTimeout(()=>setItems(opts(['华北机构','华南机构','华东机构'].filter(x=>x.includes(q)))),350);return()=>clearTimeout(t)},[q]);
 return <Select showSearch filterOption={false} onSearch={setQ} options={items} value={value} onChange={onChange} onInputKeyDown={onInputKeyDown}/>;
}
function App(){
 const [logged,setLogged]=useState(false),[captcha,setCaptcha]=useState(false),[list,setList]=useState(false),[drawer,setDrawer]=useState(false),[ready,setReady]=useState(false),[modal,setModal]=useState(false),[nested,setNested]=useState(false),[forcePopups,setForcePopups]=useState(false),[org,setOrg]=useState(),[linked,setLinked]=useState([]);
 const [form]=Form.useForm(),[queryForm]=Form.useForm();
 const [tableRows,setTableRows]=useState([{key:1,name:'列表记录',org:'列表机构',type:'列表类型',status:'列表状态'}]);
 useEffect(()=>{setLinked([]);if(org){const t=setTimeout(()=>setLinked(opts([org+'-A',org+'-B'])),300);return()=>clearTimeout(t)}},[org]);
 const item=(label,child,name)=> <Form.Item label={label} name={name}>{child}</Form.Item>;
 return <ConfigProvider><main style={{padding:24}}>
 {!logged?<><h1>登录页面</h1><Input aria-label="用户名"/><Input.Password aria-label="密码"/><Button disabled={captcha} onClick={()=>setCaptcha(true)}>{captcha?'重发 (59)':'获取验证码'}</Button><Input aria-label="验证码"/><Button onClick={()=>captcha&&setLogged(true)}>登录</Button></>:
 !list?<><h1>测试系统首页</h1><Button onClick={()=>setList(true)}>业务列表</Button></>:
 <><h1>业务列表页</h1><section aria-label="列表查询区域"><Form form={queryForm} layout="vertical" initialValues={{queryOrg:'列表机构',queryType:'列表类型',queryStatus:'列表状态'}}>
 {item('机构名称',<Select options={opts(['列表机构','机构甲','机构乙'])}/>, 'queryOrg')}
 {item('业务类型',<Select options={opts(['列表类型','类型A','类型B'])}/>, 'queryType')}
 {item('业务状态',<Select options={opts(['列表状态','启用','停用'])}/>, 'queryStatus')}
 {item('日期范围',<RangePicker showTime/>,'queryRange')}
 <Space><Button onClick={()=>{const q=queryForm.getFieldsValue();setTableRows([{key:1,name:'列表记录',org:'列表机构',type:'列表类型',status:'列表状态'}].filter(x=>(!q.queryOrg||x.org===q.queryOrg)&&(!q.queryType||x.type===q.queryType)&&(!q.queryStatus||x.status===q.queryStatus)))}}>查询</Button><Button htmlType="reset">重置</Button><Button onClick={()=>{form.resetFields();setOrg(undefined);setReady(false);setDrawer(true)}}>新增</Button></Space></Form>
 <Table rowKey="key" dataSource={tableRows} columns={[{title:'名称',dataIndex:'name'},{title:'操作',render:()=> <Button onClick={()=>setModal(true)}>详情</Button>}]} pagination={{pageSize:1,total:3}}/></section>
 <Modal title={<span title="业务详情">业务详情</span>} open={modal} onCancel={()=>setModal(false)} footer={null}>仅查看</Modal>
 <Drawer title="新增业务" open={drawer} onClose={()=>{setDrawer(false);setReady(false)}} width={580} afterOpenChange={v=>{if(v)setTimeout(()=>setReady(true),200)}}>
 {ready&&<><h2>新增表单</h2><Form form={form} layout="vertical" initialValues={{remarks:'待清空'}}>
 {item('名称',<Input placeholder="请输入名称"/>,'name')}
 {item('金额',<InputNumber/>,'amount')}
 {item('备注',<Input/>,'remarks')}
 {/* No name/for binding for these selects: anonymous accessibility names. */}
 <Form.Item label="机构名称"><Select options={opts(['机构甲','机构乙'])} value={org} onChange={setOrg}/></Form.Item>
 <Form.Item label="业务类型"><Select options={opts(['类型A','类型B'])}/></Form.Item>
 <Form.Item label="业务状态"><Select options={opts(['启用','停用'])}/></Form.Item>
 <Form.Item label="异步机构"><AsyncSelect onInputKeyDown={testMode==='enter-close-drawer'?e=>{if(e.key==='Enter'){setDrawer(false);setReady(false)}}:undefined}/></Form.Item>
 <Form.Item label="虚拟机构"><Select virtual listHeight={128} options={large} popupRender={testMode==='covered-virtual'?menu=><div style={{position:'relative'}}>{menu}<div aria-label="遮挡测试层" style={{position:'absolute',inset:0,zIndex:20,background:'transparent'}}/></div>:undefined}/></Form.Item>
 <Form.Item label="多选机构"><Select mode="multiple" allowClear defaultValue={['标签乙']} options={opts(['标签甲','标签乙','标签丙'])}/></Form.Item>
 <Form.Item label="业务日期"><DatePicker open={testMode==='multi-picker'?forcePopups:undefined} inputReadOnly disabledDate={testMode==='disabled-date'?d=>d.format('YYYY-MM-DD')==='2027-01-06':undefined}/></Form.Item>
 <Form.Item label="可输入日期"><DatePicker open={testMode==='multi-picker'?forcePopups:undefined} format="YYYY-MM-DD"/></Form.Item>
 {testMode==='multi-picker'&&<Button onClick={()=>setForcePopups(true)}>{forcePopups?'双浮层已开启':'开启双浮层'}</Button>}
 <Form.Item label="业务时间"><TimePicker inputReadOnly format="HH:mm:ss" disabledTime={testMode==='disabled-time'?()=>({disabledHours:()=>[8]}):undefined}/></Form.Item>
 <Form.Item label="业务日期时间"><DatePicker showTime inputReadOnly/></Form.Item>
 <Form.Item label="日期范围"><RangePicker inputReadOnly/></Form.Item>
 <Form.Item label="日期时间范围"><RangePicker showTime inputReadOnly/></Form.Item>
 <Form.Item label="联动字段"><Select options={linked}/></Form.Item>
 <Button onClick={()=>setNested(true)}>查看说明</Button><Modal title={<span title="表单说明">表单说明</span>} open={nested} onCancel={()=>setNested(false)} footer={null}>仅查看表单说明</Modal><Button>提交</Button>
 </Form></>}
 </Drawer></>}
 </main></ConfigProvider>
}
createRoot(document.getElementById('root')).render(<App/>);
