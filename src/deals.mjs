import {catalog} from './catalog.mjs';
import { costs, maxObservationAge, priceStatus } from './costs.mjs';
import { acceptsOffer, offerForDelivery, unverifiedCriteriaFor, withoutBudget, withoutRefinements } from './criteria.mjs';
import {activeMarket} from './markets.mjs';
export {catalog};
export { costFields, isAmount, maxObservationAge } from './costs.mjs';

export function validManufacturerPart(value) {
  return typeof value === 'string' && /^(?=[A-Z0-9./_-]*[0-9])[A-Z0-9][A-Z0-9./_-]{1,99}$/i.test(value);
}

export function partNumbers(value) {
  return [...value.toUpperCase().matchAll(/\b(?:[A-Z]{2,6}-[A-Z0-9]{5,}(?:\/[A-Z0-9]+)?|[A-Z]{2,6}\d[A-Z0-9]{3,}\/[A-Z0-9]+|\d{3}-\d{6})\b/g)]
    .map(match => match[0]).filter(value => /\d/.test(value));
}

function tokens(value) {
  return value.toLowerCase().normalize('NFC')
    .replace(/\bfernsehgerät(?:en?|s)?\b/g, 'fernseher')
    .replace(/\b([1-9]\d*)000\s*gb\b/g, '$1tb')
    .replace(/(\d+)\s*(tb|gb)\b/g, '$1$2')
    .replace(/\b(so|r|u)[ -]dimm\b/g, '$1dimm')
    .replace(/\bm\.2\b/g, 'm2').match(/[\p{L}\d]+/gu) ?? [];
}

