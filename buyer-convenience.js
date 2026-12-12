import {ukSystemText,ukShopName} from './uk-system-text.js?v=99';
import {ukError} from './uk-system-text.js?v=99';
import {addressPayload,addressText,repeatPlan,buyerStage} from './buyer-convenience-model.js?v=99';
import {DELIVERY_AREAS} from './delivery-policy.js?v=99';
import {shopDisplayName,publishedShop} from './partner-menu-data.js?v=99';
const $=id=>document.getElementById(id),el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
const fields={label:'Label',recipient_name:'Name',phone:'Phone',area:'Area',street:'Street',house:'House',apartment:'Apartment'};
const checkout={recipient_name:'demoName',phone:'demoPhone',area:'demoArea',street:'demoStreet',house:'demoHouse',apartment:'demoApartment'};
const stamp=value=>new Date(value).toLocaleTimeString('uk-UA',{timeZone:'Europe/Kyiv',hour:'2-digit',minute:'2-digit'});
export function appendBuyerProgress(card,order,step){
 const stage=buyerStage(order,step),box=el('div','','buyer-progress');box.setAttribute('aria-label',"Етапи замовлення");
 box.append(el('strong',stage.title,'buyer-stage-title'));
 if(!stage.cancelled){const list=el('ol','','buyer-stage-list');for(const [index,label] of ["Оформлено","Заклад","Кур’єр","У дорозі","Доставлено"].entries()){const item=el('li',label,index<stage.index?'done':index===stage.index?'current':'');if(index===stage.index)item.setAttribute('aria-current','step');list.append(item);}box.append(list);}
 if(stage.index<3&&step?.kitchen_confirmed&&step?.preparation_ready_at)box.append(el('p',"Готовність за планом: "+stamp(step.preparation_ready_at),'buyer-ready-time'));
 if(stage.index===3&&step?.delivery_due_at)box.append(el('p',"Орієнтир доставки: "+stamp(step.delivery_due_at),'buyer-ready-time'));
 if(stage.index<3&&step?.message&&(step.kitchen_confirmed||/проблем|нет |не удалось|ошиб|задерж|немає|не вдалося|помил|затрим/i.test(step.message)))box.append(el('p',ukSystemText(step.message),'buyer-stage-detail'));
 if(stage.index<3)box.append(el('small',"Час вручення уточнимо після отримання замовлення кур’єром."));
 card.append(box);return box;
}
export function initBuyerConvenience({db,isBusy,getCart,replaceCart,money,onAddress}){
 let userId=null,epoch=0,rows=[],editing=null,loading=false,repeatBusy=false;
 const feedback=text=>{$('addressStatus').textContent=text;};
 const clearEditor=()=>{editing=null;$('addressEditor').hidden=true;for(const suffix of Object.values(fields))$('addr'+suffix).value='';};
 function render(){
  const list=$('savedAddresses');list.replaceChildren();$('addressLoginHint').hidden=Boolean(userId);$('addressControls').hidden=!userId;
  const select=$('savedAddressSelect'),selected=select.value;select.replaceChildren();const blank=el('option',"Ввести іншу адресу");blank.value='';select.append(blank);
  for(const address of rows){
   const option=el('option',address.label+' · '+addressText(address));option.value=address.id;select.append(option);
   const row=el('div','','saved-address'),copy=el('div');copy.append(el('strong',address.label),el('p',addressText(address),'key-address'),el('small',address.recipient_name+' · '+address.phone,'key-phone'));
   const actions=el('div','','compact-actions');
   const edit=el('button',"Змінити",'secondary');edit.type='button';edit.onclick=()=>{editing=address.id;for(const [key,suffix] of Object.entries(fields))$('addr'+suffix).value=address[key]||'';$('addressEditor').hidden=false;$('addrLabel').focus();};
   const remove=el('button',"Видалити",'secondary');remove.type='button';remove.onclick=async()=>{if(isBusy()||loading)return;const id=userId,version=epoch;loading=true;remove.disabled=true;try{const {error}=await db.from('teplo_buyer_addresses').delete().eq('id',address.id).eq('user_id',id);if(error)throw error;if(version!==epoch)return;if(editing===address.id)clearEditor();await load();feedback("Адресу видалено.");}catch{if(version===epoch)feedback("Не вдалося видалити адресу. Спробуй ще раз.");}finally{loading=false;remove.disabled=false;}};
   actions.append(edit,remove);row.append(copy,actions);list.append(row);
  }
  if(rows.some(x=>x.id===selected))select.value=selected;
  $('savedAddressField').hidden=!userId||!rows.length;$('saveAddressFromCheckout').hidden=!userId;
  if(userId&&!rows.length)list.append(el('p',"Збережених адрес поки немає.",'muted'));
 }
 async function load(){const id=userId,version=epoch;if(!id)return;try{const {data,error}=await db.from('teplo_buyer_addresses').select('id,label,recipient_name,phone,area,street,house,apartment').eq('user_id',id).order('created_at');if(error)throw error;if(version!==epoch)return;rows=data||[];render();}catch{if(version===epoch)feedback("Не вдалося завантажити адреси. Можна ввести адресу вручну.");}}
 async function save(raw,id=null){
  const owner=userId,version=epoch;if(!owner)throw Error("Увійди, щоб зберегти адресу.");const payload=addressPayload(raw);
  const {error}=await db.from('teplo_buyer_addresses').upsert({...payload,user_id:owner,...(id?{id}:{} )});if(error)throw error;
  if(version!==epoch)return false;await load();return true;
 }
 $('addressAdd').onclick=()=>{clearEditor();$('addressEditor').hidden=false;$('addrLabel').value="Дім";$('addrLabel').focus();};
 $('addressCancel').onclick=clearEditor;
 for(const [code,area] of Object.entries(DELIVERY_AREAS)){const option=el('option',area.label);option.value=code;$('addrArea').append(option);}
 $('addressForm').onsubmit=async event=>{event.preventDefault();if(loading||isBusy())return;loading=true;$('addressSave').disabled=true;try{const raw=Object.fromEntries(Object.entries(fields).map(([key,suffix])=>[key,$('addr'+suffix).value]));if(await save(raw,editing)){clearEditor();feedback("Адресу збережено в акаунті.");}}catch(e){feedback(ukError(e)||"Не вдалося зберегти адресу.");}finally{loading=false;$('addressSave').disabled=false;}};
 $('savedAddressSelect').onchange=()=>{if(isBusy())return;const address=rows.find(x=>x.id===$('savedAddressSelect').value);if(!address)return;for(const [key,id] of Object.entries(checkout))$(id).value=address[key]||'';onAddress();};
 $('saveAddressCheckoutButton').onclick=async()=>{if(isBusy()||loading)return;loading=true;const button=$('saveAddressCheckoutButton');button.disabled=true;try{const raw={label:$('checkoutAddressLabel').value,...Object.fromEntries(Object.entries(checkout).map(([key,id])=>[key,$(id).value]))};if(await save(raw))$('checkoutAddressStatus').textContent="Адресу збережено.";}catch(e){$('checkoutAddressStatus').textContent=ukError(e)||"Не вдалося зберегти адресу.";}finally{loading=false;button.disabled=false;}};
 async function repeat(order){
  if(isBusy()||repeatBusy)return;repeatBusy=true;const owner=userId,version=epoch;$('repeatStatus').textContent="Перевіряємо ціни та наявність…";
  try{
   if(!owner)throw Error("Увійди в акаунт.");
   const [source,goods,venues]=await Promise.all([
    db.from('orders').select('id,order_items(product_id,product_name_snapshot,quantity,unit_price_snapshot)').eq('id',order.id).eq('customer_id',owner).single(),
    db.from('products').select('id,shop_id,name,price,is_available').eq('is_available',true),
    db.from('shops').select('id,name,is_active').eq('is_active',true)
   ]);
   if(source.error||goods.error||venues.error)throw Error("Не вдалося перевірити замовлення. Кошик збережено. Спробуй ще раз.");
   if(version!==epoch||isBusy())return;
   const plan=repeatPlan(source.data?.order_items,goods.data||[],(venues.data||[]).filter(publishedShop));
   for(const line of plan.lines)line.shopName=shopDisplayName({name:line.shopName});
   const root=$('repeatContents');root.replaceChildren();
   for(const line of plan.lines)root.append(el('p',line.name+' × '+line.quantity+' · '+money(line.price*line.quantity),'key-item'));
   if(plan.missing.length)root.append(el('p',"Не додамо: "+plan.missing.join('; '),'repeat-warning'));
   for(const change of plan.changes)root.append(el('small',change.name+': '+money(change.before)+' → '+money(change.after)));
   root.append(el('p',"Товари зараз: "+money(plan.total)+" · доставку розрахуємо за вибраною зоною.",'key-amount'));
   $('repeatCartHint').textContent=getCart().length?"Поточний кошик буде замінено. Якщо попереднє оформлення не підтверджено, спочатку перевір «Мої замовлення».":"Перевір склад перед додаванням у кошик.";
   const apply=$('repeatApply');apply.disabled=!plan.lines.length;apply.textContent=getCart().length?"Замінити кошик":"Додати в кошик";
   apply.onclick=()=>{if(isBusy()||version!==epoch)return;replaceCart(plan.lines);$('repeatDialog').close();location.hash='cart-section';};
   $('repeatStatus').textContent='';$('repeatDialog').showModal();
  }catch(e){if(version===epoch)$('repeatStatus').textContent=ukError(e)||"Не вдалося повторити замовлення. Кошик збережено.";}finally{repeatBusy=false;}
 }
 $('repeatClose').onclick=()=>$('repeatDialog').close();
 render();
 return {repeat,setUser(user){const id=user?.id||null;if(id===userId)return;userId=id;epoch++;rows=[];loading=false;clearEditor();feedback('');$('checkoutAddressStatus').textContent='';$('repeatDialog').close();render();if(id)void load();}};
}
