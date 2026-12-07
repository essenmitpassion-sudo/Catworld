// Synthetic unit source responses only, no merchant or AI requests.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOfferSearch} from '../scripts/offer-search.mjs';
import {serializeScanReply} from '../scripts/service-contract.mjs';
import {parseDealReply} from '../src/deal-contract.mjs';
import {inspectPage} from '../scripts/verification.mjs';
import {createSearchService} from '../scripts/search-service.mjs';
import {createDealClient} from '../src/deal-client.mjs';

const now=Date.parse('2026-11-24T13:00:00Z'),input={query:'Samsung 990 PRO 2 TB',marketId:'CH',deliveryCountry:'CH',currency:'CHF'};
const context=()=>({subject:'unit-user',requestId:'b'.repeat(32),signal:new AbortController().signal});
const fixture=(item,checkedAt=now)=>{
  const mixel=item.sourceId==='shop.mixel.ch';
  const specs=mixel?'<noscript><main><dl><div><dt>Hersteller-Artikel-Nr.</dt><dd>MZ-V9P2T0BW</dd></div></dl></main></noscript>':'';
  const html='<script type="application/ld+json">'+JSON.stringify({
    '@type':'Product',url:item.url,mpn:item.mpn,gtin13:mixel?'8806094215038':undefined,
    offers:{'@type':'Offer',url:item.url,priceCurrency:'CHF',price:'100.00',itemCondition:'https://schema.org/NewCondition',
      availability:'https://schema.org/InStock',seller:{name:mixel?'MIXEL Shop':'UNIT TEST ONLY'}},
  })+'</script>'+specs;
  return inspectPage(item,{status:200,html:'<html><body>'+html+'</body></html>'},checkedAt);
};

test('Dienstadapter verlangt Prüfzugang und expliziten authentifizierten Auftragskontext',async()=>{
  assert.throws(()=>createOfferSearch());assert.throws(()=>createOfferSearch({verify:()=>{},webSearch:'enabled'}));
  let calls=0;const search=createOfferSearch({verify:async()=>{calls++;},now:()=>now});
  for(const change of [{subject:undefined},{subject:{id:'other'}},{requestId:'bad'},{signal:null}])await assert.rejects(search(input,{...context(),...change}));
  for(const change of [{marketId:undefined},{query:'https://evil.test/'},{subject:'other-user'}])await assert.rejects(search({...input,...change},context()));
  assert.equal(calls,0);
});

test('bekannter Auftrag verbindet echten Katalog/Discovery/Scan mit Clientvertrag ohne Modellaufruf',async()=>{
  let modelCalls=0,sourceCalls=0;const ctx=context();
  const search=createOfferSearch({now:()=>now,webSearch:async()=>{modelCalls++;throw new Error('not needed');},verify:async(item,{signal})=>{
    sourceCalls++;assert.equal(signal,ctx.signal);return fixture(item);
  }});
  const raw=await search(input,ctx),wire=serializeScanReply(raw,{input,requestId:ctx.requestId},now);
  const accepted=parseDealReply(wire,input,now,false,ctx.requestId);
  assert.equal(accepted.kind,'results');assert.equal(accepted.items.length,3);assert.equal(accepted.sourceMode,'catalog');
  assert(accepted.items.every(item=>item.check.total===null&&item.check.deliveryDestination===null));
  assert.equal(modelCalls,0);assert.equal(sourceCalls,3);assert(!JSON.stringify(wire).includes('unit-user'));
});

test('Rückfrage benötigt keinen Abruf; unbekannte Wünsche nutzen nur ausdrücklich freigegebene Websuche',async()=>{
  let sources=0,web=0;const ctx=context();
  const search=createOfferSearch({verify:async()=>{sources++;},now:()=>now});
  assert.equal((await search({...input,query:'more storage for my PC'},ctx)).kind,'clarification');
  assert.deepEqual(await search({...input,query:'Kingston NV3 2 TB'},ctx),{kind:'outside-catalog',reason:'provider-disabled'});assert.equal(sources,0);
  const enabled=createOfferSearch({verify:async()=>{sources++;},now:()=>now,webSearch:async(query,{signal})=>{web++;assert.equal(signal,ctx.signal);assert.equal(query.marketId,'CH');return [];}});
  const result=await enabled({...input,query:'Kingston NV3 2 TB'},ctx);
  assert.equal(result.sourceMode,'web');assert.deepEqual(result.items,[]);assert.equal(web,1);assert.equal(sources,0);
});

