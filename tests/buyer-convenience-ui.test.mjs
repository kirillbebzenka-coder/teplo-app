import assert from 'node:assert/strict';
import {initBuyerConvenience,appendBuyerProgress} from '../buyer-convenience.js';
class Node{
 constructor(tag='div',text='',cls=''){Object.assign(this,{tag,textContent:text,className:cls,children:[],value:'',hidden:false,disabled:false,dataset:{},attrs:{}});}
 append(...nodes){this.children.push(...nodes)}replaceChildren(...nodes){this.children=nodes}setAttribute(k,v){this.attrs[k]=v}focus(){this.focused=true}showModal(){this.open=true}close(){this.open=false}
}
const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,new Node());return nodes.get(id)},el=(...x)=>new Node(...x);
globalThis.document={createElement:tag=>el(tag),getElementById:get};globalThis.location={hash:''};
let owner='A',rows=[],fail=false,waitRead=null,blocked=false,replacements=0,cart=[{id:'old'}],addressUpdates=0;
const calls=[],db={from(table){const filters=[];let action='select',payload;const request={select(){return this},eq(k,v){filters.push([k,v]);return this},order(){return this},single(){return this},upsert(value){action='save';payload=value;return this},delete(){action='delete';return this},async then(resolve,reject){calls.push({table,action,filters,payload});if(waitRead&&table==='teplo_buyer_addresses'&&action==='select'){const gate=waitRead;waitRead=null;await gate;}let result;if(fail)result={error:Error('offline')};else if(table==='teplo_buyer_addresses'){if(action==='save')rows=[{...payload,id:payload.id||'addr1'}];if(action==='delete')rows=[];result={data:rows};}else if(table==='orders')result={data:{id:'order',order_items:[{product_id:'p',product_name_snapshot:'Шаурма',quantity:1,unit_price_snapshot:160},{product_id:'gone',quantity:1,product_name_snapshot:'Нет в продаже'}]}};else if(table==='products')result={data:[{id:'p',shop_id:'s',name:'Шаурма',is_available:true,price:180}]};else result={data:[{id:'s',name:'TEPLO TEST · Шаурма та перекуси',is_active:true}]};return Promise.resolve(result).then(resolve,reject);}};return request;}};
const tools=initBuyerConvenience({db,isBusy:()=>blocked,getCart:()=>cart,replaceCart:lines=>{cart=lines;replacements++},money:n=>n+' грн',onAddress:()=>addressUpdates++});
assert.equal(get('addressControls').hidden,true);tools.setUser({id:'A'});await new Promise(r=>setImmediate(r));assert.equal(get('addressControls').hidden,false);
get('addressAdd').onclick();assert.equal(get('addressEditor').hidden,false);
for(const [suffix,value] of Object.entries({Label:'Дом',Name:'Тест',Phone:'0000000000',Area:'myrne',Street:'Тестовая улица',House:'1',Apartment:'4'}))get('addr'+suffix).value=value;
await get('addressForm').onsubmit({preventDefault(){}});assert.equal(rows[0].user_id,'A');assert.equal(get('addressEditor').hidden,true);assert.equal(get('savedAddressField').hidden,false);
get('savedAddressSelect').value='addr1';get('savedAddressSelect').onchange();assert.equal(get('demoArea').value,'myrne');assert.equal(get('demoApartment').value,'4');assert.equal(addressUpdates,1);
blocked=true;get('savedAddressSelect').onchange();assert.equal(addressUpdates,1);blocked=false;
await tools.repeat({id:'order'});assert.equal(replacements,0,'review never changes the existing cart');assert.equal(get('repeatDialog').open,true);assert.ok(get('repeatContents').children.some(x=>x.textContent.includes('Не добавим: Нет в продаже')));assert.ok(get('repeatContents').children.some(x=>x.textContent.includes('160 грн → 180 грн')));assert.equal(get('repeatApply').textContent,'Заменить корзину');assert.ok(calls.find(x=>x.table==='orders').filters.some(([k,v])=>k==='customer_id'&&v==='A'));
get('repeatApply').onclick();assert.equal(replacements,1);assert.equal(cart[0].price,180);assert.equal(location.hash,'cart-section');
const saved=cart;fail=true;await tools.repeat({id:'order'});assert.equal(cart,saved);assert.match(get('repeatStatus').textContent,/Корзина сохранена/);fail=false;
await tools.repeat({id:'order'});tools.setUser(null);get('repeatApply').onclick();assert.equal(replacements,1,'sign out invalidates an open repeat confirmation');assert.equal(get('savedAddresses').children.length,0);assert.equal(get('addressControls').hidden,true);
let release;waitRead=new Promise(r=>release=r);tools.setUser({id:'A'});await new Promise(r=>setImmediate(r));tools.setUser(null);release();await new Promise(r=>setImmediate(r));assert.equal(get('savedAddresses').children.length,0,'stale account response cannot leak addresses after sign out');
const card=el();appendBuyerProgress(card,{},{state:'picked_up',delivery_due_at:'2026-12-11T18:00:00Z'});const box=card.children[0];assert.equal(box.children[1].children[3].attrs['aria-current'],'step');assert.ok(box.children.some(x=>x.textContent.includes('Ориентир доставки')));
delete globalThis.document;delete globalThis.location;
console.log('PASS: saved address form/select, busy guard, repeat review/live prices/missing goods, explicit replacement, failed requests and account race isolation.');
