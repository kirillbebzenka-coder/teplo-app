import assert from 'node:assert/strict';
import {dispatchTile,syncDispatchDetail,closeDispatchDetail,venuePhone} from '../dispatcher-tiles.js';
import {previewDatabase} from '../dispatcher-preview.js';
import {mountBuyerOrders} from '../pilot-buyer-dispatch.js';
class Element{
 constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.attrs={};this.listeners={};this.className='';this.textContent='';this.value='';this.hidden=false;this.open=false;this.style={};this.focused=false;this.classList={add:c=>this.className+=' '+c,remove(){}};}
 append(...nodes){this.children.push(...nodes);}prepend(...nodes){this.children.unshift(...nodes);}replaceChildren(...nodes){this.children=nodes;}
 setAttribute(k,v){this.attrs[k]=String(v);}getAttribute(k){return this.attrs[k]??null;}removeAttribute(k){delete this.attrs[k];}
 addEventListener(k,fn){(this.listeners[k]??=[]).push(fn);}focus(){this.focused=true;}scrollIntoView(){}contains(node){return node===this||this.children.some(c=>c.contains?.(node));}
 showModal(){this.open=true;this.opens=(this.opens||0)+1;}close(){this.open=false;for(const fn of this.listeners.close||[])fn();}
 get options(){return this.children.filter(c=>c.tagName==='OPTION');}get childElementCount(){return this.children.length;}
 querySelectorAll(selector){const matches=node=>selector==='[data-draft]'?Boolean(node.dataset.draft):selector==='[data-order-id]'?Boolean(node.dataset.orderId):selector==='[aria-current="true"]'?node.attrs['aria-current']==='true':selector.startsWith('.')?node.className.split(' ').includes(selector.slice(1)):node.tagName===selector.toUpperCase();const result=[];for(const c of this.children){if(matches(c))result.push(c);result.push(...(c.querySelectorAll?.(selector)||[]));}return result;}
 querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
}
const make=(tag,text='',cls='')=>{const n=new Element(tag);n.textContent=text;n.className=cls;return n;};
const allText=n=>[n.textContent,...n.children.map(allText)].join(' ');
let opened=0;
const tile=dispatchTile({id:'order-123456',status:'Нова',venues:[{shop_name_snapshot:'TEPLO TEST',customer_phone:'+380999999999'},{shop_name_snapshot:'TEPLO TEST 2',work_phone:'+380681234567'}],address:'Тестова адреса',meta:'Доставка 89 ₴',warning:'Потрібна увага',create:make,onOpen:()=>opened++});
assert.match(allText(tile),/Робочий номер —/);assert.match(allText(tile),/380681234567/);assert.doesNotMatch(allText(tile),/380999999999/,'customer phone is never substituted for venue phone');assert.match(allText(tile),/Тестова адреса/);assert.match(tile.className,/needs-attention/);assert.equal(tile.attrs['aria-haspopup'],'dialog');tile.onclick();assert.equal(opened,1);assert.equal(venuePhone({work_phone:'not a phone'}),'');
const section=new Element(),list=new Element(),dialog=new Element('dialog');list.append(tile);tile.setAttribute('aria-current','true');section.dataset.mobileView='list';syncDispatchDetail(dialog,section,list);assert.equal(dialog.open,false,'polling does not open the first card automatically');section.dataset.mobileView='detail';syncDispatchDetail(dialog,section,list);syncDispatchDetail(dialog,section,list);assert.equal(dialog.opens,1,'polling keeps the same open dialog');assert.equal(list.children.length,1,'grid stays in place');closeDispatchDetail(dialog,section,list);assert.equal(dialog.open,false);assert.equal(section.dataset.mobileView,'list');assert.equal(tile.focused,true);
const compact=await previewDatabase().from('teplo_pilot_jobs').select('*'),dense=await previewDatabase({dense:true}).from('teplo_pilot_jobs').select('*');assert.equal(compact.data.length,4);assert.ok(dense.data.length>=12);assert.ok((await previewDatabase({dense:true}).rpc('teplo_assign_pilot_job')).error);
// Kitchen board: dialog open/close, draft retention, original comments, and revoked access.
const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id);};
globalThis.document={createElement:tag=>new Element(tag),getElementById:get,activeElement:null,addEventListener(){}};
const listeners={};globalThis.window={TEPLOWorkspace:{active:'buyers',setCount(){}},addEventListener:(type,fn)=>(listeners[type]??=[]).push(fn),dispatchEvent:event=>{for(const fn of listeners[event.type]||[])fn(event);}};
globalThis.location={search:''};Object.defineProperty(globalThis,'navigator',{value:{onLine:true},configurable:true});globalThis.TEPLOSlotPicker={create:()=>({element:new Element()})};
const originalInterval=globalThis.setInterval;globalThis.setInterval=()=>0;
const db=previewDatabase();mountBuyerOrders(db,{preview:true});await new Promise(setImmediate);await new Promise(setImmediate);
const board=get('buyerOrderArea'),shell=board.children.at(-1),queue=shell.children[0],detail=shell.children[1];assert.equal(queue.children.length,1);assert.equal(detail.tagName,'DIALOG');assert.equal(detail.open,false);
queue.children[0].onclick();assert.equal(detail.open,true);assert.match(allText(detail),/без цибулі/);assert.match(allText(detail),/Робочий номер закладу/);
const note=detail.querySelectorAll('[data-draft]').find(n=>n.dataset.draft.startsWith('note:')),ready=detail.querySelectorAll('[data-draft]').find(n=>n.dataset.draft.startsWith('ready:'));note.value='Тестова примітка\nДругий рядок';ready.value='20';
board.children[0].children[1].onclick();await new Promise(setImmediate);await new Promise(setImmediate);assert.equal(detail.querySelectorAll('[data-draft]').find(n=>n.dataset.draft.startsWith('note:')).value,note.value);assert.equal(detail.querySelectorAll('[data-draft]').find(n=>n.dataset.draft.startsWith('ready:')).value,'20');
db.auth.getUser=async()=>({data:{user:null}});board.children[0].children[1].onclick();await new Promise(setImmediate);await new Promise(setImmediate);assert.equal(detail.open,false);assert.equal(queue.children.length,0);
globalThis.setInterval=originalInterval;
console.log('PASS: compact venue/phone cells, no customer-phone substitution, stable dialogs/grid/focus, kitchen draft retention, read-only dense preview and revoked-access clearing.');
