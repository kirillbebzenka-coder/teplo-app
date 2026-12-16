import {createDispatcherTrash} from './dispatcher-trash.js?v=103';
import {dispatchTile,syncDispatchDetail,closeDispatchDetail} from './dispatcher-tiles.js?v=103';
import {ukSystemText,ukShopName} from './uk-system-text.js?v=99';
import {ukError} from './uk-system-text.js?v=99';
import {loadJobCustomerComments} from './customer-comment.js?v=99';
import {syncDeliveryTiming,deliveryClock} from './delivery-timer.js?v=99';
import {dispatchCard,readCardDraft,restoreCardDraft} from './dispatcher-card.js?v=103';
import {dispatchStatus,dispatchAttention,dispatchCounts,visibleDispatchJobs,unresolvedDispatchIssues} from './dispatcher-board-model.js?v=99';
import {initDispatcherWorkspace} from './dispatcher-workspace.js?v=102';
import {mountBuyerOrders} from './pilot-buyer-dispatch.js?v=103';
const preview=new URLSearchParams(location.search).get('preview')==='1';
const db=preview?(await import('./dispatcher-preview.js?v=99')).previewDatabase({dense:true}):
 (await import('https://esm.sh/@supabase/supabase-js@2')).createClient('https://bgtegxdekqsajttkhhrj.supabase.co','sb_publishable_aSOKkJ_F47sGj9e8v8uJ3g_24rlQ8XG');