test('a known DDR4 offer cannot satisfy an explicit DDR5 search through discovery or the response contract',async()=>{
  const compatible={...input,query:'Kingston DDR4 ECC RDIMM 16 GB'};
  const ctx=context();
  const normal=createOfferSearch({verify:async item=>fixture(item),now:()=>now});
  const candidate=(await normal(compatible,ctx)).items[0];
  assert.equal(candidate.mpn,'KSM29RD8/16MEI');
  let verifyCalls=0;
  const search=createOfferSearch({
    now:()=>now,
    webSearch:async()=>[{url:candidate.url,title:candidate.title}],
    verify:async item=>{verifyCalls++;return fixture(item);},
  });
  for(const query of [
    '96 GB DDR5, maximal CHF 600, Versand nach Bern, keine 4 Riegel',
    'I need 96 GB DDR5 RAM, not DDR4',
    'DDR5 statt DDR4',
  ]) {
    const result=await search({...input,query},ctx);
    assert.equal(result.kind,'results');
    assert.equal(result.sourceMode,'web');
    assert.deepEqual(result.items,[],query);
  }
  assert.equal(verifyCalls,0,'known incompatible candidates are removed before retailer verification');
  const allowed=await search({...input,query:'16 GB RAM, DDR4 oder DDR5'},ctx);
  assert.equal(allowed.items[0].mpn,candidate.mpn,'an expressly allowed alternative remains eligible');
  const wrong={...input,query:'96 GB DDR5 RAM'};
  const serialized=serializeScanReply(allowed,{input:wrong,requestId:ctx.requestId},now);
  assert.deepEqual(serialized.items,[],'the server response contract filters it independently');
  const unfiltered=serializeScanReply(allowed,{input:{...input,query:'16 GB RAM, DDR4 oder DDR5'},requestId:ctx.requestId},now);
  const rejected=parseDealReply(unfiltered,wrong,now,false,ctx.requestId);
  assert.deepEqual(rejected.items,[]);
  assert.equal(rejected.excluded,1);
});

test('Commander Steam-Key verlangt Edition, Key-Auslieferung und ausdrückliche Schweizer Aktivierung',async()=>{
  const request={...input,query:'Warhammer 40,000: Dawn of War IV – Commander Edition, Steam-Key für die Schweiz'};
  const ctx=context();
  const first='https://www.greenmangaming.com/games/warhammer-40000-dawn-of-war-iv-commander-edition-pc/';
  const rival='https://www.dreamgame.com/de/warhammer-40000-dawn-of-war-iv-commander-edition';
  const direct='https://store.steampowered.com/sub/1624417/';
  const title='Warhammer 40,000: Dawn of War IV Commander Edition';
  const proof={productId:'steam:2272360',edition:'commander',platform:'steam',delivery:'key',activationCountry:'CH'};
  let providerDomains,discoveryCalls=0;
  const sourceCalls=[];
  const verified=async item=>{
    sourceCalls.push(item.url);
    return {url:item.url,sourceId:item.sourceId,marketId:'CH',status:'partial',httpStatus:200,
      checkedAt:new Date(now).toISOString(),productMatch:true,availability:'active',seller:'UNIT TEST',
      condition:'Neu',currency:'CHF',price:item.url===first?8000:6000,
      digitalKey:item.url===first?proof:rivalProof};
  };
  let rivalProof;
  const search=createOfferSearch({now:()=>now,verify:verified,
    approvedDigitalSources:['greenmangaming.com','dreamgame.com'],webSearch:async ({domains})=>{
    discoveryCalls++;
    providerDomains=domains;
    return [rival,direct,first].map(url=>({url,title}));
  }});
  for(const invalidProof of [undefined,{...proof,edition:'standard'},{...proof,activationCountry:'DE'},
    {...proof,activationCountry:'WW'},{...proof,delivery:'account'},{...proof,delivery:'license'},
    {...proof,platform:'epic'},{...proof,productId:'steam:1'}]) {
    rivalProof=invalidProof;
    const raw=await search(request,ctx);
    assert.equal(raw.kind,'results');
    assert.deepEqual(raw.items.map(item=>item.url),[first]);
    assert.equal(raw.unconfirmed,1);
    const wire=serializeScanReply(raw,{input:request,requestId:ctx.requestId},now);
    assert.deepEqual(parseDealReply(wire,request,now,false,ctx.requestId).items[0].check.digitalKey,proof);
    wire.items[0].check.digitalKey={...proof,activationCountry:'WW'};
    const rejected=parseDealReply(wire,request,now,false,ctx.requestId);
    assert.deepEqual(rejected.items,[]);
    assert.equal(rejected.unconfirmed,2);
  }
  assert.deepEqual(providerDomains.toSorted(),['dreamgame.com','greenmangaming.com']);
  assert(!sourceCalls.includes(direct));
  const before=discoveryCalls;
  for(const query of ['Dawn of War IV Standard Edition Steam-Key','Dawn of War IV Steam-Key ohne Commander Edition',
    'Dawn of War IV Commander Edition oder Standard Edition Steam-Key','Dawn of War IV Commander Edition ohne Steam-Key']) {
    assert.deepEqual(await search({...request,query},ctx),{kind:'outside-catalog'});
  }
  assert.equal(discoveryCalls,before);
  const catalogOnly=createOfferSearch({now:()=>now,verify:()=>assert.fail('Digital fetch needs an approved adapter'),
    webSearch:()=>assert.fail('A general web adapter must not receive an unapproved digital search')});
  assert.deepEqual(await catalogOnly(request,ctx),{kind:'outside-catalog'});
});

