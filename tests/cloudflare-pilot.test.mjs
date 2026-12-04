import assert from 'node:assert/strict';
import test from 'node:test';
import { createPilotWorker } from '../scripts/cloudflare/pilot-worker.mjs';
import { createDealClient } from '../src/deal-client.mjs';

const endpoint = 'https://udi-pilot.example.com/api/v1/search';
const product = 'https://www.dq-solutions.ch/de/samsung-1-tb-t7-shield-portable-ssd-schwarz-hs1114';
const wish = {
  query: 'Samsung T7 Shield 1 TB', deliveryLocation: '3000',
  marketId: 'CH', deliveryCountry: 'CH', currency: 'CHF',
};
const envelope = { ...wish, schemaVersion: 1, requestId: '1'.repeat(32) };
const fixture = '<script type="application/ld+json">' + JSON.stringify({
  '@type': 'Product', url: product, name: 'Samsung T7 Shield 1 TB', mpn: 'MU-PE1T0S/EU',
  offers: {
    '@type': 'Offer', url: product, price: '239.00', priceCurrency: 'CHF',
    seller: { name: 'DQ Solutions' }, availability: 'https://schema.org/InStock',
    itemCondition: 'https://schema.org/NewCondition',
  },
}) + '</script>';

function call(worker, input = envelope, { bearer = 'approved', origin = 'https://localhost' } = {}) {
  return worker(new Request(endpoint, {
    method: 'POST',
    headers: { Origin: origin, Authorization: 'Bearer ' + bearer, 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  }));
}

const authenticate = async (token) => token === 'approved' ? 'test-pilot' : null;

test('with retailer test data, both app origins receive the same verified variant and open costs', async () => {
  const fetched = [];
  const worker = createPilotWorker({
    authenticate,
    reserve: async () => true,
    fetchMerchant: async (url, options) => {
      fetched.push(String(url));
      assert.equal(options.redirect, 'manual');
      assert.equal(options.credentials, 'omit');
      assert.equal(new Headers(options.headers).has('Authorization'), false);
      return new Response(fixture, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    },
  });
  for (const origin of ['https://localhost', 'capacitor://localhost']) {
    const preflight = await worker(new Request(endpoint, {
      method: 'OPTIONS',
      headers: { Origin: origin, 'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'authorization, content-type, accept' },
    }));
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), origin);
    const client = createDealClient({
      endpoint, approvedOrigin: new URL(endpoint).origin, getAccessToken: async () => 'approved',
      fetchImpl: (url, options) => worker(new Request(url, {
        ...options, headers: { ...options.headers, Origin: origin },
      })),
    });
    const reply = await client.search(wish);
    assert.equal(reply.kind, 'results');
    assert.equal(reply.items.length, 1);
    const [offer] = reply.items;
    assert.equal(offer.url, product);
    assert.equal(offer.mpn, 'MU-PE1T0S/EU');
    assert.equal(offer.check.price, 23900);
    assert.equal(offer.check.shipping, null);
    assert.equal(offer.check.total, null);
    assert.equal(offer.check.deliveryDestination, null);
  }
  const strict = await call(worker, { ...envelope, completeCostsOnly: true });
  assert.equal(strict.status, 200);
  const reply = await strict.json();
  assert.equal(reply.missingCompleteCosts, 1);
  assert.deepEqual(reply.items, []);
  assert.deepEqual(fetched, [product, product, product]);
});

test('rejected origin, credentials, payload, uncovered search and denied budget cause zero merchant calls', async () => {
  let reservations = 0;
  const worker = createPilotWorker({
    authenticate, reserve: async () => { reservations++; return false; },
    fetchMerchant: () => assert.fail('No merchant call permitted'),
  });
  assert.equal((await call(worker, envelope, { bearer: 'invalid' })).status, 401);
  assert.equal((await call(worker, envelope, { origin: 'https://unapproved.example' })).status, 403);
  assert.equal((await call(worker, { ...envelope, query: 'Yamaha P-145B' })).status, 422);
  assert.equal((await call(worker, { ...envelope, query: product })).status, 400);
  assert.equal((await call(worker, { ...envelope, query: 'x'.repeat(2200) })).status, 413);
  assert.equal((await call(worker)).status, 429);
  assert.equal(reservations, 1);
});

test('a retailer redirect becomes unavailable evidence and is never followed', async () => {
  let calls = 0;
  const worker = createPilotWorker({
    authenticate, reserve: async () => true,
    fetchMerchant: async () => { calls++; return Response.redirect(product, 302); },
  });
  assert.equal((await call(worker)).status, 502);
  assert.equal(calls, 1);
});
