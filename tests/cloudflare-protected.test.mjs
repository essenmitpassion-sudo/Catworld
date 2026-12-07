import assert from 'node:assert/strict';
import test from 'node:test';
import { createProtectedPilot, OfferBudget } from '../scripts/cloudflare/protected-worker.mjs';
import { additionalSourcesAccept } from '../src/deal-contract.mjs';

function budgetState() {
  const records = new Map();
  let pending = Promise.resolve();
  return {
    storage: {
      transaction(callback) {
        const task = pending.then(() => callback({
          get: key => records.get(key),
          put: (key, value) => records.set(key, value),
        }));
        pending = task.catch(() => {});
        return task;
      },
    },
  };
}

const reserve = (worker, sourceId = 'dq-solutions.ch') => worker.fetch(new Request('https://budget.invalid/reserve', {
  method: 'POST', headers: { 'X-UDI-Source': sourceId },
}));
const midnight = Date.parse('2026-12-04T00:00:00Z');

test('the same persistent budget serializes parallel claims and survives instance restart', async () => {
  const state = budgetState();
  let now = midnight;
  let budget = new OfferBudget(state, {}, () => now);
  const parallel = await Promise.all([reserve(budget), reserve(budget)]);
  assert.deepEqual(parallel.map(response => response.status), [204, 429]);
  budget = new OfferBudget(state, {}, () => now);
  now += 19_999;
  assert.equal((await reserve(budget)).status, 429);
  now++;
  assert.equal((await reserve(budget)).status, 204);
  for (let attempt = 2; attempt < 24; attempt++) {
    now += 20_000;
    assert.equal((await reserve(budget)).status, 204);
  }
  now += 20_000;
  assert.equal((await reserve(budget)).status, 429);
  now = midnight + 86_400_000;
  assert.equal((await reserve(budget)).status, 204);
  now -= 5000;
  assert.equal((await reserve(budget)).status, 429);
});

test('the global cap counts both merchants while each merchant keeps its own pause', async () => {
  const state = budgetState();
  let now = midnight;
  const budget = new OfferBudget(state, {}, () => now);
  assert.equal((await reserve(budget, 'unapproved.ch')).status, 400);
  for (let pass = 0; pass < 12; pass++) {
    assert.equal((await reserve(budget)).status, 204);
    assert.equal((await reserve(budget, 'shop.mixel.ch')).status, 204);
    assert.equal((await reserve(budget, 'shop.mixel.ch')).status, 429);
    now += 20_000;
  }
  assert.equal((await reserve(budget)).status, 429);
  assert.equal((await reserve(budget, 'shop.mixel.ch')).status, 429);
});

test('the former single-merchant reservation remains charged after the upgrade', async () => {
  const state = budgetState();
  await state.storage.transaction(transaction => transaction.put('budget', {
    day: midnight / 86_400_000, attempts: 23, next: midnight + 20_000,
  }));
  const budget = new OfferBudget(state, {}, () => midnight);
  assert.equal((await reserve(budget)).status, 429);
  assert.equal((await reserve(budget, 'shop.mixel.ch')).status, 204);
  assert.equal((await reserve(budget, 'shop.mixel.ch')).status, 429);
});

test('new merchant reservations preserve the legacy budget format and the global cap', async () => {
  const state = budgetState();
  await state.storage.transaction(transaction => transaction.put('budget', {
    day: midnight / 86_400_000, attempts: 22, nextBySource: { 'dq-solutions.ch': midnight + 20_000 },
  }));
  const budget = new OfferBudget(state, {}, () => midnight);
  assert.equal((await reserve(budget, 'officemarkt.ch')).status, 204);
  assert.equal((await reserve(budget, 'officemarkt.ch')).status, 429);
  assert.equal((await reserve(budget, 'galaxus.ch')).status, 204);
  assert.equal((await reserve(budget, 'shop.mixel.ch')).status, 429);
  const legacy = await state.storage.transaction(transaction => transaction.get('budget'));
  assert.deepEqual(legacy, {
    day: midnight / 86_400_000, attempts: 24, nextBySource: { 'dq-solutions.ch': midnight + 20_000 },
  });
});

