
import assert from 'node:assert/strict';
import {once} from 'node:events';
import test from 'node:test';
import {nativePilotProfile} from '../scripts/native-pilot-config.mjs';
import {createUsbCatalogService} from '../scripts/native-usb-catalog-service.mjs';
import {inspectPage} from '../scripts/verification.mjs';
import {braveSearch} from '../scripts/brave-search.mjs';
import {usbCatalogHeader,usbCatalogPath} from '../scripts/native-usb-catalog-address.mjs';
import {parseDealReply} from '../src/deal-contract.mjs';
import {catalog,matchesMerchantProduct,search} from '../src/deals.mjs';
import {pilotSourceDomains} from '../src/sources.mjs';
import {english} from '../src/messages.en.mjs';

test('USB catalog is separate from the protected pilot and automated fixtures',()=>{
  const usb={UDI_NATIVE_USB_CATALOG:'1'};
  const profile=nativePilotProfile(usb);
  assert.equal(profile.connectSrc,"'none'");
  assert.match(profile.meta,/udi-native-usb-catalog/);
  assert.doesNotMatch(profile.meta,/udi-native-(pilot|fixture)/);
  for(const variant of ['UDI_NATIVE_PILOT','UDI_NATIVE_FIXTURE']) {
    assert.throws(()=>nativePilotProfile({...usb,[variant]:'1'}));
  }
});

test('each suggested USB catalogue variant has an exact match in German and English',()=>{
  const choices=catalog.filter(item=>item.sources.some(source=>pilotSourceDomains.includes(source.sourceId)));
  assert(choices.length>0);
  for(const item of choices) {
    for(const variant of [item.variant,english[item.variant]]) {
      assert.deepEqual(search(item.name+' '+variant).map(product=>product.mpn),[item.mpn]);
    }
  }
});

test('USB HTTP boundary separates verified, no-match, uncovered and failed searches',async t=>{
  let mode='available',calls=0;
  const service=createUsbCatalogService({verify:async row=>{
    calls++;
    const proof={url:row.url,sourceId:row.sourceId,marketId:'CH',checkedAt:new Date().toISOString()};
    if(mode==='gone')return {...proof,status:'unconfirmed',httpStatus:404,availability:'inactive',reason:'removed'};
    if(mode==='unavailable' || (mode==='partial'&&row.sourceId==='shop.mixel.ch'))return {...proof,status:'unconfirmed',reason:'fetch-failed'};
    return {...proof,status:'partial',httpStatus:200,availability:'active',mpn:row.mpn,
      seller:'Automated test seller',condition:'Neu',currency:'CHF',price:32500};
  }});
  t.after(()=>new Promise((resolve,reject)=>service.close(error=>error?reject(error):resolve())));
  service.listen(0,'127.0.0.1');
  await once(service,'listening');
  const url='http://127.0.0.1:'+service.address().port+usbCatalogPath;
  const query='Samsung 990 PRO 2 TB';
  const input={query,marketId:'CH',deliveryCountry:'CH',currency:'CHF'};
  const requestId='0123456789abcdef0123456789abcdef';
  const request=(overrides={},headers={})=>fetch(url,{method:'POST',headers:{
    [usbCatalogHeader]:'1','Content-Type':'application/json',...headers,
  },body:JSON.stringify({...input,schemaVersion:1,requestId,...overrides})});
  assert.equal((await request({}, {Origin:'https://example.test'})).status,403);
  assert.equal((await request({}, {[usbCatalogHeader]:'0'})).status,403);
  assert.equal((await request({query:'https://example.test'})).status,400);
  assert.equal((await request({query:'DDR5 RAM 128 GB'})).status,422);
  const precise=await request({query:'96 GB DDR5, maximal CHF 600, Versand nach Bern, keine 4 Riegel'});
  assert.equal(precise.status,422);
  assert.deepEqual(await precise.json(),{kind:'outside-catalog'});
  assert.equal(calls,0,'rejected and uncovered requests do not query a source');
  const available=await request();
  assert.equal(available.status,200);
  const parse=(raw,criteria=input)=>parseDealReply(raw,criteria,Date.now(),false,requestId);
  const payload=await available.json();
  assert.equal(payload.dataMode,'live','the separate service uses the same live contract as the pilot');
  const result=parse(payload);
  assert.equal(result.items.length,2);
  assert(result.items.every(row=>row.check.total===null));
  assert.equal(result.unconfirmed,0);
  mode='partial';
  const partial=parse(await (await request()).json());
  assert.equal(partial.items.length,1);
  assert.equal(partial.unconfirmed,1);
  mode='available';
  const empty=parse(await (await request({maxPrice:'1'})).json(),{...input,maxPrice:'1'});
  assert.equal(empty.items.length,0);
  assert.equal(empty.excluded,2,'evaluated prices are distinguished from missing source coverage');
  mode='gone';
  const gone=parse(await (await request()).json());
  assert.deepEqual(gone.items,[]);
  assert.equal(gone.unconfirmed,0,'known removed links mean no offers, independent of a temporary outage');
  mode='unavailable';
  assert.equal((await request()).status,503);
});

