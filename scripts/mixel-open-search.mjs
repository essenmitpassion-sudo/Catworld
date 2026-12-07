import {readFile,stat} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {acceptsOffer,criteriaFor,offerForDelivery,withoutBudget,withoutRefinements} from '../src/criteria.mjs';
import {costs,maxObservationAge} from '../src/costs.mjs';
import {matchesMerchantProduct,partNumbers} from '../src/deals.mjs';
import {prepareSearch} from '../src/deal-contract.mjs';
import {isMixelProduct} from './offer-evidence.mjs';
import {pageVerifier} from './verification.mjs';

const domain='shop.mixel.ch';
const accessory=/\b(?:halterung|adapter|ersatz\w*|filter|hülle|schutzfolie|tasche|case|kabel|ladeger[aä]t)\b/iu;
const words=value=>value.normalize('NFC').toLowerCase().replace(/(\d)\s*["″]/gu,'$1 ')
  .replace(/(?<!\p{L})(schwarz|weiss|weiß|rot|blau|grün|grau|gelb|braun)(?:e[mnrs]?)?(?!\p{L})/gu,'$1')
  .replace(/\bweiß/g,'weiss')
  .replace(/\b(?:zoll|inch(?:es)?)\b/gu,' ').replace(/\s+/gu,' ').trim();
const compact=value=>value.toLowerCase().replace(/[^a-z0-9]+/g,'');
const allowedRole=(query,title)=>!accessory.test(title)||accessory.test(query);

export function createMixelDiscovery({urls,source,complete,capturedAt,verify,now=Date.now}={}) {
  if(!Array.isArray(urls)||urls.length>50_000)throw new Error('Invalid bounded MIXEL index');
  const records=new Map();
  for(const raw of urls) {
    if(typeof raw!=='string'||raw.length>1000)continue;
    let url;
    try {url=new URL(raw);}catch{continue;}
    if(!isMixelProduct(url))continue;
    const title=url.pathname.slice('/product/'.length).replace(/-\d+$/,'').replaceAll('-',' ');
    records.set(url.href,{url:url.href,title,compactTitle:compact(title),length:title.length});
  }
  const scope={mixelCandidates:new Set(records.keys())};
  const verifyOriginal=verify??pageVerifier([domain],scope);
  const coverage={source:'MIXEL',indexedLinks:records.size};
  if(typeof source==='string'&&/^https:\/\/shop\.mixel\.ch\/sitemap-products-\d{1,2}\.xml$/.test(source)) {
    coverage.snapshotSource=source;
    coverage.completeSitemapPart=complete===true;
    const captured=Date.parse(capturedAt);
    if(Number.isFinite(captured))coverage.capturedAt=new Date(captured).toISOString();
  }
  return async input=>{
    const request=prepareSearch(input);
    const criteria=criteriaFor(request);
    const query=words(withoutBudget(withoutRefinements(request.query)));
    const parts=[...new Set(partNumbers(query))];
    const part=parts[0];
    const candidates=parts.length>1?[]:[...records.values()].filter(({title,compactTitle})=>
      allowedRole(query,title)&&(!part||compactTitle.includes(compact(part)))
      &&matchesMerchantProduct(query,title,part??''))
      .sort((left,right)=>left.length-right.length).slice(0,3).map(({url,title})=>({url,title}));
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
      ||!allowedRole(query,words(check.productName))||!matchesMerchantProduct(query,words(check.productName),check.mpn)) {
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
