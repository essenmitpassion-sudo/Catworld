// A source adapter must establish these facts for the exact offer independently.
const commanderKey = Object.freeze({
  productId:'steam:2272360', edition:'commander', platform:'steam', delivery:'key', activationCountry:'CH',
});
const commanderMerchantPages = Object.freeze([
  Object.freeze({seller:'Loaded',url:'https://www.loaded.com/warhammer-40000-dawn-of-war-iv-commander-edition-pc-steam?__currency=chf'}),
  Object.freeze({seller:'Gamesplanet',url:'https://de.gamesplanet.com/game/warhammer-40-000-dawn-of-war-iv-commander-edition-steam-key--7858-2'}),
]);
const game=/\bdawn of war (?:iv|4)\b/u;
const key=/\bsteam (?:key|schlüssel|schluessel)\b/u;
const edition=/\bcommander edition\b/u;

/** @param {string} query */
export function digitalKeyRequest(query) {
  const words=query.normalize('NFKC').toLowerCase().replace(/[\p{Dash_Punctuation}\s]+/gu,' ');
  if (!game.test(words) && !key.test(words)) return undefined;
  if (!game.test(words) || !key.test(words) || !edition.test(words)
    || /\bstandard edition\b/u.test(words)
    || /\b(?:ohne|kein(?:e|en)?|without|no|not) (?:the |die |den |einen )?(?:commander edition|steam (?:key|schlüssel|schluessel))\b/u.test(words)) return null;
  return commanderKey;
}

/** @param {ReturnType<typeof digitalKeyRequest>} request */
export function digitalKeyMerchantPages(request) {
  return request===commanderKey ? commanderMerchantPages : [];
}

/** @param {unknown} proof @param {ReturnType<typeof digitalKeyRequest>} required */
export function matchesDigitalKey(proof, required) {
  if (!required || !proof || typeof proof!=='object' || Array.isArray(proof)) return false;
  return Object.keys(proof).length===Object.keys(required).length
    && Object.entries(required).every(([name,value])=>Object.hasOwn(proof,name)
      && Reflect.get(proof,name)===value);
}
