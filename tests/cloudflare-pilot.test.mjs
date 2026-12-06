import assert from 'node:assert/strict';
import test from 'node:test';
import { createPilotWorker } from '../scripts/cloudflare/pilot-worker.mjs';
import { createDealClient } from '../src/deal-client.mjs';
import { additionalSourcesAccept } from '../src/deal-contract.mjs';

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

function call(worker, input = envelope, { bearer = 'approved', origin = 'https://localhost', additionalSources = false } = {}) {
  return worker(new Request(endpoint, {
    method: 'POST',
    headers: { Origin: origin, Authorization: 'Bearer ' + bearer, 'Content-Type': 'application/json',
      ...(additionalSources ? { Accept: additionalSourcesAccept } : {}) },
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

test('MIXEL publishes a Swiss shipping rate without confirming a postal-code total', async () => {
  const url='https://shop.mixel.ch/product/samsung-ssd-990-pro-m-2-2280-nvme-2000-gb-1425209';
  const shippingDetails={
    '@type':'OfferShippingDetails',
    shippingRate:{'@type':'MonetaryAmount',value:'0.00',currency:'CHF'},
    shippingDestination:{'@type':'DefinedRegion',addressCountry:'CH'},
    deliveryTime:{'@type':'ShippingDeliveryTime'},
  };
  const search={...envelope,query:'Samsung 990 PRO 2 TB',deliveryLocation:''};
  function workerFor(shipping) {
    const html='<script type="application/ld+json">'+JSON.stringify({
      '@type':'Product',url,name:'Samsung SSD 990 PRO 2000 GB',gtin13:'8806094215038',
      offers:{'@type':'Offer',url,price:450.9,priceCurrency:'CHF',availability:'https://schema.org/InStock',
        seller:{name:'MIXEL Shop'},shippingDetails:shipping},
    })+'</script><noscript><main><dl><dt>Hersteller-Artikel-Nr.</dt><dd>MZ-V9P2T0BW</dd></dl></main></noscript>';
    return createPilotWorker({authenticate,reserve:async()=>true,fetchMerchant:async address=>
      String(address)===url
        ? new Response(html,{headers:{'Content-Type':'text/html'}})
        : new Response(null,{status:404})});
  }
  const worker=workerFor(shippingDetails);
  async function checkFor(pilot, input) {
    const response=await call(pilot,input,{additionalSources:true});
    assert.equal(response.status,200);
    const result=await response.json();
    assert.equal(result.items.length,1);
    return result.items[0].check;
  }
  const market=await checkFor(worker,search);
  assert.equal(market.shipping,0);
  assert.equal(market.total,null);
  assert.equal(market.deliveryDestination,null);
  assert.equal(market.priceConfirmation,undefined);
  const postcode={...search,deliveryLocation:'3000'};
  assert.equal((await checkFor(worker,postcode)).shipping,null);
  const strict=await call(worker,{...postcode,completeCostsOnly:true},{additionalSources:true});
  assert.equal(strict.status,200);
  const result=await strict.json();
  assert.deepEqual(result.items,[]);
  assert.equal(result.missingCompleteCosts,1);
  for(const unverified of [
    [shippingDetails,{...shippingDetails,doesNotShip:true}],
    {...shippingDetails,shippingDestination:{...shippingDetails.shippingDestination,postalCode:'8000'}},
    {...shippingDetails,shippingDestination:{...shippingDetails.shippingDestination,addressCountry:'DE'}},
    {...shippingDetails,shippingRate:{...shippingDetails.shippingRate,currency:'EUR'}},
  ]) assert.equal((await checkFor(workerFor(unverified),search)).shipping,null);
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

test('a short Swiss TV wish and a Mini LED refinement reach verified, different model pages', async () => {
  const models=[
    ['65 Zoll TV','65P7K','5901292525927','tcl-tv-65p7k-65-3840-x-2160-ultra-hd-4k-qled-1965139'],
    ['65 Zoll Mini LED TV','65JP7465E','5905683276030','sharp-tv-65jp7465e-65-3840-x-2160-ultra-hd-4k-mini-led-2028988'],
  ];
  for(const [query,mpn,gtin13,slug] of models) {
    const expected='https://shop.mixel.ch/product/'+slug;
    const requests=[];
    const worker=createPilotWorker({authenticate,reserve:async()=>true,fetchMerchant:async raw=>{
      const url=String(raw);
      requests.push(url);
      assert.equal(url,expected);
      const product={
        '@type':'Product',url,name:mpn,gtin13,
        offers:{'@type':'Offer',url,availability:'InStock',price:'599.00',priceCurrency:'CHF',seller:{name:'MIXEL Shop'}},
      };
      return new Response('<script type="application/ld+json">'+JSON.stringify(product)
        +'</script><noscript><main><dl><dt>Hersteller-Artikel-Nr.</dt><dd>'+mpn+'</dd></dl></main></noscript>',
      {headers:{'Content-Type':'text/html'}});
    }});
    const response=await call(worker,{...envelope,query,deliveryLocation:''},{additionalSources:true});
    assert.equal(response.status,200);
    const result=await response.json();
    assert.deepEqual(result.items.map(item=>[item.mpn,item.url,item.check.price,item.check.total]),[[mpn,expected,59900,null]]);
    assert.deepEqual(requests,[expected]);
    const other=await call(worker,{...envelope,query:'55 Zoll TV'},{additionalSources:true});
    assert.equal(other.status,422);
    assert.deepEqual(requests,[expected]);
  }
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
