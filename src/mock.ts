import { BrowserAdapter, Context, Locator, Scope, Snapshot, fail } from './types.js';
export type Element = {role:Locator['role'];name:string;value?:string};
export class MockBrowser implements BrowserAdapter {
  readonly mode='mock' as const;
  readonly context:Context;
  readonly calls:{action:string;ref?:string}[]=[];
  private page=1;
  private generation=0;
  private cancelled=false;
  private fingerprint="";
  constructor(public elements:Element[], context:Context, public failAfter?:number) {
    this.context=Object.freeze({...context});
    Object.defineProperty(this,'context',{writable:false,configurable:false});
  }
  navigate(){this.page++;this.generation++;}
  invalidate(){this.generation++;}
  private check(signal:AbortSignal,scope?:Scope) {
    signal.throwIfAborted();
    if(this.cancelled)fail('CANCELLED','模拟会话已取消');
    if(scope&&(scope.pageId!==String(this.page)||scope.generation!==String(this.generation)||this.fingerprint!==JSON.stringify(this.elements)))fail('STALE_REFERENCE','页面或引用已变化');
  }
  async capture(locators:Readonly<Record<string,Locator>>,signal:AbortSignal):Promise<Snapshot> {
    this.check(signal);this.calls.push({action:'capture'});this.generation++;this.fingerprint=JSON.stringify(this.elements);
    const matches:Record<string,readonly {ref:string;value?:string}[]>=Object.create(null);
    for(const [k,l] of Object.entries(locators)) {
      matches[k]=Object.freeze(this.elements.flatMap((e,i)=>e.role===l.role&&e.name===l.name?[Object.freeze({ref:`@e${i+1}`,value:e.value})]:[]));
    }
    return Object.freeze({scope:Object.freeze({pageId:String(this.page),generation:String(this.generation)}),matches:Object.freeze(matches)});
  }
  async confirm(scope:Scope,signal:AbortSignal){this.check(signal,scope);this.calls.push({action:'confirm'});}
  private update(ref:string,value:string,scope:Scope,signal:AbortSignal) {
    this.check(signal,scope);
    const i=Number(ref.slice(2))-1;
    if(!this.elements[i])fail('STALE_REFERENCE','无效引用');
    if(this.failAfter!==undefined&&this.calls.filter(x=>['fill','select'].includes(x.action)).length>this.failAfter)throw Error('mock failure');
    this.elements[i].value=value;this.invalidate();
  }
  async fill(ref:string,value:string,scope:Scope,signal:AbortSignal){this.calls.push({action:'fill',ref});this.update(ref,value,scope,signal);}
  async select(ref:string,value:string,scope:Scope,signal:AbortSignal){this.calls.push({action:'select',ref});this.update(ref,value,scope,signal);}
  async wait(l:Locator,scope:Scope,signal:AbortSignal){this.check(signal,scope);this.calls.push({action:'wait'});if(!this.elements.some(e=>e.role===l.role&&e.name===l.name))fail('ACTION_TIMEOUT','等待失败');}
  async cancel(){this.cancelled=true;this.invalidate();this.calls.push({action:'cancel'});return true;}
}
