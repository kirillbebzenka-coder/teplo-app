import {ukShopName} from './uk-system-text.js?v=99';
import {phoneLink} from './courier-model.js?v=99';
export function venuePhone(venue){
 const value=String(venue?.work_phone_snapshot||venue?.work_phone||'').trim();
 return phoneLink(value)?value:'';
}
export function dispatchTile({id,status,venues=[],address='',meta='',footer='',warning='',selected=false,onOpen,create}){
 const tile=create('button','','queue-entry');tile.type='button';tile.setAttribute('aria-current',String(selected));tile.setAttribute('aria-haspopup','dialog');
 tile.setAttribute('aria-label','Відкрити замовлення №'+id.slice(0,8).toUpperCase());
 if(warning)tile.classList.add('needs-attention');
 const top=create('span','','queue-top');top.append(create('strong','№'+id.slice(0,8).toUpperCase()),create('span',status,'queue-state'));tile.append(top);
 const points=venues.length?venues:[{shop_name_snapshot:'Заклад не вказано'}];
 for(const venue of points.slice(0,2)){
  const group=create('span','','queue-venue-group'),name=create('strong',ukShopName(venue.shop_name_snapshot)||'Заклад','queue-venue-name');name.title=name.textContent;
  const phone=venuePhone(venue),contact=create('span',phone||'Телефон закладу —','queue-venue-phone');
  if(!phone)contact.classList.add('missing');contact.setAttribute('aria-label',phone?'Робочий номер закладу '+phone:'Робочий номер закладу не вказано');group.append(name,contact);tile.append(group);
 }
 if(points.length>2)tile.append(create('span','Ще '+(points.length-2)+' точки отримання','queue-meta'));
 if(address){const line=create('span',address,'queue-address');line.title=address;tile.append(line);}
 if(meta)tile.append(create('span',meta,'queue-meta dispatch-money'));
 const bottom=create('span','','queue-bottom');bottom.append(create('span',warning||footer,warning?'queue-warning':'queue-rider'),create('span','Деталі','queue-open-label'));tile.append(bottom);
 tile.onclick=onOpen;return tile;
}
const boundDialogs=new WeakSet();
export function closeDispatchDetail(dialog,section,list){
 section.dataset.mobileView='list';
 if(dialog.open&&typeof dialog.close==='function')dialog.close();
 else dialog.removeAttribute?.('open');
 list.querySelector('[aria-current="true"]')?.focus();
}
export function syncDispatchDetail(dialog,section,list){
 if(!boundDialogs.has(dialog)){
  boundDialogs.add(dialog);
  dialog.addEventListener('close',()=>{section.dataset.mobileView='list';list.querySelector('[aria-current="true"]')?.focus();});
  dialog.addEventListener('click',event=>{if(event.target===dialog){const box=dialog.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)closeDispatchDetail(dialog,section,list);}});
 }
 if(section.dataset.mobileView!=='detail'){if(dialog.open&&typeof dialog.close==='function')dialog.close();else dialog.removeAttribute?.('open');return;}
 if(typeof dialog.showModal==='function'){if(!dialog.open)dialog.showModal();}
 else dialog.setAttribute('open','');
}
