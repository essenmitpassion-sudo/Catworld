
import assert from 'node:assert/strict';
import {once} from 'node:events';
import test from 'node:test';
import {nativePilotProfile} from '../scripts/native-pilot-config.mjs';
import {createUsbCatalogService} from '../scripts/native-usb-catalog-service.mjs';
import {inspectPage} from '../scripts/verification.mjs';
import {usbCatalogHeader,usbCatalogPath} from '../scripts/native-usb-catalog-address.mjs';
import {parseDealReply} from '../src/deal-contract.mjs';
import {catalog,search} from '../src/deals.mjs';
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
  mode='unavailable';
  assert.equal((await request()).status,503);
});

test('an explicitly wired USB discovery adapter can deliver a newly identified offer',async t=>{
  const merchant='https://www.dq-solutions.ch/de/test-portable-ssd-hs99999';
  const mpn='XDS-SSD4000';
  const seen=[];
  let checked=0,mode='match';
  const service=createUsbCatalogService({
    webSearch:async request=>{
      seen.push(request.query);
      assert.deepEqual(request.domains,pilotSourceDomains);
      return [
        {url:'https://www.conrad.ch/de/p/test-ssd-12345.html'},
        {url:merchant+'?tracking=ignored',title:'Unreliable discovery title'},
      ];
    },
    verify:async row=>{
      checked++;
      assert.equal(row.url,merchant);
      assert.equal(row.mpn,undefined,'discovery supplied no manufacturer part');
      const product={
        '@type':'Product',name:mode==='wrong'?'Portable SSD 2 TB USB-C':'Portable SSD 4 TB USB-C',
        ...(mode==='no-part'?{}:{mpn}),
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
  const lookup=async(query,completeCostsOnly=false)=>{
    const input={query,marketId:'CH',deliveryCountry:'CH',currency:'CHF',completeCostsOnly};
    const response=await fetch(url,{method:'POST',headers:{[usbCatalogHeader]:'1','Content-Type':'application/json'},
      body:JSON.stringify({...input,schemaVersion:1,requestId})});
    assert.equal(response.status,200);
    return parseDealReply(await response.json(),input,Date.now(),false,requestId);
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
  assert.deepEqual(seen,[...queries,queries[0],queries[0],queries[0]]);
  assert.equal(checked,5,'unapproved sources do not reach the verifier');
});
