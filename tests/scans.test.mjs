import test from 'node:test';
import assert from 'node:assert/strict';
import { scan } from '../scripts/scans.mjs';
import { catalog } from '../src/deals.mjs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const candidate = { title: 'Gaming-PC', url: 'https://www.ricardo.ch/de/a/gaming-pc-1234567890/', type: 'listing' };
const found = { kind: 'results', items: [candidate] };
const now = Date.parse('2026-11-18T12:00:00Z');
const fresh = {
  marketId:'CH',sourceId:'ricardo.ch',
  url: candidate.url, checkedAt: new Date(now).toISOString(), httpStatus: 200,
  status: 'partial', availability: 'active', price: 50000, total: null,
  currency: 'CHF',
};

test('nur frisch bestätigte und bepreiste Angebote erscheinen im Suchergebnis', async () => {
  for (const check of [null, { ...fresh, availability: 'inactive' }, { ...fresh, availability: 'unknown' },
    { ...fresh, price: null }, { ...fresh, checkedAt: '2026-11-18T11:54:59Z' },
    { ...fresh, checkedAt: '2026-11-19T12:00:00Z' },
    { ...fresh, url: 'https://evil.test/' }, { ...fresh, currency: 'EUR' }]) {
    const result = await scan(found, { verify: async () => check, now: () => now });
    assert.equal(result.items.length, 0);
    assert.equal(result.unconfirmed, 1);
  }
  const result = await scan(found, { verify: async () => fresh, now: () => now });
  assert.equal(result.items[0].check.price, 50000);
  assert.equal(result.items[0].check.total, null);
});

test('Quellenausfälle und ungeprüfte Treffer verhindern keine unabhängig bestätigten Angebote', async () => {
  const result = await scan({ ...found, items: [candidate, { ...candidate, url: candidate.url.replace('1234567890','1234567891') }] }, {
    verify: async item => {
      if (item.url !== candidate.url) throw new Error('Quelle ausgefallen');
      return fresh;
    }, now: () => now,
  });
  assert.equal(result.items.length, 1);
  assert.equal(result.unconfirmed, 1);
});

test('Loaded-Suchmuster: Ein günstigerer behaupteter Rabatt verdrängt einen belegten Schweizer Preis nicht', async () => {
  const rival = { ...candidate, url: candidate.url.replace('1234567890', '1234567891') };
  const deliveryDestination = { country: 'CH', postalCode: '8000' };
  const quote = { ...fresh, shipping: 0, taxes: 0, imports: 0, fees: 0, deliveryDestination };
  for (const appliedDiscount of [undefined, 5000, 10000]) {
    const result = await scan({ ...found, items: [rival, candidate] }, {
      verify: async item => item === rival ? {
        ...quote, url: item.url, discount: 10000,
        priceConfirmation: { kind: 'checkout', total: 40000, ...deliveryDestination,
          ...(appliedDiscount === undefined ? {} : { appliedDiscount }) },
      } : {
        ...quote, priceConfirmation: { kind: 'merchant-quote', total: 50000, ...deliveryDestination },
      },
      now: () => now,
    });
    const proven = appliedDiscount === 10000;
    assert.deepEqual(result.items.map(item => item.check.total), proven ? [40000, 50000] : [50000]);
    assert.equal(result.unconfirmed, proven ? 0 : 1);
  }
});

test('aktive Preisdaten ersetzen keinen erfolgreichen Produkt- und Variantenabgleich', async () => {
  for (const status of ['unconfirmed', undefined]) {
    const result = await scan(found, { verify: async () => ({ ...fresh, status }), now: () => now });
    assert.equal(result.items.length, 0, 'unconfirmed adapter data must not become an active offer');
    assert.equal(result.unconfirmed, 1);
  }
  const contradicted = await scan(found, { verify: async () => ({ ...fresh, productMatch: false }), now: () => now });
  assert.equal(contradicted.items.length, 0, 'an explicit identity mismatch cannot be overridden by an active price');
  const product = catalog[0], source = product.sources.find(row => row.sourceId === 'dq-solutions.ch');
  assert(source);
  for (const requestedMpn of [product.mpn, undefined, 'WRONG-VARIANT']) {
    const item = { ...candidate, url: source.url, ...(requestedMpn ? { mpn: requestedMpn } : {}) };
    for (const observedMpn of ['WRONG-VARIANT', undefined]) {
      const result = await scan({ ...found, items: [item] }, {
        verify: async () => ({ ...fresh, url: item.url, sourceId: source.sourceId, mpn: observedMpn }), now: () => now,
      });
      assert.equal(result.items.length, 0, 'known product URL must match its actual catalog variant');
      assert.equal(result.unconfirmed, 1);
    }
  }
  const correct = { ...candidate, url: source.url, mpn: product.mpn };
  const confirmed = await scan({ ...found, items: [correct] }, {
    verify: async () => ({ ...fresh, url: correct.url, sourceId: source.sourceId, mpn: product.mpn }), now: () => now,
  });
  assert.equal(confirmed.items.length, 1, 'a matching known variant remains usable');
  const item = { ...candidate, mpn: 'TEST-PART12345' };
  const missing = await scan({ ...found, items: [item] }, { verify: async () => fresh, now: () => now });
  assert.equal(missing.items.length, 0, 'an explicit requested part also needs source confirmation');
  const valid = await scan({ ...found, items: [item] }, { verify: async () => ({ ...fresh, mpn: item.mpn }), now: () => now });
  assert.equal(valid.items.length, 1);
});

