import { sourceFor, sources } from './sources.mjs';
import { catalog, validManufacturerPart } from '../src/deals.mjs';
const mixelSource=sources.find(source=>source.id==='shop.mixel.ch');
export function isMixelProduct(url) {
  return url.origin==='https://shop.mixel.ch'&&!url.username&&!url.password&&!url.search&&!url.hash
    && /^\/product\/[a-z0-9]+(?:-[a-z0-9]+)*-\d{5,10}$/.test(url.pathname);
}
export function offerSource(url,{mixelCandidates}={}) {
  return sourceFor(url)??(isMixelProduct(url)&&mixelCandidates?.has(url.href)?mixelSource:null);
}

function canonicalGtin(value) {
  if(typeof value!=='string'||!/^\d{12,13}$/.test(value))return null;
  const padded=value.padStart(14,'0');
  const sum=[...padded].reduce((total,digit,index)=>total+Number(digit)*(index%2===0?3:1),0);
  return sum%10===0?padded:null;
}
const hasType = (node, type) => [node?.['@type']].flat().some(value =>
  value === type || value === 'https://schema.org/' + type || value === 'http://schema.org/' + type);
const schemaName = value => typeof value === 'string'
  ? value.replace(/^https?:\/\/schema\.org\//, '') : '';
const samePage = (value, url) => {
  if (typeof value !== 'string') return false;
  try {
    const candidate = new URL(value, url);
    candidate.hash = '';
    return candidate.href === url;
  } catch { return false; }
};
const plain = value => typeof value === 'string'
  ? value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, 160) : null;

function francs(value, currency, minimum = 1) {
  if (currency !== 'CHF' || !['number', 'string'].includes(typeof value)) return null;
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(String(value));
  if (!match) return null;
  const amount = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return amount >= minimum && amount <= 100_000_000 ? amount : null;
}

function swissShipping(details) {
  if (schemaName(details?.['@type']) !== 'OfferShippingDetails'
    || Object.keys(details).some(key => !['@type', 'shippingRate', 'shippingDestination', 'deliveryTime'].includes(key))) return null;
  const { shippingDestination: region, shippingRate: rate } = details;
  // Accept only one flat Swiss rate without regional or rate conditions on the product.
  if (schemaName(region?.['@type']) !== 'DefinedRegion' || region.addressCountry !== 'CH'
    || Object.keys(region).length !== 2 || schemaName(rate?.['@type']) !== 'MonetaryAmount'
    || Object.keys(rate).length !== 3) return null;
  return francs(rate.value, rate.currency, 0);
}

