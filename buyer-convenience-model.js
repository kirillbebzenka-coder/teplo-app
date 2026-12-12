import {DELIVERY_AREAS} from './delivery-policy.js?v=99';
export function addressPayload(raw){
 const limits={label:40,recipient_name:100,phone:22,area:30,street:100,house:20,apartment:20},value={};
 for(const [key,max] of Object.entries(limits)){value[key]=String(raw[key]??'').trim();if(value[key].length>max)throw Error("Задовге поле адреси.");}
 if(!value.label||value.recipient_name.length<2||value.phone.length<7||value.street.length<3||!value.house)throw Error("Укажи назву адреси, отримувача, телефон, вулицю та будинок.");
 if(!DELIVERY_AREAS[value.area])throw Error("Вибери населений пункт.");
 return value;
}
export function addressText(address){return [DELIVERY_AREAS[address.area]?.label,address.street,address.house,address.apartment&&"кв. / під’їзд "+address.apartment].filter(Boolean).join(', ');}
export function repeatPlan(items,products,shops){
 const lines=[],changes=[],missing=[],seen=new Set();
 for(const item of items||[]){
  const product=products.find(p=>p.id===item.product_id),shop=shops.find(s=>s.id===product?.shop_id);
  if(!product||product.is_available!==true||!shop?.is_active||!/^TEPLO TEST/i.test(shop.name)||!Number.isFinite(Number(product.price))||Number(product.price)<0){missing.push(item.product_name_snapshot||"Позиція недоступна");continue;}
  if(!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>20||seen.has(product.id)){missing.push((item.product_name_snapshot||product.name)+" — перевір кількість");continue;}
  seen.add(product.id);const price=Number(product.price);
  lines.push({id:product.id,name:product.name,shopId:shop.id,shopName:shop.name,price,quantity:item.quantity});
  if(price!==Number(item.unit_price_snapshot))changes.push({name:product.name,before:Number(item.unit_price_snapshot),after:price});
 }
 return {lines,changes,missing,total:lines.reduce((n,x)=>n+x.price*x.quantity,0)};
}
export function buyerStage(order,progress){
 if(order.status==='cancelled'||order.demo_status==='cancelled'||progress?.state==='cancelled')return {cancelled:true,index:-1,title:"Замовлення скасовано"};
 if(order.status==='delivered'||order.status==='completed'||(order.is_test&&order.demo_status==='delivered')||['delivered','completed'].includes(progress?.state))return {index:4,title:"Доставлено"};
 if(!progress)return {index:0,title:"Замовлення збережено · оновлюємо стан"};
 if(progress.state==='picked_up')return {index:3,title:"Кур’єр їде до тебе"};
 if(['new','assigned','accepted'].includes(progress.state))return {index:2,title:progress.state==='new'?"Шукаємо кур’єра":progress.state==='assigned'?"Кур’єра призначено":"Кур’єр готується забрати замовлення"};
 if(progress.kitchen_confirmed)return {index:1,title:"Заклад підтвердив замовлення"};
 return {index:0,title:"Чекаємо на підтвердження закладу"};
}
