import * as webpush from "jsr:@negrel/webpush@0.5.0";
import { createClient } from "npm:@supabase/supabase-js@2";

const projectUrl=Deno.env.get("SUPABASE_URL")!;
const serverKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin=createClient(projectUrl,serverKey,{auth:{persistSession:false,autoRefreshToken:false}});
const origin="https://kirillbebzenka-coder.github.io";
const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"GET,POST,OPTIONS","Vary":"Origin"};
function answer(data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json"}})}
async function config(){
 const {data,error}=await admin.rpc("teplo_push_internal_config");
 if(error)throw error;
 return data as {webhookKey:string|null,vapid:string|null};
}
async function vapid(){
 let cfg=await config();
 if(!cfg.vapid){
  const keys=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign","verify"]);
  const pair={publicKey:await crypto.subtle.exportKey("jwk",keys.publicKey),privateKey:await crypto.subtle.exportKey("jwk",keys.privateKey)};
  const {error}=await admin.rpc("teplo_push_internal_store_vapid",{p_value:pair});
  if(error)throw error;
  cfg=await config();
 }
 if(!cfg.vapid)throw new Error("No VAPID keypair");
 const keys=await webpush.importVapidKeys(JSON.parse(cfg.vapid));
 return {keys,publicKey:await webpush.exportApplicationServerKey(keys),webhookKey:cfg.webhookKey};
}
async function signedInStaff(req:Request){
 const auth=req.headers.get("Authorization")||"";
 const token=auth.startsWith("Bearer ")?auth.slice(7):"";
 if(!token)return null;
 const {data:{user},error}=await admin.auth.getUser(token);
 if(error||!user||!user.email_confirmed_at)return null;
 const {data:profile}=await admin.from("profiles").select("role").eq("id",user.id).single();
 if(!["admin","dispatcher","courier"].includes(profile?.role))return null;
 return {id:user.id,role:profile.role};
}
async function sendTo(ids:string[],payload:{title:string,body:string,url:string,tag:string}){
 if(!ids.length)return {sent:0,attempted:0};
 const unique=[...new Set(ids)];
 const {data:subs,error}=await admin.from("teplo_push_subscriptions").select("endpoint,user_id,payload").in("user_id",unique).limit(300);
 if(error)throw error;
 if(!subs?.length)return {sent:0,attempted:0};
 const {keys}=await vapid();
 const server=await webpush.ApplicationServer.new({
  contactInformation:"https://kirillbebzenka-coder.github.io/teplo-app/",
  vapidKeys:keys
 });
 let sent=0;const failures:Record<string,number>={};
 await Promise.all(subs.map(async(sub)=>{
  try{
   // Avoid outbound requests to arbitrary user-supplied hostnames.
   const host=new URL(sub.endpoint).hostname;
   if(!(host==="fcm.googleapis.com"||host==="updates.push.services.mozilla.com"||host.endsWith(".push.apple.com")||host.endsWith(".notify.windows.com")))return;
   const subscriber=server.subscribe(sub.payload);
   await subscriber.pushTextMessage(JSON.stringify(payload),{ttl:3600,urgency:webpush.Urgency.High});
   sent++;
  }catch(e){
   const status=Number((e as {response?:Response})?.response?.status||(e as {status?:number})?.status||(e as {statusCode?:number})?.statusCode||0);
   const code=String(status||'transport');failures[code]=(failures[code]||0)+1;
   if(status===404||status===410)await admin.from("teplo_push_subscriptions").delete().eq("endpoint",sub.endpoint);
   console.warn("Push delivery failed",status||"unavailable");
  }
 }));
 return {sent,attempted:subs.length,failures};
}
async function handleEvent(evt:{type?:string,id?:string}){
 if(typeof evt.id!=="string"||!/^[a-f0-9-]{36}$/i.test(evt.id))return answer({error:"Неправильний номер доставки"},400);
 const type=evt.type;
 if(type==="bootstrap"){
  const {publicKey}=await vapid();
  return answer({configured:true,vapidPublicKeyLength:publicKey.length});
 }
 let recipients:string[]=[];
 let payload={title:"TEPLO · Нове замовлення",body:"Відкрий робочий кабінет",url:"/teplo-app/pilot-dispatch.html?v=99",tag:"teplo-order-"+evt.id};
 if(type==="operator_test"){
  const {data:staff}=await admin.from("profiles").select("id").eq("role","admin");
  return answer(await sendTo((staff||[]).map(p=>p.id),{title:"TEPLO · Технічна перевірка",body:"Перевірка сповіщень перед тестуванням застосунку.",url:"/teplo-app/test.html",tag:"teplo-readiness-check"}));
 }
 if(type==="delivery_delay"){
  const reasons:Record<string,string>={no_courier:"Немає вільних кур’єрів на зміні",unclaimed:"Замовлення не приймають понад 5 хвилин",unconfirmed:"Призначення не підтверджено",pickup:"Потрібно перевірити отримання замовлення",delivery:"Потрібно перевірити завершення доставки",slot:"Часовий слот закінчився",closed_slot:"Слот закрито для прийняття"};
  const reason=(evt as {reason?:string}).reason||"";
  if(!reasons[reason])return answer({error:"Неправильна причина затримки"},400);
  const {data:job}=await admin.from("teplo_pilot_jobs").select("id,is_test,status").eq("id",evt.id).single();
  if(!job?.is_test||!["new","assigned","accepted","picked_up"].includes(job.status))return answer({ignored:true,sent:0,attempted:0});
  const expected:Record<string,string>={no_courier:"new",unclaimed:"new",closed_slot:"new",unconfirmed:"assigned",pickup:"accepted",delivery:"picked_up"};
  if(expected[reason]&&job.status!==expected[reason])return answer({ignored:true,sent:0,attempted:0});
  const {data:staff,error}=await admin.from("profiles").select("id").in("role",["admin","dispatcher"]);
  if(error)throw error;
  return answer(await sendTo((staff||[]).map(p=>p.id),{
   title:"TEPLO · Потребує уваги",body:reasons[reason]+" · №"+evt.id.slice(0,8).toUpperCase(),
   url:"/teplo-app/pilot-dispatch.html?v=99&tab=calls&job="+evt.id,tag:"teplo-delay-"+evt.id+"-"+job.status
  }));
 }
 if(type==="buyer_order"){
  const {data:order}=await admin.from("orders").select("id,is_test").eq("id",evt.id).single();
  if(!order?.is_test)return answer({ignored:true});
  const {data:people}=await admin.from("profiles").select("id").in("role",["admin","dispatcher"]);
  recipients=(people||[]).map(p=>p.id);
  payload={...payload,title:"TEPLO · Замовлення покупця",body:"Надійшло нове замовлення. Потрібна обробка.",url:"/teplo-app/pilot-dispatch.html?v=99&tab=buyers&order="+evt.id};
 }else if(["courier_call","courier_pool","courier_assigned"].includes(type||"")){
  const {data:job}=await admin.from("teplo_pilot_jobs").select("id,is_test,status,courier_id,slot_id,source_order_id").eq("id",evt.id).single();
  if(!job?.is_test)return answer({ignored:true});
  if(type==="courier_assigned"){
   if(!job.courier_id)return answer({ignored:true});
   recipients=[job.courier_id];
   payload={...payload,title:"TEPLO · Тобі призначено замовлення",body:"Нова доставка у твоєму кабінеті.",url:"/teplo-app/pilot-courier.html?v=99"};
  }else{
   const {data:shifts}=await admin.from("courier_shifts").select("courier_id").is("ended_at",null);
   const onShift=(shifts||[]).map(x=>x.courier_id);
   if(type==="courier_call"){
    const {data:staff}=await admin.from("profiles").select("id").in("role",["admin","dispatcher"]);
    const dispatcherResult=await sendTo((staff||[]).map(p=>p.id),{
     ...payload,title:"TEPLO · Виклик кур’єра",body:"Заклад створив заявку. Потрібен диспетчер.",
     url:"/teplo-app/pilot-dispatch.html?v=99&tab=calls&job="+evt.id
    });
    const courierResult=await sendTo(onShift,{
     ...payload,title:"TEPLO · Вільне замовлення",body:"Доступна доставка із закладу.",
     url:"/teplo-app/pilot-courier.html?v=99"
    });
    return answer({sent:dispatcherResult.sent+courierResult.sent,attempted:dispatcherResult.attempted+courierResult.attempted});
   }
   recipients=onShift;
   payload={...payload,title:"TEPLO · Вільна доставка",body:"Доступне замовлення в загальній черзі.",
    url:"/teplo-app/pilot-courier.html?v=99"};
  }
 }else return answer({ignored:true});
 return answer(await sendTo(recipients,payload));
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{headers:cors,status:204});
 try{
  if(req.headers.get("Origin")&&req.headers.get("Origin")!==origin)return answer({error:"Джерело запиту не дозволено"},403);
  const u=new URL(req.url);
  if(u.pathname.endsWith("/event")&&req.method==="POST"){
   const key=req.headers.get("x-teplo-webhook")||"";
   const cfg=await config();
   if(!cfg.webhookKey||!key||key.length!==cfg.webhookKey.length||key!==cfg.webhookKey)return answer({error:"Немає доступу"},401);
   return await handleEvent(await req.json());
  }
  const staff=await signedInStaff(req);
  if(!staff)return answer({error:"Потрібен вхід працівника"},401);
  if(u.pathname.endsWith("/config")&&req.method==="GET"){
   const keys=await vapid();
   return answer({publicKey:keys.publicKey});
  }
  if(u.pathname.endsWith("/test")&&req.method==="POST"){
   return answer(await sendTo([staff.id],{title:"TEPLO · Сповіщення працюють",body:"Тестове сповіщення на твоєму пристрої.",url:"/teplo-app/pilot-dispatch.html?v=99",tag:"teplo-push-test"}));
  }
  return answer({error:"Невідома адреса запиту"},404);
 }catch(e){console.error("TEPLO push function error",String(e));return answer({error:"Сервіс сповіщень тимчасово недоступний"},500)}
});