test('the deployed index enables comparison with an existing account but no paid discovery', async () => {
  const account = '12345678-90ab-cdef-1234-567890abcdef';
  const env = {
    UDI_AUTH_ORIGIN: 'https://abcdefghijklmnopqrst.supabase.co',
    UDI_AUTH_PUBLISHABLE_KEY: 'sb_publishable_localfixture123',
    UDI_PILOT_ACCOUNTS: account,
    UDI_TAVILY_RESEARCHER_KEY: 'tvly-dev-fixture-value-only',
    OFFER_BUDGET: { getByName: () => new OfferBudget(budgetState()) },
  };
  let providerCalls = 0;
  const options = { comparisonIndex: true,
    fetchUser: async () => Response.json({
      id: account, role: 'authenticated', is_anonymous: false, email_confirmed_at: '2026-12-04T00:00:00Z',
    }),
    fetchSearch: async () => { providerCalls++; return Response.json({ results: [] }); },
  };
  const request = () => new Request('https://udi.example.com/api/v1/search', {
    method: 'POST', headers: { Authorization: 'Bearer test.jwt.claim', 'Content-Type': 'application/json',
      Accept: 'application/vnd.udi.deals.v1+json; profile=compare-products',
    },
    body: JSON.stringify({ schemaVersion: 1, requestId: '3'.repeat(32), query: 'Schwarze Filterkaffeemaschine unter CHF 100',
      marketId: 'CH', deliveryCountry: 'CH', currency: 'CHF',
    }),
  });
  const response = await createProtectedPilot(env, options)(request());
  assert.equal(response.status, 200);
  assert.equal((await response.json()).coverage.web, 'disabled');
  assert.equal(providerCalls, 0);
  assert.equal((await createProtectedPilot({ ...env, UDI_COMPARE_PRODUCTS: '0' }, options)(request())).status, 422);
});

test('the protected wrapper fails closed without config or a permitted verified account and reserves before fetching', async () => {
  const account = '12345678-90ab-cdef-1234-567890abcdef';
  const host = 'https://abcdefghijklmnopqrst.supabase.co';
  const state = budgetState();
  const budget = new OfferBudget(state);
  let authCalls = 0, retailerCalls = 0;
  const options = {
    fetchUser: async (url, options) => {
      authCalls++;
      assert.equal(String(url), host + '/auth/v1/user');
      assert.equal(options.redirect, 'error');
      const anonymous = options.headers.Authorization === 'Bearer anonymous.jwt.claim';
      return Response.json({
        id: account, role: 'authenticated', is_anonymous: anonymous,
        email_confirmed_at: '2026-12-04T00:00:00Z',
      });
    },
    fetchMerchant: async (_url, options) => {
      retailerCalls++;
      assert.equal(new Headers(options.headers).has('Authorization'), false);
      return new Response('', { status: 503 });
    },
  };
  const env = {
    UDI_AUTH_ORIGIN: host, UDI_AUTH_PUBLISHABLE_KEY: 'sb_publishable_localfixture123',
    UDI_PILOT_ACCOUNTS: account,
    OFFER_BUDGET: { getByName: name => { assert.equal(name, 'dq-solutions.ch'); return budget; } },
  };
  const send = (worker, token = 'test.jwt.claim') => worker(new Request('https://udi.example.com/api/v1/search', {
    method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      schemaVersion: 1, requestId: '3'.repeat(32), query: 'Samsung T7 Shield 1 TB',
      marketId: 'CH', deliveryCountry: 'CH', currency: 'CHF',
    }),
  }));
  assert.equal((await send(createProtectedPilot({}, options))).status, 503);
  assert.equal(authCalls, 0);
  const worker = createProtectedPilot(env, options);
  assert.equal((await send(worker, 'anonymous.jwt.claim')).status, 401);
  assert.equal(retailerCalls, 0);
  assert.equal((await send(worker)).status, 502);
  assert.equal((await send(createProtectedPilot(env, options))).status, 429);
  assert.equal(retailerCalls, 1);
});

