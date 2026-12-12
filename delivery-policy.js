/* Display values mirror server defaults; the database stamps the authoritative deadline. */
export const DELIVERY_ZONES={local:{label:'Теплодар',minutes:20},dachi:{label:"Дачі",minutes:30},nearby:{label:"Найближчі населені пункти",minutes:40}};
export const DELIVERY_AREAS={teplodar:{label:'Теплодар',zone:'local'},dachi:{label:"Дачі",zone:'dachi'},shyroka_balka:{label:"Широка Балка",zone:'nearby'},myrne:{label:"Мирне",zone:'nearby'},prom:{label:'Пром',zone:'nearby'}};
export function detectedZone(address){const text=String(address||'').toLocaleLowerCase();if(/широк(?:ая|а)\s+балка|(?:^|[\s,.])(?:мирне|мирное|мірне|пром|промзона)(?:[\s,.]|$)/u.test(text))return 'nearby';if(/(?:^|[\s,.])дач[иі](?:[\s,.]|$)/u.test(text))return 'dachi';if(text.includes('теплодар'))return 'local';return null;}
export function formatRemaining(milliseconds){
 const seconds=Math.ceil(Math.abs(milliseconds)/1000),minutes=Math.floor(seconds/60);
 if(seconds>=86400)return Math.floor(seconds/86400)+' д '+Math.floor(seconds%86400/3600)+" год";
 if(seconds>=3600)return Math.floor(seconds/3600)+" год "+String(minutes%60).padStart(2,'0')+" хв";
 return String(minutes).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
}
function plannedReady(stamp){return new Date(stamp).toLocaleString('uk-UA',{timeZone:'Europe/Kyiv',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});}
export function timerState(job,now){
 const zone=DELIVERY_ZONES[job.delivery_zone],minutes=Number(job.delivery_minutes||zone?.minutes||0);
 const suffix=zone?' · '+zone.label:'';
 if(job.status==='delivered'||job.status==='cancelled'){
  if(job.status==='cancelled')return {kind:'neutral',title:"Замовлення скасовано",value:''};
  const late=Date.parse(job.delivered_at)-Date.parse(job.delivery_due_at);
  return Number.isFinite(late)?{kind:late>0?'late':'done',title:late>0?"Вручено із затримкою":"Вручено вчасно",value:late>0?formatRemaining(late):''}:{kind:'done',title:"Доставлено",value:''};
 }
 if(job.status==='picked_up'){
  const due=Date.parse(job.delivery_due_at);if(!Number.isFinite(due))return {kind:'unknown',title:"Строк не встановлено. Уточни зону в диспетчера",value:''};
  if(!Number.isFinite(now))return {kind:'neutral',title:"Звіряємо час із сервером…",value:''};
  const left=due-now;return {kind:left<0?'late':left<=300000?'warning':'running',title:(left<0?"Прострочення":"До вручення")+suffix,value:formatRemaining(left),due};
 }
 if(!zone)return {kind:'unknown',title:"Уточни зону доставки до отримання замовлення",value:''};
 const ready=Date.parse(job.ready_at);
 if(job.status==='accepted'&&Number.isFinite(ready)&&Number.isFinite(now))return {kind:now>ready+900000?'warning':'neutral',title:now<ready?"До планової готовності":"Плановий час готовності минув",value:formatRemaining(ready-now),caption:"Планова готовність: "+plannedReady(ready)+'. '+minutes+" хв на доставку почнуться після отримання замовлення"+suffix};
 return {kind:'neutral',title:"Доставка після отримання замовлення"+suffix,value:minutes+" хв",caption:"Таймер доставки запуститься після підтвердження отримання замовлення."+(Number.isFinite(ready)?" Готовність за планом: "+plannedReady(ready):'')};
}
export class ServerClock{
 constructor(monotonic=()=>performance.now()){this.monotonic=monotonic;this.anchor=null;}
 set(stamp,started=this.monotonic(),finished=this.monotonic()){const server=Date.parse(stamp);if(!Number.isFinite(server))throw new Error("Сервер не підтвердив час");this.anchor={server:server+Math.max(0,finished-started)/2,mono:finished};}
 now(){return this.anchor?this.anchor.server+this.monotonic()-this.anchor.mono:NaN;}
}

/* Display estimates; the server snapshots authoritative prices at checkout. */
export const DELIVERY_PRICES={local:{fee:89,reward:65},dachi:{fee:99,reward:75},nearby:{fee:139,reward:115}};
export function deliveryPriceForArea(area){return DELIVERY_PRICES[DELIVERY_AREAS[area]?.zone]||null;}
