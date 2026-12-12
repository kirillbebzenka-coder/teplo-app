import {vegetableMenu} from './vegetable-menu-data.js?v=99';
import {setThemedProductImage} from './product-theme-images.js?v=99';
export function renderVegetableMenu(root,items=vegetableMenu){
 const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
 root.append(el('p',"Зображення ілюстративні. Ціни та наявність уточнюються. Замовлення поки недоступне.",'vegetable-note'));
 const grid=el('div','','vegetable-products');
 for(const item of items){
  const card=el('div','','product vegetable-product');card.dataset.search=[item.name,item.category].join(' ');
  const photo=el('img','','vegetable-photo');setThemedProductImage(photo,item.image,item.lightImage);photo.alt=item.name;photo.width=640;photo.height=640;photo.loading='lazy';photo.decoding='async';
  const button=el('button',"Незабаром у продажу",'secondary');button.type='button';button.disabled=true;
  card.append(photo,el('strong',item.name),el('small',item.category));
  if(item.ingredients){const details=el('details','','partner-composition');details.append(el('summary',"Склад"),el('p',item.ingredients.join(', ')));card.append(details);}
  if(item.note)card.append(el('small',item.note));
  card.append(button);grid.append(card);
 }
 root.append(grid);
}
