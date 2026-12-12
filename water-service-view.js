import {DELIVERY_AREAS} from './delivery-policy.js?v=99';
import {waterQuote,WATER_SERVICE_POLICY} from './water-service-model.js?v=99';
export function renderWaterService(root){
 const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
 root.append(el('p',"Попередній розрахунок · послуга готується до запуску. Тару надає покупець.",'vegetable-note'));
 const steps=el('ol','','water-steps');for(const step of ["Кур’єр забирає порожню тару в покупця.","Набирає воду в питному автоматі.","Повертає наповнену тару покупцю."])steps.append(el('li',step));root.append(steps);
 const panel=el('div','','water-calculator');const label=el('label',"Об’єм для розрахунку, л");const input=el('input');input.type='number';input.min='1';input.step='1';input.value='10';input.inputMode='numeric';input.id='waterLitres';if(WATER_SERVICE_POLICY.maxLitres)input.max=String(WATER_SERVICE_POLICY.maxLitres);label.htmlFor=input.id;
 const areaLabel=el('label',"Населений пункт");const area=el('select');area.id='waterArea';areaLabel.htmlFor=area.id;const empty=el('option',"Вибери населений пункт");empty.value='';area.append(empty);for(const [value,item] of Object.entries(DELIVERY_AREAS)){const option=el('option',item.label);option.value=value;area.append(option);}
 const output=el('div','','water-amounts');output.setAttribute('aria-live','polite');
 const money=k=>(k/100).toLocaleString('uk-UA',{maximumFractionDigits:2})+' грн';
 function render(){output.replaceChildren();const amounts=waterQuote(Number(input.value),area.value);if(!amounts||(WATER_SERVICE_POLICY.maxLitres&&amounts.litres>WATER_SERVICE_POLICY.maxLitres)){output.append(el('p',"Укажи цілу кількість літрів від 1 до 20."));return;}
 for(const [name,value] of [['Вода · 2 грн/л',amounts.waterKopecks],["Збір TEPLO · 0,50 грн/л",amounts.serviceKopecks],["Вода та збір, без доставки",amounts.waterAndServiceKopecks]]){const row=el('p','','water-amount-row');row.append(el('span',name),el('strong',money(value)));output.append(row);}
 const deliveryRow=el('p','','water-amount-row');deliveryRow.append(el('span',"Доставка · увесь маршрут із тарою"),el('strong',amounts.deliveryKopecks===null?"Вибери зону":money(amounts.deliveryKopecks)));output.append(deliveryRow);if(amounts.totalKopecks!==null){const total=el('p','','water-amount-row water-total');total.append(el('span',"Разом із доставкою"),el('strong',money(amounts.totalKopecks)));output.append(total);}
 output.append(el('p',"До 20 л за одне замовлення. Тара покупця. Це розрахунок, оформлення послуги поки недоступне.",'water-pending'));
 }
 input.addEventListener('input',render);area.addEventListener('change',render);panel.append(label,input,areaLabel,area,output);render();const button=el('button',"Оформлення поки недоступне",'secondary');button.type='button';button.disabled=true;panel.append(button);root.append(panel);
}
