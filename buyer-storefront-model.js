import {petstoreShop,petstoreMenu,PETSTORE_LOGO} from './petstore-menu-data.js?v=97';
import {waterShop,WATER_COVER} from './water-service-data.js?v=97';
import {bakeryShop,bakeryMenu,BAKERY_COVER,BAKERY_LOGO} from './bakery-menu-data.js?v=97';
import {vegetableShop,vegetableMenu,VEGETABLE_COVER} from './vegetable-menu-data.js?v=97';
import {partnerShop,shopDisplayName,PARTNER_LOGO_IMAGE} from './partner-menu-data.js?v=97';
/* Public catalogue metadata only. No availability, ETA or partner claims are invented. */
export const normaliseSearch=value=>String(value??'').toLocaleLowerCase('ru').replaceAll('ё','е').trim();
export function quantityLabel(count){const n=Math.abs(Number(count)||0),last=n%10,teen=n%100;return n+' '+(last===1&&teen!==11?'товар':last>=2&&last<=4&&(teen<12||teen>14)?'товара':'товаров');}
export function venueFromShop(shop,products=[]){
 if(petstoreShop(shop))return {id:shop.id,name:shop.name,photo:null,logo:PETSTORE_LOGO,brand:'petstore',kind:'stores',art:'petstore',subtitle:'Корма · уход · игрушки',mode:'Скоро в продаже',demo:false,count:petstoreMenu.length,search:normaliseSearch([shop.name,'зоомагазин животные питомцы кот собака кошки собаки попугай хомяк',...petstoreMenu.map(p=>p.name)].join(' ')),href:'order.html?v=97&shop='+encodeURIComponent(shop.id)};
 if(waterShop(shop))return {id:shop.id,name:shop.name,photo:WATER_COVER,brand:'water',kind:'stores',art:'water',subtitle:'2 грн/л + 0,50 грн/л сбор',mode:'Скоро в продаже',demo:false,count:null,search:normaliseSearch(shop.name+' вода питьевая автомат доставка своя тара'),href:'order.html?v=97&shop='+encodeURIComponent(shop.id)};
 if(bakeryShop(shop))return {id:shop.id,name:shop.name,photo:BAKERY_COVER,logo:BAKERY_LOGO,brand:'bakery',kind:'food',art:'bakery',subtitle:'Пирожки · десерты · фастфуд',mode:'Скоро в продаже',demo:false,count:bakeryMenu.length,search:normaliseSearch([shop.name,...bakeryMenu.map(p=>p.name)].join(' ')),href:'order.html?v=97&shop='+encodeURIComponent(shop.id)};
 if(vegetableShop(shop))return {id:shop.id,name:shop.name,photo:VEGETABLE_COVER,brand:'vegetable',kind:'stores',art:'vegetable',subtitle:'Зимний ассортимент',mode:'Скоро в продаже',demo:false,count:vegetableMenu.length,search:normaliseSearch([shop.name,...vegetableMenu.map(p=>p.name)].join(' ')),href:'order.html?v=97&shop='+encodeURIComponent(shop.id)};
 const items=products.filter(p=>p.shop_id===shop.id&&p.is_available!==false),text=normaliseSearch([shop.name,shopDisplayName(shop),shop.description,...items.map(p=>p.name)].join(' '));
 const food=/пицц|pizza|суш|ролл|шаверм|шаурм|бургер|паст[аы]|ресторан|кафе/.test(text),drinks=!food&&/напит|вод[аы]|сок|cola|drink|кофе|чай/.test(text);
 const demo=/^TEPLO TEST/i.test(shop.name);
 return {id:shop.id,name:shopDisplayName(shop),photo:partnerShop(shop)?'assets/partner-covers-v91/food.webp':null,logo:partnerShop(shop)?PARTNER_LOGO_IMAGE:null,brand:partnerShop(shop)?'elkin':null,kind:food?'food':'stores',art:food?'pizza':drinks?'drink':'bag',subtitle:partnerShop(shop)?'Шаурма · хот-доги · бургеры':food?'Еда':drinks?'Напитки':'Магазин',mode:demo?'Тестовое меню':'Каталог',demo,count:items.length,search:text,href:'order.html?v=97&shop='+encodeURIComponent(shop.id)};
}
export const previewVenue={id:'preview-felicita',name:'Фелічіта',kind:'food',art:'pizza',subtitle:'Пицца и паста',mode:'Превью меню',demo:false,preview:true,count:null,search:'фелічіта феличита felicita пицца паста бургеры салаты десерты',href:'felicita.html?v=81'};
export function visibleVenues(venues,{kind='all',search=''}={}){const query=normaliseSearch(search);return venues.filter(v=>(kind==='all'||v.kind===kind)&&(!query||normaliseSearch(v.search).includes(query)));}
export function savedCartUnits(raw){try{const parsed=JSON.parse(raw||'{}'),seen=new Set();return (Array.isArray(parsed.items)?parsed.items:[]).reduce((n,item)=>{if(typeof item.id!=='string'||seen.has(item.id)||!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>20)return n;seen.add(item.id);return n+item.quantity;},0);}catch{return 0;}}
