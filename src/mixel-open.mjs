// @ts-check
import {withoutBudget,withoutRefinements} from './criteria.mjs';
import {matchesMerchantProduct,merchantProductIntent,validManufacturerPart} from './deals.mjs';
import {sources} from './sources.mjs';

export const mixelSource=sources.find(source=>source.id==='shop.mixel.ch');
const accessory=/\b(?:halterung|adapter|ersatz\w*|filter|hülle|schutzfolie|tasche|case|kabel|ladeger[aä]t)\b/iu;

/** @param {URL} url */
export function isMixelProduct(url) {
  return url.origin==='https://shop.mixel.ch'&&!url.username&&!url.password&&!url.search&&!url.hash
    && /^\/product\/[a-z0-9]+(?:-[a-z0-9]+)*-\d{5,10}$/.test(url.pathname);
}

/** @param {unknown} value */
export function canonicalMixelGtin(value) {
  if(typeof value!=='string'||!/^\d{12,13}$/.test(value))return null;
  const padded=value.padStart(14,'0');
  const sum=[...padded].reduce((total,digit,index)=>total+Number(digit)*(index%2===0?3:1),0);
  return sum%10===0?padded:null;
}

/** @param {unknown} value @returns {value is string} */
export function validMixelPart(value) {
  return typeof value==='string'&&value.length<=100&&/^[A-Z0-9./_-]+(?: [A-Z0-9./_-]+)*$/i.test(value)
    &&validManufacturerPart(value.replaceAll(' ',''));
}

/** @param {string} value */
export function normalizeMixelProductText(value) {
  return value.normalize('NFC').toLowerCase().replace(/(\d)\s*["″]/gu,'$1 ')
    .replace(/(?<!\p{L})(schwarz|weiss|weiß|rot|blau|grün|grau|gelb|braun)(?:e[mnrs]?)?(?!\p{L})/gu,'$1')
    .replace(/\bweiß/g,'weiss').replace(/\b(?:zoll|inch(?:es)?)\b/gu,' ')
    .replace(/\b(?:fernseher|televisions?)\b/gu,'tv').replace(/\s+/gu,' ').trim();
}

/** @param {string} query */
export function mixelIntent(query) {
  const text=normalizeMixelProductText(withoutBudget(withoutRefinements(query)));
  const intent=merchantProductIntent(text);
  return intent&&{text,...intent};
}

/** @param {string} query @param {string} title @param {string} mpn */
export function matchesMixelWish(query,title,mpn) {
  const name=normalizeMixelProductText(title);
  return (!accessory.test(name)||accessory.test(query))&&matchesMerchantProduct(query,name,mpn);
}
