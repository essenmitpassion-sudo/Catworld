import assert from 'node:assert/strict';
import test from 'node:test';
import {createMixelDiscovery} from '../scripts/mixel-open-search.mjs';
import {sampleMixelIndex} from '../scripts/mixel-index-sample.mjs';
import {inspectPage} from '../scripts/verification.mjs';

const product='https://shop.mixel.ch/product/bosch-laser-distanzmesser-zamo-set-25-m-1726303';
const accessory='https://shop.mixel.ch/product/bosch-halterung-fuer-zamo-laser-distanzmesser-1222045';
const name='Bosch Laser-Distanzmesser Zamo Set, 25 m';
const now=Date.parse('2026-12-07T14:00:00Z');

function originalPage({url=product,title=name,gtin='8806096762233',stock='InStock',price=89.9,mpn='0603672903',visibleGtin}={}) {
  const json={'@type':'Product',url,name:title,...(gtin===null?{}:{gtin13:gtin}),offers:{
    '@type':'Offer',url,priceCurrency:'CHF',price,availability:'https://schema.org/'+stock,
    seller:{name:'MIXEL Shop'},itemCondition:'https://schema.org/NewCondition',
  }};
  const gtinSpec=visibleGtin?'<dt>EAN / GTIN</dt><dd>'+visibleGtin+'</dd>':'';
  return {status:200,html:
    '<html><body><script type="application/ld+json">'+JSON.stringify(json)+'</script>'+
    '<noscript><main><dl><dt>Hersteller-Artikel-Nr.</dt><dd>'+mpn+'</dd>'+gtinSpec+'</dl></main></noscript></body></html>'};
}

test('open search finds a new product from the index and verifies the original, with at most one detail lookup',async()=>{
  const touched=[];
  const discover=createMixelDiscovery({
    urls:[accessory,product,product,product+'?variant=other','https://example.test/product/bosch-zamo-1726303'],
    now:()=>now,
    verify:async(item,admission)=>{
      touched.push(item.url);
      return inspectPage(item,originalPage(),now,admission);
    },
  });
  const found=await discover({query:'Suche einen Bosch Zamo Laser-Distanzmesser',deliveryLocation:'3000'});
  assert.equal(found.kind,'results');
  assert.deepEqual(found.offers.map(row=>[row.url,row.mpn,row.articlePrice,row.total]),[[product,'0603672903',8990,null]]);
  assert.equal(found.offers[0].gtin,'8806096762233');
  assert.deepEqual(touched,[product]);
  const strict=await discover({query:'Bosch Zamo Laser-Distanzmesser unter CHF 85',deliveryLocation:'3000'});
  assert.equal(strict.kind,'criteria-not-confirmed');
  assert.deepEqual(strict.offers,[]);
  assert.equal(touched.length,2);
});

test('the index remains only a lead when the original has a different variant, stock or GTIN',async()=>{
  const cases=[
    [{title:'Bosch Laser-Distanzmesser UniversalDistance 50'},'unverified'],
    [{title:'Bosch Zamo Laser-Distanzmesser Halterung'},'unverified'],
    [{gtin:'8806096762234'},'unverified'],
    [{stock:'OutOfStock'},'unavailable'],
    [{url:'https://shop.mixel.ch/product/other-offer-1726304'},'unverified'],
  ];
  for(const [attributes,kind] of cases) {
    const discover=createMixelDiscovery({urls:[product],now:()=>now,verify:async(item,scope)=>inspectPage(item,originalPage(attributes),now,scope)});
    const result=await discover({query:'Bosch Zamo Laser-Distanzmesser'});
    assert.equal(result.kind,kind);
    assert.deepEqual(result.offers,[]);
  }
  const defaultStatus=inspectPage({url:product},originalPage(),now);
  assert.equal(defaultStatus.reason,'url-rejected','the standard pilot scope stays restricted');
});

test('unsupported and negative wishes do not initiate a merchant request',async()=>{
  const discover=createMixelDiscovery({urls:[product,accessory],verify:()=>assert.fail('unexpected lookup')});
  for(const query of ['Philips Luftreiniger', 'Bosch Zamo Laser-Distanzmesser ohne Set']) {
    assert.equal((await discover({query})).kind,'outside-index');
  }
});

test('the reported manufacturer number retains an internal space',async()=>{
  const discover=createMixelDiscovery({urls:[product],now:()=>now,verify:async(item,scope)=>
    inspectPage(item,originalPage({mpn:'42701 S'}),now,scope)});
  const result=await discover({query:'Bosch Zamo Laser-Distanzmesser'});
  assert.equal(result.kind,'results');
  assert.equal(result.offers[0].mpn,'42701 S');
});

test('the original specs can prove a twelve digit UPC and conflicting identifiers fail closed',async()=>{
  const outcomes=[
    [{gtin:null,visibleGtin:'753759350710'},'results'],
    [{gtin:'0753759350710',visibleGtin:'753759350710'},'results'],
    [{gtin:'8806096762233',visibleGtin:'753759350710'},'unverified'],
  ];
  for(const [attributes,expected] of outcomes) {
    const discover=createMixelDiscovery({urls:[product],now:()=>now,verify:async(item,scope)=>
      inspectPage(item,originalPage(attributes),now,scope)});
    const result=await discover({query:'Bosch Zamo Laser-Distanzmesser'});
    assert.equal(result.kind,expected);
    if(expected==='results')assert.equal(result.offers[0].gtin,'753759350710');
  }
});

test('the official snapshot accepts only direct same-source product entries',async()=>{
  const fake=async(url,options)=>{
    assert.equal(url,'https://shop.mixel.ch/sitemap-products-4.xml');
    assert.equal(options.redirect,'manual');
    return new Response(`<?xml version="1.0"?><urlset>
      <url><loc>${product}</loc><image:image><image:loc>${accessory}</image:loc></image:image></url>
      <url><loc>${product}</loc></url>
      <url><loc>${product}?variant=55</loc></url>
      <url><loc>https://example.test/product/bosch-1726303</loc></url>
    </urlset>`,{headers:{'Content-Type':'application/xml'}});
  };
  const snapshot=await sampleMixelIndex(4,{fetchImpl:fake});
  assert.equal(snapshot.complete,true);
  assert.deepEqual(snapshot.urls,[product]);
  const discover=createMixelDiscovery({...snapshot,verify:()=>assert.fail('unexpected lookup')});
  const result=await discover({query:'Philips Luftreiniger'});
  assert.deepEqual(result.coverage,{source:'MIXEL',indexedLinks:1,snapshotSource:snapshot.source,
    completeSitemapPart:true,capturedAt:snapshot.capturedAt});
});

test('a natural wish with a colour and maximum budget needs no product model',async()=>{
  const url='https://shop.mixel.ch/product/tristar-filterkaffeemaschine-cm-1246-schwarz-1935335';
  const discover=createMixelDiscovery({urls:[url],now:()=>now,verify:async(item,scope)=>
    inspectPage(item,originalPage({url,title:'Tristar Filterkaffeemaschine CM-1246 Schwarz',mpn:'CM-1246',price:25}),now,scope)});
  const result=await discover({query:'Suche eine schwarze Filterkaffeemaschine unter CHF 100',deliveryLocation:'3000'});
  assert.equal(result.kind,'results');
  assert.equal(result.offers[0].total,null);
  assert.equal(result.offers[0].budgetStatus,'unknown-total');
});
