import {ukSystemText,ukShopName} from './uk-system-text.js?v=99';
// Terminal orders belong only to history, including when progress is unavailable.
const terminal = new Set(['delivered', 'completed', 'cancelled']);
export function buyerOrderFinished(order, progress) {
 return [progress?.state, order.status, order.is_test ? order.demo_status : null].some(value => terminal.has(value));
}
export function buyerOrderStatus(order, progress) {
 const state=[progress?.state,order.status,order.is_test?order.demo_status:null];
 if(state.includes('cancelled'))return "Скасовано";
 if(buyerOrderFinished(order,progress))return "Доставлено";
 return ukSystemText(progress?.message) || "Очікуємо на оновлення статусу";
}