const tavilyAccount = '12345678-90ab-cdef-1234-567890abcdef';
const secondTavilyAccount = '22345678-90ab-cdef-1234-567890abcdef';
const tavilyKey = 'tvly-dev-fixture-value-only';
const newProductUrl = 'https://www.dq-solutions.ch/de/samsung-4-tb-t7-shield-portable-ssd-schwarz-hs4010';
const newProductQuery = 'Samsung T7 Shield 4 TB schwarz';
const knownQuery = 'Samsung 990 PRO 2 TB';

function pilotWithTavily({ key = tavilyKey, provider, merchant, authenticated = true }) {
  const state = budgetState();
  const events = [];
  let now = midnight;
  const budget = new OfferBudget(state, {}, () => now);
  const env = {
    UDI_AUTH_ORIGIN: 'https://abcdefghijklmnopqrst.supabase.co',
    UDI_AUTH_PUBLISHABLE_KEY: 'sb_publishable_localfixture123',
    UDI_PILOT_ACCOUNTS: [tavilyAccount, secondTavilyAccount].join(','),
    UDI_TAVILY_RESEARCHER_KEY: key,
    OFFER_BUDGET: { getByName: () => ({ fetch(request) {
      events.push(new URL(request.url).pathname === '/reserve/search' ? 'reserve search' : 'reserve merchant');
      return budget.fetch(request);
    } }) },
  };
  const worker = createProtectedPilot(env, {
    fetchUser: async (_url, {headers}) => authenticated ? Response.json({
      id: headers.Authorization === 'Bearer second.jwt.claim' ? secondTavilyAccount : tavilyAccount,
      role: 'authenticated', is_anonymous: false,
      email_confirmed_at: '2026-12-04T00:00:00Z',
    }) : new Response(null, { status: 403 }),
    fetchSearch: (url, options) => { events.push('search'); return provider(url, options); },
    fetchMerchant: (url, options) => { events.push('merchant'); return merchant(url, options); },
  });
  return { events, advance: ms => { now += ms; }, call: (query, criteria = {}, token = 'test.jwt.claim') => worker(new Request('https://udi.example.com/api/v1/search', {
    method: 'POST',
    headers: { Origin: 'https://localhost', Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Accept: additionalSourcesAccept },
    body: JSON.stringify({
      schemaVersion: 1, requestId: '4'.repeat(32), query, ...criteria,
      deliveryLocation: '3000', marketId: 'CH', deliveryCountry: 'CH', currency: 'CHF',
    }),
  })) };
}

function dqPage(url, name, mpn) {
  return new Response('<script type="application/ld+json">' + JSON.stringify({
    '@type': 'Product', url, name, mpn,
    offers: { '@type': 'Offer', url, price: '699.00', priceCurrency: 'CHF',
      seller: { name: 'DQ Solutions' }, availability: 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition' },
  }) + '</script>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

test('an admitted Basic lookup sends only product information and verifies the discovered offer at DQ', async () => {
  const pilot = pilotWithTavily({
    provider(url, options) {
      assert.equal(String(url), 'https://api.tavily.com/search');
      assert.equal(options.redirect, 'error');
      assert.equal(options.credentials, 'omit');
      assert.equal(new Headers(options.headers).get('Authorization'), 'Bearer ' + tavilyKey);
      const body = JSON.parse(options.body);
      assert.equal(body.query, newProductQuery);
      assert.equal(body.search_depth, 'basic');
      assert.equal(body.auto_parameters, false);
      assert.equal(body.include_answer, false);
      assert.equal(body.include_raw_content, false);
      assert.deepEqual(body.include_domains, ['dq-solutions.ch']);
      assert.equal(body.include_domains_mode, 'restrict');
      return Response.json({ results: [
        { url: 'https://not-approved.example/product' },
        { url: 'https://www.dq-solutions.ch/de/apple-magic-trackpad-trackpad-eatp07' },
        { url: newProductUrl + '?tracking=probe', price: 1 },
      ] });
    },
    merchant(url, options) {
      assert.equal(url, newProductUrl);
      assert.equal(new Headers(options.headers).has('Authorization'), false);
      return dqPage(url, 'Samsung T7 Shield 4 TB Schwarz', 'MU-PE4T0S/EU');
    },
  });
  const response = await pilot.call(newProductQuery, { maxPrice: '750', preferences: 'Nur leise Modelle' });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.sourceMode, 'web');
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].mpn, 'MU-PE4T0S/EU');
  assert.equal(result.items[0].check.price, 69900);
  assert.equal(result.items[0].check.availability, 'active');
  assert.equal(result.items[0].check.total, null);
  assert.deepEqual(pilot.events, ['reserve search', 'search', 'reserve merchant', 'merchant']);
  pilot.advance(20_000);
  const strict = await pilot.call(newProductQuery, { completeCostsOnly: true });
  assert.equal(strict.status, 200);
  const filtered = await strict.json();
  assert.equal(filtered.items.length, 0);
  assert.equal(filtered.missingCompleteCosts, 1);
});