export function inspectOfferEvidence(item, page, extract, now, scope) {
  let source;try{source=offerSource(new URL(item.url),scope);}catch{}
  const check = {
    marketId:source?.marketId??null,sourceId:source?.id??null,deliveryDestination:null,
    url: item.url, checkedAt: new Date(now).toISOString(), httpStatus: page.status ?? null,
    status: 'unconfirmed', availability: 'unknown', price: null, total: null, currency: null,
    seller: null, condition: null, reason: 'missing-evidence',
  };
  if(!source)return {...check,reason:'url-rejected'};
  if((Object.hasOwn(item,'marketId')&&item.marketId!==source.marketId)||(Object.hasOwn(item,'sourceId')&&item.sourceId!==source.id))return {...check,reason:'context-mismatch'};
  if ([404, 410].includes(page.status)) return { ...check, availability: 'inactive', reason: 'removed' };
  if (page.status !== 200 || typeof page.html !== 'string') {
    return { ...check, reason: page.reason ?? 'http-error' };
  }
  const mixel = source.id === 'shop.mixel.ch';
  const { visibleText, structuredData, mixelMpn: reportedPart, mixelGtins=[] } = extract(page.html, source);
  const mixelMpn = plain(reportedPart);
  if (/Der Artikel wurde erfolgreich verkauft|Dieser Artikel wurde für CHF [\d.,’' ]+ verkauft|Dieses Inserat ist nicht mehr verfügbar|Dieses Angebot ist reserviert/i.test(visibleText)) {
    return { ...check, availability: 'inactive', reason: 'closed-listing' };
  }
  if (item.source === 'Ricardo' && /Nächstes Gebot/i.test(visibleText)) {
    return { ...check, reason: 'auction-price-unclear' };
  }
  const products = [];
  const entities = [];
  for (const script of structuredData) {
    try {
      const data = JSON.parse(script);
      const nodes = [data].flat().flatMap(node => node?.['@graph'] ?? [node]);
      entities.push(...nodes);
      products.push(...nodes.filter(node => hasType(node, 'Product')));
    } catch { /* Incomplete structured data cannot confirm the offer. */ }
  }
  const matches = products.flatMap(product => {
    const offers = [product.offers].flat().filter(offer => hasType(offer, 'Offer'));
    return offers.filter(offer => samePage(offer.url ?? product.url, item.url))
      .map(offer => ({ product, offer }));
  });
  if (matches.length !== 1) return check;
  const { product, offer } = matches[0];
  let discoveredGtin;
  if (mixel) {
    const known = catalog.find(entry => entry.sources.some(link => link.url === item.url));
    // This source publishes the exact MPN in its no-script product specs and the GTIN on the same offer.
    if (!mixelMpn || (product.mpn != null && product.mpn !== mixelMpn)
      || plain(offer.seller?.name) !== source.name) return check;
    if (known) {
      if (!known.gtin13 || !/^\d{13}$/.test(product.gtin13 ?? '')) return check;
      const matchesGtin = product.gtin13 === known.gtin13;
      const matchesMpn = mixelMpn === known.mpn;
      if (!matchesGtin && !matchesMpn) return { ...check, reason: 'variant-mismatch' };
      if (!matchesGtin || !matchesMpn) return check;
      if (scope?.mixelCandidates?.has(item.url)) discoveredGtin=product.gtin13;
    } else {
      const gtins=[...mixelGtins,product.gtin13,product.gtin12,product.gtin].filter(value=>value!==undefined);
      const identities=new Set(gtins.map(canonicalGtin));
      if(!scope?.mixelCandidates?.has(item.url)||mixelGtins.length>1||identities.size!==1||identities.has(null)
        ||mixelMpn.length>100||!/^[A-Z0-9./_-]+(?: [A-Z0-9./_-]+)*$/i.test(mixelMpn)
        ||!validManufacturerPart(mixelMpn.replaceAll(' ','')))return check;
      discoveredGtin=gtins[0];
    }
  }
  const productMpn = mixel ? mixelMpn : product.mpn;
  const observedMpn = plain(productMpn);
  if (item.mpn && !observedMpn) return check;
  if (item.mpn && productMpn !== item.mpn) return { ...check, reason: 'variant-mismatch' };
  const availability = schemaName(offer.availability);
  if (['SoldOut', 'OutOfStock', 'Discontinued'].includes(availability)) {
    return { ...check, availability: 'inactive', reason: 'not-available' };
  }
  const validUntil = offer.priceValidUntil;
  if (validUntil) {
    const expiration = typeof validUntil === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(validUntil)
      ? Date.parse(validUntil + 'T23:59:59Z') : NaN;
    if (!Number.isFinite(expiration) || new Date(expiration).toISOString().slice(0, 10) !== validUntil) return check;
    if (expiration < now) return { ...check, reason: 'expired-price' };
  }
  const starts = offer.availabilityStarts;
  const ends = offer.availabilityEnds;
  if ((starts && (!Number.isFinite(Date.parse(starts)) || Date.parse(starts) > now))
    || (ends && (!Number.isFinite(Date.parse(ends)) || Date.parse(ends) <= now))) return check;
  const sellerReferences = entities.filter(node => (hasType(node, 'Store') || hasType(node, 'Organization'))
    && node['@id'] && node['@id'] === offer.seller?.['@id']);
  const sellerName = sellerReferences.length === 1 ? sellerReferences[0].name : null;
  const shipping = mixel ? swissShipping(offer.shippingDetails) : null;
  return {
    ...check, status: 'partial', availability: availability === 'InStock' ? 'active' : 'unknown',
    price: francs(offer.price, offer.priceCurrency),
    ...(shipping === null ? {} : { shipping }),
    currency: offer.priceCurrency === 'CHF' ? 'CHF' : null,
    seller: plain(typeof offer.seller === 'string' ? offer.seller : offer.seller?.name ?? sellerName),
    mpn: observedMpn,
    ...(discoveredGtin===undefined?{}:{gtin:discoveredGtin}),
    productName: plain(product.name),
    condition: new Map([['UsedCondition', 'Gebraucht'], ['NewCondition', 'Neu'],
      ['RefurbishedCondition', 'Generalüberholt'], ['DamagedCondition', 'Beschädigt']])
      .get(schemaName(offer.itemCondition ?? product.itemCondition)) ?? null,
    reason: 'page-data',
  };
}