test('Budget und Zustandskriterien gelten für die geprüften Daten', async () => {
  const input = { ...found, criteria: { maxTotal: 50000, condition: 'new', completeCostsOnly: false } };
  for (const change of [{ price: 50001, condition: 'Neu' }, { price: 40000, condition: 'Gebraucht' },
    { price: 40000, condition: null }]) {
    const result = await scan(input, { verify: async () => ({ ...fresh, ...change }), now: () => now });
    assert.equal(result.items.length, 0);
    assert.equal(result.excluded, 1);
  }
  const partial = await scan(input, { verify: async () => ({ ...fresh, condition: 'Neu' }), now: () => now });
  assert.equal(partial.items[0].budgetStatus, 'unknown-total');
  const strict = await scan({ ...input, criteria: { ...input.criteria, completeCostsOnly: true } },
    { verify: async () => ({ ...fresh, condition: 'Neu' }), now: () => now });
  assert.equal(strict.items.length, 0);
});

test('bekannte Versand- und Pflichtkosten können ein vermeintlich passendes Angebot ausschliessen', async () => {
  const result = await scan({ ...found, criteria: { maxTotal: 50500 } }, {
    verify: async () => ({ ...fresh, currency: 'CHF', shipping: 1000, taxes: 0, imports: 0, fees: 0 }),
    now: () => now,
  });
  assert.equal(result.items.length, 0);
  assert.equal(result.excluded, 1);
});

test('Scan-Ergebnisse werden nachvollziehbar und ohne Suchtext gespeichert', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'udi-scan-test-'));
  try {
    const journalPath = join(folder, 'checks.json');
    await Promise.all([scan(found, { verify: async () => fresh, journalPath, now: () => now }),
      scan(found, { verify: async () => ({ ...fresh, availability: 'inactive' }), journalPath, now: () => now })]);
    const saved = JSON.parse(await readFile(journalPath, 'utf8'));
    assert.equal(saved.length, 2);
    assert.equal(saved[0].checks[0].url, candidate.url);
    assert.equal(saved[1].checks[0].availability, 'inactive');
    assert.equal(saved[0].query, undefined);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test('Abbruch während der Speicherwarteschlange verändert kein Journal und blockiert keine späteren Scans',async()=>{
  const folder=await mkdtemp(join(tmpdir(),'udi-scan-cancel-test-'));
  try {
    const journalPath=join(folder,'checks.json'),controller=new AbortController();
    await scan(found,{verify:async()=>fresh,journalPath,now:()=>now});
    const before=await readFile(journalPath,'utf8');
    const pending=scan(found,{verify:async()=>fresh,journalPath,now:()=>now,signal:controller.signal});
    await Promise.resolve();controller.abort();
    await assert.rejects(pending,{name:'AbortError'});
    assert.equal(await readFile(journalPath,'utf8'),before);
    await scan(found,{verify:async()=>({...fresh,availability:'inactive'}),journalPath,now:()=>now});
    assert.equal(JSON.parse(await readFile(journalPath,'utf8')).length,2);
  } finally {await rm(folder,{recursive:true,force:true});}
});

test('blockierte oder abgebrochene Quellen ohne andere Belege ergeben einen Verfügbarkeitsfehler', async () => {
  const blocked = await scan(found, {
    verify: async () => ({ ...fresh, status: 'unconfirmed', httpStatus: 403 }), now: () => now,
  });
  const failed = await scan(found, {
    verify: async () => { throw new Error('Quelle ausgefallen'); }, now: () => now,
  });
  assert.deepEqual(blocked, { kind: 'unavailable' });
  assert.deepEqual(failed, { kind: 'unavailable' });
});