test('an exact requested part in Tavily metadata receives the one DQ fetch, even behind a similar variant', async () => {
  const wrongUrl = 'https://www.dq-solutions.ch/de/samsung-4-tb-t7-shield-portable-ssd-blau-hs4015';
  const requested = 'MU-PE4T0S/EU';
  let rows = [
    { url: wrongUrl, title: 'Samsung T7 Shield 4 TB' },
    { url: newProductUrl, title: 'Samsung T7 Shield 4 TB Schwarz', content: 'Hersteller-Artikelnummer: ' + requested },
  ];
  const fetched = [];
  const pilot = pilotWithTavily({
    provider: () => Response.json({ results: rows }),
    merchant(url) {
      fetched.push(url);
      return url === wrongUrl ? dqPage(url, 'Samsung T7 Shield 4 TB Blau', 'MU-PE4T0B/EU')
        : dqPage(url, 'Samsung T7 Shield 4 TB Schwarz', requested);
    },
  });
  const query = newProductQuery + ' ' + requested;
  const response = await pilot.call(query);
  assert.equal(response.status, 200);
  assert.deepEqual(fetched, [newProductUrl]);
  assert.deepEqual((await response.json()).items.map(item => item.mpn), [requested]);
  rows = [
    { url: wrongUrl, title: 'Samsung T7 Shield MU-PE4T0B/EU', content: 'Also available: ' + requested },
    { url: newProductUrl, title: 'Samsung T7 Shield ' + requested },
  ];
  pilot.advance(20_000);
  const conflicting = await pilot.call(query);
  assert.equal(conflicting.status, 200);
  assert.deepEqual(fetched, [newProductUrl, newProductUrl]);
  assert.deepEqual((await conflicting.json()).items.map(item => item.mpn), [requested]);

  rows = [{ url: wrongUrl, title: 'Samsung T7 Shield ' + requested }];
  pilot.advance(20_000);
  const misleading = await pilot.call(query);
  assert.equal(misleading.status, 200);
  assert.deepEqual((await misleading.json()).items, []);
  assert.equal(fetched.at(-1), wrongUrl);
});

test('the pilot distinguishes empty, timed-out and exhausted discovery while the catalogue retains its merchant budget', async () => {
  let calls = 0;
  const pilot = pilotWithTavily({
    provider() {
      if (++calls === 2) throw new DOMException('probe only', 'TimeoutError');
      return Response.json({ results: [] });
    },
    merchant: url => url.includes('dq-solutions.ch')
      ? dqPage(url, 'Samsung 990 PRO 2 TB', 'MZ-V9P2T0BW')
      : new Response(null, { status: 503 }),
  });
  const empty = await pilot.call(newProductQuery);
  assert.equal(empty.status, 200);
  assert.deepEqual((await empty.json()).items, []);
  assert.equal((await pilot.call(newProductQuery)).status, 504);
  assert.equal((await pilot.call(newProductQuery)).status, 200);
  assert.equal((await pilot.call(newProductQuery)).status, 200);
  const exhausted = await pilot.call(newProductQuery);
  assert.equal(exhausted.status, 429);
  assert.equal(calls, 4);
  assert(!pilot.events.includes('reserve merchant'));
  const catalogue = await pilot.call(knownQuery);
  assert.equal(catalogue.status, 200);
  const verified = await catalogue.json();
  assert.equal(verified.sourceMode, 'catalog');
  assert.equal(verified.items[0].mpn, 'MZ-V9P2T0BW');
  assert.equal(pilot.events.filter(event => event === 'merchant').length, 2);
  assert.equal(calls, 4);
  pilot.advance(86_400_000);
  assert.equal((await pilot.call(newProductQuery)).status, 200);
  assert.equal(calls, 5);
});

