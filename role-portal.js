/* TEPLO role portal: client navigation only; actual access is enforced by Supabase RLS/RPC. */
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
const client=createClient('https://bgtegxdekqsajttkhhrj.supabase.co','sb_publishable_aSOKkJ_F47sGj9e8v8uJ3g_24rlQ8XG');
const page=location.pathname.split('/').pop().toLowerCase();
// Buyer pages are public. Staff roles keep their work permissions while placing
// their own orders; ownership and confirmed-account checks remain on the server.
const permissions={
 'team.html':['admin'],
 'dispatcher.html':['admin','dispatcher'],
 'pilot-dispatch.html':['admin','dispatcher'],
 'shop.html':['admin','venue'],
 'partner.html':['admin','venue'],
 'courier.html':['admin','courier']
};
const destinations={
 admin:'team.html?v=99',
 dispatcher:'pilot-dispatch.html?v=99',
 venue:'partner.html?v=99',
 courier:'pilot-courier.html?v=99',
 customer:'courier-start.html?v=99'
};
function applyRoleNavigation(role){
 const teamLinks=document.querySelector('footer details');
 if(teamLinks&&role!=='admin')teamLinks.hidden=true;
 const legacy=document.querySelector("nav[data-buyer-navigation],nav.teplo-tabs,nav.nav-bottom,nav.buyer-nav,nav[aria-label=\"Робочі розділи\"],nav[aria-label=\"Розділи TEPLO\"]");
 if(!legacy||legacy.hasAttribute('data-buyer-navigation'))return;
 legacy.replaceChildren();
 const pages=role==='admin'?
 [['store','Ресторан','partner.html?v=99'],['clipboard','Диспетчер','pilot-dispatch.html?v=99'],['bike',"Кур’єр · тест",'pilot-courier.html?v=99'],['users','Команда','team.html?v=99']]:
 role==='dispatcher'? [['clipboard','Заявки','pilot-dispatch.html?v=99']]:
 role==='venue'? [['store',"Мої заявки",'partner.html?v=99']]:
 role==='courier'? [['bike',"Мої замовлення",'pilot-courier.html?v=99']]:
 role==='customer'? [['store',"Магазини",'./?v=99'],['history',"Мої замовлення",'order.html?v=99#orders-section']]: [];
 if(!pages.length){legacy.hidden=true;return}
 legacy.hidden=false;
 legacy.style.gridTemplateColumns='repeat('+pages.length+',minmax(0,1fr))';
 if(page==='partner.html'&&role==='venue'){
  const headerLink=document.querySelector('main>header a[href*="dispatcher"]');
  if(headerLink)headerLink.hidden=true;
 }
 for(const [icon,label,href] of pages){
  const a=document.createElement('a');a.href=href;
  const figure=document.createElement('span');figure.setAttribute('data-teplo-icon',icon);figure.setAttribute('aria-hidden','true');
  const text=document.createElement('span');text.textContent=label;
  a.append(figure,text);
  if(location.pathname.endsWith(href.split('?')[0])){a.className='active';a.setAttribute('aria-current','page')}
  legacy.append(a);
 }
 if(window.TEPLOIcons)window.TEPLOIcons.mount(legacy);
 else if(!document.querySelector('script[data-teplo-icons-loader]')){
  const script=document.createElement('script');script.src='./pilot-ui-icons.js?v=99';script.defer=true;
  script.dataset.teploIconsLoader='true';script.onload=()=>window.TEPLOIcons?.mount(legacy);
  document.head.append(script);
 }
}
async function check(){
 try{
  const {data,error}=await client.auth.getUser();if(error)throw error;
  const user=data?.user;if(!user){if(page==='index.html'||page==='order.html'||page==='')applyRoleNavigation('customer');return}
  const {data:profile,error:pe}=await client.from('profiles').select('role').eq('id',user.id).single();
  if(pe)throw pe;
  const role=profile?.role||'customer';
  if(permissions[page]&&!permissions[page].includes(role)){
   location.replace(destinations[role]||'courier-start.html?v=99');return;
  }
  applyRoleNavigation(role);
 }catch(e){
  // When connection drops, don't misidentify the person or redirect.
  const target=document.getElementById('notice')||document.getElementById('message');
  if(target)target.textContent="Не вдалося перевірити роль. Онови сторінку після відновлення мережі.";
 }
}
await check();
