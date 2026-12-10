import {deliveryPriceForArea} from './delivery-policy.js?v=85';
// Confirmed water cost and fixed TEPLO fee; not a percentage commission.
export const WATER_PRICE_KOPECKS_PER_LITRE=200;
export const WATER_SERVICE_KOPECKS_PER_LITRE=50;
// Approved whole-route tariff: collect empty containers, refill and return.
export const WATER_SERVICE_POLICY={maxLitres:20,deliveryMode:'zone'};
export function waterVolumeAmounts(litres){
 if(!Number.isFinite(litres)||!Number.isInteger(litres)||litres<1||litres>WATER_SERVICE_POLICY.maxLitres)return null;
 const waterKopecks=litres*WATER_PRICE_KOPECKS_PER_LITRE;
 const serviceKopecks=litres*WATER_SERVICE_KOPECKS_PER_LITRE;
 if(!Number.isSafeInteger(waterKopecks+serviceKopecks))return null;
 return {litres,waterKopecks,serviceKopecks,waterAndServiceKopecks:waterKopecks+serviceKopecks};
}

export function waterQuote(litres,area){
 const amounts=waterVolumeAmounts(litres);if(!amounts)return null;
 const delivery=deliveryPriceForArea(area);
 return {...amounts,deliveryKopecks:delivery?delivery.fee*100:null,totalKopecks:delivery?amounts.waterAndServiceKopecks+delivery.fee*100:null};
}
