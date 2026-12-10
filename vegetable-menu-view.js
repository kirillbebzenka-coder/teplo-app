import {vegetableMenu} from './vegetable-menu-data.js?v=89';
export function renderVegetableMenu(root){
 const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
 root.append(el('p','Предварительный зимний ассортимент. Цены и наличие уточняются. Заказ пока недоступен.','vegetable-note'));
 const grid=el('div','','vegetable-products');
 for(const item of vegetableMenu){
  const card=el('div','','product vegetable-product');card.dataset.search=[item.name,item.category].join(' ');
  const icon=el('span',item.icon,'vegetable-icon');icon.setAttribute('aria-hidden','true');
  const button=el('button','Скоро в продаже','secondary');button.type='button';button.disabled=true;
  card.append(icon,el('strong',item.name),el('small',item.category),button);grid.append(card);
 }
 root.append(grid);
}