test('Abbruch stoppt den tatsächlichen Scan vor weiteren Kandidaten und vor verspäteten Ergebnissen',async()=>{
  const controller=new AbortController(),ctx={...context(),signal:controller.signal};let sources=0;
  const search=createOfferSearch({now:()=>now,verify:async item=>{sources++;controller.abort();return fixture(item);}});
  await assert.rejects(search(input,ctx),{name:'AbortError'});assert.equal(sources,1);
  await assert.rejects(search(input,ctx),{name:'AbortError'});assert.equal(sources,1,'pre-aborted requests do not touch a source');
  const other=new AbortController();let verifications=0;
  const late=createOfferSearch({verify:async()=>{verifications++;},webSearch:async()=>{other.abort();return []}});
  await assert.rejects(late({...input,query:'Kingston NV3 2 TB'},{...context(),signal:other.signal}),{name:'AbortError'});
  assert.equal(verifications,0,'late discovery does not start detail checks');
});

test('gemeinsamer Client durchläuft echten lokalen HTTP-Dienst und bestehenden Suchkern mit Testquelle',async t=>{
  const search=createOfferSearch({verify:async item=>item.sourceId==='dq-solutions.ch'?fixture(item,Date.now()):inspectPage(item,{status:403})});
  const server=createSearchService({mode:'pilot',authenticate:async credential=>credential==='unit-test-token'?'unit-user':null,search});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}));
  const client=createDealClient({endpoint:'https://udi.example.com/api/v1/search',approvedOrigin:'https://udi.example.com',getAccessToken:async()=>'unit-test-token',
    fetchImpl:(_approved,options)=>fetch('http://127.0.0.1:'+server.address().port+'/api/v1/search',{...options,headers:{...options.headers,Origin:'capacitor://localhost'}})});
  const result=await client.search(input);
  assert.equal(result.kind,'results');assert.equal(result.items.length,1);assert.equal(result.items[0].check.seller,'UNIT TEST ONLY');
  assert.equal(result.items[0].check.total,null);assert.equal(result.unconfirmed,3);
  assert(!JSON.stringify(result).includes('unit-user')&&!JSON.stringify(result).includes('unit-test-token'));
});

test('ein bekannter Suchsatz erreicht den Clientvertrag mit bindendem Budget und offenen Gesamtkosten', async () => {
  const ctx=context();
  const search=createOfferSearch({now:()=>now,verify:async item=>fixture(item)});
  const query=budget=>({...input,query:'I need a Samsung 990 PRO 2 TB without a heatsink, up to CHF '+budget+'.'});
  const allowed=query(500);
  const scan=await search(allowed,ctx);
  const result=parseDealReply(serializeScanReply(scan,{input:allowed,requestId:ctx.requestId},now),allowed,now,false,ctx.requestId);
  assert.equal(result.criteria.maxTotal,50000);
  assert.equal(result.items[0].mpn,'MZ-V9P2T0BW');
  assert.equal(result.items[0].check.total,null);
  assert.equal(result.items[0].budgetStatus,'unknown-total');
  const tight=await search(query(99),ctx);
  assert.deepEqual(tight.items,[]);
  assert.equal(tight.excluded,3);
});

