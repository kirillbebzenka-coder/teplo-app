import assert from 'node:assert/strict';
import fs from 'node:fs';
import {ukError,ukShopName,ukSystemText} from '../uk-system-text.js';
import {shopDisplayName,PARTNER_SHOP_NAME,partnerMenu} from '../partner-menu-data.js';
import {VEGETABLE_SHOP_NAME} from '../vegetable-menu-data.js';
import {BAKERY_SHOP_NAME} from '../bakery-menu-data.js';
import {PETSTORE_SHOP_NAME} from '../petstore-menu-data.js';
import {WATER_SHOP_NAME} from '../water-service-data.js';
import {venueFromShop,visibleVenues} from '../buyer-storefront-model.js';
import {detectedZone} from '../delivery-policy.js';
import {customerCommentText} from '../customer-comment.js';
for(const file of fs.readdirSync('.').filter(f=>f.endsWith('.html'))){const src=fs.readFileSync(file,'utf8');assert.match(src,/<html lang="uk">/,file);assert.ok(!src.includes('ru-UA')&&!src.includes('ru-RU'),file);}
const server=JSON.parse(fs.readFileSync('locales/uk-server.json','utf8'));
assert.equal(Object.keys(server).length,216);
for(const [source,expected] of Object.entries(server)){assert.equal(ukSystemText(source),expected,source);assert.doesNotMatch(expected,/[ыэъЫЭЪ]/,source);}
assert.equal(ukError(new Error('Failed to fetch')),'Немає зв’язку із сервером. Перевір інтернет і спробуй ще раз.');
assert.equal(ukError(new Error('Invalid login credentials')),'Неправильна пошта або пароль.');
assert.match(ukError(new Error('unexpected backend failure')),/Не вдалося/);
assert.equal(PARTNER_SHOP_NAME,'TEPLO TEST · Шаурма та перекуси');
for(const [internal,display] of [[VEGETABLE_SHOP_NAME,'Овочі з базару (найкращі ціни)'],[BAKERY_SHOP_NAME,'Випічка біля Єви'],[PETSTORE_SHOP_NAME,'Для тваринок'],[WATER_SHOP_NAME,'Питна вода']]){
 assert.equal(shopDisplayName({name:internal}),display);const venue=venueFromShop({id:internal,name:internal});assert.equal(venue.name,display);assert.equal(visibleVenues([venue],{search:display}).length,1);
}
assert.equal(partnerMenu.length,11);assert.deepEqual(partnerMenu.map(p=>p.price),[180,200,240,150,130,170,80,80,85,90,90]);
const note='Без лука.\nПодъезд 2 — звоните, не стучите.';
assert.equal(customerCommentText(note),note);
assert.equal(ukShopName('Название пользователя'),'Название пользователя');
assert.equal(ukSystemText(note),note);
for(const [address,zone] of [['Дачі','dachi'],['Дачи','dachi'],['Широка Балка','nearby'],['Широкая Балка','nearby'],['Мирне','nearby'],['Мирное','nearby']])assert.equal(detectedZone(address),zone);
const edge=fs.readFileSync('supabase/functions/teplo-push/index.ts','utf8');
assert.match(edge,/TEPLO · Нове замовлення/);assert.match(edge,/Немає вільних кур’єрів на зміні/);
assert.match(edge,/if\(!staff\)return answer/);assert.match(edge,/key!==cfg.webhookKey/);
console.log('PASS: Ukrainian pages, backend messages, catalogue labels/search, unchanged prices and identities, original user notes, old/new locality spellings, guarded push texts.');
