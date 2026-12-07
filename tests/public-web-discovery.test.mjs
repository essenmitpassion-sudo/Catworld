import assert from 'node:assert/strict';
import test from 'node:test';
import {createTavilySearch} from '../scripts/cloudflare/tavily-search.mjs';

const first='https://www.galaxus.ch/de/s2/product/tristar-kaffeemaschine-cm-1246-filterkaffeemaschine-20134487';
const second='https://officemarkt.ch/produkte/tristar-filterkaffeemaschine-cm-1246-schwarz/';
const third='https://another-merchant.ch/schwarze-filterkaffeemaschine/';

test('public web discovery uses one budgeted lookup without a merchant filter and returns candidates only',async()=>{
  let reservations=0,requests=0;
  const search=createTavilySearch({apiKey:'tvly-synthetic-test-secret',publicWeb:true,
    reserve:async()=>{reservations++;return true;},
    fetchSearch:async(url,options)=>{
      requests++;
      assert.equal(reservations,1);
      assert.equal(url,'https://api.tavily.com/search');
      const body=JSON.parse(options.body);
      assert.equal(body.search_depth,'basic');
      assert.equal(body.include_answer,false);
      assert.equal(body.include_raw_content,false);
      assert.equal(Object.hasOwn(body,'include_domains'),false);
      assert.equal(Object.hasOwn(body,'include_domains_mode'),false);
      assert(!body.query.includes('100')&&!body.query.includes('3000'));
      return Response.json({results:[{url:first,price:1},{url:second},{url:third},{url:first+'#share'},
        {url:'https://192.168.1.1/product'},{url:'https://login:secret@malicious.ch/'}]});
    },
  });
  const candidates=await search({query:'Schwarze Filterkaffeemaschine unter CHF 100, Lieferung nach 3000',
    domains:['shop.mixel.ch']},{signal:new AbortController().signal});
  assert.equal(requests,1);
  assert.deepEqual(candidates,[{url:first},{url:second},{url:third}]);
});
