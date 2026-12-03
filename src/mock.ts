import type {BrowserAdapter,Locator,Match} from './runner.js';
export type Element = {role:Locator['role']; name:string; value?:string};
export class MockBrowser implements BrowserAdapter {
  calls: {action:string;ref?:string}[]=[];
  constructor(public elements:Element[],public failAfter?:number){}
  async find(l:Locator):Promise<Match[]>{this.calls.push({action:'find'});return this.elements.flatMap((e,i)=>e.role===l.role&&e.name===l.name?[{ref:`@e${i+1}`,value:e.value}]:[]);}
  private update(ref:string,value:string){const i=Number(ref.slice(2))-1; if(!this.elements[i])throw Error('invalid ref'); if(this.failAfter!==undefined&&this.calls.filter(x=>['fill','select'].includes(x.action)).length>this.failAfter)throw Error('mock timeout');this.elements[i].value=value;}
  async fill(ref:string,value:string){this.calls.push({action:'fill',ref});this.update(ref,value);}
  async select(ref:string,value:string){this.calls.push({action:'select',ref});this.update(ref,value);}
  async wait(l:Locator){this.calls.push({action:'wait'});if(!(await this.find(l)).length)throw Error('timeout');}
}
