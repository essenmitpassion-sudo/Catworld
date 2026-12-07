import assert from 'node:assert/strict';
import test from 'node:test';
import {createPilotWorker} from '../scripts/cloudflare/pilot-worker.mjs';
import {createMixelIndex} from '../scripts/mixel-index.mjs';
import {TavilySearchFailure} from '../scripts/cloudflare/tavily-search.mjs';
import {createDealClient} from '../src/deal-client.mjs';
import {openProductsAccept} from '../src/deal-contract.mjs';
import {inspectMerchantPage} from '../scripts/cloudflare/merchant-html.mjs';
import {compareProducts} from '../scripts/cloudflare/product-comparison.mjs';

const mixel='https://shop.mixel.ch/product/tristar-filterkaffeemaschine-cm-1246-schwarz-1935335';
const office='https://officemarkt.ch/produkte/tristar-filterkaffeemaschine-cm-1246-schwarz/';
const query='Schwarze Filterkaffeemaschine unter CHF 100';
const accept='application/vnd.udi.deals.v1+json; profile=compare-products';
const context={query,deliveryLocation:'3000',marketId:'CH',currency:'CHF',deliveryCountry:'CH'};

function page(url,{price,seller,stock=true,name='Tristar Filterkaffeemaschine CM-1246 Schwarz',part='CM-1246'}){
  const product={'@type':'Product',url,name,mpn:part,gtin13:'8713016047977',
    offers:{'@type':'Offer',url,price,priceCurrency:'CHF',seller:{name:seller},
      availability:stock?'https://schema.org/InStock':'https://schema.org/OutOfStock',
      itemCondition:'https://schema.org/NewCondition'}};
  const specs=url===mixel?'<noscript><main><dl><dt>Hersteller-Artikel-Nr.</dt><dd>'+part+'</dd><dt>EAN / GTIN</dt><dd>8713016047977</dd></dl></main></noscript>':'';
  return new Response('<script type="application/ld+json">'+JSON.stringify(product)+'</script>'+specs,{headers:{'Content-Type':'text/html'}});
}

function setup({providerFailure,firstUnavailable=false,firstWrong=false,firstLimited=false,firstOutage=false}={}){
  const events=[];
  const worker=createPilotWorker({authenticate:async()=> 'pilot',mixelIndex:createMixelIndex({urls:[mixel]}),
    webCandidates:async()=>{
      events.push('discovery');
      if(providerFailure)throw new TavilySearchFailure(providerFailure);
      return [{url:office},{url:office+'?utm_source=comparison#price'},{url:'https://benchmark.example/cheap',price:1}];
    },
    reserve:async({sourceId})=>{events.push('reserve:'+sourceId);return !(firstLimited&&sourceId==='shop.mixel.ch');},
    fetchMerchant:async url=>{
      events.push(url);
      if(url===mixel&&firstOutage)return new Response(null,{status:503});
      if(url===mixel)return page(url,{price:'35.90',seller:'MIXEL Shop',stock:!firstUnavailable,
        ...(firstWrong&&{name:'Tristar Kaffeemaschinenfilter CM-1246 Schwarz'})});
      if(url===office)return page(url,{price:'30.00',seller:'Officemarkt.ch'});
      throw Error('Unknown merchant must not be fetched');
    },
  });
  return {events,worker,search:(profile=accept)=>worker(new Request('https://udi.example.test/api/v1/search',{method:'POST',
    headers:{Authorization:'Bearer synthetic.session.key','Content-Type':'application/json',Accept:profile},
    body:JSON.stringify({schemaVersion:1,requestId:'0'.repeat(32),...context}),
  }))};
}

test('the historical profile qualifies only the indexed retailer for each of the three cases',async()=>{
  for(const [options,expected] of [[{},[mixel]],[{firstUnavailable:true},[]],[{providerFailure:503},[mixel]]]){
    const {events,search}=setup(options);
    const result=await (await search(openProductsAccept)).json();
    assert.deepEqual(result.items.map(item=>item.url),expected);
    assert(!events.includes('discovery'));
    assert(!events.includes(office));
  }
});

test('a verified first result does not hide a cheaper offer for the same variant',async()=>{
  const {events,search}=setup();
  const reply=await search();
  assert.equal(reply.status,200);
  const result=await reply.json();
  assert.equal(result.sourceMode,'comparison');
  assert.deepEqual(result.items.map(item=>[item.url,item.check.price,item.check.total]),[[office,3000,null],[mixel,3590,null]]);
  assert.equal(events.filter(event=>event===office).length,1);
  assert(events.includes('discovery'));
  assert.equal(result.coverage.web,'searched');
});