test('an explicitly wired USB discovery adapter can deliver a newly identified offer',async t=>{
  const merchant='https://www.dq-solutions.ch/de/test-portable-ssd-hs99999';
  const dock='https://www.dq-solutions.ch/de/test-docking-station-hs99998';
  const mpn='XDS-SSD4000';
  const seen=[];
  let checked=0,mode='match',upstreamStatus=200;
  const service=createUsbCatalogService({
    webSearch:braveSearch({apiKey:'fixture-token',budget:{reserve:()=>true},fetchImpl:async url=>{
      const product=url.searchParams.get('q');
      seen.push(product);
      if(upstreamStatus!==200)return Response.json({error:{code:'CREDIT_EXHAUSTED'}},{status:upstreamStatus});
      return Response.json({type:'search',web:{results:[
        {url:'https://www.conrad.ch/de/p/test-ssd-12345.html'},
        product.includes('docking station')?{url:dock}:{url:merchant+'?tracking=ignored',title:'Unreliable discovery title'},
      ]}});
    }}),
    verify:async row=>{
      checked++;
      assert([merchant,dock].includes(row.url));
      assert.equal(row.mpn,undefined,'discovery supplied no manufacturer part');
      const name=mode==='wrong'?'Portable SSD 2 TB USB-C':'Portable SSD 4 TB USB-C';
      const product={
        '@type':'Product',name:row.url===dock?'USB-C Docking Station 13-in-1':name,
        ...(mode==='no-part'?{}:{mpn:row.url===dock?'DOCK-1313':mpn}),
        offers:{'@type':'Offer',url:row.url,availability:'InStock',itemCondition:'NewCondition',
          seller:{name:'Automated test seller'},priceCurrency:'CHF',price:'325.00'},
      };
      return inspectPage(row,{status:200,html:'<script type="application/ld+json">'+JSON.stringify(product)+'</script>'});
    },
  });
  t.after(()=>new Promise((resolve,reject)=>service.close(error=>error?reject(error):resolve())));
  service.listen(0,'127.0.0.1');
  await once(service,'listening');
  const url='http://127.0.0.1:'+service.address().port+usbCatalogPath;
  const requestId='0123456789abcdef0123456789abcdef';
  const lookup=async(query,completeCostsOnly=false,expected=200)=>{
    const input={query,marketId:'CH',deliveryCountry:'CH',currency:'CHF',completeCostsOnly};
    const response=await fetch(url,{method:'POST',headers:{[usbCatalogHeader]:'1','Content-Type':'application/json'},
      body:JSON.stringify({...input,schemaVersion:1,requestId})});
    assert.equal(response.status,expected);
    const payload=await response.json();
    return expected===200 ? parseDealReply(payload,input,Date.now(),false,requestId) : payload;
  };
  const queries=['Ich suche eine externe SSD 4 TB USB-C','Find me a portable 4 TB USB-C SSD'];
  for(const query of queries) {
    const result=await lookup(query);
    assert.equal(result.sourceMode,'web');
    assert.deepEqual(result.items.map(row=>[row.url,row.check.mpn,row.check.total]),[[merchant,mpn,null]]);
    assert.equal(result.items[0].title,'Portable SSD 4 TB USB-C');
    assert.equal(result.unconfirmed,0);
  }
  const strict=await lookup(queries[0],true);
  assert.equal(strict.items.length,0);
  assert.equal(strict.missingCompleteCosts,1);
  for(const insufficient of ['wrong','no-part']) {
    mode=insufficient;
    const result=await lookup(queries[0],true);
    assert.equal(result.items.length,0);
    assert.equal(result.unconfirmed,1);
    assert.equal(result.missingCompleteCosts??0,0,'uncertain identity is distinct from unknown costs');
  }
  mode='match';
  const differentCategory='I need a USB-C docking station';
  const result=await lookup(differentCategory);
  assert.deepEqual(result.items.map(row=>[row.url,row.check.mpn,row.check.total]),[[dock,'DOCK-1313',null]]);
  upstreamStatus=402;
  assert.deepEqual(await lookup(differentCategory,false,503),{kind:'unavailable'});
  assert.deepEqual(seen,[...queries,queries[0],queries[0],queries[0],differentCategory,differentCategory]);
  assert.equal(checked,6,'unapproved sources do not reach the verifier');
});

test('unstructured negative and alternative criteria are not proved by product word overlap',()=>{
  const name='Portable SSD 4 TB USB-C without cable';
  assert.equal(matchesMerchantProduct('4 TB USB-C SSD',name,'XDS-SSD4000'),true);
  assert.equal(matchesMerchantProduct('4 TB SSD without USB-C',name,'XDS-SSD4000'),false);
  assert.equal(matchesMerchantProduct('4 TB SSD or USB-C',name,'XDS-SSD4000'),false);
  assert.equal(matchesMerchantProduct('4 TB SSD','Portable SSD 2 TB','SSD-4TB'),false);
  assert.equal(matchesMerchantProduct('portable SSD XDS-SSD4000',name,'XDS-SSD4000'),true);
});
