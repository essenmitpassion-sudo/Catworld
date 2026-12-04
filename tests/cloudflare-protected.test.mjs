import assert from 'node:assert/strict';
import test from 'node:test';
import { createProtectedPilot, OfferBudget } from '../scripts/cloudflare/protected-worker.mjs';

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
