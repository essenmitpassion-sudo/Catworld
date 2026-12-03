import test from 'node:test';
import assert from 'node:assert/strict';
import {criteriaFor,unverifiedCriteriaFor,withoutRefinements} from '../src/criteria.mjs';
import {parseDealReply} from '../src/deal-contract.mjs';
import {normalizeSearch} from '../src/saved-searches.mjs';
import {sharedSearchUrl,readSharedSearch} from '../src/share.mjs';
import {discover} from '../scripts/discovery.mjs';
import {catalogSearch} from '../scripts/catalog-search.mjs';
import {scan} from '../scripts/scans.mjs';
import {readServiceRequest,serializeScanReply} from '../scripts/service-contract.mjs';

const market = {marketId:'CH',deliveryCountry:'CH',currency:'CHF'};
const requestId = 'a'.repeat(32);
const now = Date.parse('2026-11-29T11:00:00Z');
const requestFor = input => readServiceRequest({schemaVersion:1,requestId,...market,...input});

test('a precise request preserves the budget, delivery location and module constraint',()=>{
  const query = '96 GB DDR5, maximal CHF 600, Versand nach Bern, keine 4 Riegel';
  const request = requestFor({query});
  assert.equal(request.input.query,query);
  assert.equal(withoutRefinements(query),'96 GB DDR5');
  assert.deepEqual(criteriaFor(request.input),{
    maxTotal:60000,condition:'any',completeCostsOnly:false,deliveryLocation:'Bern',mustHave:'keine 4 Riegel',
  });
  const pasted = '96 GB DDR5,\n maximal CHF 600,\n Versand nach Bern,\n keine 4 Riegel';
  assert.equal(criteriaFor(requestFor({query:pasted}).input).deliveryLocation,'Bern');
  assert.equal(criteriaFor({query:'SSD ohne Versand nach Bern'}).deliveryLocation,undefined);
  assert.equal(withoutRefinements('Samsung 990 PRO 2 TB ohne Kühlkörper'),'Samsung 990 PRO 2 TB ohne Kühlkörper');
});

test('explicit refinements survive the wire, saved searches and sharing',()=>{
  const fields = {deliveryLocation:'3000 Bern',allowAlternatives:true,mustHave:'Keine 4 Riegel',preferences:'Ohne RGB'};
  const input = {query:'96 GB DDR5',...fields};
  const saved = normalizeSearch(normalizeSearch(input));
  const shared = readSharedSearch(new URL(sharedSearchUrl(input,'https://udi.example/').url).hash);
  for (const result of [requestFor(input).input,saved,shared]) {
    for (const [key,value] of Object.entries(fields)) assert.equal(result[key],value);
  }
  for (const field of [{deliveryLocation:'Bern 14'},{allowAlternatives:'true'},{mustHave:'https://example.test'},
    {preferences:'x'.repeat(121)}]) {
    assert.throws(()=>requestFor({...input,...field}));
  }
});

test('alternatives expand the actual provider scope while an explicit condition still applies',async()=>{
  const called = [];
  const record = input => {called.push(input);return [];};
  await discover({query:'SSD',allowAlternatives:true,deliveryLocation:'3000'},record);
  await discover({query:'SSD',allowAlternatives:true,condition:'new'},record);
  assert.equal(called[0].scope,'both');
  assert(called[0].domains.includes('ricardo.ch'));
  assert.equal(called[0].criteria.deliveryLocation,undefined,'private delivery input is not provider metadata');
  assert.equal(called[1].scope,'component');
  assert(!called[1].domains.includes('ricardo.ch'));
});

