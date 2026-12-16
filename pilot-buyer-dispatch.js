import {dispatchTile,syncDispatchDetail,closeDispatchDetail,venuePhone} from './dispatcher-tiles.js?v=103';
import {ukSystemText,ukShopName} from './uk-system-text.js?v=99';
import {ukError} from './uk-system-text.js?v=99';
import {appendCustomerComment} from './customer-comment.js?v=99';
export function preparationMinutes(value){
 if(typeof value!=='string'||!/^(0|[1-9]\d*)$/.test(value)||Number(value)>180)throw Error("Укажи час готовності зі слів закладу.");
 return Number(value);
}
export function mountBuyerOrders(db,{preview=false,trash=null}={}){
const el=(tag,text='',cls='')=>{const node=document.createElement(tag);node.textContent=String(text??'');if(cls)node.className=cls;return node};
const money=n=>Number(n||0).toLocaleString('uk-UA',{maximumFractionDigits:2})+' ₴';
const day=t=>new Date(t).toLocaleDateString('uk-UA',{timeZone:'Europe/Kyiv',day:'2-digit',month:'2-digit'});
const clock=t=>new Date(t).toLocaleTimeString('uk-UA',{timeZone:'Europe/Kyiv',hour:'2-digit',minute:'2-digit'});
const deliveryStates={new:"Шукаємо кур’єра",assigned:"Кур’єра призначено",accepted:"Кур’єр прийняв",picked_up:"Кур’єр забрав",delivered:"Доставлено",cancelled:"Скасовано"};
const states={pending:"Чекає на дзвінок",ordered:"Замовлення розміщено",confirmed:"Підтверджено",issue:'Проблема'};
const section=document.getElementById('buyerOrderArea');
const header=el('div','','row'),h2=el('h2',"Підтвердження закладів"),refresh=el('button',"Оновити",'secondary');
refresh.type='button';header.append(h2,refresh);
section.append(header,el('p',"Підтвердь заклади та час готовності — тоді передай доставку кур’єрам.",'muted'));
const filters=el('div','','buyer-filters'),extraFilters=el('details','','dispatch-disclosure buyer-extra-filters'),extraButtons=el('div','','buyer-filters');extraFilters.append(el('summary',"Історія замовлень покупців"),extraButtons);
const shell=el('div','','queue-shell');
const root=el('div','','queue-list');root.id='buyerOrders';
const details=el('dialog','','queue-detail');details.setAttribute('aria-label','Деталі замовлення покупця');details.id='buyerDetails';
shell.append(root,details);section.append(filters,extraFilters,shell);
let accessEpoch=0;const drafts=new Map();
let pendingOrderLink=new URLSearchParams(location.search).get('order');
let busy=false,reloadPending=false,selectedId=new URLSearchParams(location.search).get('order')||null,activeFilter=new URLSearchParams(location.search).get('order')?'all':'work',lastSignature=null,seenBuyerIds=null,ordersCache=[],tasksCache=[],slotsCache=[],linksCache=[],autoCache=[];
const filterList=[['work',"Нові"],['issue',"Увага"],['ready',"Готові"],['sent','Доставка'],['done',"Завершені"],['all',"Усі"]];
function orderState(order){
 const pieces=tasksCache.filter(t=>t.order_id===order.id);
 const link=linksCache.find(x=>x.source_order_id===order.id);
 if(link)return [['delivered','cancelled'].includes(link.status)?'done':'sent',deliveryStates[link.status]||link.status];
 const state=order.demo_status||order.status;if(['delivered','cancelled'].includes(state))return ['done',deliveryStates[state]];
 if(!pieces.length||pieces.some(t=>t.state==='issue'))return ['issue',"Потребує рішення"];
 if(pieces.every(t=>t.state==='confirmed'))return ['ready',"Готове до передавання"];
 return ['work',pieces.filter(t=>t.state==='confirmed').length+'/'+pieces.length+" підтверджено"];
}
function matches(order){const state=orderState(order)[0];return activeFilter==='all'||(activeFilter==='work'?['work','ready','issue'].includes(state):state===activeFilter)}
function renderQueue(){
 const oldCard=details.querySelector('[data-order-id]');
 if(oldCard)drafts.set(oldCard.dataset.orderId,[...(details.querySelectorAll('[data-draft]')||[])].map(input=>[input.dataset.draft,input.value]));

 const visibleOrders=ordersCache.filter(o=>!trash?.isHiddenOrder(o.id));
 const visible=visibleOrders.filter(matches).sort((a,b)=>{
  const rank={issue:0,ready:1,work:2,sent:3};
  return (rank[orderState(a)[0]]??4)-(rank[orderState(b)[0]]??4)||new Date(a.created_at)-new Date(b.created_at);
 });
 if(!visible.some(o=>o.id===selectedId))selectedId=visible[0]?.id||null;
 if(pendingOrderLink&&pendingOrderLink===selectedId){section.dataset.mobileView='detail';pendingOrderLink=null;}
 filters.replaceChildren();extraButtons.replaceChildren();
 for(const [key,label] of filterList){
  const count=visibleOrders.filter(o=>key==='all'||(key==='work'?['work','ready','issue'].includes(orderState(o)[0]):orderState(o)[0]===key)).length;
  const b=el('button',label+' · '+count);b.type='button';b.setAttribute('aria-pressed',String(activeFilter===key));
  b.onclick=()=>{activeFilter=key;selectedId=null;section.dataset.mobileView='list';renderQueue()};(['sent','done','all'].includes(key)?extraButtons:filters).append(b);
 }
 root.replaceChildren();
 window.TEPLOWorkspace?.setCount('buyers',ordersCache.filter(o=>['work','issue','ready'].includes(orderState(o)[0])).length);
 if(!visible.length)root.append(el('p',"Немає замовлень за вибраним фільтром.",'muted'));
 for(const order of visible){
  const state=orderState(order),pieces=tasksCache.filter(t=>t.order_id===order.id);
  root.append(dispatchTile({id:order.id,status:state[1],venues:pieces,address:order.delivery_address,
   meta:'Позицій: '+order.order_items.length+' · '+money(order.total),footer:state[0]==='work'?"Очікує заклад":"Замовлення покупця",
   warning:state[0]==='issue'?"Потрібне рішення":'',selected:order.id===selectedId,create:el,
   onOpen:()=>{selectedId=order.id;section.dataset.mobileView='detail';renderQueue();}
  }));
 }
 details.replaceChildren();
 const current=ordersCache.find(o=>o.id===selectedId);
 if(!current){section.dataset.mobileView='list';syncDispatchDetail(details,section,root);return}
 const back=el('button',"← До списку",'detail-back');back.onclick=()=>closeDispatchDetail(details,section,root);
 details.append(back,card(current,tasksCache,slotsCache,linksCache));
 for(const input of details.querySelectorAll('[data-draft]')){const prior=drafts.get(current.id)?.find(([key])=>key===input.dataset.draft);if(prior&&(input.tagName!=='SELECT'||[...input.options].some(o=>o.value===prior[1])))input.value=prior[1];}
 details.setAttribute('aria-label','Замовлення покупця №'+current.id.slice(0,8).toUpperCase());syncDispatchDetail(details,section,root);
}
function card(o,tasks,slots,links){
 const c=el('article','','job');c.dataset.orderId=o.id;const top=el('div','','row'),pieces=tasks.filter(t=>t.order_id===o.id);
 const linked=links.find(l=>l.source_order_id===o.id);
 const confirmed=pieces.length>0&&pieces.every(t=>t.state==='confirmed');
 top.append(el('strong',"Замовлення №"+o.id.slice(0,8).toUpperCase()),el('span',linked?(deliveryStates[linked.status]||linked.status):confirmed?"Підтверджено":"Очікує на обробку",'pill'));
 const automatic=autoCache.find(x=>x.order_id===o.id);
 if(automatic&&!linked)c.append(el('p',"Автопередавання: "+ukSystemText(automatic.reason),automatic.state==='error'?'warning':'muted'));
 c.append(top,el('p',"Покупець · "+new Date(o.created_at).toLocaleString('uk-UA',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}),'muted'));
 c.append(el('p',"Отримувач: "+o.customer_name+' · '+o.customer_phone,'key-phone'));
 c.append(el('p',"Адрес: "+o.delivery_address,'key-address'));appendCustomerComment(c,o.customer_comment);
 c.append(el('p',"Товари: "+money(o.subtotal)+' · Доставка: '+money(o.delivery_fee)+" · Разом: "+money(o.total),'dispatch-money'));
 if(linked){
  c.append(el('p','Доставка №'+linked.id.slice(0,8).toUpperCase()+' · '+(deliveryStates[linked.status]||linked.status),'muted'));
  const manage=el('button',"Керувати доставкою",'secondary');manage.type='button';
  manage.onclick=()=>window.dispatchEvent(new CustomEvent('teplo:open-delivery',{detail:{id:linked.id}}));c.append(manage);
 }
 if(!pieces.length)c.append(el('p',"Не вказано заклади. Не можна передати кур’єру.",'warning'));
 for(const task of pieces){
  const part=el('div','','route');part.append(el('strong',ukShopName(task.shop_name_snapshot)+' · '+states[task.state]));
  const workPhone=venuePhone(task);part.append(el('p',workPhone?'Робочий номер · '+workPhone:'Телефон закладу —','venue-work-phone muted'));
  part.append(el('p',"Забрати: "+(task.shop_address_snapshot||"Не вказана"),'muted'));
  for(const item of o.order_items.filter(i=>i.shop_id===task.shop_id)){const line=el('p',item.product_name_snapshot+' ×'+item.quantity+' · ','key-item');line.append(el('span',money(item.line_total),'dispatch-money'));part.append(line);}
  if(task.operator_note)part.append(el('p',"Примітка: "+task.operator_note,'muted'));
  if(task.state==='confirmed')part.append(el('p',task.ready_at
   ?"Орієнтир готовності: "+new Date(task.ready_at).toLocaleTimeString('uk-UA',{timeZone:'Europe/Kyiv',hour:'2-digit',minute:'2-digit'})
   :"Час готовності не вказано — задай його нижче.",'muted'));
  if(!linked||(['new','assigned','accepted'].includes(linked.status)&&task.state==='confirmed')){
   const controls=el('div','','actions'),note=document.createElement('input'),msg=el('p','','muted');
   const readySelect=document.createElement('select');
   readySelect.setAttribute('aria-label',"Через скільки хвилин готове замовлення в "+ukShopName(task.shop_name_snapshot));
   const empty=el('option',"Час готовності");empty.value='';empty.disabled=true;empty.selected=true;readySelect.append(empty);
   for(const mins of [0,10,15,20,30,45,60,90,120,180]){
    const option=el('option',mins===0?'Уже готово':'Через '+mins+" хв");
    option.value=String(mins);readySelect.append(option);
   }
   part.append(el('p',"Готовність",'mini-section-heading'),readySelect);
   note.dataset.draft='note:'+task.shop_id;readySelect.dataset.draft='ready:'+task.shop_id;
   note.placeholder="Коментар / причина проблеми";note.maxLength=400;
   const choices=task.state==='pending'?[['confirmed',"Зателефонував — замовлення прийнято"],['issue','Проблема']]
    :task.state==='ordered'?[['confirmed',"Заклад підтвердив"],['issue','Проблема']]
    :task.state==='issue'?[['confirmed',"Зв’язався — замовлення прийнято"]]:[['issue','Проблема']];
   for(const [next,label] of (linked?[]:choices)){
    const b=el('button',label,'secondary');b.type='button';
    b.onclick=async()=>{
     let minutes;try{if(next==='confirmed')minutes=preparationMinutes(readySelect.value)}catch(e){msg.textContent=ukError(e);return}
     b.disabled=true;msg.textContent="Зберігаємо…";
     try{
      const {error}=next==='confirmed'
       ?await db.rpc('teplo_dispatch_phone_confirm',{
        p_order_id:o.id,p_shop_id:task.shop_id,p_ready_minutes:minutes,p_note:note.value.trim()
       })
       :await db.rpc('teplo_dispatch_update_venue',{
        p_order_id:o.id,p_shop_id:task.shop_id,p_action:next,p_note:note.value.trim()
       });
      if(error)throw error;
      msg.textContent="Статус збережено. Оновлюємо картку…";
      await load(true);
     }catch(e){msg.textContent="Помилка збереження: "+(ukError(e)||String(e));b.disabled=false}
    };controls.append(b)
   }
   if(task.state==='confirmed'){
    const edit=el('button',task.ready_at?"Змінити готовність":"Указати готовність",'secondary');
    edit.type='button';edit.onclick=async()=>{
     let minutes;try{minutes=preparationMinutes(readySelect.value)}catch(e){msg.textContent=ukError(e);return}
     edit.disabled=true;msg.textContent="Зберігаємо час готовності…";
     try{
      const {error}=await db.rpc('teplo_dispatch_set_venue_readiness',{
       p_order_id:o.id,p_shop_id:task.shop_id,p_ready_minutes:minutes
      });
      if(error)throw error;
      await load(true);
     }catch(e){msg.textContent="Помилка: "+(ukError(e)||String(e));edit.disabled=false}
    };
    controls.append(edit);
   }
   if(!linked&&task.state!=='confirmed')part.append(note);
   part.append(controls,msg);
  }
  c.append(part);
 }
 if(!linked){
  const select=document.createElement('select');select.setAttribute('aria-label',"Слот замовлення");select.hidden=true;
  const initial=el('option',"Вибери часовий слот");initial.value='';select.append(initial);
  for(const slot of slots.filter(s=>s.is_open&&s.booked<s.capacity)){
   const option=el('option',day(slot.slot_start)+' · '+clock(slot.slot_start)+'–'+clock(slot.slot_end)+' · '+slot.booked+'/'+slot.capacity);
   option.value=slot.id;select.append(option);
  }
  const picker=TEPLOSlotPicker.create(slots,{onChange:id=>{select.value=id}});
  const action=el('button',"Передати кур’єрам");action.type='button';action.disabled=!confirmed||!pieces.every(t=>Boolean(t.ready_at))||select.options.length===1;
  const msg=el('p',confirmed?(pieces.every(t=>Boolean(t.ready_at))?"Усі частини підтверджено. Сервер добирає слот автоматично. За потреби вибери слот вручну.":"Укажи час готовності кожного закладу."):"Спочатку підтвердь кожен заклад.",'muted');
  action.onclick=async()=>{
   if(!select.value){msg.textContent="Вибери слот";return}
   action.disabled=true;msg.textContent="Формуємо доставку…";
   try{
    const {error}=await db.rpc('teplo_dispatch_send_to_couriers',{p_order_id:o.id,p_slot_id:select.value});
    if(error)throw error;
    activeFilter='sent';
    msg.textContent="Передано кур’єрам. Оновлюємо статус…";
    await load(true);
    window.dispatchEvent(new Event('teplo:buyer-handoff'));
   }catch(e){msg.textContent="Помилка: "+(ukError(e)||String(e));action.disabled=false}
  };
  c.append(picker.element,select,action,msg);
 }
 const removal=trash?.control({kind:'order',id:o.id,status:linked?.status||o.demo_status||o.status});if(removal)c.append(removal);
 return c;
}
async function load(force=false){
 if(busy){if(force)reloadPending=true;return}
 const accessVersion=accessEpoch;busy=true;refresh.disabled=true;
 try{
  const {data:session,error:sessionError}=await db.auth.getSession();if(sessionError)throw sessionError;if(!session?.session){closeDispatchDetail(details,section,root);drafts.clear();root.replaceChildren();details.replaceChildren();ordersCache=[];return}
  const {data:auth,error:ae}=await db.auth.getUser();if(ae)throw ae;
  if(!auth?.user){closeDispatchDetail(details,section,root);drafts.clear();root.replaceChildren();details.replaceChildren();ordersCache=[];return}
  const {data:profile,error:pe}=await db.from('profiles').select('role').eq('id',auth.user.id).single();
  if(pe)throw pe;
  if(!['admin','dispatcher'].includes(profile.role)||!auth.user.email_confirmed_at){closeDispatchDetail(details,section,root);drafts.clear();root.replaceChildren();details.replaceChildren();ordersCache=[];return}
  await trash?.load(profile.role);if(accessVersion!==accessEpoch)return;
  section.hidden=Boolean(window.TEPLOWorkspace && window.TEPLOWorkspace.active!=='buyers');
  const [{data:orders,error:oe},{data:tasks,error:te},{data:slots,error:se},{data:links,error:le},{data:auto,error:autoError}]=await Promise.all([
   db.from('orders').select('id,status,demo_status,customer_name,customer_phone,delivery_address,customer_comment,subtotal,delivery_fee,total,created_at,is_test,order_items(shop_id,product_name_snapshot,quantity,line_total)').eq('is_test',true).order('created_at',{ascending:false}).limit(70),
   db.from('teplo_order_venue_tasks').select('order_id,shop_id,shop_name_snapshot,shop_address_snapshot,state,operator_note,ready_at').limit(350),
   db.rpc('teplo_pilot_list_slots'),
   db.from('teplo_pilot_jobs').select('id,source_order_id,status').not('source_order_id','is',null).limit(100),
   db.from('teplo_auto_dispatch_state').select('order_id,state,reason,job_id').order('checked_at',{ascending:false}).limit(100)
  ]);
  if(oe)throw oe;if(te)throw te;if(se)throw se;if(le)throw le;if(autoError)throw autoError;
  if(accessVersion!==accessEpoch)return;
  ordersCache=orders||[];tasksCache=tasks||[];slotsCache=slots||[];linksCache=links||[];autoCache=auto||[];
  const nextIds=new Set(ordersCache.map(o=>o.id));
  if(seenBuyerIds!==null){
   for(const order of ordersCache.filter(o=>!seenBuyerIds.has(o.id)))window.TEPLODispatcherAlert?.buyer({...order,venue_names:tasksCache.filter(t=>t.order_id===order.id).map(t=>ukShopName(t.shop_name_snapshot))});
  }
  seenBuyerIds=nextIds;
  const signature=JSON.stringify({trash:trash?.signature||'',auto:autoCache,o:ordersCache.map(o=>[o.id,o.total,o.customer_comment]),t:tasksCache.map(t=>[t.order_id,t.shop_id,t.state,t.operator_note,t.ready_at]),j:linksCache.map(j=>[j.id,j.status]),s:slotsCache.map(x=>[x.id,x.booked,x.capacity,x.is_open])});
  const editing=details.contains(document.activeElement)&&['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName);
  if((force||signature!==lastSignature)&&(!editing||force)){lastSignature=signature;renderQueue()}
 }catch(e){root.querySelector('.buyer-load-error')?.remove();const p=el('p',"Не вдалося завантажити замовлення: "+(ukError(e)||String(e)),'warning buyer-load-error');root.prepend(p)}
 finally{
  busy=false;refresh.disabled=false;
  if(reloadPending){reloadPending=false;void load(true)}
 }
}
window.TEPLOBuyerOrders={open(id){
 selectedId=id;activeFilter='all';section.dataset.mobileView='detail';renderQueue();

}};
refresh.onclick=()=>void load(true);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void load()});
window.addEventListener('online',()=>void load());
window.addEventListener('teplo:buyer-handoff',()=>void load(true));
window.addEventListener('teplo:buyer-refresh',()=>void load(true));
window.addEventListener('teplo:trash-changed',()=>{closeDispatchDetail(details,section,root);void load(true);});
setInterval(()=>{if(!document.hidden&&navigator.onLine)void load()},8000);
window.addEventListener('teplo:workspace-change',event=>{if(event.detail?.id!=='buyers')closeDispatchDetail(details,section,root);});
window.addEventListener('teplo:dispatch-signed-out',()=>{closeDispatchDetail(details,section,root);drafts.clear();accessEpoch++;root.replaceChildren();details.replaceChildren();ordersCache=[];tasksCache=[];linksCache=[];lastSignature=null;window.TEPLOWorkspace?.setCount('buyers',0)});
db.auth.onAuthStateChange(()=>setTimeout(()=>void load(),0));
void load();

}