test('regionale Modellnummer bleibt vom Quellenabruf bis zum geschützten Client vollständig',async()=>{
  const ctx=context();
  const wanted={...input,query:'MU-PE1T0S/EU'};
  const search=createOfferSearch({now:()=>now,verify:async item=>fixture(item)});
  const raw=await search(wanted,ctx);
  const accepted=parseDealReply(serializeScanReply(raw,{input:wanted,requestId:ctx.requestId},now),wanted,now,false,ctx.requestId);
  assert.equal(accepted.items.length,1);
  assert.equal(accepted.items[0].mpn,'MU-PE1T0S/EU');
  assert.equal(accepted.items[0].check.total,null);
});

test('eine engere Grenze im Suchtext schliesst das geprüfte Angebot trotz höherem Formularbudget aus',async()=>{
  const ctx=context();
  const wanted={...input,query:'Samsung 990 PRO 2 TB under CHF 100',maxPrice:'500'};
  const search=createOfferSearch({now:()=>now,verify:async item=>fixture(item)});
  const raw=await search(wanted,ctx);
  const accepted=parseDealReply(serializeScanReply(raw,{input:wanted,requestId:ctx.requestId},now),wanted,now,false,ctx.requestId);
  assert.equal(accepted.criteria.maxTotal,9999);
  assert.deepEqual(accepted.items,[]);
  assert.equal(accepted.excluded,3);
});

test('beide freigegebenen Händler erhalten einen der drei verfügbaren Prüfplätze', async () => {
  const checked=[];
  const search=createOfferSearch({now:()=>now,verify:async item=>{
    checked.push(item.sourceId);
    if (!['dq-solutions.ch','shop.mixel.ch'].includes(item.sourceId)) return;
    const check=fixture(item);
    return item.sourceId==='shop.mixel.ch'?{...check,condition:null}:check;
  }});
  const ctx=context(),raw=await search(input,ctx);
  const accepted=parseDealReply(serializeScanReply(raw,{input,requestId:ctx.requestId},now),input,now,false,ctx.requestId);
  assert.equal(checked.length,3);
  assert.deepEqual(accepted.items.map(item=>item.sourceId),['dq-solutions.ch','shop.mixel.ch']);
  assert.equal(accepted.items[1].check.condition,null);
  assert.equal(accepted.items[1].check.total,null);
  const constrained=await search({...input,condition:'new'},ctx);
  assert.deepEqual(constrained.items.map(item=>item.sourceId),['dq-solutions.ch']);
  assert.equal(constrained.excluded,1);
});

test('alter Accept-Header behält den bisherigen geschützten Suchablauf', async t => {
  const checked=[];
  const search=createOfferSearch({verify:async item=>{
    checked.push(item.sourceId);
    return fixture(item,Date.now());
  }});
  const server=createSearchService({mode:'pilot',authenticate:async()=> 'unit-user',search});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}));
  const response=await fetch('http://127.0.0.1:'+server.address().port+'/api/v1/search',{
    method:'POST',headers:{Authorization:'Bearer unit-test-token',Accept:'application/vnd.udi.deals.v1+json','Content-Type':'application/json'},
    body:JSON.stringify({...input,schemaVersion:1,requestId:'a'.repeat(32)}),
  });
  assert.equal(response.status,200);
  assert(!checked.includes('shop.mixel.ch'));
  assert(!(await response.json()).items.some(item=>item.sourceId==='shop.mixel.ch'));
});

test('Endpreisfilter unterscheidet fehlende Kosten von Budget und Zustand', async () => {
  const search=createOfferSearch({now:()=>now,verify:async item=>{
    if (!['dq-solutions.ch','shop.mixel.ch'].includes(item.sourceId)) return;
    const check=fixture(item);
    return item.sourceId==='shop.mixel.ch'?{...check,condition:null}:check;
  }});
  for(const [extra,missingCompleteCosts] of [[{},2],[{maxPrice:'50'},0],[{condition:'new'},1]]) {
    const wanted={...input,...extra,completeCostsOnly:true};
    const ctx=context();
    const raw=await search(wanted,ctx);
    const actual=parseDealReply(serializeScanReply(raw,{input:wanted,requestId:ctx.requestId},now),wanted,now,false,ctx.requestId);
    assert.deepEqual(actual.items,[]);
    assert.equal(actual.excluded,2);
    assert.equal(actual.missingCompleteCosts??0,missingCompleteCosts);
  }
});

