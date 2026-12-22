import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {nativeTransport} from '../scripts/business-runtime-native.mjs';
const metrics=()=>({cliCalls:0,browserCommands:0,cliElapsedMs:0,snapshots:0,batches:0});
function fake(address,ignoreHttpsErrors,response={status:0,stdout:'{"success":true,"data":{}}',stderr:''}){
 const args=[],t=nativeTransport({address,origin:new URL(address).origin,session:'ba-test-tls',metrics:metrics(),ignoreHttpsErrors,discover:()=>({approval:{path:'fake'}}),run:(exe,argv)=>{args.push(argv);return response}});
 return {args,t};
}
test('R48 HTTPS default launch flag, strict opt-out, HTTP untouched; never pass launch flag on subsequent commands',()=>{
 for(const [address,option,expected] of [['https://test.invalid/',undefined,true],['https://test.invalid/',false,false],['http://test.invalid/',true,false]]){
  const {t,args}=fake(address,option);try{t.invoke(['open',address],2000);t.invoke(['get','url'],2000);t.invoke(['close'],2000);
   assert.equal(args[0].includes('--ignore-https-errors'),expected);
   assert.ok(args.slice(1).every(a=>!a.includes('--ignore-https-errors')&&!a.includes('--headed')));
   assert.ok(args.every(a=>a[a.indexOf('--session')+1]==='ba-test-tls'));
  }finally{t.dispose()}
 }
});
test('R48 certificate error classification from JSON and stderr, unrelated failures preserved',()=>{
 for(const [response,code] of [
  [{status:1,stdout:'{"success":false,"error":"net::ERR_CERT_AUTHORITY_INVALID"}',stderr:''},'HTTPS_CERTIFICATE_ERROR'],
  [{status:0,stdout:'{"success":false,"error":"self-signed certificate"}',stderr:''},'HTTPS_CERTIFICATE_ERROR'],
  [{status:1,stdout:'',stderr:'certificate verify failed'},'HTTPS_CERTIFICATE_ERROR'],
  [{status:1,stdout:'',stderr:'net::ERR_CONNECTION_REFUSED'},'CLI_FAILED']
 ]){
  const address='https://test.invalid/',{t}=fake(address,false,response);try{assert.throws(()=>t.invoke(['open',address],2000),{message:code})}finally{t.dispose()}
 }
});
const cli=process.env.BA_V035_TRUSTED_CLI,url=process.env.BA_V035_TRUSTED_URL;
test('R48 actual trusted HTTPS page with certificate validation enabled', {skip:!cli||!url,timeout:60000},()=>{
 const address=new URL(url).href,session='ba-v035-trusted-'+randomUUID(),m=metrics();
 const t=nativeTransport({address,origin:new URL(address).origin,session,metrics:m,ignoreHttpsErrors:false,discover:()=>({approval:{path:cli}})});
 try{const opened=t.invoke(['open',address],15000);assert.equal(opened.title,'Example Domain');const current=t.invoke(['get','url'],10000);assert.equal(new URL(current.url).origin,new URL(address).origin);
  const snap=t.invoke(['snapshot'],10000);assert.match(snap.snapshot,/This domain is for use in documentation examples|This domain is for use in illustrative examples/i);assert.equal(new URL(snap.origin).origin,new URL(address).origin);
  assert.equal(current.lifecycle?.reused,true);assert.equal(snap.lifecycle?.reused,true);assert.equal(current.lifecycle?.effectiveLaunch?.launchHash,opened.lifecycle?.effectiveLaunch?.launchHash);
  console.log('V035_TRUSTED_HTTPS '+JSON.stringify({status:'PASS',certificateMode:'VERIFY',cliCalls:m.cliCalls,title:opened.title,sessionReused:true}));
 }finally{try{t.invoke(['close'],5000)}finally{t.dispose()}}
});
