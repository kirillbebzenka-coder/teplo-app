import {brandProfiles} from './brand-profiles.js?v=99';
/* Guest browsing uses public catalog reads only; checkout retains existing authentication. */
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {venueFromShop,visibleVenues,savedCartUnits,quantityLabel} from './buyer-storefront-model.js?v=99';
import './buyer-storefront.js?v=99';
import {publishedShop} from './partner-menu-data.js?v=99';
const db=createClient('https://bgtegxdekqsajttkhhrj.supabase.co','sb_publishable_aSOKkJ_F47sGj9e8v8uJ3g_24rlQ8XG');
const $=id=>document.getElementById(id),el=(tag,text='',className='')=>{const n=document.createElement(tag);n.textContent=text;if(className)n.className=className;return n};
let venues=[],kind='all',loading=false;
const venuePhotos={
 pizza:'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=640&q=80',
 drink:'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=640&q=80'
};
function card(venue){
 const a=el('a','','venue-tile');a.href=venue.href;if(venue.brand)a.className+=' venue-'+venue.brand;a.dataset.venueId=venue.id;a.setAttribute('aria-label',venue.name+' · '+venue.mode);
 const art=el('div','','venue-art '+venue.art);const icon=el('span');icon.dataset.teploIcon=venue.art==='pizza'?'pizza':venue.art==='drink'?'cup':'bag';const monogram=el('span',venue.preview?'F':venue.name.replace(/^TEPLO\s*/i,'').slice(0,1),'venue-monogram');if(!venue.brand)art.append(icon,monogram);
 if(venue.photo||venuePhotos[venue.art]){const photo=el('img','','venue-photo');photo.src=venue.photo||venuePhotos[venue.art];photo.alt=venue.informational?"Графіка бренду "+venue.name:venue.brand==='elkin'?"Бургер, французький хот-дог і шаурма — ілюстрація меню ЁLKIN Coffee":"Ілюстративне фото категорії, не товар закладу";photo.loading='lazy';photo.decoding='async';photo.onerror=()=>{photo.hidden=true};art.append(photo);}
 if(venue.brand==='elkin'){const brand=el('div','','venue-brand');const logo=el('img','','venue-emblem');logo.src=venue.logo;logo.alt='';logo.decoding='async';logo.setAttribute('aria-hidden','true');const wordmark=el('div','','venue-wordmark');wordmark.append(el('strong','ЁLKIN'),el('span','Coffee'));brand.append(logo,wordmark);art.append(brand);}
 if(venue.brand==='bakery'){const brand=el('div','','venue-brand bakery-brand');const logo=el('img','','venue-emblem');logo.src=venue.logo;logo.alt='';logo.setAttribute('aria-hidden','true');const wordmark=el('div','','bakery-wordmark');wordmark.append(el('strong',"Випічка"),el('span',"біля Єви"));brand.append(logo,wordmark);art.append(brand);}
 if(venue.brand==='petstore'){const mascot=el('img','','petstore-mascot');mascot.src=venue.logo;mascot.alt='';mascot.setAttribute('aria-hidden','true');mascot.decoding='async';const title=el('div','','petstore-wordmark');title.append(el('strong',"Для\nтваринок"),el('span',"Для улюблених хвостиків"));art.append(mascot,title);}
 if(venue.brand==='water'){const promo=el('div','','water-promo');promo.append(el('strong',"Питна\nвода"),el('span',"У вашу тару"));art.append(promo);}
 if(venue.brand==='vegetable'){const promo=el('div','','vegetable-promo');promo.append(el('strong',"Овочі\nз базару"),el('span',"Найкращі ціни"));art.append(promo);}
 art.append(el('span',venue.mode,'venue-label'));
 const copy=el('div','','venue-copy');copy.append(el('h3',venue.name),el('p',venue.subtitle,'venue-subtitle'),el('span',venue.informational?"Відкрити сторінку":venue.preview?"Переглянути прев’ю":"Відкрити меню",'venue-mode'));a.append(art,copy);return a;
}
function render(){const visible=visibleVenues(venues,{kind,search:$('search').value});$('restaurants').replaceChildren(...visible.map(card));$('count').textContent=visible.length+" з "+venues.length;$('noResults').hidden=visible.length>0;window.TEPLOIcons?.mount($('restaurants'));}
function showCart(){let units=0;try{units=savedCartUnits(sessionStorage.getItem('teplo:buyer-cart'))}catch{}$('homeCartCount').textContent=units?String(units):'';$('homeCartCount').hidden=!units;$('homeCart').setAttribute('aria-label',units?"Кошик · "+quantityLabel(units):"Кошик");}
async function load(){
 if(loading)return;loading=true;$('catalogRetry').hidden=true;$('catalogStatus').textContent="Завантажуємо заклади…";
 try{
  const [{data:shops,error:se},{data:products,error:pe}]=await Promise.all([db.from('shops').select('id,name,description,is_active').eq('is_active',true).order('name'),db.from('products').select('id,shop_id,name,is_available').eq('is_available',true)]);if(se||pe)throw se||pe;
  venues=[...(shops||[]).filter(publishedShop).map(s=>venueFromShop(s,products||[])),...brandProfiles];
  $('catalogStatus').textContent='';render();
 }catch{$('catalogStatus').textContent="Не вдалося оновити заклади. Перевір інтернет і спробуй ще раз.";$('catalogRetry').hidden=false;render();}
 finally{loading=false;}
}
$('search').addEventListener('input',render);for(const button of document.querySelectorAll('[data-kind]'))button.onclick=()=>{kind=button.dataset.kind;for(const b of document.querySelectorAll('[data-kind]'))b.setAttribute('aria-pressed',String(b===button));render();};
$('catalogRetry').onclick=()=>void load();window.addEventListener('online',()=>void load());window.addEventListener('pageshow',showCart);document.addEventListener('visibilitychange',()=>{if(!document.hidden)showCart()});showCart();render();void load();
