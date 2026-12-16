import assert from 'node:assert/strict';
import {createDispatcherTrash} from '../dispatcher-trash.js';
class Element{
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.listeners={};this.textContent='';this.className='';this.value='';this.disabled=false;this.open=false;}
 append(...items){this.children.push(...items);}prepend(...items){this.children.unshift(...items);}replaceChildren(...items){this.children=items;}setAttribute(){}addEventListener(k,fn){this.listeners[k]=fn;}showModal(){this.open=true;}close(){this.open=false;}remove(){this.removed=true;}
 querySelectorAll(selector){return this.children.flatMap(c=>[...(selector.startsWith('.')?c.className.split(' ').includes(selector.slice(1)):c.tagName===selector.toUpperCase())?[c]:[],...c.querySelectorAll(selector)]);}
}
const body=new Element('body');globalThis.document={body,createElement:tag=>new Element(tag),querySelectorAll:s=>body.querySelectorAll(s)};globalThis.window={TEPLOTouch:{notify(){}}};
const id='12345678-0000-4000-8000-000000000001',entry={kind:'order',id,venue:'Тест',address:'Адрес',amount:100};let hidden=[],mutations=0,changes=0;
const db={rpc:async(name,args)=>{
 if(name==='teplo_dispatch_trash')return {data:hidden};
 assert.equal(name,'teplo_dispatch_set_trash');mutations++;
 hidden=args.p_deleted?[entry]:[];return {data:{id,kind:'order',deleted:args.p_deleted}};
}};
const trash=createDispatcherTrash({db,onChange:async()=>changes++});await trash.load('admin');assert.equal(trash.canManage,true);
const active=trash.control({kind:'order',id,status:'pending'});assert.equal(active.children[1].disabled,true,'active orders cannot be deleted accidentally');
const terminal=trash.control({kind:'order',id,status:'delivered'});assert.equal(terminal.children[1].disabled,false);terminal.children[1].onclick();
const d=body.children.at(-1),form=d.children.at(-1),[,input,button]=form.children;assert.equal(d.open,true);assert.equal(button.disabled,true);
input.value='wrong';input.listeners.input();await form.listeners.submit({preventDefault(){}});assert.equal(mutations,0);
input.value='12345678';input.listeners.input();assert.equal(button.disabled,false);await form.listeners.submit({preventDefault(){}});assert.equal(mutations,1);assert.equal(changes,1);assert.equal(d.open,false);assert.equal(trash.isHiddenOrder(id),true);assert.equal(trash.isHiddenJob({id:'job',source_order_id:id}),true);
await trash.change('order',id,false);assert.equal(trash.isHiddenOrder(id),false);assert.equal(changes,2);
await trash.load('dispatcher');assert.equal(trash.control({kind:'order',id,status:'delivered'}),null);await assert.rejects(()=>trash.change('order',id,true,'12345678'),/адміністратор/);
let resolveRead;
const late=createDispatcherTrash({db:{rpc:()=>new Promise(resolve=>resolveRead=resolve)}});const pending=late.load('admin');late.clear();resolveRead({data:[entry]});await pending;assert.equal(late.signature,'','an in-flight response cannot repopulate private state after logout');assert.equal(late.canManage,false);
const preview=createDispatcherTrash({db:{rpc(){throw Error('preview requested backend')}},preview:true});await preview.load('admin');const previewControl=preview.control({kind:'order',id,status:'cancelled'});previewControl.children[1].onclick();const previewForm=body.children.at(-1).children.at(-1);previewForm.children[1].value='12345678';previewForm.children[1].listeners.input();assert.equal(previewForm.children[2].disabled,true);await assert.rejects(()=>preview.change('order',id,true,'12345678'),/Перегляд/);
console.log('PASS: typed confirmation, active-order protection, linked-order filtering, restore, admin permissions, logout race and read-only preview.');
