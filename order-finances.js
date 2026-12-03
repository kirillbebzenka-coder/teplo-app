/* Order totals are snapshots, not proof of payment or courier settlement. */
import {money} from './courier-model.js?v=68';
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
 const box=document.createElement('section');box.className='order-finances';box.setAttribute('aria-label','Суммы заказа');
 const add=(text,cls='')=>{const line=document.createElement('p');line.textContent=text;if(cls)line.className=cls;box.append(line);};
 const order=job.order_finances;
 if(order){
  add('Товары: '+money(order.subtotal));
  add('Стоимость доставки: '+money(order.delivery_fee));
  add('Итого по заказу: '+money(order.total),'place-title');
  const method={cash_on_delivery:'Наличными при получении',card_on_delivery:'Картой при получении',online:'Онлайн'}[order.payment_method]||'Уточнить у диспетчера';
  add('Способ оплаты: '+method,'muted');
  add(order.is_test?'Тестовый заказ — без реальных расчётов.':'Факт оплаты и взаиморасчёты здесь не подтверждены.','muted');
 }else{
  add('Стоимость доставки: '+money(job.delivery_fee_uah));
  add('Сумма товаров и итог заказа не получены. Уточни у диспетчера.','muted');
 }
 add('Твой доход: '+money(job.courier_reward_uah),'reward');
 root.append(box);return box;
}
