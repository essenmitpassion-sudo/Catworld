import assert from 'node:assert/strict';
import test from 'node:test';
import { createPilotWorker } from '../scripts/cloudflare/pilot-worker.mjs';
import { additionalSourcesAccept } from '../src/deal-contract.mjs';

const dq = 'https://www.dq-solutions.ch/de/samsung-2-tb-ssd-990-pro-nvme-m-2-ssd-m-2-hs2011';
const mixel = 'https://shop.mixel.ch/product/samsung-ssd-990-pro-m-2-2280-nvme-2000-gb-1425209';
const mpn = 'MZ-V9P2T0BW';

function page(url, reportedPart = mpn) {
  const secondary = url === mixel;
  const seller = secondary ? 'MIXEL Shop' : 'DQ Solutions';
  const product = {
    '@type': 'Product', url, name: 'Samsung 990 PRO 2 TB',
    ...(secondary ? { gtin13: '8806094215038' } : { mpn }),
    offers: { '@type': 'Offer', url, price: secondary ? '450.90' : '439.00', priceCurrency: 'CHF',
      seller: { name: seller }, availability: 'https://schema.org/InStock',
      ...(secondary ? {} : { itemCondition: 'https://schema.org/NewCondition' }) },
  };
  const details = secondary ? '<noscript><main><section><dl><div><dt>Hersteller-Artikel-Nr.</dt><dd><b>'
    + reportedPart + '</b></dd></div></dl></section></main></noscript>' : '';
  return new Response('<script type="application/ld+json">' + JSON.stringify(product) + '</script>' + details,
    { headers: { 'Content-Type': 'text/html' } });
}

function search(worker, { strict = false, accept = additionalSourcesAccept } = {}) {
  return worker(new Request('https://udi.example.com/api/v1/search', {
    method: 'POST',
    headers: { Authorization: 'Bearer approved', 'Content-Type': 'application/json', Accept: accept },
    body: JSON.stringify({
      schemaVersion: 1, requestId: '3'.repeat(32), query: mpn, marketId: 'CH', currency: 'CHF',
      deliveryCountry: 'CH', deliveryLocation: '3000', completeCostsOnly: strict,
    }),
  }));
}

const authenticate = async () => 'test-pilot';

test('two merchant facts reach the common CH/3000 filter while the older client retains its source profile', async () => {
  const attempts = [];
  const worker = createPilotWorker({
    authenticate, reserve: async ({ sourceId }) => { attempts.push(sourceId); return true; },
    fetchMerchant: async url => page(url),
  });
  const oldClient = await search(worker, { accept: 'application/json' });
  assert.equal(oldClient.status, 200);
  assert.deepEqual((await oldClient.json()).items.map(offer => offer.url), [dq]);
  assert.deepEqual(attempts.splice(0), ['dq-solutions.ch']);
  const compared = await search(worker);
  assert.equal(compared.status, 200);
  const results = await compared.json();
  assert.deepEqual(results.items.map(offer => [offer.url, offer.check.price, offer.check.total]), [
    [dq, 43900, null], [mixel, 45090, null],
  ]);
  assert.deepEqual(attempts.splice(0), ['dq-solutions.ch', 'shop.mixel.ch']);
  const filtered = await search(worker, { strict: true });
  assert.equal(filtered.status, 200);
  const body = await filtered.json();
  assert.deepEqual(body.items, []);
  assert.equal(body.missingCompleteCosts, 2);
  assert.equal(body.criteria.deliveryLocation, '3000');
});

test('a busy or unavailable first merchant does not hide evidence from the second merchant', async () => {
  for (const reserve of [
    async ({ sourceId }) => sourceId === 'shop.mixel.ch',
    async ({ sourceId }) => { if (sourceId === 'dq-solutions.ch') throw new Error('budget unavailable'); return true; },
  ]) {
    const worker = createPilotWorker({
      authenticate, reserve,
      fetchMerchant: async url => { assert.equal(url, mixel); return page(url); },
    });
    const response = await search(worker);
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(result.items.map(offer => offer.url), [mixel]);
    assert.equal(result.unconfirmed, 1);
  }
});

test('the second retailer requires the catalogue part number in its public specifications', async () => {
  const worker = createPilotWorker({
    authenticate, reserve: async () => true,
    fetchMerchant: async url => page(url, 'MZ-V9P2T0CW'),
  });
  const response = await search(worker);
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).items.map(offer => offer.url), [dq]);
});
