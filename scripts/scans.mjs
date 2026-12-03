import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile, unlink } from 'node:fs/promises';
import { dirname } from 'node:path';
import { catalog, matchesMerchantProduct, maxObservationAge, validManufacturerPart } from '../src/deals.mjs';
import { costs } from '../src/costs.mjs';
import { acceptsOffer, offerForDelivery, requestedPostalCode, unverifiedCriteriaFor } from '../src/criteria.mjs';
import {activeMarket,searchContext} from '../src/markets.mjs';
import {sourceFor} from './sources.mjs';
import {matchesDigitalKey} from '../src/digital-key.mjs';

const journals = new Map();
const interruptedChecks = new Set([
  'fetch-failed', 'source-cooldown', 'address-rejected', 'redirect', 'unsupported-response', 'missing-evidence',
]);
const negativeEvidence = new Set(['variant-mismatch', 'expired-price']);
const inactiveEvidence = new Set(['removed', 'closed-listing', 'not-available']);

function sourceFailed({ httpStatus, reason }) {
  return interruptedChecks.has(reason) || httpStatus === 403 || httpStatus === 429
    || (httpStatus >= 500 && httpStatus < 600);
}

async function saveScan(path, record, signal) {
  const previous = journals.get(path) ?? Promise.resolve();
  const pending = previous.catch(() => {}).then(async () => {
    signal?.throwIfAborted();
    let history = [];
    try {
      history = JSON.parse(await readFile(path, 'utf8'));
      if (!Array.isArray(history)) throw new Error('Invalid verification history');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    signal?.throwIfAborted();
    await mkdir(dirname(path), { recursive: true });
    signal?.throwIfAborted();
    const temporary = path + '.' + randomUUID() + '.tmp';
    try {
      await writeFile(temporary, JSON.stringify([...history.slice(-199), record]), { mode: 0o600, signal });
      signal?.throwIfAborted();
      await rename(temporary, path);
    } finally {
      await unlink(temporary).catch(error => {
        if (error.code !== 'ENOENT') throw error;
      });
    }
  });
  journals.set(path, pending);
  try { await pending; } finally {
    if (journals.get(path) === pending) journals.delete(path);
  }
}

export async function scan(discovery, { verify, journalPath, now = Date.now, signal } = {}) {
  signal?.throwIfAborted();
  if (discovery.kind !== 'results') return discovery;
  const context=searchContext(discovery);
  const criteria = discovery.criteria ?? {};
  const postalCode = requestedPostalCode(criteria.deliveryLocation);
  const deliveryDestination = postalCode ? {country:context.deliveryCountry,postalCode} : null;
  const checks = [];
  const invalidations = [];
  const items = [];
  let excluded = 0;
  let disproved = 0;
  let missingCompleteCosts = 0;
  let interrupted = false;
  let evidence = false;
  // Bound detail-page requests independently of the number of search results.
  const candidates = discovery.items.slice(0, 3);
  for (const candidate of candidates) {
    signal?.throwIfAborted();
    let check;
    let source;try{source=sourceFor(new URL(candidate.url));}catch{}
    const matching=source?.marketId===context.marketId && (!Object.hasOwn(candidate,'marketId')||candidate.marketId===context.marketId)
      && (!Object.hasOwn(candidate,'sourceId')||candidate.sourceId===source.id);
    const knownProduct=catalog.find(product=>product.sources.some(entry=>{
      const known=new URL(entry.url);let target;try{target=new URL(candidate.url);}catch{return false;}
      return known.hostname.replace(/^www\./,'')===target.hostname.replace(/^www\./,'')&&known.pathname===target.pathname;
    }));
    try { if(matching)check = await verify?.(candidate, {signal, deliveryDestination}); } catch { interrupted = true; }
    signal?.throwIfAborted();
    const checkedAt = typeof check?.checkedAt === 'string' ? Date.parse(check.checkedAt) : NaN;
    const currentTime = now();
    const current = Number.isFinite(checkedAt) && checkedAt <= currentTime && currentTime - checkedAt < maxObservationAge;
    const record = check ?? {
      marketId:source?.marketId??null,sourceId:source?.id??null,
      url: candidate.url, checkedAt: new Date(currentTime).toISOString(),
      status: 'unconfirmed', availability: 'unknown', reason: 'not-checked',
    };
    checks.push(record);
    const sourceCheck = matching && current && check.marketId===context.marketId
      && check.sourceId===source.id && check.url===candidate.url;
    const canonicalOffer = knownProduct?.sources.some(entry => entry.url === candidate.url);
    if (sourceCheck) {
      if (sourceFailed(check)) interrupted = true;
      else {
        const contradicted = check.availability === 'inactive' || negativeEvidence.has(check.reason);
        if (check.status === 'partial' || contradicted) evidence = true;
        // A mismatch against the user's requested part is not a mismatch against the canonical listing.
        const matchesCatalogRequest = candidate.mpn === knownProduct?.mpn;
        if (contradicted && (check.availability === 'inactive' || matchesCatalogRequest)
          && [200, 404, 410].includes(check.httpStatus)
          && canonicalOffer) {
          invalidations.push({ url: candidate.url, checkedAt: check.checkedAt });
        }
        if (negativeEvidence.has(check.reason) || (check.availability === 'inactive' && inactiveEvidence.has(check.reason))) {
          disproved++;
          continue;
        }
      }
    }
    if (sourceCheck && check.status==='partial' && check.productMatch!==false
      && (!candidate.mpn || check.mpn===candidate.mpn) && (!knownProduct || check.mpn===knownProduct.mpn)
      && check.httpStatus === 200 && check.currency === activeMarket.currency
      && check.availability === 'active' && Number.isSafeInteger(check.price) && check.price > 0
      && check.price <= 100_000_000) {
      if ((source.digitalKey || discovery.digitalKey || check.digitalKey!==undefined)
        && (!source.digitalKey || check.condition!=='Neu' || !matchesDigitalKey(check.digitalKey,discovery.digitalKey))) continue;
      if (check.discount != null && costs(check).missing.includes('discount')) continue;
      const buyerCheck = offerForDelivery(check,criteria);
      const summary = costs(buyerCheck);
      const accepted = acceptsOffer(check, criteria);
      const meetsBasicCriteria = accepted || (criteria.completeCostsOnly
        && acceptsOffer(check, {...criteria,completeCostsOnly:false}));
      let identifiedCandidate = candidate;
      if (meetsBasicCriteria && discovery.query && !knownProduct && !source.marketplace && !source.digitalKey) {
        if (!validManufacturerPart(check.mpn) || !matchesMerchantProduct(discovery.query,check.productName,check.mpn)) {
          checks[checks.length - 1] = {...record,status:'unconfirmed',reason:'identity-unverified'};
          continue;
        }
        identifiedCandidate = {...candidate,title:check.productName,mpn:check.mpn};
      }
      if (!accepted) {
        excluded++;
        const identified = identifiedCandidate.mpn && check.seller
          && (typeof check.condition === 'string' || (check.condition === null && source.id === 'shop.mixel.ch'));
        if (identified && meetsBasicCriteria) missingCompleteCosts++;
        if (canonicalOffer) invalidations.push({ url: candidate.url, checkedAt: check.checkedAt, olderOnly: true });
        continue;
      }
      items.push({ ...identifiedCandidate, status: 'partial', check: { ...buyerCheck, ...summary },
        budgetStatus: criteria.maxTotal == null ? 'none' : summary.total === null ? 'unknown-total' : 'within',
        expiresAt: new Date(checkedAt + maxObservationAge).toISOString() });
    }
  }
  signal?.throwIfAborted();
  if (journalPath && checks.length) await saveScan(journalPath, {
    ...context,
    id: randomUUID(), completedAt: new Date(now()).toISOString(), checks,
  }, signal);
  signal?.throwIfAborted();
  // Source downtime with no usable evidence is an interrupted search.
  if (interrupted && !evidence && !items.length) return { kind: 'unavailable' };
  const unverifiedCriteria=unverifiedCriteriaFor(criteria,items);
  return { kind: 'results',...context,items, unconfirmed: discovery.items.length - items.length - excluded - disproved,
    ...(unverifiedCriteria.length?{unverifiedCriteria}:{}),
    excluded, ...(missingCompleteCosts ? { missingCompleteCosts } : {}),
    criteria: discovery.criteria, attemptedUrls: candidates.map(candidate => candidate.url), invalidations,
    completedAt: new Date(now()).toISOString() };
}
