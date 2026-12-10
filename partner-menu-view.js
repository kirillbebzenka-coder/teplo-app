import {partnerMenu,partnerImage,partnerLightImage} from './partner-menu-data.js?v=93';
import {setThemedProductImage} from './product-theme-images.js?v=93';
let searchController;
export function renderPartnerMenu(root,products,shop,addToCart){
 const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
 const byName=new Map(products.map(p=>[p.name,p]));
 const note=el('p','Меню по составам заведения · изображения иллюстративные','partner-note');root.append(note);
 const categories=el('nav','','partner-categories');categories.setAttribute('aria-label','Категории меню');
 const grid=el('div','','partner-products');let category='Все';root.append(categories,grid);
 for(const item of partnerMenu){
  const product=byName.get(item.name);if(!product)continue;
  const card=el('div','','product partner-product');card.dataset.category=item.category;card.dataset.search=[item.name,item.category,...item.ingredients].join(' ');
  const img=el('img','','partner-photo');setThemedProductImage(img,partnerImage(item.id),partnerLightImage(item.id));img.alt=item.name;img.loading='lazy';img.decoding='async';if(item.id.startsWith('hotdog-'))img.className+=' partner-photo-hotdog';
  const name=el('strong',item.name),price=el('p',Number(product.price).toLocaleString('uk-UA')+' грн','partner-price');
  const details=el('details','','partner-composition');details.append(el('summary','Состав'),el('p',item.ingredients.join(', ')));
  const button=el('button','+ Добавить','add-btn');button.type='button';button.setAttribute('aria-label','Добавить '+item.name);
  if(product)button.onclick=()=>addToCart(product,shop);
  card.append(img,name,price,details,button);
  grid.append(card);
 }
 const search=document.getElementById('menuSearch');
 function apply(){const q=search.value.trim().toLocaleLowerCase('ru').replaceAll('ё','е');for(const p of grid.children)p.hidden=(category!=='Все'&&p.dataset.category!==category)||!p.dataset.search.toLocaleLowerCase('ru').replaceAll('ё','е').includes(q);document.getElementById('menuNoResults').hidden=[...grid.children].some(p=>!p.hidden);}
 for(const name of ['Все','Шаурма','Бургери','Роли','Сулугуні','Хот-доги']){const b=el('button',name,'secondary');b.type='button';b.setAttribute('aria-pressed',String(name===category));b.onclick=()=>{category=name;for(const other of categories.children)other.setAttribute('aria-pressed',String(other===b));apply()};categories.append(b)}
 searchController?.abort();searchController=new AbortController();search.addEventListener('input',apply,{signal:searchController.signal});window.addEventListener('teplo:buyer-ready',apply,{signal:searchController.signal});apply();
}