test('UDI-09 checks the remaining merchant when the first total is incomplete or unconfirmed',async()=>{
  const wanted={...input,deliveryLocation:'8000',completeCostsOnly:true};
  const ctx=context();
  for(const secondHasConfirmation of [true,false]) {
    const calls=[];
    const search=createOfferSearch({now:()=>now,verify:async item=>{
      calls.push(item.sourceId);
      if(item.sourceId==='dq-solutions.ch')return fixture(item);
      if(item.sourceId!=='shop.mixel.ch')return;
      const complete={...fixture(item),price:12000,shipping:1000,taxes:0,imports:0,fees:0,
        deliveryDestination:{country:'CH',postalCode:'8000'}};
      return secondHasConfirmation?{...complete,priceConfirmation:{kind:'merchant-quote',total:13000,country:'CH',postalCode:'8000'}}:complete;
    }});
    const raw=await search(wanted,ctx);
    const result=parseDealReply(serializeScanReply(raw,{input:wanted,requestId:ctx.requestId},now),wanted,now,false,ctx.requestId);
    assert.deepEqual(calls.slice(0,2),['dq-solutions.ch','shop.mixel.ch']);
    assert.deepEqual(result.items.map(item=>item.sourceId),secondHasConfirmation?['shop.mixel.ch']:[]);
    assert.equal(result.missingCompleteCosts,secondHasConfirmation?1:2);
    if(secondHasConfirmation)assert.equal(result.items[0].check.total,13000);
  }
});

test('UDI-09 gives the merchant verifier only the requested country and postcode', async () => {
  const ctx=context();
  for(const [deliveryLocation,quotePostcode,expected] of [
    ['3000 Bern','3000',true],
    ['3000 Bern','8000',false],
    ['Bern','3000',false],
  ]) {
    const wanted={...input,deliveryLocation,completeCostsOnly:true,preferences:'Nicht an den Händler weitergeben'};
    const received=[];
    const search=createOfferSearch({now:()=>now,verify:async (item,options)=>{
      received.push(options);
      if(item.sourceId!=='shop.mixel.ch')return fixture(item);
      const destination={country:'CH',postalCode:quotePostcode};
      return {...fixture(item),shipping:900,taxes:0,imports:0,fees:0,deliveryDestination:destination,
        priceConfirmation:{kind:'merchant-quote',total:10900,...destination}};
    }});
    const raw=await search(wanted,ctx);
    assert.deepEqual(received[0],{signal:ctx.signal,deliveryDestination:deliveryLocation==='Bern'?null:{country:'CH',postalCode:'3000'}});
    assert.deepEqual(raw.items.map(item=>item.sourceId),expected?['shop.mixel.ch']:[]);
    if(expected) {
      const accepted=parseDealReply(serializeScanReply(raw,{input:wanted,requestId:ctx.requestId},now),wanted,now,false,ctx.requestId);
      assert.equal(accepted.items[0].check.total,10900);
    }
  }
});

test('ein nicht identifizierter Webtreffer wird nicht als reine Kostenlücke gezählt', async () => {
  const wanted={...input,query:'Portable SSD',completeCostsOnly:true};
  const search=createOfferSearch({now:()=>now,
    webSearch:async()=>[{title:'Portable SSD',url:'https://www.dq-solutions.ch/de/ssd-extern-hs99999'}],
    verify:async item=>fixture(item),
  });
  const ctx=context();
  const raw=await search(wanted,ctx);
  const accepted=parseDealReply(serializeScanReply(raw,{input:wanted,requestId:ctx.requestId},now),wanted,now,false,ctx.requestId);
  assert.deepEqual(accepted.items,[]);
  assert.equal(accepted.missingCompleteCosts??0,0);
});

test('eine falsche Modellkapazität scheitert auch mit gültigem Schweizer Händlerlink', async () => {
  const url='https://www.dq-solutions.ch/de/samsung-2-tb-ssd-990-pro-nvme-m-2-ssd-m-2-hs2011';
  let sourceCalls=0;
  const search=createOfferSearch({now:()=>now,
    webSearch:async()=>[{title:'Samsung 990 PRO 1 TB ohne Kühlkörper',url}],
    verify:async item=>{sourceCalls++;return fixture(item);},
  });
  for (const query of ['Samsung 990 PRO 1 TB','I need a Samsung 990 PRO with 1000 GB.']) {
    const result=await search({...input,query},context());
    assert.equal(result.sourceMode,'web');
    assert.deepEqual(result.items,[]);
  }
  assert.equal(sourceCalls,0);
  const flexible=await search({...input,query:'Samsung 990 PRO mit 1 TB oder 2 TB'},context());
  assert.equal(sourceCalls,1);
  assert.equal(flexible.items[0].mpn,'MZ-V9P2T0BW');
  assert.match(flexible.items[0].title,/2 TB/);
});
