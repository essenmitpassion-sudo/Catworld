import test from 'node:test';
import assert from 'node:assert/strict';
import { sharedSearchUrl, readSharedSearch } from '../src/share.mjs';
import * as sharing from '../src/share.mjs';
import { setLanguage } from '../src/i18n.mjs';

test('geteilte Suche erhält Unicode und wirksame Kriterien ohne Preise oder Zugangsdaten',()=>{
  const input={query:'Gebrauchte SSD für Zürich bis CHF 250',condition:'used',maxPrice:'250',completeCostsOnly:true,price:100,secrets:'do not share'};
  const link=sharedSearchUrl(input,'https://udi.example/app/?token=secret#watchlist');
  assert.equal(new URL(link.url).search,'');
  assert.equal(new URL(link.url).pathname,'/app/');
  assert(!link.url.includes('secret')&&!link.url.includes('price'));
  assert.equal(link.localOnly,false);
  assert.deepEqual(readSharedSearch(new URL(link.url).hash),{marketId:'CH',deliveryCountry:'CH',currency:'CHF',query:input.query,maxPrice:'250.00',condition:'used',completeCostsOnly:true});
});

test('Link teilt nur Suchabsicht, lokale Adresse ist ausdrücklich kein öffentlicher Zugang',()=>{
  const link=sharedSearchUrl({query:'Samsung 990 PRO 2 TB'},'http://127.0.0.1:4173/');
  assert.equal(link.localOnly,true);
  assert.equal(readSharedSearch('#watchlist'),null);
  for(const base of ['javascript:alert(1)','http://udi.example/','https://user:password@udi.example/'])assert.throws(()=>sharedSearchUrl({query:'SSD'},base));
});

test('manipulierte und mehrdeutige Freigaben werden ohne Ausführung abgewiesen',()=>{
  const hash=value=>'#suche?auftrag='+encodeURIComponent(JSON.stringify(value));
  const valid={v:1,q:'SSD',maxPrice:'',condition:'any',completeCostsOnly:false};
  for(const value of [null,[],{...valid,v:2},{...valid,q:'x'.repeat(301)},{...valid,maxPrice:'no'},
    {...valid,redirect:'https://evil.test/'},{...valid,completeCostsOnly:'false'},{...valid,q:'https://evil.test/'}]) assert.throws(()=>readSharedSearch(hash(value)));
  assert.throws(()=>readSharedSearch(hash(valid)+'&auftrag=x'));
  assert.throws(()=>readSharedSearch(hash(valid)+'&redirect=https://evil.test/'));
  assert.throws(()=>readSharedSearch('#suche?auftrag=%broken'));
  assert.throws(()=>readSharedSearch('#suche?auftrag='+'x'.repeat(9000)));
});

test('lokaler Rechercheauftrag erhält Produkt und Kaufkriterien ohne Kontodaten oder Angebotsbehauptung',()=>{
  const query='Corsair CMK96GX5M2B6000C30, 96 GB';
  const input={query,deliveryLocation:'3000',condition:'new',maxPrice:'600',mustHave:'Keine 4 Riegel',preferences:'Leise',
    completeCostsOnly:true,allowAlternatives:true,accessToken:'account-token',price:9999};
  try {
    setLanguage('de');
    const german=sharing.buildResearchBrief(input);
    for(const value of [query,'3000','600','Keine 4 Riegel','Leise','Nur neu','Gutschein','Händler-Direktlink']) {
      assert(german.includes(value),value);
    }
    assert.doesNotMatch(german,/account-token|9999/);
    setLanguage('en');
    const english=sharing.buildResearchBrief({...input,allowAlternatives:false});
    for(const value of [query,'3000','600.00','Must-haves','No substitutes','checkout']) {
      assert(english.includes(value),value);
    }
    assert.throws(()=>sharing.buildResearchBrief({query:'  '}));
    assert.throws(()=>sharing.buildResearchBrief({...input,deliveryLocation:'http://example.org/'}));
  } finally {
    setLanguage('de');
  }
});

test('chat review keeps clean merchant links and ignores imported price and coupon claims',()=>{
  const shop='https://www.gamersgate.com/en-ch/product/warhammer-40000-dawn-of-war-iv-commander-edition/';
  const loaded='https://www.loaded.com/warhammer-40000-dawn-of-war-iv-commander-edition-pc-steam';
  const pasted=['CHF 9.00 – Gutschein angeblich akzeptiert',
    '[GamersGate]('+shop+'?utm_source=chat&account=private)',
    shop,
    loaded+'?__currency=gbp',
    'https://chatgpt.com/share/example',
    'https://redirect.gameforest.de/?next='+encodeURIComponent(shop),
    'https://www.gamersgate.com/cart/',
    'https://www.loaded.com/unrelated-support',
    'https://www.gamersgate.com.example/en-ch/product/fake/',
    'https://user:pass@www.gamersgate.com/en-ch/product/private/'
  ].join('\n');
  assert.deepEqual(sharing.chatMerchantLinks(pasted),[
    {seller:'GamersGate',url:shop},{seller:'Loaded',url:loaded+'?__currency=chf'}
  ]);
  assert.deepEqual(sharing.chatMerchantLinks('https://chatgpt.com/share/example'),[]);
  assert.deepEqual(sharing.chatMerchantLinks(shop+'x'.repeat(16001)),[]);
});