// Strip only complete request introductions. Variant words must match a whole catalog qualifier.
const germanRequest = /^(?:(?:bitte )?(?:(?:ich )?suche(?: nach| mir)?|such mir|zeige? mir|ich brauche|ich möchte(?: kaufen)?|finde(?: mir)?) (?:(?:ein(?:e[nrms]?)?|den|die|das) )?|ein(?:e[nrms]?)? )/u;
const englishRequest = /^(?:i am looking for|i['’]m looking for|i need|i want(?: to buy)?|find(?: me)?) (?:an? |the )?/u;

function requestedProduct(value) {
  const text=value.normalize('NFC').toLowerCase().replace(/\s+/gu, ' ');
  return text.replace(germanRequest,'').replace(englishRequest,'');
}

export function merchantWords(value) {
  return tokens(value.toLowerCase().normalize('NFC')
    .replace(/\busb[ -]?([abc])\b/g, 'usb$1')
    .replace(/\b(?:portable|extern(?:e|en|er|es)?)\b/g, 'portable')
    .replace(/\b(?:mit|with)\b/g, ' '));
}

export function merchantProductIntent(query) {
  const productRequest = requestedProduct(withoutRefinements(query));
  if (/(?:^|[^\p{L}\d])[-−][\p{L}\d]/u.test(productRequest)
    || /\b(?:ohne|kein[a-z]*|nicht|without|not|no|excluding|except|oder|or|statt)\b/u.test(productRequest)) return null;
  const identifiers = [...new Set(partNumbers(productRequest))];
  const terms = merchantWords(identifiers.reduce((remaining,part)=>remaining.replaceAll(part.toLowerCase(),' '),productRequest));
  return {identifiers,terms};
}

// Only require terms which the shop actually identifies on the concrete product.
export function matchesMerchantProduct(query, name, mpn) {
  if (typeof name !== 'string' || typeof mpn !== 'string') return false;
  const intent=merchantProductIntent(query);
  if(!intent||intent.identifiers.some(part=>part!==mpn.toUpperCase()))return false;
  const {identifiers,terms:needed}=intent;
  const proved = new Set(merchantWords(name));
  return (needed.length > 0 || identifiers.length > 0) && needed.every(word => proved.has(word));
}

export function search(query) {
  const request = requestedProduct(withoutBudget(query));
  // A minus attached to a search term expresses exclusion. Keep internal MPN hyphens.
  if (/(?:^|[^\p{L}\d])[-−][\p{L}\d]/u.test(request)) return [];
  const identifiers = partNumbers(request);
  const queryWords = ' ' + tokens(request).join(' ') + ' ';
  return catalog.filter(product => {
    if (identifiers.some(identifier => identifier !== product.mpn)) return false;
    const qualifier = product.qualifiers?.find(phrase => queryWords.includes(' ' + phrase + ' '));
    const remaining = (qualifier ? queryWords.replace(' ' + qualifier + ' ', ' ') : queryWords).trim();
    const available = new Set(tokens(product.terms + ' ' + product.mpn));
    const words = new Set(remaining.split(' '));
    if (!remaining || [...words].some(word => !available.has(word))) return false;
    const named = [product.model, product.mpn].some(identity => tokens(identity).every(word => words.has(word)));
    return named || (product.lookupGroups?.every(group =>
      group.some(phrase => queryWords.includes(' ' + phrase + ' '))) ?? false);
  });
}

export function conflictsWithCatalogRamGeneration(query, product) {
  if (product.category !== 'ram') return false;
  const generation = /\bddr[3-5]l?\b/i.exec(product.variant)?.[0].toLowerCase();
  if (!generation) return false;
  const mentions = [...query.toLowerCase().matchAll(/\b(?:(ohne|kein(?:e[nrms]?)?|nicht|statt|without|no|not|instead of)\s+)?(ddr[3-5]l?)\b/g)];
  if (mentions.some(([, exclusion, version]) => exclusion && version === generation)) return true;
  const requested = mentions.filter(([, exclusion]) => !exclusion);
  return requested.length > 0 && !requested.some(([, , version]) => version === generation);
}

export function conflictsWithCatalogCapacity(query, product) {
  const words = tokens(withoutBudget(query));
  const model = tokens(product.model).join(' ');
  if (!(' ' + words.join(' ') + ' ').includes(' ' + model + ' ')) return false;
  const isCapacity = word => /^[1-9]\d*tb$/.test(word);
  const capacity = tokens(product.variant).find(isCapacity);
  const requested = words.filter(isCapacity);
  return Boolean(capacity && requested.length && !requested.includes(capacity));
}

export function directLink(url, product) {
  return product.sources.find(source => source.url === url)?.url ?? null;
}

const timestamp = value => typeof value === 'string'
  && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(value)
  ? Date.parse(value) : NaN;

export function assess(product, source, observation, now = Date.now()) {
  const result = { ...source, state: 'partial', total: null, observation: null };
  if (!observation) return result;
  if(source.marketId!==activeMarket.id || observation.marketId!==source.marketId || observation.sourceId!==source.sourceId)return {...result,state:'unconfirmed'};
  if (observation.mpn !== product.mpn || observation.seller !== source.seller
    || observation.url !== source.url || observation.finalUrl !== source.url
    || !directLink(source.url, product)) return { ...result, state: 'unconfirmed' };

  const checkedAt = timestamp(observation.checkedAt);
  if (!Number.isFinite(checkedAt) || checkedAt > now || now - checkedAt >= maxObservationAge) return result;
  if (observation.currency !== activeMarket.currency) return result;
  result.observation = observation;
  if (!['in-stock', 'out-of-stock'].includes(observation.stock)
    || typeof observation.delivery !== 'string' || !observation.delivery.trim()
    || costs(observation).total === null) return result;

  const { total } = costs(observation);
  return { ...result, state: 'verified', total, observation };
}

export function compare(product, observations, now = Date.now(), criteria = {}) {
  const offers = product.sources.map(source => {
    const candidates = observations.filter(row => row?.url === source.url);
    const times = candidates.map(row => timestamp(row.checkedAt));
    const latest = times.reduce((max, time) => Math.max(max, time), -Infinity);
    const newest = candidates.filter((_, index) => times[index] === latest);
    const offer = assess(product, source, newest.length === 1 ? newest[0] : null, now);
    return { ...offer, excluded: !acceptsOffer(offer.observation, criteria) };
  });
  const eligible = offers.filter(offer => {
    if (offer.excluded || offer.state !== 'verified' || offer.observation.stock !== 'in-stock') return false;
    const check = offerForDelivery(offer.observation,criteria);
    return priceStatus(check,now) === 'confirmed'
      && !unverifiedCriteriaFor(criteria,[{check}]).some(item => item.kind === 'must-have');
  }).sort((left, right) => left.total - right.total);
  const bases = eligible.map(offer => {
    const { condition, deliveryDestination: destination } = offer.observation;
    if (!['Neu', 'Gebraucht', 'Generalüberholt', 'Beschädigt'].includes(condition)
      || destination?.country !== activeMarket.deliveryCountry || typeof destination.postalCode !== 'string'
      || !/^[1-9]\d{3}$/.test(destination.postalCode)) return null;
    return condition + '|' + destination.country + '|' + destination.postalCode;
  });
  const comparisonStatus = eligible.length < 2 ? 'insufficient'
    : bases.some(basis => basis === null) ? 'missing-basis'
    : new Set(bases).size !== 1 ? 'different-basis'
    : eligible[0].total === eligible[1].total ? 'same-price' : 'price-advantage';
  const recommendation = comparisonStatus === 'price-advantage' ? eligible[0] : null;
  const priceAdvantage = recommendation ? {
    marketId:activeMarket.id,currency:activeMarket.currency,
    status: 'possible', amount: eligible[1].total - recommendation.total,
    referenceSeller: eligible[1].seller, referenceUrl: eligible[1].url,
    referenceTotal: eligible[1].total, offerTotal: recommendation.total,
    condition: recommendation.observation.condition,
    deliveryDestination: { ...recommendation.observation.deliveryDestination },
    checkedAt: new Date(Math.min(...eligible.map(offer => timestamp(offer.observation.checkedAt)))).toISOString(),
    comparedAt: new Date(now).toISOString(),
  } : null;
  return { offers, recommendation, priceAdvantage, comparisonStatus };
}
