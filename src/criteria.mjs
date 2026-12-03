import { costs, matchesPriceConfirmation } from './costs.mjs';
import { activeMarket, searchContext } from './markets.mjs';
import { catalog } from './catalog.mjs';

export const refinementFields = /** @type {const} */ (['deliveryLocation', 'allowAlternatives', 'mustHave', 'preferences']);

const deliveryLocationPattern = /^(?:[1-9]\d{3}(?: [\p{L}\p{M}][\p{L}\p{M} .'’\-]*)?|[\p{L}\p{M}][\p{L}\p{M} .'’\-]*)$/u;
const deliveryClause = /\b(?:(?:versand|lieferung)\s+nach|(?:shipping|delivery)\s+to)\s+([^\r\n,;!?]+)(?=[\r\n,;!?]|$)/giu;
const moduleClause = /(?:^|[,;]\s*)(?:(?:kein(?:e|en)?|no|not)\s+\d{1,2}\s+(?:riegel|module(?:s)?|sticks?|dimms?))(?=\s*[,;.!?]|\s*$)/giu;

function refinementText(value, max, name) {
  if (value === undefined) return '';
  if (typeof value !== 'string' || value.length > max
    || /https?:\/\/|www\.|[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/i.test(value)) {
    throw new Error(name);
  }
  return value.trim().replace(/\s+/gu, ' ');
}

function deliveryMentions(query) {
  return [...query.matchAll(deliveryClause)].filter(match =>
    match[1].length <= 60 && deliveryLocationPattern.test(match[1].trim().replace(/\s+/gu, ' '))
      && !/\b(?:kein(?:e|en)?|ohne|no|without)\s*$/iu.test(query.slice(0, match.index)));
}

export function withoutRefinements(query) {
  const draft = withoutBudget(query);
  let product = draft;
  const mentions = [...deliveryMentions(draft), ...draft.matchAll(moduleClause)].sort((a,b) => b.index - a.index);
  for (const match of mentions) product = product.slice(0, match.index) + ' ' + product.slice(match.index + match[0].length);
  return product.replace(/^[\s,;]+|[\s,;]+$/g, '').trim();
}

export function refinementsFor(input) {
  const explicitLocation = refinementText(input.deliveryLocation, 60, 'Gib einen Schweizer Ort oder eine vierstellige PLZ ein.');
  if (explicitLocation && !deliveryLocationPattern.test(explicitLocation)) {
    throw new Error('Gib einen Schweizer Ort oder eine vierstellige PLZ ein.');
  }
  if (input.allowAlternatives !== undefined && typeof input.allowAlternatives !== 'boolean') {
    throw new Error('Die Option für Alternativen ist ungültig.');
  }
  const inferredLocation = input.deliveryLocation === undefined
    ? deliveryMentions(withoutBudget(input.query))[0]?.[1].trim().replace(/\s+/gu,' ').replace(/\.$/u, '') : '';
  const deliveryLocation = explicitLocation || inferredLocation;
  const moduleCriteria = input.mustHave === undefined
    ? Array.from(input.query.matchAll(moduleClause), ([clause]) =>
      clause.replace(/^[,;]\s*/u, '').trim().replace(/\s+/gu, ' ')).join('; ')
    : input.mustHave;
  const mustHave = refinementText(moduleCriteria, 120, 'Beschreibe Muss-Kriterien mit höchstens 120 Zeichen ohne Webadresse.');
  const preferences = refinementText(input.preferences, 120, 'Beschreibe Wünsche mit höchstens 120 Zeichen ohne Webadresse.');
  return {
    ...(deliveryLocation || input.deliveryLocation !== undefined ? {deliveryLocation:deliveryLocation ?? ''} : {}),
    ...(input.allowAlternatives ? {allowAlternatives: true} : {}),
    ...(mustHave || input.mustHave !== undefined ? {mustHave:mustHave ?? ''} : {}),
    ...(preferences ? {preferences} : {}),
  };
}

export function requestedPostalCode(location = '') {
  return /^([1-9]\d{3})(?: |$)/u.exec(location)?.[1] ?? null;
}

function matchesDelivery(observation, location) {
  const postalCode = requestedPostalCode(location);
  const destination = observation?.deliveryDestination;
  return Boolean(postalCode && destination?.country === activeMarket.deliveryCountry && destination.postalCode === postalCode);
}

export function offerForDelivery(observation, criteria = {}) {
  if (!observation || !criteria.deliveryLocation || matchesDelivery(observation, criteria.deliveryLocation)) return observation;
  return {...observation, shipping:null, taxes:null, imports:null, fees:null, total:null,
    delivery:null, deliveryDestination:null, discount:undefined, priceConfirmation:undefined};
}

function excludedModuleCounts(criteria) {
  const matches = (criteria.mustHave ?? '').split(/\s*[,;]\s*/u).map(clause =>
    /^(?:kein(?:e|en)?|no|not)\s+([1-9]\d?)\s+(?:riegel|module(?:s)?|sticks?|dimms?)[.!?]?$/iu.exec(clause));
  return matches.every(match => match !== null) ? matches.map(match => Number(match[1])) : [];
}

export function knownRamModuleCount(observation) {
  if (!observation?.mpn) return null;
  const product = catalog.find(item => item.moduleCount && item.mpn === observation.mpn
    && item.sources.some(source => source.url === observation.url && source.sourceId === observation.sourceId
      && source.marketId === observation.marketId));
  return product?.moduleCount ?? null;
}

export function unverifiedCriteriaFor(criteria, offers = []) {
  /** @type {import('./deal-types.d.ts').UnverifiedCriterion[]} */
  const missing = [];
  if (criteria.deliveryLocation && (!offers.length || offers.some(offer => !matchesDelivery(offer.check, criteria.deliveryLocation)))) {
    missing.push({kind:'delivery', value:criteria.deliveryLocation});
  }
  if (criteria.mustHave) {
    const excluded = excludedModuleCounts(criteria);
    const verified = excluded.length > 0 && offers.length > 0 && offers.every(({check}) => {
      const count = knownRamModuleCount(check);
      return count !== null && !excluded.includes(count);
    });
    if (!verified) missing.push({kind:'must-have', value:criteria.mustHave});
  }
  if (criteria.preferences) missing.push({kind:'preference', value:criteria.preferences});
  return missing;
}

const foreignCurrencyCodes = new Set(Intl.supportedValuesOf('currency').filter(code=>code!=='CHF'));
function foreignCurrencyIn(query) {
  const codes=query.matchAll(/\b([a-z]{3})\s*\d|\d\s*([a-z]{3})\b/gi);
  return [...codes].some(match=>foreignCurrencyCodes.has((match[1]??match[2]).toUpperCase()))
    || /(?:\b(?:Euro|dollars?|pounds?)\s*\d|\d\s*(?:Euro|dollars?|pounds?)\b|[$€£]\s*\d|\d\s*[$€£])/i.test(query);
}

function amount(value) {
  if (typeof value !== 'string' || !/^(?:\d{1,3}(?:['’]\d{3})+|\d{1,7})(?:[.,]\d{1,2})?$/.test(value)) {
    throw new Error('Gib das Budget in CHF mit höchstens zwei Nachkommastellen ein.');
  }
  const [whole, fraction = ''] = value.replace(/['’]/g, '').replace(',', '.').split('.');
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (result <= 0 || result > 100_000_000) throw new Error('Das Budget muss zwischen CHF 0.01 und CHF 1’000’000 liegen.');
  return result;
}

function budgetMentions(query) {
  const expression = /\b(bis(?:\s+zu)?|budget|maximal|max\.?|höchstens|unter|up\s+to|under|at\s+most|maximum)\s*[:]?\s+(?:(?:CHF|Fr\.?)\s*)?([\d'’]+(?:[.,]\d+)?)\s*(CHF|Franken|Fr\.?)?(?=$|[\s,.!?])/giu;
  const mentions = [];
  for (const match of query.matchAll(expression)) {
    const tail = query.slice(match.index + match[0].length);
    if (!match[3] && /^\s*(?:TB|GB|MB|RAM|MHz|GHz|Watt|km|EUR|Euro|€|%|Zoll)\b/i.test(tail)) continue;
    mentions.push(match);
  }
  return mentions;
}

function budgetFrom(query) {
  const budgets = budgetMentions(query).map(match =>
    amount(match[2]) - (['unter','under'].includes(match[1].toLowerCase()) ? 1 : 0));
  return budgets.length ? Math.min(...budgets) : null;
}

export function withoutBudget(query) {
  let result = query;
  for (const match of budgetMentions(query).reverse()) {
    result = result.slice(0, match.index) + ' ' + result.slice(match.index + match[0].length);
  }
  return result.trim();
}

export function criteriaFor(input) {
  searchContext(input);
  const query = input.query;
  if(foreignCurrencyIn(query))throw new Error('Der Pilot unterstützt Budgets nur in CHF. Andere Währungen werden nicht automatisch umgerechnet.');
  const newOnly = /\b(?:(?:nicht|kein(?:e|en|er|es)?) gebraucht\w*|nur neu(?:ware)?|neu(?:er|en|e|es)? (?:gaming[- ]?)?(?:pc|ssd|speicher|grafikkarte)|(?:not|no)\s+used|new(?:\s+only)?\s+(?:gaming[- ]?)?(?:pc|ssd|ram|memory|graphics)|only\s+new)\b/i.test(query);
  const usedOnly = /\b(?:gebraucht\w*|secondhand|second.hand|refurbished|used|pre-owned)\b/i.test(query);
  const inferred = newOnly ? 'new' : usedOnly ? 'used' : 'any';
  const condition = input.condition ?? inferred;
  if (!['any', 'new', 'used'].includes(condition)) throw new Error('Wähle einen gültigen Zustand.');
  if (input.completeCostsOnly != null && typeof input.completeCostsOnly !== 'boolean') {
    throw new Error('Die Kostenoption muss eingeschaltet oder ausgeschaltet sein.');
  }
  let maxTotal = budgetFrom(query);
  if (input.maxPrice != null && input.maxPrice !== '') {
    const formBudget = amount(input.maxPrice);
    maxTotal = Math.min(maxTotal ?? formBudget, formBudget);
  }
  if (maxTotal !== null && maxTotal <= 0) throw new Error('Das Gesamtbudget muss mindestens CHF 0.01 betragen.');
  return { maxTotal, condition, completeCostsOnly: input.completeCostsOnly ?? false, ...refinementsFor(input) };
}

export function acceptsOffer(observation, criteria = {}) {
  const excluded = excludedModuleCounts(criteria);
  const count = excluded.length ? knownRamModuleCount(observation) : null;
  if (count !== null && excluded.includes(count)) return false;
  const buyerOffer = offerForDelivery(observation, criteria);
  const summary = costs(buyerOffer);
  const conditionMatches = !criteria.condition || criteria.condition === 'any'
    || (criteria.condition === 'new' && observation?.condition === 'Neu')
    || (criteria.condition === 'used' && ['Gebraucht', 'Generalüberholt'].includes(observation?.condition));
  return conditionMatches && !(criteria.maxTotal != null && (summary.minimum === null || summary.minimum > criteria.maxTotal))
    && (!criteria.completeCostsOnly || matchesPriceConfirmation(buyerOffer?.priceConfirmation,
      summary.total,buyerOffer?.deliveryDestination,buyerOffer?.discount ?? 0));
}
