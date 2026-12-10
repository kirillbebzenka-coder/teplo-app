import {vegetableMenu} from './vegetable-menu-data.js?v=92';
import {setThemedProductImage} from './product-theme-images.js?v=92';
export function renderVegetableMenu(root){
 const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
 root.append(el('p','Изображения иллюстративные. Цены и наличие уточняются. Заказ пока недоступен.','vegetable-note'));
 const grid=el('div','','vegetable-products');
 for(const item of vegetableMenu){
  const card=el('div','','product vegetable-product');card.dataset.search=[item.name,item.category].join(' ');
  const photo=el('img','','vegetable-photo');setThemedProductImage(photo,item.image,item.lightImage);photo.alt=item.name;photo.width=640;photo.height=640;photo.loading='lazy';photo.decoding='async';
  const button=el('button','Скоро в продаже','secondary');button.type='button';button.disabled=true;
  card.append(photo,el('strong',item.name),el('small',item.category),button);grid.append(card);
 }
 root.append(grid);
}
