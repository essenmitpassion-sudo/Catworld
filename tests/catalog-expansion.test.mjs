
import assert from 'node:assert/strict';
import test from 'node:test';
import {search,partNumbers} from '../src/deals.mjs';
import {intentFor} from '../src/intent.mjs';
import {sourceFor} from '../src/sources.mjs';
import {discover} from '../scripts/discovery.mjs';
import {catalogSearch} from '../scripts/catalog-search.mjs';
import {appFiles} from '../scripts/public-files.mjs';

test('the same product lookup accepts RAM and peripherals in DE/EN and by exact MPN',()=>{
  for(const [query,mpn] of [
    ['Ich suche Kingston DDR4 ECC RDIMM 16 GB','KSM29RD8/16MEI'],
    ['I need 16 GB DDR4 ECC RDIMM RAM','KSM29RD8/16MEI'],
    ['Kingston 8GB DDR3L SO-DIMM','KF318LS11IB/8'],
    ['Logitech MX Anywhere 3S graphite mouse','910-006929'],
    ['910-006929','910-006929'],
    ['KSM29RD8/16MEI','KSM29RD8/16MEI'],
  ]) assert.deepEqual(search(query).map(item=>item.mpn),[mpn],query);
  assert.deepEqual(partNumbers('Kingston KSM29RD8/16MEI'),['KSM29RD8/16MEI']);
  assert.equal(intentFor({query:'I need 16 GB DDR4 ECC RDIMM RAM'}).question,null);
});

test('catalogue expansion does not replace a requested generation, module type, colour or kit',()=>{
  for(const query of ['128 GB DDR5 RAM','Kingston DDR4 ECC RDIMM 32 GB','DDR4 ECC UDIMM 16 GB',
    'Kingston DDR4 ECC RDIMM 2 x 16 GB','Kingston DDR3 SO-DIMM 8 GB','Logitech MX Anywhere 3S weiss',
    'Logitech MX Master 3S','Logitech MX Anywhere 3S 910-006920']) assert.deepEqual(search(query),[],query);
});

test('approved registered retailer pages reach discovery without widening unrelated DQ paths',async()=>{
  const {items}=await discover({query:'910-006929'},catalogSearch);
  assert.deepEqual(items.map(offer=>[offer.mpn,offer.sourceId]),[['910-006929','dq-solutions.ch']]);
  assert.equal(sourceFor(new URL('https://www.dq-solutions.ch/de/random-elm999')),undefined);
});

test('shared public asset list delivers the product catalogue',()=>{
  assert(appFiles.some(([path,type])=>path==='catalog.mjs' && type==='text/javascript'));
});