test('the provider limit serializes concurrent claims and survives a Durable Object restart', async () => {
  const state = budgetState();
  const budget = new OfferBudget(state, {}, () => midnight);
  const search = target => target.fetch(new Request('https://budget.invalid/reserve/search', { method: 'POST' }));
  const attempts = await Promise.all(Array.from({ length: 6 }, () => search(budget)));
  assert.deepEqual(attempts.map(response => response.status), [204, 204, 204, 204, 429, 429]);
  const restarted = new OfferBudget(state, {}, () => midnight);
  assert.equal((await search(restarted)).status, 429);
  assert.equal((await reserve(restarted)).status, 204);
});

test('parallel authenticated users and repeated request IDs consume the same four-attempt provider budget', async () => {
  const pilot = pilotWithTavily({
    provider: () => Response.json({ results: [] }),
    merchant: () => assert.fail('Empty discovery must not use the merchant budget'),
  });
  const first = () => pilot.call(newProductQuery);
  const second = () => pilot.call(newProductQuery, {requestId: '5'.repeat(32)}, 'second.jwt.claim');
  assert.deepEqual((await Promise.all([first(), second()])).map(reply => reply.status), [200, 200]);
  const retries = await Promise.all([first(), first(), first()]);
  assert.deepEqual(retries.map(reply => reply.status).sort(), [200, 200, 429]);
  assert.equal((await second()).status, 429);
  assert.equal(pilot.events.filter(event => event === 'search').length, 4);
  assert(!pilot.events.includes('reserve merchant'));
});

test('a provider denial or malformed response does not look like zero offers or consume merchant budget', async () => {
  for (const provider of [
    () => Response.json({ detail: 'fixture refused' }, { status: 401 }),
    () => Response.json({ results: null }),
  ]) {
    const pilot = pilotWithTavily({ provider, merchant: () => assert.fail('No merchant lookup permitted') });
    assert.equal((await pilot.call(newProductQuery)).status, 503);
    assert.deepEqual(pilot.events, ['reserve search', 'search']);
  }
});

test('a missing provider key, rejected session or contact details cannot initiate provider or merchant requests', async () => {
  const provider = () => assert.fail('No network lookup permitted');
  const disabled = pilotWithTavily({ key: '', provider,
    merchant: url => url.includes('dq-solutions.ch')
      ? dqPage(url, 'Samsung 990 PRO 2 TB', 'MZ-V9P2T0BW')
      : new Response(null, { status: 503 }) });
  const outside = await disabled.call(newProductQuery);
  assert.equal(outside.status, 422);
  assert.equal(outside.headers.get('X-UDI-Search-Reason'), 'provider-disabled');
  assert.deepEqual(await outside.json(), {kind:'outside-catalog'});
  assert.deepEqual(disabled.events, []);
  const catalogue = await disabled.call(knownQuery);
  assert.equal(catalogue.status, 200);
  const result = await catalogue.json();
  assert.equal(result.sourceMode, 'catalog');
  assert.equal(result.items[0].mpn, 'MZ-V9P2T0BW');
  assert(!disabled.events.includes('reserve search'));
  assert(!disabled.events.includes('search'));
  const uncovered = await disabled.call(newProductQuery, {scope:'secondhand'});
  assert.equal(uncovered.status, 422);
  assert.equal(uncovered.headers.get('X-UDI-Search-Reason'), 'coverage');
  const loggedOut = pilotWithTavily({ authenticated: false, provider, merchant: provider });
  const rejected = await loggedOut.call(newProductQuery);
  assert.equal(rejected.status, 401);
  assert.equal(rejected.headers.get('X-UDI-Search-Reason'), null);
  assert.deepEqual(loggedOut.events, []);
  const guarded = pilotWithTavily({ provider, merchant: provider });
  const privateQuery = await guarded.call(newProductQuery + ' buyer@example.test');
  assert.equal(privateQuery.status, 422);
  assert.equal(privateQuery.headers.get('X-UDI-Search-Reason'), 'provider-query-rejected');
  assert.deepEqual(guarded.events, []);
});
