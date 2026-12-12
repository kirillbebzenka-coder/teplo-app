/* Order totals are snapshots, not proof of payment or courier settlement. */
import {money} from './courier-model.js?v=99';
export async function loadJobOrderFinances(db,jobs=[]){
 const ids=[...new Set(jobs.map(job=>job.id))],rows=new Map();
 for(let start=0;start<ids.length;start+=200){
  const {data,error}=await db.rpc('teplo_job_order_finances',{p_job_ids:ids.slice(start,start+200)});
  if(error)throw error;
  for(const row of data||[])rows.set(row.job_id,row);
 }
 for(const job of jobs)job.order_finances=rows.get(job.id)||null;
 return rows;
}
export function appendOrderFinances(root,job){
 const box=document.createElement('section');box.className='order-finances';box.setAttribute('aria-label',"Суми замовлення");
 const add=(text,cls='')=>{const line=document.createElement('p');line.textContent=text;if(cls)line.className=cls;box.append(line);};
 const order=job.order_finances;
 if(order){
  add("Товари: "+money(order.subtotal));
  add("Вартість доставки: "+money(order.delivery_fee));
  add("Разом за замовленням: "+money(order.total),'place-title');
  const method={cash_on_delivery:"Готівкою при отриманні",card_on_delivery:"Карткою при отриманні",online:'Онлайн'}[order.payment_method]||"Уточнити в диспетчера";
  add("Спосіб оплати: "+method,'muted');
  add(order.is_test?"Тестове замовлення — без реальних розрахунків.":"Факт оплати та взаєморозрахунки тут не підтверджені.",'muted');
 }else{
  add("Вартість доставки: "+money(job.delivery_fee_uah));
  add("Суму товарів і підсумок замовлення не отримано. Уточни в диспетчера.",'muted');
 }
 add("Твій дохід: "+money(job.courier_reward_uah),'reward');
 root.append(box);return box;
}
