import assert from 'node:assert/strict';
import test from 'node:test';
import {braveSearch} from '../scripts/brave-search.mjs';

const domains=['dq-solutions.ch','shop.mixel.ch'];
const dq='https://www.dq-solutions.ch/de/fixture-entry-hs99999';
const mixel='https://shop.mixel.ch/product/samsung-ssd-990-pro-m-2-2280-nvme-2000-gb-1425209';

test('Brave supplies scoped link candidates with one reserved call and leaves checkout details local',async()=>{
  const requests=[];
  let reservations=0;
  const lookup=braveSearch({apiKey:'test-token',budget:{reserve(){reservations++;return true;}},
    fetchImpl:async(url,options)=>{
      requests.push({url,options});
      return Response.json({type:'search',web:{results:[
        {url:dq,title:'Search title only',price:1,mpn:'not-trusted'},
        {url:mixel},
        {url:'https://dq-solutions.ch.invalid/de/fixture-entry-hs99999',title:'foreign'},
        {url:'https://www.dq-solutions.ch/de/wissenswert/agb',title:'not an offer'},
      ]}});
    },
  });
  const rows=await lookup({domains,marketId:'CH',query:'Externe SSD 4 TB, unter CHF 500, Versand nach 3000 Bern'});
  assert.deepEqual(rows,[{url:dq,title:'Search title only'},{url:mixel}]);
  assert.equal(reservations,1);
  const [{url,options}]=requests;
  assert.equal(url.origin,'https://api.search.brave.com');
  assert.equal(url.pathname,'/res/v1/web/search');
  assert.equal(url.searchParams.get('country'),'CH');
  assert.equal(url.searchParams.get('q'),'Externe SSD 4 TB');
  assert.match(url.searchParams.get('goggles'),/site=dq-solutions\.ch/);
  assert.match(url.searchParams.get('goggles'),/site=shop\.mixel\.ch/);
  assert.equal(options.headers['X-Subscription-Token'],'test-token');
  assert.equal(options.redirect,'error');
  assert.deepEqual(await lookup({domains:[],marketId:'CH',query:'Nothing to search'}),[]);
  assert.equal(requests.length,1);
});

test('budget denial, failed upstream and a genuine empty response remain distinct',async()=>{
  let funded=false,reply=Response.json({}, {status:429}),requests=0;
  const lookup=braveSearch({apiKey:'test-token',budget:{reserve:()=>funded},
    fetchImpl:async()=>{requests++;return reply;}});
  const input={domains,marketId:'CH',query:'Some product'};
  await assert.rejects(lookup(input),/budget exhausted/);
  assert.equal(requests,0);
  funded=true;
  await assert.rejects(lookup(input),/provider unavailable/);
  reply=Response.json({type:'search',web:{results:[]}});
  assert.deepEqual(await lookup(input),[]);
  reply=Response.json({});
  await assert.rejects(lookup(input),/Invalid search provider response/);
  await assert.rejects(lookup(input,{signal:AbortSignal.abort()}),{name:'AbortError'});
  assert.equal(requests,3);
});
