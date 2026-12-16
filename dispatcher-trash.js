const terminal=status=>['delivered','cancelled'].includes(status);
const ref=id=>String(id||'').slice(0,8).toUpperCase();
export function createDispatcherTrash({db,preview=false,onChange=async()=>{}}){
 let entries=[],role=null,loading=null,mutation=false,settings=null,generation=0;
 const node=(tag,text='',cls='')=>{const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el;};
 const canManage=()=>role==='admin';
 const amount=value=>Number(value||0).toLocaleString('uk-UA',{maximumFractionDigits:2})+' ₴';
 function notice(text){window.TEPLOTouch?.notify?.(text);}
 function dialog(title){
  const d=node('dialog','','dispatch-trash-dialog'),head=node('div','','row'),h=node('h2',title),close=node('button','Закрити','secondary');close.type='button';close.onclick=()=>{d.close();d.remove();};head.append(h,close);d.append(head);document.body.append(d);return d;
 }
 function refreshSettings(){
  if(!settings)return;settings.replaceChildren();
  const open=node('button','Кошик · '+entries.length,'secondary full');open.type='button';open.onclick=()=>void showTrash();settings.append(open,node('p','Видалені замовлення можна відновити.','muted'));
 }
 async function load(nextRole=role){
  if(role!==nextRole)generation++;role=nextRole;
  if(preview){entries=[];refreshSettings();return;}
  if(!['admin','dispatcher'].includes(role)){entries=[];refreshSettings();return;}
  if(loading)return loading;
  const version=generation;loading=(async()=>{const {data,error}=await db.rpc('teplo_dispatch_trash');if(error)throw error;if(version!==generation)return;entries=Array.isArray(data)?data:[];refreshSettings();})();
  try{await loading;}finally{loading=null;}
 }
 async function change(kind,id,deleted,confirmation){
  if(preview)throw Error('Перегляд без змін.');
  if(!canManage())throw Error('Потрібен адміністратор.');
  if(mutation)throw Error('Зачекай завершення попередньої дії.');
  mutation=true;
  try{
   const {error}=await db.rpc('teplo_dispatch_set_trash',{p_kind:kind,p_id:id,p_deleted:deleted,p_confirmation:confirmation||null});
   if(error)throw error;
   await load();await onChange();notice(deleted?'Замовлення в кошику. Його можна відновити.':'Замовлення повернуто до списку.');
  }finally{mutation=false;}
 }
 function confirmDelete(kind,id){
  const d=dialog('Видалити №'+ref(id)+'?');
  d.append(node('p','Замовлення потрапить у кошик диспетчерської. Історія та суми збережуться. Його можна буде відновити.','muted'));
  const form=node('form'),label=node('label','Для підтвердження введи '+ref(id)),input=node('input'),submit=node('button',preview?'Перегляд без змін':'Видалити в кошик','danger-action secondary full'),error=node('p','','dispatch-feedback');
  input.type='text';input.name='order_confirmation';input.autocomplete='off';input.maxLength=8;input.required=true;input.setAttribute('aria-label','Номер замовлення для видалення');submit.type='submit';submit.disabled=true;error.setAttribute('role','alert');
  input.addEventListener('input',()=>{submit.disabled=preview||input.value.trim().toUpperCase()!==ref(id)||mutation;});
  form.append(label,input,submit,error);d.append(form);
  form.addEventListener('submit',async event=>{
   event.preventDefault();if(preview||submit.disabled||input.value.trim().toUpperCase()!==ref(id))return;
   submit.disabled=true;input.disabled=true;error.textContent='Видаляємо…';
   try{await change(kind,id,true,input.value.trim());d.close();d.remove();}
   catch(e){error.textContent=e?.message||'Не вдалося видалити. Спробуй ще раз.';input.disabled=false;submit.disabled=preview||input.value.trim().toUpperCase()!==ref(id);}
  });
  d.showModal();
 }
 async function showTrash(){
  const d=dialog('Кошик');d.append(node('p','Відновлення повертає картку до списку. Завершені доставки не запускаються знову.','muted'));
  const list=node('div','','trash-list');d.append(list);
  const render=()=>{
   list.replaceChildren();if(!entries.length)list.append(node('p','Кошик порожній.','muted'));
   for(const item of entries){
    const card=node('article','','trash-row');card.append(node('strong','№'+ref(item.id)+' · '+(item.venue||'Замовлення')),node('p',item.address,'key-address'),node('p',amount(item.amount),'dispatch-money'));
    if(canManage()){
     const restore=node('button','Відновити','secondary');restore.type='button';restore.disabled=preview;
     restore.onclick=async()=>{restore.disabled=true;try{await change(item.kind,item.id,false);render();}catch(e){card.append(node('p',e?.message||'Не вдалося відновити.','dispatch-feedback'));restore.disabled=false;}};card.append(restore);
    }
    list.append(card);
   }
  };
  render();d.showModal();
  try{await load();render();}catch(e){list.prepend(node('p','Не вдалося оновити кошик.','dispatch-feedback'));}
 }
 return {
  load,change,showTrash,
  get signature(){return entries.map(x=>x.kind+':'+x.id).sort().join('|');},
  get canManage(){return canManage();},
  isHiddenOrder(id){return entries.some(x=>x.kind==='order'&&x.id===id);},
  isHiddenJob(job){return entries.some(x=>(x.kind==='job'&&x.id===job.id)||(x.kind==='order'&&x.id===job.source_order_id));},
  attachSettings(root){settings=root;refreshSettings();},
  control({kind,id,status}){
   if(!canManage())return null;
   const wrap=node('details','','dispatch-disclosure delete-order-control'),summary=node('summary','Видалення');wrap.append(summary);
   const button=node('button','Видалити замовлення','secondary full danger-action');button.type='button';button.disabled=!terminal(status);button.onclick=()=>confirmDelete(kind,id);wrap.append(button);
   wrap.append(node('p',terminal(status)?'Потрібне підтвердження номера. Замовлення можна буде відновити.':'Доступно після завершення або скасування замовлення.','muted'));return wrap;
  },
  clear(){generation++;entries=[];role=null;refreshSettings();for(const d of document.querySelectorAll?.('.dispatch-trash-dialog')||[]){d.close();d.remove();}}
 };
}
