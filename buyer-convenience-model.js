import {DELIVERY_AREAS} from './delivery-policy.js?v=85';
export function addressPayload(raw){
 const limits={label:40,recipient_name:100,phone:22,area:30,street:100,house:20,apartment:20},value={};
 for(const [key,max] of Object.entries(limits)){value[key]=String(raw[key]??'').trim();if(value[key].length>max)throw Error('Слишком длинное поле адреса.');}
 if(!value.label||value.recipient_name.length<2||value.phone.length<7||value.street.length<3||!value.house)throw Error('Укажи название адреса, получателя, телефон, улицу и дом.');
 if(!DELIVERY_AREAS[value.area])throw Error('Выбери населённый пункт.');
 return value;
}
export function addressText(address){return [DELIVERY_AREAS[address.area]?.label,address.street,address.house,address.apartment&&'кв. / подъезд '+address.apartment].filter(Boolean).join(', ');}
export function repeatPlan(items,products,shops){
 const lines=[],changes=[],missing=[],seen=new Set();
 for(const item of items||[]){
  const product=products.find(p=>p.id===item.product_id),shop=shops.find(s=>s.id===product?.shop_id);
  if(!product||product.is_available!==true||!shop?.is_active||!/^TEPLO TEST/i.test(shop.name)||!Number.isFinite(Number(product.price))||Number(product.price)<0){missing.push(item.product_name_snapshot||'Позиция недоступна');continue;}
  if(!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>20||seen.has(product.id)){missing.push((item.product_name_snapshot||product.name)+' — проверь количество');continue;}
  seen.add(product.id);const price=Number(product.price);
  lines.push({id:product.id,name:product.name,shopId:shop.id,shopName:shop.name,price,quantity:item.quantity});
  if(price!==Number(item.unit_price_snapshot))changes.push({name:product.name,before:Number(item.unit_price_snapshot),after:price});
 }
 return {lines,changes,missing,total:lines.reduce((n,x)=>n+x.price*x.quantity,0)};
}
export function buyerStage(order,progress){
 if(order.status==='cancelled'||order.demo_status==='cancelled'||progress?.state==='cancelled')return {cancelled:true,index:-1,title:'Заказ отменён'};
 if(order.status==='delivered'||order.status==='completed'||(order.is_test&&order.demo_status==='delivered')||['delivered','completed'].includes(progress?.state))return {index:4,title:'Доставлен'};
 if(!progress)return {index:0,title:'Заказ сохранён · обновляем состояние'};
 if(progress.state==='picked_up')return {index:3,title:'Курьер едет к тебе'};
 if(['new','assigned','accepted'].includes(progress.state))return {index:2,title:progress.state==='new'?'Ищем курьера':progress.state==='assigned'?'Курьер назначен':'Курьер готовится забрать заказ'};
 if(progress.kitchen_confirmed)return {index:1,title:'Заведение подтвердило заказ'};
 return {index:0,title:'Ждём подтверждения заведения'};
}
