import { catalog } from '../../src/catalog.mjs';
import { additionalSourcesAccept,openProductsAccept } from '../../src/deal-contract.mjs';
import { createOfferSearch } from '../offer-search.mjs';
import { readServiceRequest, serializeScanReply } from '../service-contract.mjs';
import { pilotSourceDomains, sourceFor, sources } from '../sources.mjs';
import { inspectMerchantPage } from './merchant-html.mjs';
import { readText } from './read-body.mjs';
import { tavilyMerchant, TavilySearchFailure } from './tavily-search.mjs';
import { operaCalendar, scheduleAccept, scheduleMode } from '../../src/opera-schedule.mjs';
import { acceptsOffer,criteriaFor,offerForDelivery } from '../../src/criteria.mjs';
import { digitalKeyRequest } from '../../src/digital-key.mjs';
import { matchesMixelWish } from '../../src/mixel-open.mjs';
import { maxObservationAge } from '../../src/costs.mjs';
import { readOperaCalendar } from './opera-calendar.mjs';
import {comparisonAccept} from '../../src/product-comparison.mjs';
import {compareProducts} from './product-comparison.mjs';

const productSources = new Map(catalog.flatMap(product => product.sources)
  .filter(source => pilotSourceDomains.includes(source.sourceId)).map(source => [source.url, source.sourceId]));
const excludedSources = sources.filter(source => !pilotSourceDomains.includes(source.id)).map(source => source.id);
const appOrigins = new Set(['https://localhost', 'capacitor://localhost']);
const encoder = new TextEncoder();
const schedulePages = {
  concert: `${operaCalendar}?filter=3`,
  opera: `${operaCalendar}?filter=1`,
  // The organiser's concert filter omits chamber concerts in the Spiegelsaal.
  chamber: operaCalendar,
};

async function checkMerchant(item, fetchMerchant, signal, scope) {
  try {
    const sourceTimeout=scope?.comparison&&item.sourceId==='officemarkt.ch'?5000:2500;
    const response = await fetchMerchant(item.url, {
      method: 'GET', redirect: 'manual', credentials: 'omit', cache: 'no-store',
      signal: AbortSignal.any([signal, AbortSignal.timeout(sourceTimeout)]),
      headers: { 'User-Agent': 'UDI/0.1 (offer verification)', Accept: 'text/html' },
    });
    if (response.status !== 200 || response.redirected || !/^text\/html(?:\s*;|$)/i.test(response.headers.get('content-type') ?? '')) {
      void response.body?.cancel().catch(() => {});
      return inspectMerchantPage(item, { status: response.status, reason: 'unsupported-response' },Date.now(),scope);
    }
    const html = await readText(response, 1_048_576);
    return inspectMerchantPage(item, { status: 200, html },Date.now(),scope);
  } catch {
    return inspectMerchantPage(item, { reason: 'fetch-failed' },Date.now(),scope);
  }
}

