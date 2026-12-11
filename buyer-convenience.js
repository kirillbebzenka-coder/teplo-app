import {addressPayload,addressText,repeatPlan,buyerStage} from './buyer-convenience-model.js?v=98';
import {DELIVERY_AREAS} from './delivery-policy.js?v=85';
import {shopDisplayName,publishedShop} from './partner-menu-data.js?v=95';
const $=id=>document.getElementById(id),el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
const fields={label:'Label',recipient_name:'Name',phone:'Phone',area:'Area',street:'Street',house:'House',apartment:'Apartment'};
const checkout={recipient_name:'demoName',phone:'demoPhone',area:'demoArea',street:'demoStreet',house:'demoHouse',apartment:'demoApartment'};
const stamp=value=>new Date(value).toLocaleTimeString('ru-UA',{timeZone:'Europe/Kyiv',hour:'2-digit',minute:'2-digit'});
export function appendBuyerProgress(card,order,step){
 const stage=buyerStage(order,step),box=el('div','','buyer-progress');box.setAttribute('aria-label','Этапы заказа');
 box.append(el('strong',stage.title,'buyer-stage-title'));
 if(!stage.cancelled){const list=el('ol','','buyer-stage-list');for(const [index,label] of ['Оформлен','Заведение','Курьер','В пути','Доставлен'].entries()){const item=el('li',label,index<stage.index?'done':index===stage.index?'current':'');if(index===stage.index)item.setAttribute('aria-current','step');list.append(item);}box.append(list);}
 if(stage.index<3&&step?.kitchen_confirmed&&step?.preparation_ready_at)box.append(el('p','Готовность по плану: '+stamp(step.preparation_ready_at),'buyer-ready-time'));
 if(stage.index===3&&step?.delivery_due_at)box.append(el('p','Ориентир доставки: '+stamp(step.delivery_due_at),'buyer-ready-time'));
 if(stage.index<3&&step?.message&&(step.kitchen_confirmed||/проблем|нет |не удалось|ошиб|задерж/i.test(step.message)))box.append(el('p',step.message,'buyer-stage-detail'));
 if(stage.index<3)box.append(el('small','Время вручения уточнится после забора курьером.'));
 card.append(box);return box;
}
export function initBuyerConvenience({db,isBusy,getCart,replaceCart,money,onAddress}){
 let userId=null,epoch=0,rows=[],editing=null,loading=false,repeatBusy=false;
 const feedback=text=>{$('addressStatus').textContent=text;};
 const clearEditor=()=>{editing=null;$('addressEditor').hidden=true;for(const suffix of Object.values(fields))$('addr'+suffix).value='';};
 function render(){
  const list=$('savedAddresses');list.replaceChildren();$('addressLoginHint').hidden=Boolean(userId);$('addressControls').hidden=!userId;
  const select=$('savedAddressSelect'),selected=select.value;select.replaceChildren();const blank=el('option','Ввести другой адрес');blank.value='';select.append(blank);
  for(const address of rows){
   const option=el('option',address.label+' · '+addressText(address));option.value=address.id;select.append(option);
   const row=el('div','','saved-address'),copy=el('div');copy.append(el('strong',address.label),el('p',addressText(address),'key-address'),el('small',address.recipient_name+' · '+address.phone,'key-phone'));
   const actions=el('div','','compact-actions');
   const edit=el('button','Изменить','secondary');edit.type='button';edit.onclick=()=>{editing=address.id;for(const [key,suffix] of Object.entries(fields))$('addr'+suffix).value=address[key]||'';$('addressEditor').hidden=false;$('addrLabel').focus();};
   const remove=el('button','Удалить','secondary');remove.type='button';remove.onclick=async()=>{if(isBusy()||loading)return;const id=userId,version=epoch;loading=true;remove.disabled=true;try{const {error}=await db.from('teplo_buyer_addresses').delete().eq('id',address.id).eq('user_id',id);if(error)throw error;if(version!==epoch)return;if(editing===address.id)clearEditor();await load();feedback('Адрес удалён.');}catch{if(version===epoch)feedback('Не удалось удалить адрес. Попробуй ещё раз.');}finally{loading=false;remove.disabled=false;}};
   actions.append(edit,remove);row.append(copy,actions);list.append(row);
  }
  if(rows.some(x=>x.id===selected))select.value=selected;
  $('savedAddressField').hidden=!userId||!rows.length;$('saveAddressFromCheckout').hidden=!userId;
  if(userId&&!rows.length)list.append(el('p','Сохранённых адресов пока нет.','muted'));
 }
 async function load(){const id=userId,version=epoch;if(!id)return;try{const {data,error}=await db.from('teplo_buyer_addresses').select('id,label,recipient_name,phone,area,street,house,apartment').eq('user_id',id).order('created_at');if(error)throw error;if(version!==epoch)return;rows=data||[];render();}catch{if(version===epoch)feedback('Не удалось загрузить адреса. Можно ввести адрес вручную.');}}
 async function save(raw,id=null){
  const owner=userId,version=epoch;if(!owner)throw Error('Войди, чтобы сохранить адрес.');const payload=addressPayload(raw);
  const {error}=await db.from('teplo_buyer_addresses').upsert({...payload,user_id:owner,...(id?{id}:{} )});if(error)throw error;
  if(version!==epoch)return false;await load();return true;
 }
 $('addressAdd').onclick=()=>{clearEditor();$('addressEditor').hidden=false;$('addrLabel').value='Дом';$('addrLabel').focus();};
 $('addressCancel').onclick=clearEditor;
 for(const [code,area] of Object.entries(DELIVERY_AREAS)){const option=el('option',area.label);option.value=code;$('addrArea').append(option);}
 $('addressForm').onsubmit=async event=>{event.preventDefault();if(loading||isBusy())return;loading=true;$('addressSave').disabled=true;try{const raw=Object.fromEntries(Object.entries(fields).map(([key,suffix])=>[key,$('addr'+suffix).value]));if(await save(raw,editing)){clearEditor();feedback('Адрес сохранён в аккаунте.');}}catch(e){feedback(e.message||'Не удалось сохранить адрес.');}finally{loading=false;$('addressSave').disabled=false;}};
 $('savedAddressSelect').onchange=()=>{if(isBusy())return;const address=rows.find(x=>x.id===$('savedAddressSelect').value);if(!address)return;for(const [key,id] of Object.entries(checkout))$(id).value=address[key]||'';onAddress();};
 $('saveAddressCheckoutButton').onclick=async()=>{if(isBusy()||loading)return;loading=true;const button=$('saveAddressCheckoutButton');button.disabled=true;try{const raw={label:$('checkoutAddressLabel').value,...Object.fromEntries(Object.entries(checkout).map(([key,id])=>[key,$(id).value]))};if(await save(raw))$('checkoutAddressStatus').textContent='Адрес сохранён.';}catch(e){$('checkoutAddressStatus').textContent=e.message||'Не удалось сохранить адрес.';}finally{loading=false;button.disabled=false;}};
 async function repeat(order){
  if(isBusy()||repeatBusy)return;repeatBusy=true;const owner=userId,version=epoch;$('repeatStatus').textContent='Проверяем цены и наличие…';
  try{
   if(!owner)throw Error('Войди в аккаунт.');
   const [source,goods,venues]=await Promise.all([
    db.from('orders').select('id,order_items(product_id,product_name_snapshot,quantity,unit_price_snapshot)').eq('id',order.id).eq('customer_id',owner).single(),
    db.from('products').select('id,shop_id,name,price,is_available').eq('is_available',true),
    db.from('shops').select('id,name,is_active').eq('is_active',true)
   ]);
   if(source.error||goods.error||venues.error)throw Error('Не удалось проверить заказ. Корзина сохранена. Попробуй ещё раз.');
   if(version!==epoch||isBusy())return;
   const plan=repeatPlan(source.data?.order_items,goods.data||[],(venues.data||[]).filter(publishedShop));
   for(const line of plan.lines)line.shopName=shopDisplayName({name:line.shopName});
   const root=$('repeatContents');root.replaceChildren();
   for(const line of plan.lines)root.append(el('p',line.name+' × '+line.quantity+' · '+money(line.price*line.quantity),'key-item'));
   if(plan.missing.length)root.append(el('p','Не добавим: '+plan.missing.join('; '),'repeat-warning'));
   for(const change of plan.changes)root.append(el('small',change.name+': '+money(change.before)+' → '+money(change.after)));
   root.append(el('p','Товары сейчас: '+money(plan.total)+' · доставка рассчитается по выбранной зоне.','key-amount'));
   $('repeatCartHint').textContent=getCart().length?'Текущая корзина будет заменена. Если прошлое оформление не подтверждено, сначала проверь «Мои заказы».':'Проверь состав перед добавлением в корзину.';
   const apply=$('repeatApply');apply.disabled=!plan.lines.length;apply.textContent=getCart().length?'Заменить корзину':'Добавить в корзину';
   apply.onclick=()=>{if(isBusy()||version!==epoch)return;replaceCart(plan.lines);$('repeatDialog').close();location.hash='cart-section';};
   $('repeatStatus').textContent='';$('repeatDialog').showModal();
  }catch(e){if(version===epoch)$('repeatStatus').textContent=e.message||'Не удалось повторить заказ. Корзина сохранена.';}finally{repeatBusy=false;}
 }
 $('repeatClose').onclick=()=>$('repeatDialog').close();
 render();
 return {repeat,setUser(user){const id=user?.id||null;if(id===userId)return;userId=id;epoch++;rows=[];loading=false;clearEditor();feedback('');$('checkoutAddressStatus').textContent='';$('repeatDialog').close();render();if(id)void load();}};
}