test('a manufacturer-backed RAM module count verifies a whole exclusion criterion',async()=>{
  const product='Kingston DDR4 ECC RDIMM 16 GB';
  async function resolve(query,fields={}) {
    const request=requestFor({query,...fields});
    const found=await discover(request.input,catalogSearch);
    assert.equal(found.items.length,1);
    const observed=await scan(found,{now:()=>now,verify:async candidate=>({
      url:candidate.url,marketId:'CH',sourceId:candidate.sourceId,mpn:candidate.mpn,seller:'DQ Solutions',
      checkedAt:new Date(now).toISOString(),httpStatus:200,status:'partial',availability:'active',condition:'Neu',currency:'CHF',
      price:16900,
    })});
    return parseDealReply(serializeScanReply(observed,request,now),request.input,now,false,requestId);
  }
  const four=await resolve(product+', keine 4 Riegel');
  assert.equal(four.items.length,1);
  assert.deepEqual(four.unverifiedCriteria??[],[]);
  const single=await resolve(product+', no 1 module');
  assert.equal(single.items.length,0);
  assert.equal(single.excluded,1);
  for (const query of [product+', keine 4 Riegel, kein 1 Riegel', product+', no 1 module; no 4 modules']) {
    const rejected=await resolve(query);
    assert.equal(rejected.items.length,0,'every explicit module exclusion must apply');
    assert.equal(rejected.excluded,1);
  }
  const positive=await resolve(product,{mustHave:'keine 4 Riegel; keine 2 Riegel'});
  assert.equal(positive.items.length,1);
  assert.deepEqual(positive.unverifiedCriteria??[],[]);
  const compound=await resolve(product,{mustHave:'keine 4 Riegel und ohne RGB'});
  assert.equal(compound.items.length,1);
  assert.deepEqual(compound.unverifiedCriteria,[{kind:'must-have',value:'keine 4 Riegel und ohne RGB'}]);
  const unchecked=unverifiedCriteriaFor({mustHave:'keine 4 Riegel'},[{check:{...four.items[0].check,mpn:'KF318LS11IB/8'}}]);
  assert.deepEqual(unchecked,[{kind:'must-have',value:'keine 4 Riegel'}]);
});

test('the source, server and client agree about applicable price and unchecked constraints',async()=>{
  const query = 'Samsung 990 PRO 2 TB, maximal CHF 110, Versand nach Bern, keine 4 Riegel';
  async function resolve(extra) {
    const request = requestFor({query,preferences:'Ohne RGB',...extra});
    const found = await discover(request.input,catalogSearch,{excludedSources:['digitec.ch','conrad.ch','shop.mixel.ch']});
    assert.equal(found.items.length,1,'delivery and module clauses are not product identifiers');
    const observed = await scan(found,{now:()=>now,verify:async candidate=>({
      url:candidate.url,marketId:'CH',sourceId:candidate.sourceId,mpn:candidate.mpn,seller:'DQ Solutions',
      checkedAt:new Date(now).toISOString(),httpStatus:200,status:'partial',availability:'active',condition:'Neu',currency:'CHF',
      price:9900,shipping:500,taxes:0,imports:0,fees:0,deliveryDestination:{country:'CH',postalCode:'3000'},
      priceConfirmation:{kind:'checkout',total:10400,country:'CH',postalCode:'3000'},
    })});
    const wire = serializeScanReply(observed,request,now);
    return {wire, result:parseDealReply(wire,request.input,now,false,requestId), input:request.input};
  }
  const exact = await resolve({deliveryLocation:'3000'});
  assert.equal(exact.result.items[0].check.total,10400);
  assert.equal(exact.result.items[0].check.priceConfirmation?.postalCode,'3000');
  assert.deepEqual(exact.result.unverifiedCriteria,[
    {kind:'must-have',value:'keine 4 Riegel'},{kind:'preference',value:'Ohne RGB'},
  ]);
  assert.throws(()=>parseDealReply({...exact.wire,criteria:{...exact.wire.criteria,deliveryLocation:'3001'}},exact.input,now,false,requestId));
  const city = await resolve({});
  assert.equal(city.result.items[0].check.price,9900);
  assert.equal(city.result.items[0].check.shipping,null);
  assert.equal(city.result.items[0].check.total,null);
  assert.equal(city.result.items[0].check.priceConfirmation,undefined);
  assert.equal(city.result.items[0].budgetStatus,'unknown-total');
  assert.deepEqual(city.result.unverifiedCriteria[0],{kind:'delivery',value:'Bern'});
  const strictCosts = await resolve({deliveryLocation:'3001',completeCostsOnly:true});
  assert.equal(strictCosts.result.items.length,0);
  assert.equal(strictCosts.result.missingCompleteCosts,1);
  const strictBudget = await resolve({deliveryLocation:'3000',maxPrice:'100'});
  assert.equal(strictBudget.result.items.length,0);
  assert.equal(strictBudget.result.excluded,1);
});