// The operator supplies authentication and a global source admission check.
// This module has no listener, credentials or default live deployment.
export function createPilotWorker({ authenticate, reserve, fetchMerchant = globalThis.fetch, webSearch = null,mixelIndex=null,
  compareEnabled=true,webCandidates=null,lookups=[] } = {}) {
  if (typeof authenticate !== 'function' || typeof reserve !== 'function' || typeof fetchMerchant !== 'function') {
    throw new Error('Pilot authentication, source budget and transport are required');
  }
  return async function handleSearch(request) {
    const url = new URL(request.url);
    const origin = request.headers.get('origin');
    const headers = new Headers({
      'Content-Type': 'application/vnd.udi.deals.v1+json',
      'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin, Accept',
    });
    if (appOrigins.has(origin)) headers.set('Access-Control-Allow-Origin', origin);
    const reject = (status, kind = 'unavailable') =>
      new Response(JSON.stringify({ kind }), { status, headers });
    const uncovered = (reason = 'coverage') => {
      headers.set('X-UDI-Search-Reason', reason);
      return reject(422, 'outside-catalog');
    };
    if (url.pathname !== '/api/v1/search' || url.search) return reject(404);
    if (origin !== null && !appOrigins.has(origin)) return reject(403, 'access-denied');
    if (request.method === 'OPTIONS') {
      const requested = (request.headers.get('access-control-request-headers') ?? '')
        .toLowerCase().split(',').map(name => name.trim()).filter(Boolean);
      if (!appOrigins.has(origin) || request.headers.get('access-control-request-method') !== 'POST'
        || requested.some(name => !['authorization', 'content-type', 'accept'].includes(name))) return reject(403, 'access-denied');
      headers.set('Access-Control-Allow-Methods', 'POST');
      headers.set('Access-Control-Allow-Headers', 'authorization, content-type, accept');
      if (mixelIndex) headers.set('X-UDI-Search-Profile', 'open-products');
      if (compareEnabled) headers.set('X-UDI-Comparison-Profile', 'compare-products');
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== 'POST') return reject(405, 'invalid');
    if (request.headers.has('cookie')) return reject(403, 'access-denied');
    const token = /^Bearer ([-A-Za-z0-9._~+/]+=*)$/.exec(request.headers.get('authorization') ?? '')?.[1];
    if (!token || token.length > 4096) return reject(401, 'authentication-required');
    if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get('content-type') ?? '')) return reject(415, 'invalid');
    if (Number(request.headers.get('content-length')) > 2048) return reject(413, 'invalid');

    const startedAt=Date.now();
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(8000)]);
    let subject;
    try { subject = await authenticate(token, { signal }); }
    catch { return reject(signal.aborted ? 504 : 503); }
    if (!subject) return reject(401, 'authentication-required');
    let envelope;
    try { envelope = readServiceRequest(JSON.parse(await readText(request, 2048))); }
    catch (error) { return reject(error instanceof RangeError ? 413 : 400, 'invalid'); }

    const mode = scheduleMode(envelope.input.query);
    if ((request.headers.get('accept') === scheduleAccept) !== Boolean(mode)) return uncovered('query-profile');
    if (mode) {
      try {
        const allowed = await reserve({ sourceId: 'opernhaus.ch', subject, requestId: envelope.requestId, signal });
        if (!allowed) {
          headers.set('Retry-After', '60');
          return reject(429, 'busy');
        }
        const page = await fetchMerchant(schedulePages[mode], {
          method: 'GET', redirect: 'manual', credentials: 'omit', cache: 'no-store',
          signal: AbortSignal.any([signal, AbortSignal.timeout(3000)]),
          headers: { 'User-Agent': 'UDI/0.1 (schedule verification)', Accept: 'text/html' },
        });
        if (page.status !== 200 || page.redirected || !/^text\/html(?:\s*;|$)/i.test(page.headers.get('content-type') ?? '')) {
          void page.body?.cancel().catch(() => {});
          return reject(503);
        }
        const html = await readText(page, 512_000);
        const now = Date.now();
        const criteria = criteriaFor(envelope.input);
        const items = readOperaCalendar(html, mode, criteria, now);
        const {marketId,deliveryCountry,currency} = envelope.input;
        return new Response(JSON.stringify({schemaVersion:1,requestId:envelope.requestId,kind:'events',
          dataMode:'live',marketId,deliveryCountry,currency,mode,criteria,items,completedAt:new Date(now).toISOString()}), { headers });
      } catch {
        return reject(signal.aborted ? 504 : 503);
      }
    }

    const admission = new Map();
    const accept=request.headers.get('accept');
    const allowComparison=accept===comparisonAccept;
    const allowIndex=accept===openProductsAccept;
    const indexCriteria=allowIndex&&mixelIndex&&criteriaFor(envelope.input);
    const indexAvailable=indexCriteria&&envelope.input.scope!=='secondhand'&&indexCriteria.condition!=='used'
      && digitalKeyRequest(envelope.input.query)===undefined;
    const search = createOfferSearch({
      excludedSources, webSearch:indexAvailable?null:webSearch,
      verify: async (item) => {
        const sourceId = productSources.get(item.url) ??
          (webSearch && sourceFor(new URL(item.url))?.id === tavilyMerchant ? tavilyMerchant : null);
        if (!sourceId || sourceId !== item.sourceId) return inspectMerchantPage(item, { reason: 'missing-evidence' });
        // At most one detail request per allowed merchant in a search.
        if (admission.has(sourceId)) return inspectMerchantPage(item, { reason: 'source-cooldown' });
        let allowed;
        try {
          allowed = await reserve({ sourceId, subject, requestId: envelope.requestId, signal });
        } catch {
          admission.set(sourceId, 'failed');
          return inspectMerchantPage(item, { reason: 'fetch-failed' });
        }
        admission.set(sourceId, allowed === true ? 'allowed' : 'limited');
        if (allowed !== true) return inspectMerchantPage(item, { reason: 'source-cooldown' });
        signal.throwIfAborted();
        return checkMerchant(item, fetchMerchant, signal);
      },
    });
    try {
      if(allowComparison&&!compareEnabled)return uncovered('query-profile');
      const additionalSources=allowComparison||allowIndex||accept===additionalSourcesAccept;
      const physicalComparison=allowComparison&&envelope.input.scope!=='secondhand'
        &&criteriaFor(envelope.input).condition!=='used'&&digitalKeyRequest(envelope.input.query)===undefined;
      let result=physicalComparison?await compareProducts(envelope.input,{
        webCandidates,lookups,mixelIndex,
        signal:AbortSignal.any([request.signal,AbortSignal.timeout(Math.max(1,7500-(Date.now()-startedAt)))]),
        reserve:({sourceId,signal})=>reserve({sourceId,subject,requestId:envelope.requestId,signal}),
        verify:(item,signal,scope)=>checkMerchant(item,fetchMerchant,signal,scope),
      }):await search(envelope.input,{subject,requestId:envelope.requestId,signal,additionalSources});
      if(indexAvailable&&result.kind==='outside-catalog') {
        const {candidates,intent,part}=mixelIndex.find(envelope.input.query);
        const {marketId,deliveryCountry,currency}=envelope.input;
        result={kind:'results',sourceMode:'index',indexLinks:mixelIndex.coverage.indexedLinks,marketId,deliveryCountry,currency,
          criteria:indexCriteria,items:[],unconfirmed:0,excluded:0,completedAt:new Date().toISOString()};
        if(candidates.length) {
          const item={url:candidates[0].url,source:'MIXEL Shop',sourceId:'shop.mixel.ch',marketId,
            type:'shop',status:'partial',...(part&&{mpn:part})};
          if(!await reserve({sourceId:item.sourceId,subject,requestId:envelope.requestId,signal})) {
            headers.set('Retry-After','60');
            return reject(429,'busy');
          }
          signal.throwIfAborted();
          const check=await checkMerchant(item,fetchMerchant,signal,mixelIndex.scope);
          signal.throwIfAborted();
          const now=Date.now();
          result.completedAt=new Date(now).toISOString();
          if(!check.httpStatus||check.httpStatus>=500||[403,429].includes(check.httpStatus))return reject(502,'unavailable');
          if(check.availability!=='inactive') {
            if(check.status!=='partial'||check.availability!=='active'||!check.gtin||!check.price
              ||!matchesMixelWish(intent,check.productName??'',check.mpn??''))result.unconfirmed=1;
            else if(!acceptsOffer(check,indexCriteria)) {
              result.excluded=1;
              if(indexCriteria.completeCostsOnly&&acceptsOffer(check,{...indexCriteria,completeCostsOnly:false}))result.missingCompleteCosts=1;
            } else {
              result.items.push({...item,title:check.productName,mpn:check.mpn,check:offerForDelivery(check,indexCriteria),
                expiresAt:new Date(Date.parse(check.checkedAt)+maxObservationAge).toISOString()});
            }
          }
        }
      }
      if (result.kind === 'outside-catalog') return uncovered(result.reason);
      if (result.kind === 'unavailable') {
        const statuses = [...admission.values()];
        if (!statuses.includes('allowed')) {
          if (statuses.includes('failed')) return reject(503);
          if (statuses.includes('limited')) {
            headers.set('Retry-After', '60');
            return reject(429, 'busy');
          }
        }
        return reject(502);
      }
      const payload = JSON.stringify(serializeScanReply(result,envelope,Date.now(),allowIndex,allowComparison));
      if (encoder.encode(payload).byteLength > 65536) return reject(502);
      return new Response(payload, { status: 200, headers });
    } catch (error) {
      if (error instanceof TavilySearchFailure) {
        if (error.status === 422) return uncovered(error.reason);
        if (error.status === 429) return reject(429, 'busy');
        return reject(error.status);
      }
      return reject(signal.aborted ? 504 : 502);
    }
  };
}