test('the comparison client accepts the new result profile with the cheaper offer first',async()=>{
  const {worker}=setup();
  const base='https://udi.example.test';
  const client=createDealClient({endpoint:base+'/api/v1/search',approvedOrigin:base,productComparison:true,
    getAccessToken:async()=> 'synthetic.session.key',fetchImpl:(url,options)=>worker(new Request(url,options))});
  const result=await client.search(context);
  assert.equal(result.kind,'results');
  assert.equal(result.sourceMode,'comparison');
  assert.equal(result.items[0]?.url,office);
  assert.equal(result.coverage.unreviewed,1);
});

test('a sold-out or wrong first candidate does not hide the matching alternative',async()=>{
  for(const options of [{firstUnavailable:true},{firstWrong:true}]){
    const {search}=setup(options);
    const result=await (await search()).json();
    assert.deepEqual(result.items.map(item=>item.url),[office]);
    assert.equal(result.coverage.merchants.find(row=>row.id==='shop.mixel.ch').status,
      options.firstUnavailable?'inactive':'unconfirmed');
  }
});

test('a merchant outage or shared source cooldown does not hide a verified competitor',async()=>{
  for(const [options,status] of [[{firstOutage:true},'unavailable'],[{firstLimited:true},'limited']]){
    const {search}=setup(options);
    const result=await (await search()).json();
    assert.deepEqual(result.items.map(item=>item.url),[office]);
    assert.equal(result.coverage.merchants.find(row=>row.id==='shop.mixel.ch').status,status);
  }
});

test('web outages and exhausted quotas leave confirmed candidates from other sources usable',async()=>{
  for(const [providerFailure,web] of [[503,'unavailable'],[429,'limited']]){
    const {search}=setup({providerFailure});
    const reply=await search();
    assert.equal(reply.status,200);
    const result=await reply.json();
    assert.equal(result.coverage.web,web);
    assert.deepEqual(result.items.map(item=>item.url),[mixel]);
  }
});

test('the deadline returns an already verified local offer when web discovery stalls',async()=>{
  const controller=new AbortController();
  const result=await compareProducts(context,{
    mixelIndex:createMixelIndex({urls:[mixel]}),
    webCandidates:()=>new Promise(()=>{}),
    reserve:async()=>true,
    verify:async (item,signal,scope)=>{
      const html=await page(mixel,{price:'35.90',seller:'MIXEL Shop'}).text();
      setImmediate(()=>controller.abort());
      return inspectMerchantPage(item,{status:200,html},Date.now(),scope);
    },
    signal:controller.signal,
  });
  assert.equal(result.coverage.web,'unavailable');
  assert.deepEqual(result.items.map(item=>item.url),[mixel]);
});

test('Galaxus needs a matching retail offer on the original page and rejects third-party or inconsistent claims',()=>{
  const url='https://www.galaxus.ch/de/s1/product/aoc-q27g42xne-2560-x-1440-pixel-27-monitor-54089759';
  const product={name:'Q27G42XNE',databaseId:54089759,relativeUrl:new URL(url).pathname,brand:{name:'AOC'},
    nameWithProperties:'Q27G42XNE (2560 x 1440 Pixel, 27")',manufacturerProductIdentifier:'Q27G42XNE',gtin:'4038986642613',
    productType:{seoName:'Monitor'},offer:{shopOfferType:'RETAIL',shopOfferId:406802},
    merchant:null,articleType:'PHYSICAL',canAddToCart:true,price:{amountInclusive:110,currency:'CHF'},
    availability:{realTimeAvailability:{mail:{stockStatus:{availableQuantity:5}}}}};
  const data={'@type':'Product',sku:'54089759',name:'Q27G42XNE',gtin:'4038986642613',
    offers:{'@type':'Offer',url,price:110,priceCurrency:'CHF',availability:'InStock',itemCondition:'NewCondition'}};
  const html=retail=>'<script type="application/ld+json">'+JSON.stringify(data)+'</script>'
    +'<script type="application/json" id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{preloadedQuery:{rawResponse:{data:{product:retail}}}}}})+'</script>';
  const inspect=retail=>inspectMerchantPage({url,marketId:'CH',sourceId:'galaxus.ch'},{
    status:200,html:html(retail),
  },Date.now(),{comparison:true});
  const verified=inspect(product);
  assert.deepEqual([verified.seller,verified.mpn,verified.price,verified.availability,verified.total],
    ['Galaxus','Q27G42XNE',11000,'active',null]);
  for(const changed of [{merchant:{name:'Another seller'}},{offer:{shopOfferType:'MARKETPLACE',shopOfferId:406802}},
    {price:{amountInclusive:120,currency:'CHF'}},{databaseId:54089758},{databaseId:undefined},{gtin:'1231231231231'},
    {availability:{realTimeAvailability:{mail:{stockStatus:{availableQuantity:'5'}}}}}]){
    assert.equal(inspect({...product,...changed}).status,'unconfirmed');
  }
});
