import {DELIVERY_AREAS} from './delivery-policy.js?v=85';
import {waterQuote,WATER_SERVICE_POLICY} from './water-service-model.js?v=94';
export function renderWaterService(root){
 const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
 root.append(el('p','Предварительный расчёт · услуга готовится к запуску. Тару предоставляет покупатель.','vegetable-note'));
 const steps=el('ol','','water-steps');for(const step of ['Курьер забирает пустую тару у покупателя.','Набирает воду в питьевом автомате.','Возвращает наполненную тару покупателю.'])steps.append(el('li',step));root.append(steps);
 const panel=el('div','','water-calculator');const label=el('label','Объём для расчёта, л');const input=el('input');input.type='number';input.min='1';input.step='1';input.value='10';input.inputMode='numeric';input.id='waterLitres';if(WATER_SERVICE_POLICY.maxLitres)input.max=String(WATER_SERVICE_POLICY.maxLitres);label.htmlFor=input.id;
 const areaLabel=el('label','Населённый пункт');const area=el('select');area.id='waterArea';areaLabel.htmlFor=area.id;const empty=el('option','Выбери населённый пункт');empty.value='';area.append(empty);for(const [value,item] of Object.entries(DELIVERY_AREAS)){const option=el('option',item.label);option.value=value;area.append(option);}
 const output=el('div','','water-amounts');output.setAttribute('aria-live','polite');
 const money=k=>(k/100).toLocaleString('ru-RU',{maximumFractionDigits:2})+' грн';
 function render(){output.replaceChildren();const amounts=waterQuote(Number(input.value),area.value);if(!amounts||(WATER_SERVICE_POLICY.maxLitres&&amounts.litres>WATER_SERVICE_POLICY.maxLitres)){output.append(el('p','Укажи целое количество литров от 1 до 20.'));return;}
 for(const [name,value] of [['Вода · 2 грн/л',amounts.waterKopecks],['Сбор TEPLO · 0,50 грн/л',amounts.serviceKopecks],['Вода и сбор, без доставки',amounts.waterAndServiceKopecks]]){const row=el('p','','water-amount-row');row.append(el('span',name),el('strong',money(value)));output.append(row);}
 const deliveryRow=el('p','','water-amount-row');deliveryRow.append(el('span','Доставка · весь маршрут с тарой'),el('strong',amounts.deliveryKopecks===null?'Выбери зону':money(amounts.deliveryKopecks)));output.append(deliveryRow);if(amounts.totalKopecks!==null){const total=el('p','','water-amount-row water-total');total.append(el('span','Итого с доставкой'),el('strong',money(amounts.totalKopecks)));output.append(total);}
 output.append(el('p','До 20 л за один заказ. Тара покупателя. Это расчёт, оформление услуги пока недоступно.','water-pending'));
 }
 input.addEventListener('input',render);area.addEventListener('change',render);panel.append(label,input,areaLabel,area,output);render();const button=el('button','Оформление пока недоступно','secondary');button.type='button';button.disabled=true;panel.append(button);root.append(panel);
}
