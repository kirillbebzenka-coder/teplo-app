import {ukShopName} from './uk-system-text.js?v=99';
import {petstoreShop} from './petstore-menu-data.js?v=99';
import {waterShop} from './water-service-data.js?v=99';
import {bakeryShop} from './bakery-menu-data.js?v=99';
import {vegetableShop} from './vegetable-menu-data.js?v=99';
export const PARTNER_SHOP_NAME='TEPLO TEST · Шаурма та перекуси';
export const PARTNER_DISPLAY_NAME='ЁLKIN Coffee';
export const partnerShop=shop=>shop?.name===PARTNER_SHOP_NAME;
export const publishedShop=shop=>partnerShop(shop)||vegetableShop(shop)||bakeryShop(shop)||waterShop(shop)||petstoreShop(shop);
export const shopDisplayName=shop=>partnerShop(shop)?PARTNER_DISPLAY_NAME:ukShopName(shop.name);
export const partnerMenu=[
  {
    "id": "classic",
    "category": "Шаурма",
    "name": "Шаурма класична",
    "price": 180,
    "ingredients": [
      "Лаваш",
      "Соус",
      "Капуста",
      "Корейська морква",
      "Мариновані огірки",
      "Курка"
    ]
  },
  {
    "id": "cheese",
    "category": "Шаурма",
    "name": "Шаурма із сиром",
    "price": 200,
    "tag": "Із сиром",
    "ingredients": [
      "Лаваш",
      "Соус",
      "Капуста",
      "Корейська морква",
      "Мариновані огірки",
      "Курка",
      "Сир"
    ]
  },
  {
    "id": "double",
    "category": "Шаурма",
    "name": "Подвійна шаурма",
    "price": 240,
    "tag": "Подвійна курка",
    "ingredients": [
      "Лаваш",
      "Соус",
      "Капуста",
      "Корейська морква",
      "Мариновані огірки",
      "Подвійна порція курки"
    ]
  },
  {
    "id": "roll",
    "category": "Роли",
    "name": "Рол з куркою",
    "price": 150,
    "ingredients": [
      "Лаваш",
      "Крем-сир",
      "Два соуси",
      "Капуста",
      "Свіжий огірок",
      "Помідор",
      "Курка",
      "Сир сулугуні"
    ]
  },
  {
    "id": "suluguni",
    "category": "Сулугуні",
    "name": "Сулугуні класичне",
    "price": 130,
    "tag": "Без м’яса",
    "ingredients": [
      "Лаваш",
      "Соус",
      "Сир сулугуні",
      "Помідор"
    ]
  },
  {
    "id": "suluguni-chicken",
    "category": "Сулугуні",
    "name": "Сулугуні з куркою",
    "price": 170,
    "ingredients": [
      "Лаваш",
      "Соус",
      "Сир сулугуні",
      "Помідор",
      "Курка"
    ]
  },
  {
    "id": "burger-beef",
    "category": "Бургери",
    "name": "Гамбургер яловичий",
    "price": 80,
    "ingredients": [
      "Булочка",
      "Сир чедер",
      "Яловича котлета",
      "Помідор",
      "Салат",
      "Солоні огірки",
      "Соус"
    ]
  },
  {
    "id": "burger-chicken",
    "category": "Бургери",
    "name": "Чікен бургер",
    "price": 80,
    "ingredients": [
      "Булочка",
      "Сир чедер",
      "Куряча котлета",
      "Помідор",
      "Салат",
      "Солоні огірки",
      "Соус"
    ]
  },
  {
    "id": "hotdog-milk",
    "category": "Хот-доги",
    "name": "Хот-дог з молочною сосискою",
    "price": 85,
    "ingredients": [
      "Булочка для французького хот-дога",
      "Молочна сосиска",
      "Соуси"
    ],
    "sauceOptions": [
      "Кетчуп",
      "Майонез",
      "Гірчиця"
    ]
  },
  {
    "id": "hotdog-chicken",
    "category": "Хот-доги",
    "name": "Хот-дог з курячою ковбаскою",
    "price": 90,
    "ingredients": [
      "Булочка для французького хот-дога",
      "Куряча ковбаска",
      "Соуси"
    ],
    "sauceOptions": [
      "Кетчуп",
      "Майонез",
      "Гірчиця"
    ]
  },
  {
    "id": "hotdog-bavarian",
    "category": "Хот-доги",
    "name": "Хот-дог з баварською ковбаскою",
    "price": 90,
    "ingredients": [
      "Булочка для французького хот-дога",
      "Баварська ковбаска",
      "Соуси"
    ],
    "sauceOptions": [
      "Кетчуп",
      "Майонез",
      "Гірчиця"
    ]
  }
];
export const partnerItem=(product,shop)=>partnerShop(shop)?partnerMenu.find(p=>p.name===product.name):null;
export const PARTNER_LOGO_IMAGE='assets/partner-menu-v87/elkin-logo.webp';
export const partnerImage=id=>'assets/'+(id.startsWith('burger-')?'partner-menu-v88/':id.startsWith('hotdog-')?'partner-menu-v86/':'partner-menu-v87/')+id+'.webp';

export const partnerLightImage=id=>'assets/'+(id.startsWith('burger-')||id.startsWith('hotdog-')?'product-light-v92/':'partner-menu-v84/')+id+'.webp';
