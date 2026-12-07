import {readFile,stat} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {acceptsOffer,criteriaFor,offerForDelivery} from '../src/criteria.mjs';
import {costs,maxObservationAge} from '../src/costs.mjs';
import {matchesMixelWish} from '../src/mixel-open.mjs';
import {prepareSearch} from '../src/deal-contract.mjs';
import {createMixelIndex} from './mixel-index.mjs';
import {pageVerifier} from './verification.mjs';

const domain='shop.mixel.ch';
export function createMixelDiscovery({urls,source,complete,capturedAt,verify,now=Date.now}={}) {
  const index=createMixelIndex({urls,source,complete,capturedAt});
  const {scope,coverage}=index;
  const verifyOriginal=verify??pageVerifier([domain],scope);
  return async input=>{
    const request=prepareSearch(input);
    const criteria=criteriaFor(request);
    const {intent,part,candidates}=index.find(request.query);
    const response={query:request.query,coverage:{...coverage},candidates,offers:[]};
    if(!candidates.length)return {...response,kind:'outside-index'};
    const item={url:candidates[0].url,source:'MIXEL Shop',sourceId:domain,marketId:'CH',...(part&&{mpn:part})};
    let check;
    try {check=await verifyOriginal(item,scope);}catch{return {...response,kind:'source-unavailable'};}
    if(check?.availability==='inactive'&&check.url===item.url)return {...response,kind:'unavailable',reason:check.reason};
    if(!check?.httpStatus||check.httpStatus>=500||check.httpStatus===429)return {...response,kind:'source-unavailable'};
    const age=now()-Date.parse(check.checkedAt);
    if(check.url!==item.url||check.sourceId!==domain||check.status!=='partial'||check.httpStatus!==200
      ||check.availability!=='active'||check.currency!=='CHF'||!Number.isSafeInteger(check.price)||check.price<=0
      ||!Number.isFinite(age)||age<0||age>=maxObservationAge||!check.gtin||!check.productName
      ||!matchesMixelWish(intent,check.productName,check.mpn)) {
      return {...response,kind:'unverified'};
    }
    if(!acceptsOffer(check,criteria))return {...response,kind:'criteria-not-confirmed'};
    const buyerOffer=offerForDelivery(check,criteria);
    const {total}=costs(buyerOffer);
    return {...response,kind:'results',offers:[{url:check.url,model:check.productName,mpn:check.mpn,gtin:check.gtin,
      seller:check.seller,articlePrice:check.price,currency:check.currency,availability:check.availability,checkedAt:check.checkedAt,
      total,budgetStatus:criteria.maxTotal===null?'none':total===null?'unknown-total':'within'}]};
  };
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url) {
  try {
    const [snapshot,query,deliveryLocation='3000',...rest]=process.argv.slice(2);
    if(!snapshot||!query||rest.length||(await stat(snapshot)).size>8_000_000)throw new Error('Invalid search arguments');
    const {urls,source,complete,capturedAt}=JSON.parse(await readFile(snapshot,'utf8'));
    const discover=createMixelDiscovery({urls,source,complete,capturedAt});
    console.log(JSON.stringify(await discover({query,deliveryLocation}),null,2));
  } catch(error) {
    console.error(error.message);
    process.exitCode=1;
  }
}
