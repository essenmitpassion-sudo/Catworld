import assert from 'node:assert/strict';
import test from 'node:test';
import { inspectMerchantPage } from '../scripts/cloudflare/merchant-html.mjs';
import { inspectPage } from '../scripts/verification.mjs';

const url = 'https://www.dq-solutions.ch/de/samsung-1-tb-t7-shield-portable-ssd-schwarz-hs1114';
const item = { url, mpn: 'MU-PE1T0S/EU', marketId: 'CH', sourceId: 'dq-solutions.ch' };
const now = Date.parse('2026-12-04T10:00:00Z');
const sellerId = url + '#seller';
const product = {
  '@type': 'Product', name: 'T7 Shield', url, mpn: item.mpn,
  itemCondition: 'https://schema.org/NewCondition',
  offers: {
    '@type': 'Offer', url, price: '239.00', priceCurrency: 'CHF',
    availability: 'https://schema.org/InStock', seller: { '@id': sellerId },
  },
};
const markup = data => '<script type="application/ld+json">' + JSON.stringify(data) + '</script>';
const active = markup({ '@graph': [
  { '@type': 'Store', '@id': sellerId, name: 'DQ Solutions' }, product,
] });

function compare(html) {
  const page = { status: 200, html };
  const observed = inspectMerchantPage(item, page, now);
  assert.deepEqual(observed, inspectPage(item, page, now));
  return observed;
}

test('the worker parser preserves identity and negative evidence across markup and entities', () => {
  const observed = compare('<nav><aside>Dieses Angebot ist reserviert</aside></nav>' + active);
  assert.equal(observed.seller, 'DQ Solutions');
  assert.equal(observed.price, 23900);
  assert.equal(observed.total, null);
  const sold = compare('<p>Dieses <b>Inserat</b> ist nicht mehr verf&uuml;gbar</p>' + active);
  assert.equal(sold.reason, 'closed-listing');
  assert.equal(sold.price, null);
});

test('malformed, ignored and ambiguous retailer markup cannot confirm a price', () => {
  assert.equal(compare('<footer>' + active + '</footer>').price, null);
  assert.equal(compare('<script type="application/ld+json">{ broken }</script>' + active).price, 23900);
  assert.equal(compare(active + markup({
    ...product, offers: { ...product.offers, price: '399.00' },
  })).price, null);
  assert.equal(compare(markup({ ...product, mpn: 'MU-PE2T0S/EU' })).reason, 'variant-mismatch');
});
