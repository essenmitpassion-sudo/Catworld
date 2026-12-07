// @ts-check
import {searchContext} from './markets.mjs';
import {criteriaFor,acceptsOffer,refinementFields,offerForDelivery,unverifiedCriteriaFor} from './criteria.mjs';
import {costs,isAmount,matchesPriceConfirmation,validDiscount} from './costs.mjs';
import {sourceFor} from './sources.mjs';
import {digitalKeyRequest,matchesDigitalKey} from './digital-key.mjs';
import {catalog,conflictsWithCatalogRamGeneration,maxObservationAge,partNumbers} from './deals.mjs';
import {scheduleMode,validateEvents} from './opera-schedule.mjs';
import {canonicalMixelGtin,isMixelProduct,matchesMixelWish,mixelIntent,mixelSource,validMixelPart} from './mixel-open.mjs';
import {comparisonSource,comparisonSourceIds,comparisonWebStates,comparisonMerchantStates,confirmsComparisonProduct} from './product-comparison.mjs';

export const additionalSourcesAccept = 'application/vnd.udi.deals.v1+json; profile=additional-sources';
export const openProductsAccept = 'application/vnd.udi.deals.v1+json; profile=open-products';
/** @typedef {import('./deal-types.d.ts').SearchInput} SearchInput */
/** @typedef {import('./deal-types.d.ts').DealReply} DealReply */
/** @typedef {import('./deal-types.d.ts').Offer} Offer */
/** @typedef {import('./deal-types.d.ts').Observation} Observation */
/** @param {unknown} value @returns {Record<string,unknown>} */
function record(value) {if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Invalid record');return /** @type {Record<string,unknown>} */(value);}
/** @param {unknown} value @param {number} [max] */
function text(value,max=200) {if(typeof value!=='string'||!value.trim()||value.length>max||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(value))throw new Error('Invalid text');return value;}
/** @param {unknown} value */
function stamp(value) {const s=text(value,40);if(!Number.isFinite(Date.parse(s)))throw new Error('Invalid timestamp');return s;}
/** @param {unknown} value @returns {Observation['deliveryDestination']} */
function deliveryDestination(value) {
  if(value==null)return null;
  const destination=record(value);
  if(Object.keys(destination).some(key=>!['country','postalCode'].includes(key))||destination.country!=='CH'
    ||typeof destination.postalCode!=='string'||!/^[1-9]\d{3}$/.test(destination.postalCode))throw new Error('Invalid delivery destination');
  return {country:'CH',postalCode:destination.postalCode};
}
/** @param {SearchInput} input @returns {SearchInput & import('./deal-types.d.ts').SearchContext} */
export function prepareSearch(input) {
  const fields=['query','marketId','deliveryCountry','currency','scope','maxPrice','condition','completeCostsOnly',...refinementFields];
  if(!input||Object.keys(input).some(key=>!fields.includes(key)))throw new Error('Invalid search');
  const query=text(typeof input.query==='string'?input.query.replace(/[\r\n\t]/g,' '):input.query,300).trim();
  if(/https?:\/\/|www\./i.test(query))throw new Error('No user URLs');
  if(input.scope!=null&&!['component','secondhand','both'].includes(input.scope))throw new Error('Invalid scope');
  const {maxTotal,condition,completeCostsOnly,...refinements}=criteriaFor({...input,query});
  const prepared={...input,query};
  for (const field of refinementFields) delete prepared[field];
  return {...prepared,...refinements,.../** @type {import('./deal-types.d.ts').SearchContext} */(searchContext(input))};
}
/**
 * A nearby USB host can finish a response slightly ahead of the phone's clock.
 * Wait briefly for the original timestamps, then apply the same strict checks.
 * @param {unknown} raw
 * @param {SearchInput} input
 * @param {string} requestId
 * @param {AbortSignal} [signal]
 * @returns {Promise<DealReply>}
 */
export async function parseUsbDealReply(raw,input,requestId,signal) {
  const data=record(raw);
  const ahead=typeof data.completedAt==='string' ? Date.parse(data.completedAt)-Date.now() : NaN;
  if(data.requestId===requestId && data.schemaVersion===1 && data.dataMode==='live' && ahead>0 && ahead<=1000) {
    // The timer can wake before Date.now() advances to the last whole millisecond.
    await new Promise(resolve=>setTimeout(resolve,ahead+1));
  }
  if(signal?.aborted)return {kind:'cancelled'};
  return parseDealReply(raw,input,Date.now(),false,requestId);
}

/** @param {unknown} raw @param {SearchInput} input @param {number} now @param {boolean} allowTestData @param {string} requestId @param {boolean} [allowOpenProducts] @param {boolean} [allowComparison] @returns {DealReply} */
export function parseDealReply(raw,input,now,allowTestData,requestId,allowOpenProducts=false,allowComparison=false) {
  const data=record(raw),context=searchContext(input),criteria=criteriaFor(input);
  const [requestedMpn]=partNumbers(input.query);
  const digitalKey=digitalKeyRequest(input.query);
  if(data.requestId!==requestId||data.schemaVersion!==1||!['live','test'].includes(/** @type {string} */(data.dataMode))||(data.dataMode==='test'&&!allowTestData))throw new Error('Unsupported response');
  if(data.marketId!==context.marketId||data.deliveryCountry!==context.deliveryCountry||data.currency!==context.currency)throw new Error('Wrong market');
  const c=record(data.criteria);
  if(c.maxTotal!==criteria.maxTotal||c.condition!==criteria.condition||c.completeCostsOnly!==criteria.completeCostsOnly
    || refinementFields.some(field=>c[field]!==criteria[field]))throw new Error('Wrong criteria');
  const base={.../** @type {import('./deal-types.d.ts').SearchContext} */(context),criteria,...(data.dataMode==='test'?{testData:/** @type {const} */(true)}:{})};
  if(data.kind==='clarification')return {kind:'clarification',...base};
  const completedAt=stamp(data.completedAt);if(Date.parse(completedAt)>now)throw new Error('Future response');
  if(data.kind==='events') {
    const mode=scheduleMode(input.query);
    if(!mode||data.mode!==mode)throw new Error('Invalid schedule mode');
    if(now-Date.parse(completedAt)>=maxObservationAge)return {kind:'expired'};
    const items=validateEvents(data.items,now);
    if(items.some(item=>criteria.completeCostsOnly || (criteria.maxTotal!==null&&item.fromPrice!==null&&item.fromPrice>criteria.maxTotal))) {
      throw new Error('Event criteria violated');
    }
    return {kind:'events',mode,items,completedAt,...base};
  }
  if(data.kind!=='results'||!Array.isArray(data.items)||data.items.length>3)throw new Error('Invalid results');
  for(const key of ['unconfirmed','excluded'])if(data[key]!==undefined&&(!Number.isSafeInteger(data[key])||/** @type {number} */(data[key])<0||/** @type {number} */(data[key])>6))throw new Error('Invalid result count');
  const missingCompleteCosts = data.missingCompleteCosts;
  if (missingCompleteCosts !== undefined && (!criteria.completeCostsOnly
    || typeof missingCompleteCosts !== 'number' || !Number.isSafeInteger(missingCompleteCosts)
    || missingCompleteCosts < 0 || missingCompleteCosts > Number(data.excluded ?? 0))) throw new Error('Invalid incomplete-cost count');
  if(now-Date.parse(completedAt)>=300000)return {kind:'expired'};
  const fromIndex=data.sourceMode==='index';
  const fromComparison=data.sourceMode==='comparison';
  if(data.sourceMode!==undefined&&!['catalog','web','index','comparison'].includes(/** @type {string} */(data.sourceMode)))throw new Error('Invalid source mode');
  const indexLinks=data.indexLinks;
  if(fromIndex?(!allowOpenProducts||data.items.length>1||typeof indexLinks!=='number'||!Number.isInteger(indexLinks)
    ||indexLinks<1||indexLinks>50000||digitalKey!==undefined||input.scope==='secondhand'||criteria.condition==='used')
    : indexLinks!==undefined)throw new Error('Invalid indexed result');
  const indexedIntent=fromIndex||fromComparison?mixelIntent(input.query):null;
  /** @type {import('./deal-types.d.ts').ProductCoverage|undefined} */
  let coverage;
  if(fromComparison) {
    if(!allowComparison||digitalKey!==undefined||criteria.condition==='used'||input.scope==='secondhand')throw new Error('Invalid comparison mode');
    const report=record(data.coverage);
    if(typeof report.web!=='string'||!comparisonWebStates.includes(report.web)||typeof report.unreviewed!=='number'
      ||!Number.isSafeInteger(report.unreviewed)||report.unreviewed<0||report.unreviewed>6
      ||!Array.isArray(report.merchants)||report.merchants.length>comparisonSourceIds.length)throw new Error('Invalid comparison coverage');
    const seenMerchants=new Set();
    const merchants=report.merchants.map(value=>{
      const {id,status}=record(value);
      if(typeof id!=='string'||!comparisonSourceIds.includes(id)||seenMerchants.has(id)||typeof status!=='string'
        ||!comparisonMerchantStates.includes(status))throw new Error('Invalid comparison source state');
      seenMerchants.add(id);
      return {id,status};
    });
    coverage={web:report.web,unreviewed:report.unreviewed,merchants};
  } else if(data.coverage!==undefined)throw new Error('Unexpected comparison coverage');
  /** @type {Offer[]} */const items=[];const seen=new Set();let stale=0,excluded=0,unverified=0;
  const receivedOfferUrls = new Set();
  for(const rawItem of data.items) {
    const item=record(rawItem),check=record(item.check),url=new URL(text(item.url,1000));
    const source=fromComparison?comparisonSource(url):fromIndex?(isMixelProduct(url)?mixelSource:null):sourceFor(url);
    if(!source||url.hash||item.sourceId!==source.id||item.marketId!==context.marketId||item.status!=='partial'||item.type!==('marketplace' in source?'listing':'shop'))throw new Error('Invalid offer source');
    if([...url.searchParams].some(([k,v])=>source.domain!=='digitec.ch'||!['supplier','shid'].includes(k)||!/^\d{1,15}$/.test(v)))throw new Error('Invalid offer URL');
    if(check.url!==url.href||check.sourceId!==source.id||check.marketId!==context.marketId||check.currency!=='CHF'||check.status!=='http-200'||check.productMatch!==true||check.availability!=='active')throw new Error('Unconfirmed offer');
    if ((source.digitalKey || digitalKey!==undefined || check.digitalKey!==undefined)
      && (!source.digitalKey || check.condition!=='Neu' || !matchesDigitalKey(check.digitalKey,digitalKey))) {
      unverified++;continue;
    }
    if(item.mpn!==undefined&&item.mpn!==check.mpn)throw new Error('Wrong variant');
    if(fromIndex&&(!indexedIntent||check.seller!==source.name||!validMixelPart(check.mpn)||!canonicalMixelGtin(check.gtin)
      ||typeof check.productName!=='string'||check.productName!==item.title
      ||!matchesMixelWish(indexedIntent.text,check.productName,check.mpn)))throw new Error('Invalid indexed evidence');
    if(fromComparison&&(!indexedIntent||!confirmsComparisonProduct(indexedIntent.text,source,check)
      ||check.productName!==item.title||!coverage?.merchants.some(row=>row.id===source.id&&row.status==='checked')
      ||(check.gtin!==undefined&&!canonicalMixelGtin(check.gtin))))throw new Error('Invalid comparison evidence');
    const knownProduct=catalog.find(product=>product.sources.some(entry=>{
      const known=new URL(entry.url);return known.hostname.replace(/^www\./,'')===url.hostname.replace(/^www\./,'')&&known.pathname===url.pathname;
    }));
    if((requestedMpn&&check.mpn!==requestedMpn)||(knownProduct&&check.mpn!==knownProduct.mpn))throw new Error('Variant does not match request or known URL');
    if(!isAmount(check.price)||check.price===0)throw new Error('Invalid price');
    for(const field of ['shipping','taxes','imports','fees'])if(check[field]!==null&&!isAmount(check[field]))throw new Error('Invalid costs');
    if(!(check.condition===null&&(source.id==='shop.mixel.ch'||fromComparison))&&!['Neu','Gebraucht','Generalüberholt','Beschädigt'].includes(/** @type {string} */(check.condition)))throw new Error('Invalid condition');
    const checkedAt=stamp(check.checkedAt),expiresAt=stamp(item.expiresAt),checked=Date.parse(checkedAt),expires=Date.parse(expiresAt);
    if(checked>now||expires<=checked||expires>checked+300000)throw new Error('Invalid freshness');
    const destination=deliveryDestination(check.deliveryDestination);
    if(!validDiscount(check.discount,check.price))throw new Error('Invalid discount');
    const summary=costs(check);
    if(summary.missing.includes('discount')) {unverified++;continue;}
    const confirmation=check.priceConfirmation;
    if(confirmation!=null&&!matchesPriceConfirmation(confirmation,summary.total,destination,Number(check.discount??0)))throw new Error('Invalid price confirmation');
    if(check.total!==undefined&&check.total!==summary.total)throw new Error('False total');
    /** @type {Observation} */const observation={url:url.href,marketId:'CH',sourceId:source.id,status:'http-200',productMatch:true,availability:'active',checkedAt,currency:'CHF',
      seller:text(check.seller),condition:/** @type {Observation['condition']} */(check.condition),price:/** @type {number} */(check.price),
      shipping:/** @type {number|null} */(check.shipping),taxes:/** @type {number|null} */(check.taxes),imports:/** @type {number|null} */(check.imports),fees:/** @type {number|null} */(check.fees),
      delivery:check.delivery==null?null:text(check.delivery,500),deliveryDestination:destination,
      ...(check.discount==null?{}:{discount:/** @type {number} */(check.discount)}),
      ...(fromIndex||fromComparison?{productName:text(check.productName),...(check.gtin===undefined?{}:{gtin:text(check.gtin,13)})}:{}),
      ...(confirmation==null?{}:{priceConfirmation:/** @type {import('./deal-types.d.ts').PriceConfirmation} */({...record(confirmation)})}),
      total:summary.total,minimum:/** @type {number} */(summary.minimum),missing:summary.missing,
      ...(check.mpn===undefined?{}:{mpn:text(check.mpn,100)}),...(digitalKey?{digitalKey}:{})};
    const title=text(item.title),key=url.href;
    receivedOfferUrls.add(url.href);
    if(expires<=now||now-checked>=300000){stale++;continue;}
    if((knownProduct && conflictsWithCatalogRamGeneration(input.query,knownProduct)) || !acceptsOffer(observation,criteria)) {
      excluded++;continue;
    }
    if(seen.has(key))continue;seen.add(key);
    const buyerObservation=offerForDelivery(observation,criteria);
    const buyerCosts=costs(buyerObservation);
    items.push({title,url:key,source:source.name,sourceId:source.id,marketId:'CH',type:'marketplace' in source?'listing':'shop',status:'partial',check:{...buyerObservation,...buyerCosts},expiresAt,
      ...(observation.mpn?{mpn:observation.mpn}:{}),budgetStatus:criteria.maxTotal===null?'none':buyerCosts.total===null?'unknown-total':'within'});
  }
  /** @type {import('./deal-types.d.ts').Results['invalidations']} */
  let invalidations;
  if (data.invalidations !== undefined) {
    if (!Array.isArray(data.invalidations) || data.invalidations.length + data.items.length > 3) throw new Error('Invalid source updates');
    invalidations = [];
    const affected = new Set();
    for (const rawCheck of data.invalidations) {
      const check = record(rawCheck);
      const url = text(check.url, 1000);
      const checkedAt = stamp(check.checkedAt);
      const checked = Date.parse(checkedAt), completed = Date.parse(completedAt);
      if ((check.olderOnly !== undefined && check.olderOnly !== true)
        || affected.has(url) || receivedOfferUrls.has(url) || checked > completed || completed - checked >= maxObservationAge
        || !catalog.some(product => product.sources.some(source => source.url === url && source.marketId === context.marketId))) {
        throw new Error('Invalid source update');
      }
      affected.add(url);
      if (now - checked < maxObservationAge) invalidations.push({ url, checkedAt, ...(check.olderOnly ? { olderOnly: true } : {}) });
    }
  }
  if(stale&&!items.length&&!invalidations?.length)return {kind:'expired'};
  const unverifiedCriteria=unverifiedCriteriaFor(criteria,items);
  return {kind:'results',...base,items,completedAt,unconfirmed:stale+unverified+/** @type {number} */(data.unconfirmed??0),excluded:excluded+/** @type {number} */(data.excluded??0),
    ...(unverifiedCriteria.length?{unverifiedCriteria}:{}),
    ...(invalidations===undefined?{}:{invalidations}),...(missingCompleteCosts?{missingCompleteCosts}:{}),
    ...(fromIndex&&typeof indexLinks==='number'?{indexLinks}:{}),
    ...(coverage?{coverage}:{}),
    ...(data.sourceMode?{sourceMode:/** @type {'catalog'|'web'|'index'|'comparison'} */(data.sourceMode)}:{})};
}