initDispatcherWorkspace();
if(preview){document.getElementById('demoLabel').textContent="ПРЕВ’Ю · вигадані дані";document.getElementById('roleLinks').hidden=true;}
else {void import('./role-portal.js?v=99');void import('./teplo-push-client.js?v=99');}
const $=id=>document.getElementById(id),txt=(tag,t='',cls='')=>{const e=document.createElement(tag);e.textContent=String(t??'');if(cls)e.className=cls;return e};
const uah=n=>Number(n||0).toLocaleString('uk-UA',{maximumFractionDigits:2})+' ₴';
const trash=createDispatcherTrash({db,preview,onChange:async()=>{closeDispatchDetail($('deliveryDetail'),$('deliveryArea'),$('list'));lastCallSignature=null;await load();window.dispatchEvent(new Event('teplo:trash-changed'));}});
let canManage=false;let busy=false;let currentUser=null;let couriers=[];let slots=[],selectedSlotDate='';
let authEpoch=0;
let mutation=false,search='',courierId=null,issues=new Map(),jobStops=new Map();const drafts=new Map();
let selectedCallId=new URLSearchParams(location.search).get('job')||null,callFilter='active',callRows=[],lastCallSignature=null,lastSlotsSignature=null;
const slotDay=t=>new Date(t).toLocaleDateString('uk-UA',{timeZone:'Europe/Kyiv',day:'2-digit',month:'2-digit',weekday:'short'});
const slotClock=t=>new Date(t).toLocaleTimeString('uk-UA',{timeZone:'Europe/Kyiv',hour:'2-digit',minute:'2-digit'});
const slotDateKey=t=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Kyiv',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(t));
let pendingCallLink=selectedCallId;
let initialQueue=true,noticeUser=null,announcedRequests=new Set(),incomingQueue=[],incomingShowing=null;
function displayIncoming(){
 if(incomingShowing||!incomingQueue.length)return;
 const j=incomingQueue.shift();
 incomingShowing=j;
 const buyer=j.noticeKind==='buyer';
 $('incomingTitle').textContent=(buyer?"Замовлення покупця №":"Нова заявка №")+j.id.slice(0,8).toUpperCase();
 $('incomingCaption').textContent=buyer?"Надійшло замовлення покупця. Почни обробку закладів.":"Нова заявка очікує на призначення.";
 $('incomingOpen').textContent=buyer?"Відкрити замовлення":"Відкрити заявку";
 const venueNames=j.venue_names||jobStops.get(j.id)?.map(stop=>ukShopName(stop.shop_name_snapshot))||[ukShopName(j.shop_name_snapshot)||'Заклад'];
 $('incomingShop').textContent=venueNames.length?venueNames.join(' + '):'Заклад не вказано';
 $('incomingPhone').textContent='Робочий номер закладу —';
 $('incomingPickup').textContent=j.noticeKind==='buyer'?"Кілька закладів — дивись склад усередині замовлення":j.shop_address_snapshot||"Адресу отримання не вказано";
 $('incomingDropoff').textContent=j.delivery_address||"Адресу доставки не вказано";
 $('incomingPrice').textContent=uah(j.delivery_fee_uah);
 $('incomingOverlay').hidden=false;
 try{if(!matchMedia('(prefers-reduced-motion: reduce)').matches)navigator.vibrate?.([290,120,380,130,330])}catch{}
}
function closeIncoming(){
 $('incomingOverlay').hidden=true;incomingShowing=null;

 displayIncoming();
}
$('incomingLater').onclick=closeIncoming;
$('incomingOpen').onclick=()=>{
 const job=incomingShowing;const id=job?.id;closeIncoming();
 if(job?.noticeKind==='buyer'){
  window.TEPLOWorkspace?.show('buyers');window.TEPLOBuyerOrders?.open(id);return;
 }
 window.TEPLOWorkspace?.show('calls');selectedCallId=id;callFilter='active';$('deliveryArea').dataset.mobileView='detail';renderCallQueue();
};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('incomingOverlay').hidden)closeIncoming();});
function alertForIncoming(rows){
 const pending=rows.filter(j=>j.status==='new');
 incomingQueue=incomingQueue.filter(j=>j.noticeKind==='buyer'||pending.some(x=>x.id===j.id));
 if(incomingShowing?.noticeKind!=='buyer'&&incomingShowing&&!pending.some(x=>x.id===incomingShowing.id))closeIncoming();
 if(initialQueue){initialQueue=false;for(const job of pending)announcedRequests.add(job.id);return}
 const fresh=pending.filter(j=>!announcedRequests.has(j.id));
 for(const job of fresh){announcedRequests.add(job.id);incomingQueue.push(job)}
 if(fresh.length){
  $('message').textContent="Нових заявок: "+fresh.length;
  displayIncoming();
 }
}
window.TEPLODispatcherAlert={buyer(order){
 if(!order?.id)return;
 incomingQueue.push({...order,noticeKind:'buyer',delivery_fee_uah:order.delivery_fee});
 displayIncoming();
}};
function renderSlots(){
 const root=$('slotManager'),picker=$('slotDayFilter');root.replaceChildren();
 const days=[...new Map(slots.map(s=>[slotDateKey(s.slot_start),s.slot_start])).entries()];
 if(!days.some(x=>x[0]===selectedSlotDate))selectedSlotDate=days[0]?.[0]||'';
 picker.replaceChildren();
 for(const [key,start] of days){const option=txt('option',slotDay(start));option.value=key;picker.append(option)}
 picker.value=selectedSlotDate;
 for(const slot of slots.filter(x=>slotDateKey(x.slot_start)===selectedSlotDate)){
  const card=txt('div','','courier-row');
  const info=txt('div','','teplo-slot-manager-cap');info.append(txt('div',slotClock(slot.slot_start)+' – '+slotClock(slot.slot_end),'teplo-slot-manager-time'),txt('div',"Вільно "+Math.max(0,slot.capacity-slot.booked)+" з "+slot.capacity+' · '+(slot.is_open?"Приймання відкрито":"Приймання закрито"),'teplo-slot-manager-free'));
  const actions=txt('div','','actions'),selector=document.createElement('select');
  selector.setAttribute('aria-label',"Місткість слота "+slotDay(slot.slot_start));
  for(let n=1;n<=12;n++){const option=txt('option',String(n)+" місць");option.value=n;selector.append(option)}
  if(slot.capacity>12){const option=txt('option',slot.capacity+" місць");option.value=slot.capacity;selector.append(option)}
  selector.value=String(slot.capacity);
  const toggle=txt('button',slot.is_open?"Закрити слот":"Відкрити слот",'secondary');
  const save=txt('button',"Зберегти місця",'secondary');
  const msg=txt('p','','muted');
  async function change(capacity,open){
   toggle.disabled=true;save.disabled=true;
   try{const {error}=await db.rpc('teplo_pilot_manage_slot',{p_slot_id:slot.id,p_capacity:capacity,p_is_open:open});
    if(error)throw error;TEPLOTouch.notify("Слот оновлено",'success');await load();
   }catch(e){msg.textContent="Помилка: "+(ukError(e)||String(e))}
   finally{toggle.disabled=false;save.disabled=false}
  }
  toggle.onclick=()=>mutate(()=>change(Number(selector.value),!slot.is_open));
  save.onclick=()=>mutate(()=>change(Number(selector.value),slot.is_open));
  actions.append(selector,save,toggle,msg);card.append(info,actions);root.append(card);
 }
 if(!root.children.length)root.append(txt('p',"Немає доступних слотів на цей день.",'muted'));
}
$('slotDayFilter').addEventListener('change',e=>{selectedSlotDate=e.target.value;renderSlots()});
async function release(job,btn,feedback){
 if(!confirm("Повернути ще не забране тестове замовлення до спільної черги?"))return;
 btn.disabled=true;
 try{const {error}=await db.rpc('teplo_pilot_release_job',{p_job_id:job.id});
 if(error)throw error;TEPLOTouch.notify("Замовлення повернено в чергу",'success');await load()}
 catch(e){feedback.textContent="Помилка: "+(ukError(e)||String(e))}
 finally{btn.disabled=false}
}
async function move(job,target,btn,feedback){
 if(!target){feedback.textContent="Вибери слот";return}
 btn.disabled=true;
 try{const {error}=await db.rpc('teplo_pilot_move_job',{p_job_id:job.id,p_slot_id:target});
 if(error)throw error;TEPLOTouch.notify("Замовлення перенесено",'success');await load()}
 catch(e){feedback.textContent="Помилка: "+(ukError(e)||String(e))}
 finally{btn.disabled=false}
}
async function assign(job,id,button,feedback){
 if(!id){feedback.textContent="Спочатку вибери кур’єра.";return}
 TEPLOTouch.busy(button,true,"Призначаємо");feedback.textContent="Призначаємо…";TEPLOTouch.notify("Передаємо заявку кур’єру…",'progress');
 try{
  const {error}=await db.rpc('teplo_assign_pilot_job',{p_job_id:job.id,p_courier_id:id});
  if(error)throw error;
  feedback.textContent="Кур’єра призначено.";TEPLOTouch.notify("Кур’єра призначено",'success');TEPLOTouch.done(button);await load();
 }catch(e){feedback.textContent="Помилка: "+(ukError(e)||String(e));TEPLOTouch.notify("Не вдалося призначити: "+(ukError(e)||String(e)),'error')}
 finally{TEPLOTouch.busy(button,false)}
}
async function cancel(job,button,feedback){
 if(!confirm("Скасувати тестову заявку?"))return;
 TEPLOTouch.busy(button,true,"Скасовуємо");feedback.textContent="Скасовуємо…";
 try{
  const {error}=await db.rpc('teplo_cancel_pilot_job',{p_job_id:job.id});
  if(error)throw error;TEPLOTouch.notify("Заявку скасовано",'success');await load();
 }catch(e){feedback.textContent="Помилка: "+(ukError(e)||String(e));TEPLOTouch.notify("Не вдалося скасувати",'error')}
 finally{TEPLOTouch.busy(button,false)}
}
function renderCallQueue(){
 const list=$('list'),details=$('deliveryDetail'),section=$('deliveryArea');
 const draft=readCardDraft(details);if(draft)drafts.set(draft.id,draft);
 list.replaceChildren();details.replaceChildren();
 const counts=dispatchCounts(callRows,couriers,slots,issues,deliveryClock.now());
 const visible=visibleDispatchJobs(callRows.filter(job=>!trash.isHiddenJob(job)),{filter:callFilter,search,courierId,slots,couriers,issues,now:deliveryClock.now()});
 if(!visible.some(j=>j.id===selectedCallId))selectedCallId=visible[0]?.id||null;
 if(pendingCallLink&&pendingCallLink===selectedCallId){section.dataset.mobileView='detail';pendingCallLink=null;}
 const controls=$('callFilters');controls.replaceChildren();
 for(const [key,label] of [['active',"У роботі"],['new',"Призначити"],['attention',"Увага"]]){
  const b=txt('button',label+' · '+counts[key],'secondary');b.type='button';b.setAttribute('aria-pressed',String(callFilter===key));
  b.onclick=()=>selectFilter(key);controls.append(b);
 }
 $('archiveButton').setAttribute('aria-pressed',String(callFilter==='done'));
 $('queueCaption').textContent=(callFilter==='done'?"Архів · останні 80":callFilter==='all'?"Усі замовлення":courierId?"Замовлення кур’єра":"Черга доставок")+' · '+visible.length;
 $('clearCourier').hidden=!courierId;
 window.TEPLOWorkspace?.setCount('calls',counts.active);
 if(!visible.length)list.append(txt('p',search?"Пошук нічого не знайшов.":callFilter==='attention'?"Усе під контролем. Проблемних доставок немає.":"Замовлень у цьому розділі поки немає.",'empty-state'));
 for(const job of visible){
  const problems=dispatchAttention(job,slots,couriers,issues,deliveryClock.now());
  const stops=jobStops.get(job.id)||[];
  list.append(dispatchTile({id:job.id,status:dispatchStatus[job.status]||job.status,
   venues:stops.length?stops:[{shop_name_snapshot:job.shop_name_snapshot}],address:job.delivery_address||"Адресу не вказано",
   meta:'Доставка '+uah(job.delivery_fee_uah),footer:couriers.find(c=>c.id===job.courier_id)?.name||"Кур’єра не призначено",
   warning:problems[0]||'',selected:job.id===selectedCallId,create:txt,
   onOpen:()=>{selectedCallId=job.id;section.dataset.mobileView='detail';renderCallQueue();}
  }));
 }
 const current=callRows.find(j=>j.id===selectedCallId);
 if(!current){section.dataset.mobileView='list';syncDispatchDetail(details,section,list);return}
 const back=txt('button',"← Усі замовлення",'detail-back');back.type='button';back.onclick=()=>closeDispatchDetail(details,section,list);
 details.append(back,dispatchCard({job:current,couriers,slots,issues,stops:jobStops.get(current.id)||[],db,trash,callbacks:{
  assign:(...args)=>mutate(()=>assign(...args)),release:(...args)=>mutate(()=>release(...args)),move:(...args)=>mutate(()=>move(...args)),cancel:(...args)=>mutate(()=>cancel(...args)),zone,manual,
  openSource:id=>{window.TEPLOWorkspace.show('buyers');window.TEPLOBuyerOrders?.open(id)}
 }}));restoreCardDraft(details,drafts.get(current.id));
 details.setAttribute('aria-label','Замовлення №'+current.id.slice(0,8).toUpperCase());syncDispatchDetail(details,section,list);
}
function selectFilter(filter){callFilter=filter;selectedCallId=null;$('deliveryArea').dataset.mobileView='list';renderCallQueue()}
async function mutate(action){if(mutation||busy||!canManage||!navigator.onLine)return;mutation=true;try{await action()}finally{mutation=false;await load()}}
async function zone(job,code,button,feedback){
 if(!code){feedback.textContent="Вибери зону.";return}const note=prompt("Причина уточнення зони (від 5 символів):");if(!note||note.trim().length<5)return;
 await mutate(async()=>{button.disabled=true;try{const {error}=await db.rpc('teplo_set_delivery_zone',{p_job_id:job.id,p_zone:code,p_note:note.trim()});if(error)throw error;TEPLOTouch.notify("Зону уточнено",'success')}catch(e){feedback.textContent=ukError(e)||String(e)}finally{button.disabled=false}});
}
async function manual(job,note,button,feedback){
 if(note.length<12){feedback.textContent="Укажи причину та підтвердження вручення: від 12 символів.";return}if(!confirm("Підтверджуєш, що тестове замовлення вручено отримувачу?"))return;
 await mutate(async()=>{button.disabled=true;try{const {error}=await db.rpc('teplo_dispatch_confirm_manual_delivery',{p_job_id:job.id,p_note:note});if(error)throw error;TEPLOTouch.notify("Вручення підтверджено",'success')}catch(e){feedback.textContent=ukError(e)||String(e)}finally{button.disabled=false}});
}
async function loadBoardExtras(rows){
 const notes=[],stops=[];
 for(let i=0;i<rows.length;i+=100){const ids=rows.slice(i,i+100).map(j=>j.id);
  for(let offset=0;;offset+=500){const {data,error}=await db.from('teplo_dispatch_notes').select('id,job_id,kind,note,created_at').in('job_id',ids).in('kind',['issue','resolved']).order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+499);if(error)throw error;notes.push(...(data||[]));if((data||[]).length<500)break;}
  for(let offset=0;;offset+=500){const {data,error}=await db.from('teplo_pilot_job_stops').select('job_id,shop_id,shop_name_snapshot,shop_address_snapshot,ready_at,stop_number').in('job_id',ids).order('stop_number').range(offset,offset+499);if(error)throw error;stops.push(...(data||[]));if((data||[]).length<500)break;}
 }
 return {issues:unresolvedDispatchIssues(notes),stops:new Map(rows.map(j=>[j.id,stops.filter(s=>s.job_id===j.id)]))};
}
function renderRoster(){
 const root=$('courierRoster');root.replaceChildren();
 for(const c of [...couriers].sort((a,b)=>Number(b.onShift)-Number(a.onShift)||a.activeJobs-b.activeJobs)){
  const row=txt('article','','courier-row'),info=txt('div','','courier-label');info.append(txt('strong',c.name),txt('p',c.role==='admin'?"Тестовий акаунт адміністратора":!c.onShift?"Поза зміною":c.activeJobs>=2?"Зайнятий · 2 з 2":c.activeJobs?"На зміні · 1 з 2":"Вільний · 0 з 2",'muted'));const open=txt('button',"Замовлення",'secondary');open.type='button';open.onclick=()=>{courierId=c.id;callFilter='active';window.TEPLOWorkspace.show('calls');renderCallQueue()};row.append(info,open);root.append(row);
 }
 if(!couriers.length)root.append(txt('p',"Підтверджених кур’єрів поки немає.",'empty-state'));
 const free=couriers.filter(c=>c.onShift&&c.activeJobs<2&&c.role!=='admin');$('courierQuickStrip').replaceChildren(txt('span',free.length?"На зміні · "+free.map(c=>c.name.split(' ')[0]+' '+c.activeJobs+'/2').join(' · '):"Немає доступних кур’єрів на зміні"));
 const go=txt('button',"Відкрити",'text-button');go.onclick=()=>window.TEPLOWorkspace.show('couriers');$('courierQuickStrip').append(go);
}
function clearPrivate(message){trash.clear();closeDispatchDetail($('deliveryDetail'),$('deliveryArea'),$('list'));authEpoch++;canManage=false;currentUser=null;couriers=[];callRows=[];issues=new Map();jobStops=new Map();drafts.clear();lastCallSignature=null;for(const id of ['courierRoster','list','deliveryDetail','stats','slotManager','courierQuickStrip'])$(id).replaceChildren();$('message').textContent=message;$('role').textContent="Потрібен вхід";$('incomingOverlay').hidden=true;incomingShowing=null;incomingQueue=[];window.TEPLOWorkspace?.setCount('calls',0);window.TEPLOWorkspace?.setCount('buyers',0);$('dispatchAccess').hidden=false;window.dispatchEvent(new Event('teplo:dispatch-signed-out'));}
async function loadDeliveryJobs(){
 const columns='id,slot_id,source_order_id,shop_name_snapshot,shop_address_snapshot,order_summary,ready_in_minutes,customer_name,customer_phone,delivery_address,status,courier_id,created_at,updated_at,assigned_at,accepted_at,picked_up_at,ready_at,delivery_fee_uah,courier_reward_uah,delivery_zone,delivery_minutes,delivery_due_at,delivered_at';
 const active=[];
 for(let start=0;;start+=500){
  const {data,error}=await db.from('teplo_pilot_jobs').select(columns).in('status',['new','assigned','accepted','picked_up']).order('created_at').order('id').range(start,start+499);
  if(error)return {error};active.push(...(data||[]));if((data||[]).length<500)break;
 }
 const {data,error}=await db.from('teplo_pilot_jobs').select(columns).in('status',['delivered','cancelled']).order('created_at',{ascending:false}).order('id').limit(80);
 return error?{error}:{data:[...active,...(data||[])]};
}
window.addEventListener('teplo:open-delivery',async event=>{
 const id=event.detail?.id;if(typeof id!=='string')return;
 await load();
 if(!canManage)return;
 if(!callRows.some(j=>j.id===id)){
  try{
   const {data,error}=await db.from('teplo_pilot_jobs').select('*').eq('id',id).single();
   if(error)throw error;callRows.push(data);
  }catch{$('message').textContent="Не вдалося відкрити доставку. Онови список і перевір доступ.";return}
 }
 selectedCallId=id;callFilter='all';window.TEPLOWorkspace?.show('calls');$('deliveryArea').dataset.mobileView='detail';renderCallQueue();
});
async function load(){
 if(busy||mutation)return;const accessVersion=authEpoch;busy=true;$('refresh').disabled=true;
 try{
  const {data:session,error:sessionError}=await db.auth.getSession();if(sessionError)throw sessionError;
  if(!session?.session){clearPrivate("Увійди в TEPLO, щоб відкрити диспетчерську.");return}
  const {data,error:ae}=await db.auth.getUser();if(ae){if(ae.status===401||ae.status===403||ae.name==='AuthSessionMissingError'){clearPrivate("Сесію завершено. Увійди знову.");return}throw ae;}
  if(accessVersion!==authEpoch)return;
  const user=data?.user;if(!user){clearPrivate("Сесію завершено. Увійди знову.");return}
  if(currentUser?.id&&currentUser.id!==user.id){clearPrivate("Перевіряємо доступ…");setTimeout(()=>void load(),0);return}currentUser=user;canManage=false;
  if(user.id!==noticeUser){noticeUser=user.id;initialQueue=true;announcedRequests=new Set();incomingQueue=[];incomingShowing=null;$('incomingOverlay').hidden=true;}
  const {data:p,error:pe}=await db.from('profiles').select('role').eq('id',user.id).single();if(pe)throw pe;
  if(!['admin','dispatcher'].includes(p.role)||!user.email_confirmed_at){clearPrivate("Потрібен підтверджений акаунт диспетчера або адміністратора.");$('role').textContent="Немає доступу";return}
  if(accessVersion!==authEpoch)return;await trash.load(p.role);if(accessVersion!==authEpoch)return;canManage=true;$('dispatchAccess').hidden=true;
  $('role').textContent=p.role==='admin'?"Адміністратор":'Диспетчер';
  const [{data:roster,error:re},{data:jobs,error:je},{count:adminActive,error:adminCountError},{data:slotRows,error:slotError}]=await Promise.all([
    db.rpc('teplo_dispatch_courier_roster'),
    loadDeliveryJobs(),
    db.from('teplo_pilot_jobs').select('id',{count:'exact',head:true}).eq('courier_id',currentUser.id).in('status',['assigned','accepted','picked_up']),
    db.rpc('teplo_pilot_list_slots')
  ]);
  if(re)throw re;if(je)throw je;if(adminCountError)throw adminCountError;if(slotError)throw slotError;
  await loadJobCustomerComments(db,jobs||[]);
  const extra=await loadBoardExtras(jobs||[]);if(accessVersion!==authEpoch)return;issues=extra.issues;jobStops=extra.stops;
  slots=slotRows||[];
  const slotSignature=JSON.stringify(slots.map(x=>[x.id,x.slot_start,x.capacity,x.is_open,x.booked]));
  if(slotSignature!==lastSlotsSignature && !($('slotManager').contains(document.activeElement) && document.activeElement?.tagName==='SELECT')){
   lastSlotsSignature=slotSignature;renderSlots();
  }
  window.dispatchEvent(new Event('teplo:sync-ok'));

  
  await syncDeliveryTiming(db);if(accessVersion!==authEpoch)return;
  const rows=jobs||[];
  callRows=rows;
  couriers=(roster||[]).map(x=>({
    id:x.id,
    name:x.full_name?.trim()||x.email||"Кур’єр",
    email:x.email,
    onShift:x.on_shift===true,
    activeJobs:Number(x.active_jobs||0)
  }));
  if(p.role==='admin')couriers.push({id:currentUser.id,name:"Я · тест кур’єра",email:'',role:'admin',onShift:true,activeJobs:Number(adminActive||0)});
  renderRoster();
  $('message').textContent="На зв’язку · "+slotClock(Date.now());$('message').classList.remove('warning');
  const counts=dispatchCounts(rows,couriers,slots,issues,deliveryClock.now());
  $('stats').replaceChildren();for(const [label,count,target] of [["Призначити",counts.new,'new'],["Увага",counts.attention,'attention'],["Кур’єри",counts.available,'couriers']]){const item=txt('button','','stat-button');item.type='button';item.append(txt('strong',count),txt('span',label));item.onclick=()=>target==='couriers'?window.TEPLOWorkspace.show('couriers'):selectFilter(target);$('stats').append(item);}
  const signature=JSON.stringify({trash:trash.signature,issues:[...issues],jobs:rows.map(j=>[j.id,j.status,j.courier_id,j.slot_id,j.updated_at,j.customer_comment,j.delivery_due_at,j.delivery_zone,dispatchAttention(j,slots,couriers,issues,deliveryClock.now()).join('|')]),couriers:couriers.map(c=>[c.id,c.activeJobs,c.onShift]),slots:slots.map(s=>[s.id,s.booked,s.capacity,s.is_open])});
  const editing=$('deliveryDetail').contains(document.activeElement)&&['SELECT','INPUT','TEXTAREA'].includes(document.activeElement?.tagName);
  if(signature!==lastCallSignature&&!editing){lastCallSignature=signature;renderCallQueue()}
  alertForIncoming(rows);
 }catch(e){window.dispatchEvent(new Event('teplo:sync-error'));$('message').classList.add('warning');$('message').textContent="Немає оновлення:  "+(ukError(e)||String(e))+". Уже показані заявки збережені на екрані."}
 finally{busy=false;$('refresh').disabled=false}
}
$('refresh').onclick=()=>{void load();window.dispatchEvent(new Event('teplo:buyer-refresh'));};
$('orderSearch').oninput=event=>{search=event.target.value;$('deliveryArea').dataset.mobileView='list';renderCallQueue()};
$('archiveButton').onclick=()=>selectFilter(callFilter==='done'?'active':'done');
$('allOrdersButton').onclick=()=>{window.TEPLOWorkspace.show('calls');selectFilter('all')};
$('clearCourier').onclick=()=>{courierId=null;renderCallQueue()};
window.addEventListener('teplo:dispatch-note-saved',()=>{lastCallSignature=null;void load()});
trash.attachSettings($('trashArea'));
mountBuyerOrders(db,{preview,trash});

document.addEventListener('visibilitychange',()=>{if(!document.hidden)void load()});
window.addEventListener('online',()=>void load());
window.addEventListener('teplo:workspace-change',event=>{if(event.detail?.id!=='calls')closeDispatchDetail($('deliveryDetail'),$('deliveryArea'),$('list'));});
window.setInterval(()=>{if(!document.hidden&&navigator.onLine)void load()},8000);
db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')clearPrivate("Сесію завершено. Увійди знову.");setTimeout(()=>void load(),0)});
await load();

