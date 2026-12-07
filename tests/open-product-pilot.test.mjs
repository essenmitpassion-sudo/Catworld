import assert from 'node:assert/strict';
import test from 'node:test';
import {createDealClient} from '../src/deal-client.mjs';
import {openProductsAccept,parseDealReply} from '../src/deal-contract.mjs';
import {createMixelIndex} from '../scripts/mixel-index.mjs';
import {createPilotWorker} from '../scripts/cloudflare/pilot-worker.mjs';

const base='https://udi.example.test';
const endpoint=base+'/api/v1/search';
const link='https://shop.mixel.ch/product/tristar-filterkaffeemaschine-cm-1246-schwarz-1935335';
const query='Suche eine schwarze Filterkaffeemaschine unter CHF 100';
const input={query,deliveryLocation:'3000',marketId:'CH',deliveryCountry:'CH',currency:'CHF'};
const offer={'@type':'Product',url:link,name:'Tristar Filterkaffeemaschine CM-1246 Schwarz',
  offers:{'@type':'Offer',url:link,price:'35.90',priceCurrency:'CHF',seller:{name:'MIXEL Shop'},availability:'https://schema.org/InStock'}};
const html='<html><body><script type="application/ld+json">'+JSON.stringify(offer)+'</script>'
  +'<noscript><main><dl><dt>Hersteller-Artikel-Nr.</dt><dd>CM-1246</dd><dt>EAN / GTIN</dt><dd>8713016047977</dd></dl></main></noscript></body></html>';

test('an opted-in app receives one newly discovered and independently checked offer',async()=>{
  const events=[];
  let lastReply;
  const worker=createPilotWorker({mixelIndex:createMixelIndex({urls:[link]}),
    authenticate:async token=>token==='test-session'?'pilot':null,
    reserve:async proposal=>{events.push(proposal.sourceId);return true;},
    fetchMerchant:async url=>{events.push(url);return new Response(html,{headers:{'Content-Type':'text/html'}});}});
  const create=(openProductSearch,token='test-session')=>createDealClient({endpoint,approvedOrigin:base,openProductSearch,
    getAccessToken:async()=>token,
    fetchImpl:async(url,options)=>{
      if(openProductSearch)assert.equal(options.headers.Accept,openProductsAccept);
      const reply=await worker(new Request(url,options));
      if(reply.ok)lastReply=await reply.clone().json();
      return reply;
    }});
  assert.equal((await create(false).search(input)).kind,'outside-catalog');
  assert.equal((await create(true,'expired').search(input)).kind,'authentication-expired');
  assert.deepEqual(events,[]);
  const client=create(true);
  const result=await client.search(input);
  assert.equal(result.kind,'results');
  assert.equal(result.sourceMode,'index');
  assert.deepEqual(result.items.map(({url,mpn,check,budgetStatus})=>[url,mpn,check.price,check.total,budgetStatus]),
    [[link,'CM-1246',3590,null,'unknown-total']]);
  assert.deepEqual(events,['shop.mixel.ch',link]);
  assert.throws(()=>parseDealReply(lastReply,input,Date.now(),false,lastReply.requestId),/Invalid indexed result/);
  const tampered=structuredClone(lastReply);
  tampered.items[0].check.gtin='8713016047978';
  assert.throws(()=>parseDealReply(tampered,input,Date.now(),false,lastReply.requestId,true),/Invalid indexed evidence/);
  const empty=await client.search({...input,query:'Flug nach Osaka'});
  assert.equal(empty.kind,'results');
  assert.deepEqual(empty.items,[]);
  assert.deepEqual(events,['shop.mixel.ch',link]);
  const strict=await client.search({...input,completeCostsOnly:true});
  assert.deepEqual(strict.items,[]);
  assert.equal(strict.missingCompleteCosts,1);
});

test('the new index follows the existing merchant admission and keeps used searches outside it',async()=>{
  let attempts=0;
  const worker=createPilotWorker({mixelIndex:createMixelIndex({urls:[link]}),authenticate:async()=> 'pilot',
    reserve:async()=>{attempts++;return false;},fetchMerchant:async()=>assert.fail('blocked source lookup')});
  const client=createDealClient({endpoint,approvedOrigin:base,openProductSearch:true,getAccessToken:async()=> 'test-session',
    fetchImpl:(url,options)=>worker(new Request(url,options))});
  assert.equal((await client.search({...input,condition:'used'})).kind,'outside-catalog');
  assert.equal(attempts,0);
  assert.equal((await client.search(input)).kind,'busy');
  assert.equal(attempts,1);
});

test('TV wording stays interchangeable while size and television type stay binding',()=>{
  const tv='https://shop.mixel.ch/product/panasonic-tv-tb-65z60aeg-65-3840-x-2160-ultra-hd-4k-oled-1855148';
  const index=createMixelIndex({urls:[tv]});
  for(const query of ['65 Zoll OLED TV','Suche einen OLED Fernseher mit 65 Zoll','OLED television 65 inches']) {
    assert.equal(index.find(query).candidates[0]?.url,tv);
  }
  assert.deepEqual(index.find('OLED Fernseher 55 Zoll').candidates,[]);
  assert.deepEqual(index.find('Mini LED TV 65 Zoll').candidates,[]);
});

test('an indexed deployment reports the app profile without authorizing or spending a search',async()=>{
  const unexpected=()=>assert.fail('preflight must not authorize or access a merchant');
  const preflight=(origin='https://localhost')=>new Request(endpoint,{method:'OPTIONS',headers:{
    Origin:origin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization, content-type, accept',
  }});
  const plain=createPilotWorker({authenticate:unexpected,reserve:unexpected,fetchMerchant:unexpected});
  const indexed=createPilotWorker({authenticate:unexpected,reserve:unexpected,fetchMerchant:unexpected,
    mixelIndex:createMixelIndex({urls:[link]})});
  const ready=await indexed(preflight());
  assert.equal(ready.status,204);
  assert.equal(ready.headers.get('X-UDI-Search-Profile'),'open-products');
  assert.equal((await plain(preflight())).headers.get('X-UDI-Search-Profile'),null);
  const denied=await indexed(preflight('https://other.example.test'));
  assert.equal(denied.status,403);
  assert.equal(denied.headers.get('X-UDI-Search-Profile'),null);
});