test('chat review identifies a catalogued variant once from either exact retailer link',()=>{
  const dq='https://www.dq-solutions.ch/de/samsung-2-tb-ssd-990-pro-nvme-m-2-ssd-m-2-hs2011';
  const mixel='https://shop.mixel.ch/product/samsung-ssd-990-pro-m-2-2280-nvme-2000-gb-1425209';
  const digital='https://www.gamersgate.com/en-ch/product/warhammer-40000-dawn-of-war-iv-commander-edition/';
  const unrelated='https://www.dq-solutions.ch/de/another-product-hs0001';
  const pasted='Different variant and CHF 5 with a coupon. '+[dq+'?tracking=private',mixel,digital,unrelated].join(' ');
  const matches=sharing.chatCatalogProducts(sharing.chatMerchantLinks(pasted));
  assert.deepEqual(matches.map(product=>product.mpn),['MZ-V9P2T0BW']);
  assert.deepEqual(sharing.chatCatalogProducts(sharing.chatMerchantLinks(digital+' '+unrelated)),[]);
});

test('chat review shows new comparison sources once, as links without claims',()=>{
  const office='https://officemarkt.ch/produkte/tristar-filterkaffeemaschine-cm-1246-schwarz/';
  const galaxus='https://www.galaxus.ch/de/s2/product/tristar-kaffeemaschine-cm-1246-filterkaffeemaschine-20134487';
  const text=['CHF 5.00 '+office+'?utm_source=chat',office,galaxus+'#price',galaxus,
    galaxus.replace('galaxus.ch','galaxus.ch.example'),'https://www.galaxus.ch/de/s2/category/coffee'].join('\n');
  const links=sharing.chatMerchantLinks(text);
  assert.deepEqual(links,[{seller:'Officemarkt.ch',url:office},{seller:'Galaxus',url:galaxus}]);
  assert.deepEqual(sharing.chatCatalogProducts(links),[]);
});

test('chat preview flags repeated price disagreement and keeps only official ticket routes',()=>{
  const product='https://shop.mixel.ch/product/tcl-tv-65p7k-65-3840-x-2160-ultra-hd-4k-qled-1965139';
  const booking='https://tickets.opernhaus.ch/webshop/webticket/shop?event=15434&language=de';
  const seats='https://tickets.opernhaus.ch/webshop/webticket/selectseat?eventId=15434';
  const englishBooking='https://tickets.opernhaus.ch/webshop/webticket/shop?event=15466&language=en';
  const mediamarkt='https://www.mediamarkt.ch/de/product/_samsung-65-mini-led-m70h-4k-mini-led-prozessor-4k-vision-ai-smart-tv-2026-2290388.html';
  const answer=['CHF 629.00 '+product,'CHF 659.00 '+product+'?utm_source=chat',seats+'&utm_source=chatgpt.com#plan',
    booking.replace('?event=15434&language=de','?language=de&event=15434'),englishBooking,mediamarkt+'?utm_source=chat',
    booking.replace('tickets.opernhaus.ch','tickets.opernhaus.ch.example'),
    seats.replace('tickets.opernhaus.ch','tickets.opernhaus.ch.example'),
    seats.replace('15434','other'),
    seats+'&eventId=15466',
    seats+'&session=private',
    booking+'&account=private'].join('\n');
  const links=sharing.chatMerchantLinks(answer);
  assert.deepEqual(links,[{seller:'MIXEL Shop',url:product},{seller:'Opernhaus Zürich',url:booking},
    {seller:'Opernhaus Zürich',url:englishBooking},{seller:'MediaMarkt',url:mediamarkt}]);
  assert.deepEqual(sharing.chatCatalogProducts(links).map(product=>product.mpn),['65P7K']);
  assert.equal(sharing.hasChatPriceConflict(answer,links),true);
  assert.equal(sharing.hasChatPriceConflict('CHF 629.00 und CHF 5.00 Versand '+product,links),false);
});

test('chat review shows BRACK, Digitec and Interdiscount product links without automatic verification',()=>{
  const brack='https://www.brack.ch/samsung-ssd-990-pro-m-2-2280-nvme-2000-gb-1425209';
  const digitec='https://www.digitec.ch/de/s1/product/samsung-990-pro-2000-gb-m2-2280-ssd-22097721';
  const interdiscount='https://www.interdiscount.ch/de/product/samsung-t7-shield-usb-typ-c-1000-gb-schwarz-0006155089';
  const answer=[
    'CHF 399 – Versand gratis laut Chat',
    '[BRACK]('+brack+'/?utm_source=chat#price)',
    brack.replace('www.',''),
    digitec+'?utm_campaign=chat',
    interdiscount+'?utm_source=chat#price',
    'https://www.brack.ch/cart/',
    'https://www.brack.ch.example/product-1425209',
    'https://www.digitec.ch/de/s1/category/ssd-2000'
  ].join('\n');
  const links=sharing.chatMerchantLinks(answer);
  assert.deepEqual(links,[{seller:'BRACK',url:brack},{seller:'Digitec',url:digitec},{seller:'Interdiscount',url:interdiscount}]);
  assert.deepEqual(sharing.chatCatalogProducts(links),[]);
});

test('chat review shows a German Gamesplanet Steam listing only as a manual link',()=>{
  const product='/game/warhammer-40-000-dawn-of-war-iv-commander-edition-steam-key--7858-2';
  const direct='https://de.gamesplanet.com'+product;
  const answer=[
    '[EUR 74.99]('+direct+'?ref=chat#price)',
    'https://amesplanet.com'+product,
    'https://de.gamesplanet.com.example'+product,
    'https://de.gamesplanet.com/cart',
    'https://de.gamesplanet.com/game/another-game-gog-key--7858-2'
  ].join('\n');
  const links=sharing.chatMerchantLinks(answer);
  assert.deepEqual(links,[{seller:'Gamesplanet',url:direct}]);
  assert.deepEqual(sharing.chatCatalogProducts(links),[]);
});
