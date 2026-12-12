import {ukError} from './uk-system-text.js?v=99';
/* TEPLO opt-in Web Push. Never asks for permission automatically. */
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
const db=createClient('https://bgtegxdekqsajttkhhrj.supabase.co','sb_publishable_aSOKkJ_F47sGj9e8v8uJ3g_24rlQ8XG');
const endpoint='https://bgtegxdekqsajttkhhrj.supabase.co/functions/v1/teplo-push';
const root=document.createElement('section');
root.id='pushSettings';
root.className='push-settings';
root.innerHTML="<div class=\"row\"><strong>Сповіщення на телефон</strong><span class=\"pill\" id=\"pushStatus\">Не підключено</span></div><p class=\"muted\">Нові замовлення та призначення, навіть коли TEPLO закритий. Дозвіл надається один раз для цього телефона.</p><div class=\"push-actions\"><button id=\"pushEnable\" type=\"button\">Підключити телефон</button><button id=\"pushTest\" type=\"button\" class=\"secondary\" hidden>Перевірити</button><button id=\"pushResync\" type=\"button\" class=\"secondary\" hidden>Перепідключити</button><button id=\"pushDisable\" type=\"button\" class=\"secondary\" hidden>Відключити</button></div><p id=\"pushFeedback\" class=\"muted\" role=\"status\"></p>";
const css=document.createElement('style');
css.textContent='#pushSettings{margin:12px 0;background:#101118;border:1px solid #403447;border-radius:16px;padding:14px}#pushSettings strong{font-size:16px}#pushSettings .push-actions{display:flex;gap:8px;flex-wrap:wrap}#pushSettings .push-actions button{flex:1 1 125px;min-height:48px}#pushSettings .muted{margin:9px 0;font-size:13px}';
document.head.append(css);
const settingsTarget=document.querySelector('[data-teplo-push-settings]');
if(settingsTarget)settingsTarget.append(root);
else if(document.getElementById('message')?.parentElement)document.getElementById('message').parentElement.after(root);
else document.querySelector('main')?.insertAdjacentElement('afterbegin',root);
const $=id=>document.getElementById(id);
let pending=false,worker=null;
function available(){return Boolean(root.isConnected&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window&&isSecureContext)}
function state(text,connected=false){$('pushStatus').textContent=text;$('pushEnable').hidden=connected;$('pushTest').hidden=!connected;$('pushResync').hidden=!connected;$('pushDisable').hidden=!connected}
function info(text){$('pushFeedback').textContent=text}
async function auth(){
 const {data:{user},error:userError}=await db.auth.getUser();
 if(userError||!user)throw new Error("Спочатку увійди в робочий акаунт TEPLO");
 const {data:{session},error}=await db.auth.getSession();
 if(error||!session?.access_token)throw new Error("Сесію закінчено, увійди ще раз");
 return session.access_token;
}
async function invoke(path,token,body){
 const response=await fetch(endpoint+path,{method:body?'POST':'GET',
  headers:{'Authorization':'Bearer '+token,'Content-Type':'application/json'},
  ...(body?{body:JSON.stringify(body)}:{})});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(data.error||"Сервер сповіщень недоступний");
 return data;
}
async function registration(){
 if(!worker)worker=await navigator.serviceWorker.register('./teplo-sw.js?v=99',{scope:'./',updateViaCache:'none'});
 return worker;
}
async function status(){
 if(!available()){state("Не підтримується");info("Відкрий сайт у Chrome на Android або встанови вебзастосунок на екран iPhone.");$('pushEnable').disabled=true;return}
 if(Notification.permission==='denied'){state("Заборонено");info("Дозволь сповіщення для цього сайту в налаштуваннях браузера.");$('pushEnable').disabled=true;return}
 try{
  const reg=await registration();
  const subscription=await reg.pushManager.getSubscription();
  if(subscription){
   try{
    await auth();
    const {error}=await db.rpc('teplo_push_save_subscription',{p_subscription:subscription.toJSON()});
    if(error)throw error;
    state("Потрібна перевірка",true);info("Телефон зареєстровано в TEPLO. Перевір тестовим сповіщенням, потім створи заявку з ресторану.");
   }catch(e){
    state("Потрібен вхід");info("Не вдалося прив’язати підписку: "+(ukError(e)||String(e)));
   }
  }
  else {state("Не підключено");info("Натисни «Підключити телефон», потім дозволь сповіщення Chrome. Без підписки сервер не може доставити сповіщення.");}
 }catch(e){state("Помилка");info(ukError(e)||String(e))}
}
$('pushEnable').onclick=async()=>{
 if(pending)return;pending=true;$('pushEnable').disabled=true;info("Підключаємо сповіщення…");
 try{
  if(!available())throw new Error("Браузер не підтримує фонові сповіщення");
  // MUST occur in a user-initiated click.
  const permission=await Notification.requestPermission();
  if(permission!=='granted')throw new Error("Сповіщення не дозволені в браузері");
  const token=await auth();
  const {publicKey}=await invoke('/config',token);
  const b64=publicKey.replace(/-/g,'+').replace(/_/g,'/');
  const binary=atob(b64+'='.repeat((4-b64.length%4)%4));
  const key=Uint8Array.from(binary,c=>c.charCodeAt(0));
  const reg=await registration();
  await navigator.serviceWorker.ready;
  const sub=(await reg.pushManager.getSubscription())||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
  const {error}=await db.rpc('teplo_push_save_subscription',{p_subscription:sub.toJSON()});
  if(error)throw error;
  state("Потрібна перевірка",true);info("Телефон підключено. Натисни «Перевірити», потім надішли тестове замовлення магазину.");
 }catch(e){info("Не вдалося ввімкнути: "+(ukError(e)||String(e)))}
 finally{pending=false;$('pushEnable').disabled=false}
};
$('pushTest').onclick=async()=>{
 if(pending)return;pending=true;$('pushTest').disabled=true;
 try{const token=await auth();const result=await invoke('/test',token,{});info(result.sent?"Сервер передав тестове сповіщення в службу сповіщень телефона. Якщо воно не відображається, перевір дозволи Chrome та сповіщення Android.":(result.failures?.['410']||result.failures?.['404']?"Підписка застаріла. Натисни «Перепідключити», потім «Перевірити».":"Сповіщення не надіслано: немає чинних пристроїв або служба недоступна. Натисни «Перепідключити»."))}
 catch(e){info("Помилка тесту: "+(ukError(e)||String(e)))}
 finally{pending=false;$('pushTest').disabled=false}
};
$('pushResync').onclick=async()=>{
 if(pending)return;pending=true;$('pushResync').disabled=true;info("Оновлюємо підписку…");
 try{
  if(Notification.permission!=='granted')throw new Error("Увімкни сповіщення в налаштуваннях Chrome");
  const token=await auth(),{publicKey}=await invoke('/config',token);
  const reg=await registration();
  const existing=await reg.pushManager.getSubscription();
  if(existing){
   const {error}=await db.rpc('teplo_push_remove_subscription',{p_endpoint:existing.endpoint});
   if(error)throw error;
   await existing.unsubscribe();
  }
  const b64=publicKey.replace(/-/g,'+').replace(/_/g,'/');
  const key=Uint8Array.from(atob(b64+'='.repeat((4-b64.length%4)%4)),c=>c.charCodeAt(0));
  const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
  const {error}=await db.rpc('teplo_push_save_subscription',{p_subscription:sub.toJSON()});
  if(error)throw error;
  state("Потрібна перевірка",true);info("Підписку оновлено. Натисни «Перевірити».");
 }catch(e){info("Не вдалося перепідключити: "+(ukError(e)||String(e)))}
 finally{pending=false;$('pushResync').disabled=false}
};
$('pushDisable').onclick=async()=>{
 if(pending)return;pending=true;$('pushDisable').disabled=true;
 try{
  const reg=await registration(),sub=await reg.pushManager.getSubscription();
  if(sub){
   const {error}=await db.rpc('teplo_push_remove_subscription',{p_endpoint:sub.endpoint});
   if(error)throw error;
   await sub.unsubscribe();
  }
  state("Вимкнено");info("Підписку цього телефона відключено.");
 }catch(e){info("Не вдалося відключити: "+(ukError(e)||String(e)))}
 finally{pending=false;$('pushDisable').disabled=false}
};
void status();
db.auth.onAuthStateChange(()=>{if(document.visibilityState==='visible')queueMicrotask(()=>void status())});
