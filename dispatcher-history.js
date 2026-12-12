import {ukError} from './uk-system-text.js?v=99';
/* Read-only delivery audit trail. Access remains governed by existing Supabase RLS. */
const labels={created:"Заявку створено",assigned:"Кур’єра призначено",accepted:"Кур’єр прийняв замовлення",picked_up:"Кур’єр забрав замовлення",delivered:"Доставку завершено",cancelled:"Заявку скасовано",released:"Повернено в чергу",rejected:"Кур’єр відмовився",declined:"Кур’єр відмовився",slot_changed:"Змінено часовий слот"};
const node=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e};
export function deliveryHistory(db,jobId){
 const box=node('details'),title=node('summary',"Історія дій"),list=node('div'),more=node('button',"Завантажити ще",'secondary'),message=node('p','','muted');
 more.type='button';more.hidden=true;box.append(title,list,message,more);
 let offset=0,busy=false,loaded=false;
 async function load(){
  if(busy)return;busy=true;more.disabled=true;message.textContent="Завантажуємо історію…";
  try{
   const {data,error}=await db.from('teplo_pilot_job_events').select('id,event,actor_id,created_at').eq('job_id',jobId).order('created_at').order('id').range(offset,offset+49);
   if(error)throw error;
   const rows=data||[],ids=[...new Set(rows.map(x=>x.actor_id).filter(Boolean))];
   let people=[];
   if(ids.length){const result=await db.from('profiles').select('id,full_name,role').in('id',ids);if(!result.error)people=result.data||[];}
   for(const event of rows){
    const person=people.find(p=>p.id===event.actor_id),row=node('p');
    const actor=person?.full_name?.trim()||({admin:"Адміністратор",dispatcher:'Диспетчер',courier:"Кур’єр",venue:"Заклад",customer:"Покупець"}[person?.role])||(event.actor_id?"Учасник "+event.actor_id.slice(0,8):'Система');
    row.append(node('strong',labels[event.event]||event.event),node('br'),node('span',new Date(event.created_at).toLocaleString('uk-UA',{timeZone:'Europe/Kyiv'})+' · '+actor,'muted'));list.append(row);
   }
   offset+=rows.length;loaded=true;more.hidden=rows.length<50;
   message.textContent=offset?"Час за Києвом. Журнал показує збережені події; причини та попередній призначений кур’єр у старих записах можуть бути відсутні.":"Подій поки немає.";
  }catch(e){message.textContent="Не вдалося завантажити історію: "+(ukError(e)||String(e));more.textContent="Повторити";more.hidden=false;}
  finally{busy=false;more.disabled=false;}
 }
 box.addEventListener('toggle',()=>{if(box.open&&!loaded)void load()});more.onclick=()=>void load();return box;
}
