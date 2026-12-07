// @ts-check
import {canonicalMixelGtin,isMixelProduct,matchesMixelWish,mixelSource,validMixelPart} from './mixel-open.mjs';
import {sourceFor} from './sources.mjs';

const office={id:'officemarkt.ch',domain:'officemarkt.ch',name:'Officemarkt.ch',marketId:'CH',digitalKey:undefined};
const galaxus={id:'galaxus.ch',domain:'galaxus.ch',name:'Galaxus',marketId:'CH',digitalKey:undefined};
export const comparisonSourceIds=Object.freeze(['dq-solutions.ch','shop.mixel.ch',office.id,galaxus.id]);
export const comparisonAccept='application/vnd.udi.deals.v1+json; profile=compare-products';
export const comparisonWebStates=Object.freeze(['disabled','searched','limited','unavailable']);
export const comparisonMerchantStates=Object.freeze(['checked','inactive','unconfirmed','limited','unavailable']);
/** @param {string} id */
export function comparisonMerchantName(id){
  return id===office.id?office.name:id===galaxus.id?galaxus.name:id===mixelSource?.id?mixelSource.name:'DQ Solutions';
}

/** @param {import('./deal-types.d.ts').Observation} left @param {import('./deal-types.d.ts').Observation} right */
export function sameComparedModel(left,right){
  const leftGtin=canonicalMixelGtin(left.gtin),rightGtin=canonicalMixelGtin(right.gtin);
  return leftGtin&&rightGtin?leftGtin===rightGtin
    :Boolean(left.mpn&&left.mpn===right.mpn&&left.sourceId===right.sourceId);
}

/** @param {URL} url */
export function comparisonSource(url){
  if(url.search||url.hash)return null;
  if(isMixelProduct(url))return mixelSource;
  if(url.origin==='https://officemarkt.ch'&&!url.username&&!url.password&&/^\/produkte\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/.test(url.pathname))return office;
  if(url.origin==='https://www.galaxus.ch'&&!url.username&&!url.password&&/^\/de\/s\d+\/product\/[a-z0-9-]+-\d+$/.test(url.pathname))return galaxus;
  const source=sourceFor(url);
  return source?.id==='dq-solutions.ch'&&url.origin==='https://www.dq-solutions.ch'?source:null;
}

/** @param {string} intent @param {{id:string,name:string}} source @param {Record<string,unknown>} check */
export function confirmsComparisonProduct(intent,source,check){
  return check.seller===source.name&&validMixelPart(check.mpn)
    &&(source.id==='dq-solutions.ch'||Boolean(canonicalMixelGtin(check.gtin)))
    &&typeof check.productName==='string'&&matchesMixelWish(intent,
      check.productName.replace(/\b2560\s*[x×]\s*1440\b/gi,'$& WQHD'),check.mpn);
}
