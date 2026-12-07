import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, basename, sep } from 'node:path';
import { once } from 'node:events';
import { setTimeout as pause } from 'node:timers/promises';
import { server } from './serve.mjs';
import { checkPersonalTest } from './browser-personal.mjs';
import { inspectPage, pageVerifier } from './verification.mjs';
import { pilotSourceDomains } from './sources.mjs';
import { catalog } from '../src/deals.mjs';
import { androidFlow } from './native-flow-android.mjs';

const browserPath = process.env.UDI_BROWSER || [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
].find(existsSync);
assert(browserPath, 'Set UDI_BROWSER to the Chromium browser executable');

async function until(read, label) {
  const deadline = Date.now() + 12000;
  let error;
  do {
    try {
      const result = await read();
      if (result) return result;
    } catch (failure) {
      error = failure;
    }
    await pause(80);
  } while (Date.now() < deadline);
  throw new Error('Timed out: ' + label, { cause: error });
}

const live = process.argv.includes('--live');
const liveEnglish=live&&process.argv.includes('--english');
const liveByAttribute=live&&process.argv.includes('--attribute');
const liveCompleteCosts=live&&process.argv.includes('--endprice');
const liveFromChat=live&&process.argv.includes('--from-chat');
const liveSecondSource=liveFromChat||liveCompleteCosts||(live&&process.argv.includes('--second-source'));
assert(!(liveByAttribute&&liveSecondSource),'Select one live scenario');
const liveMpn=liveByAttribute?'MU-PE1T0S/EU':'MZ-V9P2T0BW';
const liveSourceId=liveSecondSource?'shop.mixel.ch':'dq-solutions.ch';
const liveSource=catalog.find(product=>product.mpn===liveMpn).sources.find(source=>source.sourceId===liveSourceId);
const liveOfferSelector='#web-results article a[href='+JSON.stringify(liveSource.url)+']';
const liveQueries=liveByAttribute
  ? ['Ich suche eine externe SSD 1 TB USB-C bis CHF 350.','I need a 1 TB portable SSD USB-C up to CHF 350.']
  : ['Ich suche eine Samsung 990 PRO 2 TB ohne Kühlkörper bis CHF 500.','I am looking for a Samsung 990 PRO 2 TB without a heatsink, up to CHF 500.'];
const layoutBaseline=process.argv.includes('--layout-baseline');
const layoutOnly=layoutBaseline||process.argv.includes('--layout-only');
const nativeOnly=process.argv.includes('--native-only');
const nativeSmall=process.argv.includes('--native-small');
const captureLabel=process.argv.find(value=>value.startsWith('--capture-native-boundary='))?.split('=')[1];
if(captureLabel)assert(['before','after'].includes(captureLabel),'Use a fixed UI comparison label');
async function captureBoundary(platform,language,send) {
  if(!captureLabel||!['android','ios'].includes(platform))return;
  await pause(200); // Capture the settled color transition, not an intermediate frame.
  await mkdir(new URL('../artifacts/ux/',import.meta.url),{recursive:true});
  const capture=await send('Page.captureScreenshot',{format:'png'});
  const target=`../artifacts/ux/browser-boundary-${platform}-${language}-${captureLabel}${nativeSmall?'-320':''}`;
  await writeFile(new URL(target+'.png',import.meta.url),Buffer.from(capture.data,'base64'));
  const layout=await send('Runtime.evaluate',{expression:"(()=>{const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:r.height}};return {width:innerWidth,height:innerHeight,composer:rect('.composer'),primary:rect('.primary-search'),navigation:rect('nav'),voice:rect('[data-voice]'),tools:rect('.composer-tools')}})()",returnByValue:true});
  await writeFile(new URL(target+'.json',import.meta.url),JSON.stringify({scope:'desktop browser boundary simulation, not a native device screenshot',...layout.result.value},null,2)+'\n');
}
const profile = await mkdtemp(join(tmpdir(), 'udi-browser-'));
const liveVerify=live?pageVerifier(liveSecondSource?pilotSourceDomains:['dq-solutions.ch']):null;
const liveDestinations=[];
const livePostalCode='3000';
function assertLiveDeliveryDestination() {
  assert(liveDestinations.length>=pilotSourceDomains.length,'expected both retailer verification calls');
  for(const destination of liveDestinations)assert.deepEqual(destination,{country:'CH',postalCode:livePostalCode});
}
const appOptions = live ? {
  verify(item,options) {
    if(liveCompleteCosts||liveFromChat)liveDestinations.push(options.deliveryDestination);
    return liveVerify(item,options);
  },
  journalPath: join(profile, 'checks.json'),
} : { webSearch: async ({ query, scope }) => {
  if (scope === 'both' || scope === 'secondhand') return [
    { title: 'Gebrauchter PC · Browser-Testdaten', url: 'https://www.ricardo.ch/de/a/test-pc-1234567890/' },
    { title: 'Verkaufter PC · Browser-Testdaten', url: 'https://www.ricardo.ch/de/a/verkauft-1234567891/' },
  ];
  if (query.includes('1 TB')) return [];
  return [{ title: 'Samsung SSD · Browser-Testdaten',
    url: 'https://www.digitec.ch/de/s1/product/samsung-990-pro-22097721' }];
}, verify: async item => inspectPage(item, {
  status: 200,
  html: '<script type="application/ld+json">' + JSON.stringify({
    '@type': 'Product', url: item.url, name: item.title, mpn: item.mpn,
    offers: { '@type': 'Offer', url: item.url, priceCurrency: 'CHF', price: '550',
      seller: { name: item.mpn ? item.source : 'Testverkäufer' }, itemCondition: 'https://schema.org/UsedCondition',
      availability: item.url.includes('verkauft') ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock' },
  }) + '</script>',
}) };
let app = server(appOptions);
async function closeTestServer() {
  const closed=new Promise(resolve=>app.close(resolve));
  // Chromium can retain a speculative connection with no request. This server
  // belongs only to the completed scenario; do not wait indefinitely for it.
  app.closeAllConnections();
  await closed;
}
let browser;
let socket;
let browserError = '';
const pageErrors=[];
try {
  app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  browser = spawn(browserPath, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', ...(!live ? ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] : []),
    '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
  browser.on('error', error => console.error(error.message));
  browser.stderr.setEncoding('utf8');
  browser.stderr.on('data', chunk => { browserError = (browserError + chunk).slice(-4000); });
  const port = await until(async () => (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0], 'browser startup');
  const pages = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  socket = new WebSocket(pages.find(page => page.type === 'page').webSocketDebuggerUrl);
  await once(socket, 'open');
  let id = 0;
  const pending = new Map();
  socket.addEventListener('message', event => {
    const reply = JSON.parse(event.data);
    if(reply.method==='Runtime.exceptionThrown')pageErrors.push(reply.params.exceptionDetails.exception?.description??reply.params.exceptionDetails.text);
    if(reply.method==='Runtime.consoleAPICalled' && reply.params.type==='error')pageErrors.push(reply.params.args.map(value=>value.description??value.value).join(' '));
    const finish = pending.get(reply.id);
    if (finish) finish(reply);
  });
  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const commandId = ++id;
      const deadline = setTimeout(() => {
        pending.delete(commandId);
        reject(new Error(method + ' timed out'));
      }, 7000);
      pending.set(commandId, reply => {
        clearTimeout(deadline);
        pending.delete(commandId);
        if (reply.error) reject(new Error(reply.error.message));
        else resolve(reply.result);
      });
      socket.send(JSON.stringify({ id: commandId, method, params }));
    });
  }
  async function evaluate(expression) {
    const reply = await send('Runtime.evaluate', { expression, returnByValue: true, userGesture: true, awaitPromise: true });
    if (reply.exceptionDetails) throw new Error(reply.exceptionDetails.exception?.description ?? expression);
    return reply.result.value;
  }
  let origin = 'http://127.0.0.1:' + app.address().port;
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`if(location.hostname==='127.0.0.1'){try{if(localStorage.getItem('udi.language.v1')===null)localStorage.setItem('udi.language.v1',${JSON.stringify(liveEnglish?'en':'de')})}catch{}}`});
  if (!live) await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `Object.defineProperty(window, 'SpeechRecognition', { value: class {
      start() {
        window.udiSpeechLanguage=this.lang;
        if (window.udiHoldSpeech) return;
        setTimeout(() => {
          if (window.udiSpeechError) { this.onerror({error: window.udiSpeechError}); this.onend(); return; }
          this.onresult({ results: [[{ transcript: window.udiTranscript ?? 'Mein PC braucht mehr Speicher' }]] });
          this.onend();
        }, 650);
      }
      stop() {
        if (this.ending) return;
        this.ending = true;
        queueMicrotask(() => {
          if (window.udiFinalOnStop) this.onresult({results: [[{transcript:window.udiFinalOnStop}]]});
          this.onend();
        });
      }
    }, configurable: true })`,
  });
  const forbidden = await fetch(origin + '/api/discovery', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://evil.test', 'Sec-Fetch-Site': 'cross-site' },
    body: JSON.stringify({ query: 'Gebrauchter Gaming-PC' }),
  });
  assert.equal(forbidden.status, 403);
  const visible = id => evaluate(`document.getElementById('${id}')?.hidden === false`);
  const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  async function pointerClick(selector) {
    const point=await evaluate(`(()=>{const button=document.querySelector(${JSON.stringify(selector)});button.scrollIntoView({block:'center'});const r=button.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;if(!button.contains(document.elementFromPoint(x,y)))throw new Error('Action is obscured');return {x,y}})()`);
    await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...point});
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...point});
  }
  const type = text => send('Input.insertText', { text });
  async function key(name) {
    const windowsVirtualKeyCode = { Enter: 13, Tab: 9 }[name];
    const text = name === 'Enter' ? '\r' : '';
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code: name, text, windowsVirtualKeyCode });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: name, windowsVirtualKeyCode });
  }
  async function checkDigitalKeyGap(expected) {
    const query='Dawn of War IV Commander Edition – Steam-Key, Schweiz';
    await evaluate(`(()=>{
      const field=document.querySelector('#search-query');
      field.value=${JSON.stringify(query)};
      field.dispatchEvent(new Event('input',{bubbles:true}));
      field.form.requestSubmit();
    })()`);
    await until(()=>evaluate("document.querySelector('#web-results').textContent.includes("+JSON.stringify(expected)+")"),
      'digital search explains the missing source');
    assert(await evaluate("!document.querySelector('#web-results article')"),
      'the unmatched digital search must not show a checked offer');
    const merchantLinks='#web-results [data-manual-key-merchants]';
    assert(await evaluate(`document.querySelector('${merchantLinks}')?.open===false`),
      'known merchant pages are available behind a closed manual disclosure');
    await click(merchantLinks+' summary');
    assert(await evaluate(`(()=>{const disclosure=document.querySelector('${merchantLinks}');return disclosure.textContent.includes(document.documentElement.lang==='de-CH'?'Gesamtpreis, Verfügbarkeit und Gutschein sind ungeprüft.':'Total price, availability and coupon are unverified.')})()`));
    assert.deepEqual(await evaluate(`Array.from(document.querySelectorAll('${merchantLinks} a'), a=>[a.textContent,a.href,a.target])`),[
      ['Loaded','https://www.loaded.com/warhammer-40000-dawn-of-war-iv-commander-edition-pc-steam?__currency=chf','_blank'],
      ['Gamesplanet','https://de.gamesplanet.com/game/warhammer-40-000-dawn-of-war-iv-commander-edition-steam-key--7858-2','_blank']
    ]);
    assert(await evaluate(`performance.getEntriesByType('resource').every(entry=>!['www.loaded.com','de.gamesplanet.com'].includes(new URL(entry.name).hostname))`),
      'opening the manual disclosure never starts a merchant request');
    await click('#web-results button');
    await until(()=>evaluate(`location.hash==='#suche' && document.querySelector('#search-query').value===${JSON.stringify(query)}`),
      'return to unchanged digital search');
    await noOverflow();
  }
  async function checkQuickSearch(query, {suggestion = true} = {}) {
    const draft = JSON.stringify(query);
    const requestCount = "performance.getEntriesByType('resource').filter(entry=>new URL(entry.name).pathname==='/api/discovery').length";
    await evaluate(`document.querySelector('#search-query').value=${draft};document.querySelector('#search-query').dispatchEvent(new Event('input',{bubbles:true}))`);
    assert.equal(await evaluate("!document.querySelector('#intent-question').hidden"),suggestion,'capacity options only appear if the request needs them');
    const before = await evaluate(requestCount);
    await pointerClick('.primary-search');
    assert(await evaluate("location.hash==='#ergebnis'"),'the first tap on Search starts without a capacity choice');
    await until(async () => (await evaluate(requestCount))>before, 'free request reached the search endpoint');
    await click('#outcome-edit');
    await until(()=>evaluate(`location.hash==='#suche' && document.querySelector('#search-query').value===${draft}`),'back preserves the free request');
  }
  async function checkKnownRamModules(language) {
    const query = language==='de' ? 'Ich suche Kingston DDR4 ECC RDIMM 16 GB, keine 4 Riegel'
      : 'I need DDR4 ECC RDIMM 16 GB, no 4 sticks';
    const label = language==='de' ? 'RAM-Module laut Hersteller' : 'RAM modules per manufacturer';
    await evaluate(`document.querySelector('#search-query').value=${JSON.stringify(query)};document.querySelector('#search-query').dispatchEvent(new Event('input',{bubbles:true}))`);
    await pointerClick('.primary-search');
    await until(()=>evaluate("!!document.querySelector('#web-results article.offer')"),'known RAM offer appears');
    assert(await evaluate("!document.querySelector('#web-results .offer-limitations')"),'the verified exclusion is no longer marked unknown');
    await click('#web-results .offer summary');
    await until(()=>evaluate(`Array.from(document.querySelectorAll('#web-results .offer details dt')).some(term=>term.textContent===${JSON.stringify(label)} && term.nextElementSibling.textContent==='1')`),'module count shown in the offer details');
    const specsLabel = language==='de' ? 'Kompatibilität' : 'Compatibility';
    const specs = language==='de' ? 'Registriertes DDR4-ECC-Modul. Prüfe die RDIMM-Unterstützung deines Geräts.'
      : 'Registered DDR4 ECC memory. Check that your device supports RDIMMs.';
    assert(await evaluate(`Array.from(document.querySelectorAll('#web-results .offer details dt')).some(term=>term.textContent===${JSON.stringify(specsLabel)} && term.nextElementSibling.textContent===${JSON.stringify(specs)})`),
      'the exact product compatibility is visible inside the offer details');
    await click('#web-results .offer-back');
    await click('#outcome-edit');
    await until(()=>evaluate("location.hash==='#suche'"),'return to RAM request');
  }
  async function checkEmptyTestResults(language) {
    const input = language==='de' ? 'Samsung 990 PRO 2 TB' : 'Samsung 990 PRO 2 TB without a heatsink';
    const banner = language==='de' ? 'TESTDATEN' : 'TEST DATA';
    const empty = language==='de' ? 'Keine passenden Testangebote gefunden.' : 'No matching test offers found.';
    const costFilter = language==='de' ? 'Kostenfilter prüfen' : 'Review cost filter';
    for (const incomplete of [false,true]) {
      const reply = {kind:'results',marketId:'CH',deliveryCountry:'CH',currency:'CHF',
        items:[],excluded:incomplete?1:0,unconfirmed:0,testData:true,
        ...(incomplete?{missingCompleteCosts:1}:{})};
      await evaluate(`(()=>{
        const original=window.fetch;
        window.fetch=(path,options)=>{
          if(path!=='./api/discovery')return original(path,options);
          window.fetch=original;
          return Promise.resolve(Response.json(${JSON.stringify(reply)}));
        };
        const field=document.querySelector('#search-query');
        field.value=${JSON.stringify(input)};
        field.dispatchEvent(new Event('input',{bubbles:true}));
        field.form.requestSubmit();
      })()`);
      await until(()=>evaluate("location.hash==='#ergebnis' && !document.querySelector('[data-cancel-search]')"),'empty test reply rendered');
      const label=await evaluate("document.querySelector('#web-results .fixture-price-note')?.textContent");
      assert(label?.includes(banner),'empty test results are explicitly marked');
      const expected = JSON.stringify(incomplete ? costFilter : empty);
      assert(await evaluate(`document.querySelector('#web-results').textContent.includes(${expected})`),'empty test results retain the right outcome or action');
      assert(await evaluate("!document.querySelector('#web-results a[href]')"),'empty test results have no merchant links');
      await click('#outcome-edit');
    }
  }
  async function checkDigitalOfferRanking(language) {
    const query='Dawn of War IV Commander Edition – Steam-Key, Schweiz';
    const sellers=['UNIT TEST · Kosten offen','UNIT TEST · Teurer','UNIT TEST · Bevorzugt'];
    const draft=JSON.stringify(query);
    const now=Date.now();
    const items=sellers.map((seller,index)=>{
      const url='https://unit.test/offer/'+index;
      const total=[null,9400,8900][index];
      const check={url,seller,price:total??4000,total,currency:'CHF',availability:'active',
        checkedAt:new Date(now).toISOString(),shipping:total===null?null:0,taxes:0,imports:0,fees:0,
        digitalKey:{productId:'steam:2272360',edition:'commander',platform:'steam',delivery:'key',activationCountry:'CH'},
        deliveryDestination:{country:'CH',postalCode:'8000'},
        ...(total===null?{}:{priceConfirmation:{total,kind:'checkout',country:'CH',postalCode:'8000'}})};
      return {title:'TEST · Commander Edition',url,source:seller,type:'shop',expiresAt:new Date(now+60000).toISOString(),check};
    });
    async function present(selected) {
      await evaluate(`(()=>{
        const fetchBefore=window.fetch;
        window.fetch=(path,options)=>{
          if(path!=='./api/discovery')return fetchBefore(path,options);
          window.fetch=fetchBefore;
          return Promise.resolve(Response.json({kind:'results',items:${JSON.stringify(selected)},testData:true,unconfirmed:0,excluded:0}));
        };
        const field=document.querySelector('#search-query');
        field.value=${draft};
        field.dispatchEvent(new Event('input',{bubbles:true}));
        field.form.requestSubmit();
      })()`);
      await until(()=>evaluate("document.querySelector('#web-results .fixture-price-note')!==null"),'digital fixture result is explicitly marked');
    }
    const top="Array.from(document.querySelectorAll('#web-results > .offer .eyebrow'),node=>node.textContent.trim())";
    await present(items);
    assert.deepEqual(await evaluate(top),[sellers[2]],'only the lowest confirmed total appears in the default view');
    assert.equal(await evaluate("document.querySelector('#web-results > details').open"),false);
    assert(await evaluate("!document.querySelector('#web-results a')"),'synthetic prices must not link to a merchant');
    await click('#web-results > details > summary');
    assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('#web-results > details article .eyebrow'),node=>node.textContent.trim())"),[sellers[0],sellers[1]]);
    await click('#web-results > details article .offer-details > summary');
    await until(()=>evaluate("location.hash==='#angebot'"),'alternative details route');
    await click('#web-results > details article .offer-details[open] .offer-back');
    await until(()=>evaluate("location.hash==='#ergebnis' && document.querySelector('#web-results > details').open"),'return to expanded variants');
    const locationVariant=structuredClone(items[1]);
    locationVariant.check.deliveryDestination.postalCode='3000';
    locationVariant.check.priceConfirmation.postalCode='3000';
    await present([locationVariant,items[2]]);
    assert.deepEqual(await evaluate(top),[],'quotes for different locations do not produce a winner');
    assert.equal(await evaluate("document.querySelector('#web-results .offer-receipt').textContent"),
      language==='de'?'Lieferort für den Preisvergleich angeben':'Enter your delivery location to compare prices');
    const withoutConfirmation=structuredClone(items[2]);
    delete withoutConfirmation.check.priceConfirmation;
    await present([items[0],withoutConfirmation]);
    assert.deepEqual(await evaluate(top),[],'complete costs still need a confirmed total');
    assert.equal(await evaluate("document.querySelector('#web-results .offer-receipt').textContent"),
      language==='de'?'Kein kaufbereiter Treffer belegt':'No purchase-ready offer verified');
    assert.equal(await evaluate("document.querySelector('#web-results > details').open"),false);
    await click('#outcome-edit');
    await until(()=>evaluate(`location.hash==='#suche' && document.querySelector('#search-query').value===${draft}`),
      'digital draft remains editable');
    await noOverflow();
  }
  async function noOverflow() {
    assert(await evaluate('document.documentElement.scrollWidth <= innerWidth'));
    assert(await evaluate("document.querySelector('main').scrollWidth<=document.querySelector('main').clientWidth"),'app content reflows without horizontal clipping');
    assert(await evaluate("(()=>{const main=document.querySelector('main').getBoundingClientRect(),nav=document.querySelector('nav').getBoundingClientRect();return main.bottom<=nav.top+.5||nav.bottom<=main.top+.5})()"),'navigation never overlays the content viewport');
  }
  if (process.argv.includes('--personal-test')) {
    await checkPersonalTest({send,evaluate,until,pointerClick,type,noOverflow});
  } else {
  for (const width of live ? [390] : nativeOnly?[]:[360, 390, 768, 1365]) {
    if (width !== (live ? 390 : 360)) {
      await closeTestServer();
      app = server(appOptions);
      app.listen(0, '127.0.0.1');
      await once(app, 'listening');
      origin = 'http://127.0.0.1:' + app.address().port;
    }
    await send('Emulation.setDeviceMetricsOverride', { width, height: layoutOnly?780:900, deviceScaleFactor: 1, mobile: width < 500 });
    await send('Page.navigate', { url: origin + '/?width=' + width });
    await until(() => visible('suche'), 'search start page');
    await noOverflow();
    if(layoutOnly) {
      const layout=await evaluate(`(()=>{const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return {top:Math.round(r.top),bottom:Math.round(r.bottom),height:Math.round(r.height)}};return {width:innerWidth,height:innerHeight,input:rect('#search-query'),submit:rect('.primary-search'),intro:rect('.search-intro'),content:rect('main'),nav:rect('nav'),emptySummaryHidden:document.querySelector('#intent-compass').hidden}})()`);
      console.log(JSON.stringify({layoutBaseline,layout}));
      if(process.env.UDI_SCREENSHOT_DIR){await mkdir(process.env.UDI_SCREENSHOT_DIR,{recursive:true});const shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(process.env.UDI_SCREENSHOT_DIR,'layout-'+width+'.png'),Buffer.from(shot.data,'base64'));}
      if(!layoutBaseline) {
        assert(layout.emptySummaryHidden,'empty search has no redundant summary');
        if(width<500){assert(layout.content.bottom<=layout.nav.top,'navigation has its own area outside content');assert(layout.submit.bottom<=layout.nav.top-12,'search starts within the first screen');}
        assert(await evaluate("(()=>{const b=document.querySelector('.primary-search'),r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})()"),'visible search button receives pointer input');
        await evaluate("document.querySelector('#search-query').value='Samsung 990 PRO 2 TB';document.querySelector('#search-query').dispatchEvent(new Event('input',{bubbles:true}))");
        assert(await evaluate("document.querySelector('#intent-compass').hidden"),'plain query is not repeated');
        await pointerClick('.primary-search');await until(()=>evaluate("Boolean(document.querySelector('#web-results article a'))"),'visible primary action starts real app flow');
        await evaluate("document.querySelector('main').scrollTop=document.querySelector('main').scrollHeight");
        assert(await evaluate("(()=>{const footer=document.querySelector('footer a'),r=footer.getBoundingClientRect();return footer.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})()"),'last content action scrolls fully clear of navigation');
        await send('Emulation.setDeviceMetricsOverride',{width,height:520,deviceScaleFactor:1,mobile:width<500});
        await evaluate("document.documentElement.style.fontSize='200%'");await noOverflow();
        assert(await evaluate("(()=>{const button=document.querySelector('.primary-search').getBoundingClientRect(),form=document.querySelector('.composer').getBoundingClientRect();return button.left>=form.left && button.right<=form.right})()"),'large-text search button fits entirely inside its form');
        await evaluate("document.querySelector('#search-query').focus();document.querySelector('#search-query').scrollIntoView({block:'center'})");
        const inputHit=await evaluate(`(()=>{const input=document.querySelector('#search-query'),r=input.getBoundingClientRect(),main=document.querySelector('main'),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {reachable:input.contains(hit),input:r.toJSON(),main:main.getBoundingClientRect().toJSON(),scrollTop:main.scrollTop,hit:hit?.id||hit?.className||hit?.tagName}})()`);
        assert(inputHit.reachable,'input remains reachable with large text in a short viewport '+JSON.stringify(inputHit));
        await evaluate("document.querySelector('.primary-search').scrollIntoView({block:'center'})");
        assert(await evaluate("(()=>{const b=document.querySelector('.primary-search'),r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})()"),'search action remains reachable with large text in a short viewport');
      }
      continue;
    }
    if (!live) {
      const manifest = await send('Page.getAppManifest');
      assert.equal(manifest.errors.length,0,'manifest loads without parser errors');
      assert.equal(JSON.parse(manifest.data).display,'standalone');
      assert(await evaluate("Promise.all([192,512].map(size=>new Promise(resolve=>{const i=new Image();i.onload=()=>resolve(i.naturalWidth===size);i.onerror=()=>resolve(false);i.src='./assets/udi-'+size+'.png'}))).then(values=>values.every(Boolean))"),'local install icons decode in browser');
      if(width===390) {
        const installability=await send('Page.getInstallabilityErrors');
        console.log('Chromium installability: '+JSON.stringify(installability.installabilityErrors));
      }
      await click('a[href="#hilfe"]');
      await until(()=>visible('hilfe'),'installation and pilot help');
      assert(await evaluate("document.querySelector('main #hilfe')!==null"));
      assert(await evaluate("document.querySelector('[data-install-status]').textContent.includes('HTTPS-Testadresse')"));
      if(width===390) {
        await evaluate("window.udiInstallCalls=0;const invitation=new Event('beforeinstallprompt',{cancelable:true});Object.assign(invitation,{prompt:async()=>{window.udiInstallCalls++},userChoice:Promise.resolve({outcome:'dismissed'})});window.dispatchEvent(invitation)");
        assert.equal(await evaluate('window.udiInstallCalls'),0,'installation prompt needs explicit action');
        await click('[data-install]');
        await until(()=>evaluate("document.querySelector('[data-install-status]').textContent.includes('abgebrochen')"),'installation dismissal respected');
        assert.equal(await evaluate('window.udiInstallCalls'),1);
        assert(await evaluate("document.querySelector('[data-install]').hidden"));
      }
      assert(await evaluate("(()=>{const u=new URL(document.querySelector('#hilfe a[target=_blank]').href);return u.pathname==='/essenmitpassion-sudo/Catworld/issues/new' && !u.searchParams.has('template') && u.searchParams.has('title') && u.searchParams.get('body').includes('keine persoenlichen Daten')})()"),'feedback works without a template on the historical default branch');
      if(process.env.UDI_SCREENSHOT_DIR) {
        await mkdir(process.env.UDI_SCREENSHOT_DIR,{recursive:true});
        const shot=await send('Page.captureScreenshot',{format:'png'});
        await writeFile(join(process.env.UDI_SCREENSHOT_DIR,'help-'+width+'.png'),Buffer.from(shot.data,'base64'));
      }
      await noOverflow();
      await evaluate("document.documentElement.style.fontSize='200%'");await noOverflow();await evaluate("document.documentElement.style.fontSize=''");
      await click('#hilfe [data-example]');
      await until(()=>visible('suche'),'pilot onboarding prepares search');
      assert(await evaluate("!document.querySelector('#web-results').textContent"),'onboarding does not start scanning');
      if(width===390) {
        await evaluate("navigator.clipboard.writeText=async value=>{window.udiCopied=value}");
        await click('#research-brief summary');
        await until(()=>evaluate("document.querySelector('#research-text').value.includes('Samsung 990 PRO 2 TB')"),'local research preview');
        assert(await evaluate("window.udiCopied===undefined && performance.getEntriesByType('resource').every(entry=>!entry.name.includes('/api/discovery'))"),'opening the brief does not copy or start a search');
        await click('#research-brief button');
        assert(await evaluate("window.udiCopied===document.querySelector('#research-text').value"));
        await noOverflow();
        await click('#research-brief summary');
        await click('#chat-review summary');
        await evaluate(`const answer=document.querySelector('#chat-answer');
          answer.value=[
            'CHF 9 Gutschein bestätigt',
            'https://www.gamersgate.com/en-ch/product/warhammer-40000-dawn-of-war-iv-commander-edition/?utm_source=chat',
            'https://www.brack.ch/samsung-ssd-990-pro-m-2-2280-nvme-2000-gb-1425209?utm_source=chat',
            'https://www.digitec.ch/de/s1/product/samsung-990-pro-2000-gb-m2-2280-ssd-22097721?utm_source=chat',
            'https://de.gamesplanet.com/game/warhammer-40-000-dawn-of-war-iv-commander-edition-steam-key--7858-2?ref=chat',
            'https://chatgpt.com/share/example'
          ].join(' ');
          answer.dispatchEvent(new Event('input',{bubbles:true}));`);
        await click('#chat-review button');
        assert(await evaluate("document.querySelector('#chat-review [role=status]').textContent.includes('ungeprüft')"));
        assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('#chat-review li a'), link=>[link.hostname,link.search])"),[
          ['www.gamersgate.com',''],['www.brack.ch',''],['www.digitec.ch',''],['de.gamesplanet.com','']
        ]);
        assert.equal(await evaluate("document.querySelectorAll('#chat-review [data-chat-check]').length"),0,'links without a supported verification source stay manual');
        assert(await evaluate(`document.querySelector('#search-query').value==='Samsung 990 PRO 2 TB'
          && performance.getEntriesByType('resource').every(entry=>!entry.name.includes('/api/discovery')
            && !['www.gamersgate.com','www.brack.ch','www.digitec.ch','de.gamesplanet.com'].includes(new URL(entry.name).hostname))`),
          'reviewing text leaves the search draft intact and does not start a merchant request');
        const shopEntry='https://tickets.opernhaus.ch/webshop/webticket/shop?event=15434&language=de';
        const seatPlan='https://tickets.opernhaus.ch/webshop/webticket/selectseat?eventId=15434';
        await evaluate(`(()=>{const answer=document.querySelector('#chat-answer');
          answer.value=${JSON.stringify(seatPlan+' '+shopEntry)};
          answer.dispatchEvent(new Event('input',{bubbles:true}));})()`);
        await click('#chat-review form button');
        assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('#chat-review li a'),link=>link.href)"),[shopEntry]);
        assert(await evaluate("document.querySelector('#chat-review [role=status]').textContent.includes('ungeprüft')"));
        assert(await evaluate(`document.querySelector('#search-query').value==='Samsung 990 PRO 2 TB'
          && performance.getEntriesByType('resource').every(entry=>!entry.name.includes('/api/discovery')&&new URL(entry.name).hostname!=='tickets.opernhaus.ch')`),
          'reviewing a ticket link leaves the draft intact and does not open the shop');
        await noOverflow();
        await click('#chat-review summary');
        await until(()=>evaluate("!document.querySelector('#chat-answer').value && !document.querySelector('#chat-review li')"),'closing drops the pasted answer');
        await click('.share-search summary');await click('[data-share-prepare]');
        assert(await evaluate("document.querySelector('[data-share-status]').textContent.includes('lokaler Testlink')"));
        assert(await evaluate("document.querySelector('[data-share-native]').hidden"));
        await noOverflow();
        await click('[data-share-copy]');
        assert(await evaluate("window.udiCopied===document.querySelector('[data-share-url]').value"));
        await evaluate("document.querySelector('#max-price').value='500';document.querySelector('#condition').value='new';document.querySelector('#max-price').dispatchEvent(new Event('input',{bubbles:true}))");
        assert(await evaluate("document.querySelector('#share-preview').hidden && !document.querySelector('[data-share-url]').value"),'edited criteria invalidate the prepared link');
        await click('[data-share-prepare]');await click('[data-share-copy]');
        const shared=await evaluate('window.udiCopied');
        await send('Page.navigate',{url:shared});
        await until(()=>evaluate("document.querySelector('#shared-notice')?.textContent.includes('Geteilte Suche übernommen')"),'shared search received');
        assert.equal(await evaluate("document.querySelector('#max-price').value"),'500.00');
        assert.equal(await evaluate("document.querySelector('#condition').value"),'new');
        assert(await evaluate("!document.querySelector('#web-results').textContent && performance.getEntriesByType('resource').every(entry=>!entry.name.includes('/api/discovery'))"),'opening a shared link never scans automatically');
        await send('Page.navigate',{url:origin+'/#suche?auftrag=%broken'});
        await until(()=>evaluate("document.querySelector('#shared-notice')?.textContent.includes('nicht übernommen')"),'invalid share explained without executing it');
        assert(await evaluate("!document.querySelector('#web-results').textContent"));
        await send('Page.navigate',{url:origin+'/?reset-share=1#suche'});
        await until(()=>evaluate("location.search==='?reset-share=1' && document.getElementById('suche')?.hidden===false"),'ordinary search after share test');
        assert.equal(await evaluate("document.querySelector('#max-price').value"),'500.00','draft criteria survive a reload');
        await click('#delete-draft');
        await click('[data-example]');
      }
      assert(await evaluate("Boolean(document.querySelector('#search-query').tagName === 'TEXTAREA')"));
      await click('[data-example]');
      assert.equal(await evaluate("document.querySelector('#search-query').value"), 'Samsung 990 PRO 2 TB');
      assert(await evaluate("document.querySelector('#intent-compass').hidden && !document.querySelector('#intent-summary').textContent"),'plain search is not repeated beneath the input');
      assert(await evaluate("!document.querySelector('#web-results').textContent"), 'example prepares the search without starting it');
      await evaluate("document.querySelector('#search-query').focus()");
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', text: '\r', windowsVirtualKeyCode: 13, modifiers: 8 });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, modifiers: 8 });
      assert(await evaluate("document.querySelector('#search-query').value.includes('\\n')"), 'Shift+Enter inserts a line without starting a search');
      await click('[data-example]');
    }
    if (process.env.UDI_SCREENSHOT_DIR) {
      await mkdir(process.env.UDI_SCREENSHOT_DIR, { recursive: true });
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      await writeFile(join(process.env.UDI_SCREENSHOT_DIR, 'start-' + width + '.png'), Buffer.from(shot.data, 'base64'));
    }
    if (!live) {
      await evaluate("document.documentElement.style.fontSize='200%'");
      await noOverflow();
      await evaluate("document.documentElement.style.fontSize=''");
    }
    if (live) {
      if(!liveFromChat) {
        await evaluate("document.querySelector('#search-query').focus()");
        await type(liveQueries[liveEnglish?1:0]);
      }
      if(liveCompleteCosts||liveFromChat) {
        await pointerClick('.search-options summary');
        await pointerClick('#delivery-location');
        await type(livePostalCode);
        if(liveCompleteCosts)await pointerClick('[name=completeCostsOnly]');
        await pointerClick('#refine-apply');
        await until(()=>evaluate("!document.querySelector('#search-options').open"),'search criteria applied');
      }
      if(liveFromChat) {
        const chatFixture='Testtext: CHF 5.00 Versand inklusive, Gutschein angeblich bestätigt. '+liveSource.url+'?utm_source=chat';
        await pointerClick('#chat-review > summary');
        await pointerClick('#chat-answer');
        await type(chatFixture);
        await pointerClick('#chat-review form button');
        assert.equal(await evaluate("document.querySelectorAll('[data-chat-check]').length"),1);
        assert(await evaluate("performance.getEntriesByType('resource').every(entry=>!entry.name.includes('/api/discovery'))"),'pasting links never starts a lookup');
        await pointerClick('[data-chat-check]');
        assert.equal(await evaluate("document.querySelector('#search-query').value"),liveMpn);
      } else {
        await pointerClick('.primary-search');
      }
      if(liveCompleteCosts) {
        const empty=liveEnglish?'No total price confirmed':'Kein Gesamtpreis bestätigt';
        await until(()=>evaluate('document.querySelector("#web-results").textContent.includes('+JSON.stringify(empty)+')'),'live incomplete-cost outcome');
        assert.equal(await evaluate("document.querySelectorAll('#web-results article').length"),0);
        const receipt=JSON.parse(await readFile(join(profile,'checks.json'),'utf8')).at(-1);
        const actual=receipt.checks.filter(check=>check.availability==='active').map(check=>check.sourceId);
        assert.deepEqual(actual,pilotSourceDomains);
        assertLiveDeliveryDestination();
        await pointerClick('#web-results button');
        assert(await evaluate("document.activeElement.name==='completeCostsOnly'&&document.activeElement.checked"),'cost filter stays enabled and editable');
        console.log(JSON.stringify({language:liveEnglish?'en':'de', outcome:empty, sources:actual, postalCode:livePostalCode, checkedAt:receipt.completedAt}));
        continue;
      }
      await until(() => evaluate('Boolean(document.querySelector('+JSON.stringify(liveOfferSelector)+'))'), 'live merchant offer');
      if(liveSecondSource) {
        assert.equal(await evaluate("document.querySelectorAll('#web-results article').length"),2);
        assert(await evaluate("!document.querySelector('#web-results .offer .value-proof')"));
        if(liveFromChat) {
          assert.equal(await evaluate("document.querySelector('#delivery-location').value"),livePostalCode);
          assertLiveDeliveryDestination();
          assert(await evaluate("!document.querySelector('#chat-answer').value && !document.querySelector('#web-results').textContent.includes('5.00')"),'merchant results ignore the pasted example price and clear the raw chat text');
        }
      }
      assert(await evaluate(`document.querySelector('#web-results .cost-open')?.textContent.includes(${JSON.stringify(liveEnglish?'Shipping':'Versand')})`), 'live offer names unknown costs');
      const shippingTerms=await evaluate("Array.from(document.querySelectorAll('#web-results .offer-details .shipping-terms'),link=>link.href).sort()");
      const expectedTerms=['https://www.dq-solutions.ch/de/wissenswert/versandinformationen'];
      if(liveSecondSource)expectedTerms.push('https://shop.mixel.ch/versand');
      assert.deepEqual(shippingTerms,expectedTerms.sort(),'open shipping links to each merchant’s official terms');
      await pointerClick('#web-results article .offer-details > summary');
      await until(()=>evaluate(`document.querySelector('#web-results .offer-details[open] .shipping-terms')?.getBoundingClientRect().height>0`),'shipping terms are reachable in the offer details');
      await pointerClick('#web-results .offer-details[open] .offer-back');
      await until(()=>evaluate("!document.querySelector('#web-results .offer-details[open]')"),'return from the offer details');
      assert(await evaluate("!document.querySelector('#web-results .value-proof')"), 'partial live offer has no savings claim');
      await noOverflow();
      const receipt = JSON.parse(await readFile(join(profile, 'checks.json'), 'utf8')).at(-1);
      const check = receipt.checks.find(check => check.sourceId === liveSourceId);
      assert.equal(check.httpStatus, 200);
      assert.equal(receipt.marketId,'CH');assert.equal(receipt.deliveryCountry,'CH');assert.equal(receipt.currency,'CHF');
      assert.equal(check.marketId,'CH');assert.equal(check.sourceId,liveSourceId);assert.equal(check.deliveryDestination,null,'requested CH delivery is not a delivery proof');
      assert.equal(check.mpn, liveMpn);
      if(liveByAttribute)assert.equal(await evaluate("document.querySelector('#web-results article h3').textContent"),
        liveEnglish?'Samsung T7 Shield · 1 TB · Black':'Samsung T7 Shield · 1 TB · Schwarz');
      assert.equal(check.availability, 'active');
      assert(check.price > 0);
      assert.equal(check.total, null);
      assert.equal(check.seller,liveSource.seller);
      if(liveSecondSource) {
        assert.equal(check.condition,null);
        assert.equal(check.shipping,undefined);
      }
      const offerUrl = liveSource.url;
      if (process.env.UDI_SCREENSHOT_DIR) {
        await evaluate("document.querySelector('#web-results').scrollIntoView()");
        const shot = await send('Page.captureScreenshot', { format: 'png' });
        await writeFile(join(process.env.UDI_SCREENSHOT_DIR, 'live-offer.png'), Buffer.from(shot.data, 'base64'));
      }
      // Respect the source's crawl delay before following the link in the browser.
      await pause(10_100);
      await evaluate('document.querySelector('+JSON.stringify(liveOfferSelector)+').closest("article").querySelector('
        +JSON.stringify('a[href="#passport"]')+').click()');
      assert(await visible('passport'));
      assert((await evaluate("document.querySelector('#detail').textContent")).includes(liveMpn));
      assert.equal(await evaluate("document.querySelector('#detail a[target=_blank]').href"), offerUrl);
      await click('#detail a[target=_blank]');
      let lastPages = [];
      const merchant = await until(async () => {
        const list = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
        lastPages = list.map(page => ({ url: page.url, title: page.title }));
        return list.find(page => page.url === offerUrl && page.title.includes(liveSecondSource?'990 PRO':liveMpn));
      }, 'correct live merchant page').catch(error => {
        console.error(JSON.stringify({ observedBrowserPages: lastPages }));
        throw error;
      });
      console.log(JSON.stringify({ checkedOffer: check, browserPage: { url: merchant.url, title: merchant.title } }));
      await send('Target.closeTarget', { targetId: merchant.id });
      continue;
    }
    await click('nav a[href="#radar"]');
    await until(() => visible('radar'), 'radar');
    await until(() => evaluate("document.querySelector('#radar-content').textContent.includes('keine bestätigte')"), 'radar empty state');
    await noOverflow();
    if (width === 390) {
      await key('Tab');
      await evaluate("document.querySelector('.skip').focus()");
      await key('Enter');
      assert.equal(await evaluate('document.activeElement.id'), 'main');
    }
    await evaluate("document.querySelector('#radar-query').focus()");
    await type('Samsung 990 PRO 2 TB');
    await key('Enter');
    await until(() => visible('suche'), 'keyboard search submission');
    assert.equal(await evaluate('document.activeElement.tagName'), 'H2');
    await until(() => evaluate("Boolean(document.querySelector('#web-results article a[href$=passport]'))"), 'catalog offer Passport').catch(async error=>{
      console.error(await evaluate("document.querySelector('#web-results').textContent"));throw error;
    });
    assert.equal(await evaluate('document.activeElement.tagName'), 'H2', 'focus stays on visible search results');
    await click('#web-results article a[href="#passport"]');
    assert(await visible('passport'));
    await click('nav a[href="#vergleich"]');
    assert(await visible('vergleich'));
    assert.equal(await evaluate("document.querySelectorAll('#comparison article').length"), catalog[0].sources.length);
    assert(await evaluate("document.querySelector('#comparison').textContent.includes('Kaufentscheid offen')"));
    await noOverflow();
    await click('#comparison article a');
    assert(await visible('passport'));
    const link = await evaluate("document.querySelector('#detail a[target=_blank]').href");
    assert.match(link, /^https:\/\/www\.digitec\.ch\/de\/s1\/product\/.+-22097721$/);
    await noOverflow();
    await click('#detail button');
    await click('nav a[href="#watchlist"]');
    await until(() => visible('watchlist'), 'watchlist');
    await send('Page.reload');
    await until(() => evaluate("document.querySelector('#saved')?.textContent.includes('MZ-V9P2T0BW')"), 'persisted watchlist');
    await click('#saved button');
    assert(await evaluate("document.querySelector('#saved').textContent.includes('Watchlist ist leer')"));
    await click('nav a[href="#suche"]');
    await until(() => visible('suche'), 'search');
    if (width === 390) {
      await checkDigitalKeyGap('Steam-Key für die Schweiz noch nicht verifiziert');
      await checkDigitalOfferRanking('de');
      await checkEmptyTestResults('de');
      await checkKnownRamModules('de');
      await evaluate("document.querySelector('#search-query').value='';document.querySelector('#search-query').focus()");
      await type('Samsung 990 PRO 1 TB');
      await key('Enter');
      await until(() => evaluate("document.querySelector('#web-results').textContent.includes('Keine passenden aktuellen Angebote')"), 'empty web search');
      await evaluate(`(()=>{
        const original=window.fetch;
        window.fetch=(path,options)=>{
          if(path!=='./api/discovery')return original(path,options);
          window.fetch=original;
          return Promise.resolve(Response.json({kind:'results',marketId:'CH',deliveryCountry:'CH',currency:'CHF',
            items:[],excluded:1,unconfirmed:1}));
        };
        document.querySelector('#search-query').form.requestSubmit();
      })()`);
      await until(() => evaluate("document.querySelector('#web-results').textContent.includes('erfüllen deine Kaufkriterien nicht')"), 'mixed source and filter result');
      assert(await evaluate("document.querySelector('#web-results').textContent.includes('Weitere Quellen blieben ungeprüft.')"),'a filtered result with unresolved sources must still disclose incomplete coverage');
      assert(!(await evaluate("document.querySelector('#web-results').textContent.includes('Keine passenden aktuellen Angebote')")));
      const searchRequests=()=>evaluate("performance.getEntriesByType('resource').filter(entry=>new URL(entry.name).pathname==='/api/discovery').length");
      const scansBeforeDictation=await searchRequests();
      assert(await evaluate("window.SpeechRecognition?.toString().includes('udiSpeechError')"), 'dictation test adapter installed');
      assert(await evaluate("!document.querySelector('#suche [data-mic]').hidden"), 'dictation control visible');
      await evaluate("document.querySelector('#search-query').value = ''; document.querySelector('#search-query').dispatchEvent(new Event('input', {bubbles:true}))");
      await click('#suche [data-mic]');
      await until(() => evaluate("document.querySelector('#search-query').value === 'Mein PC braucht mehr Speicher'"), 'dictation input');
      await until(() => evaluate("!document.querySelector('[data-audio-preview]').hidden && document.querySelector('[data-audio]').src.startsWith('blob:')"), 'temporary recording preview');
      assert(await evaluate("document.querySelector('#intent-compass').hidden"),'dictated request is editable in one place');
      assert(await evaluate("document.querySelector('#intent-question').hidden"), 'no unnecessary capacity question for a vague need');
      assert(await visible('suche'));
      assert(await evaluate("document.querySelector('#web-results').textContent.includes('Suchwunsch geändert. Starte die Suche erneut.')"));
      assert.equal(await evaluate("document.querySelectorAll('#results button, #web-results article').length"),0,'dictation retires the previous result');
      assert.equal(await searchRequests(),scansBeforeDictation,'dictation edits the draft without starting a search');
      await key('Enter');
      await until(() => evaluate("document.querySelector('#web-results').textContent.includes('Darf ein Gebrauchtangebot')"), 'clarification').catch(async error => {
        console.error(await evaluate("JSON.stringify({query:document.querySelector('#search-query').value,focus:document.activeElement.outerHTML,results:document.querySelector('#web-results').textContent,voice:document.querySelector('[data-voice-status]').textContent,intent:document.querySelector('#intent-compass').textContent})"));
        throw error;
      });
      await click('#web-results button:nth-child(2)');
      await until(() => evaluate("document.querySelector('#web-results a')?.textContent === 'Inserat öffnen'"), 'marketplace result');
      assert.equal(await evaluate("document.querySelector('#web-results a').href"), 'https://www.ricardo.ch/de/a/test-pc-1234567890/');
      assert(await evaluate("document.querySelector('#web-results').textContent.includes('Unvollständig / Schätzung')"));
      assert(await evaluate("!document.querySelector('#web-results').textContent.includes('Verkaufter PC')"));
      assert(await evaluate("document.querySelector('#web-results').textContent.includes('Gesamtkosten noch offen')"));
      assert(await evaluate("document.querySelector('#web-results .offer-cost .cost-open').textContent.includes('Versandkosten offen')"));
      await click('#web-results .offer summary');
      assert(await evaluate("document.querySelector('#web-results .offer details[open] .cost-open').textContent.includes('Pflichtgebühren')"));
      await click('#web-results .offer-back');
      await until(()=>evaluate("location.hash==='#ergebnis'"),'offer back returns to results');
      await noOverflow();
      if (process.env.UDI_SCREENSHOT_DIR) {
        await evaluate("document.querySelector('#web-results').scrollIntoView()");
        const shot = await send('Page.captureScreenshot', { format: 'png' });
        await writeFile(join(process.env.UDI_SCREENSHOT_DIR, 'offers-' + width + '.png'), Buffer.from(shot.data, 'base64'));
      }
      assert(await evaluate(`(() => {
        const realNow = Date.now;
        Date.now = () => realNow() + 300001;
        try {
          document.querySelector('#web-results a').click();
          return document.querySelector('#web-results').textContent.includes('abgelaufen')
            && !document.querySelector('#web-results a');
        } finally { Date.now = realNow; }
      })()`), 'expired offer cannot be opened');
      await evaluate("document.querySelector('#suche .search-options').open = true; document.querySelector('#max-price').value = '500'; document.querySelector('#condition').value = 'used'; document.querySelector('#search-query').focus()");
      await key('Enter');
      await until(() => evaluate("document.querySelector('#web-results').textContent.includes('erfüllen deine Kaufkriterien nicht')"), 'over-budget offer excluded');
      assert(await evaluate("!document.querySelector('#web-results a')"));
      assert(await evaluate("document.querySelector('#results').textContent.includes('Gesamtbudget bis CHF')"));
      await noOverflow();
      await click('#results button');
      await until(() => evaluate("document.querySelector('#results button').textContent === 'Suche gespeichert'"), 'saved search');
      await click('nav a[href="#watchlist"]');
      await until(() => evaluate("document.querySelector('#saved').textContent.includes('Gesamtbudget bis CHF')"), 'watchlist saved criteria');
      await send('Page.reload');
      await until(() => evaluate("document.querySelector('#saved').textContent.includes('Mein PC braucht mehr Speicher')"), 'saved search persisted');
      await click('#saved .button');
      await until(() => visible('suche'), 'restore saved search');
      assert.equal(await evaluate("document.querySelector('#max-price').value"), '500.00');
      assert.equal(await evaluate("document.querySelector('#condition').value"), 'used');
      await until(() => evaluate("document.querySelector('#web-results').textContent.includes('erfüllen deine Kaufkriterien nicht')"), 'saved search reapplies budget');
      await click('nav a[href="#watchlist"]');
      await until(() => visible('watchlist'), 'saved search removal');
      await click('#saved .text-button');
      await until(() => evaluate("document.querySelector('#saved').textContent.includes('Watchlist ist leer')"), 'saved search removed');
      await click('nav a[href="#suche"]');
      await until(() => visible('suche'), 'search');
      await evaluate("document.querySelector('#max-price').value = '1.234'; document.querySelector('#search-query').focus()");
      await key('Enter');
      assert(await evaluate("document.querySelector('#results').textContent.includes('Bitte prüfe deine Kaufkriterien')"));
      assert.equal(await evaluate('document.activeElement.id'), 'max-price');
      if (process.env.UDI_SCREENSHOT_DIR) {
        const shot = await send('Page.captureScreenshot', { format: 'png' });
        await writeFile(join(process.env.UDI_SCREENSHOT_DIR, 'criteria-' + width + '.png'), Buffer.from(shot.data, 'base64'));
      }
      await click('#refine-cancel');
      await until(()=>evaluate("location.hash==='#suche' && !document.querySelector('#search-options').open"),'validation refinement can be cancelled');
      // Intent refinement happens before a request and never modifies the draft silently.
      await evaluate("document.querySelector('#max-price').value = ''; document.querySelector('#condition').value = ''; document.querySelector('#search-query').value = 'RAM für meinen PC'; document.querySelector('#search-query').dispatchEvent(new Event('input',{bubbles:true}))");
      assert.equal(await evaluate("document.querySelectorAll('#intent-question h3').length"), 1);
      await checkQuickSearch('RAM für meinen PC');
      await click('#intent-question button:nth-child(2)');
      assert.equal(await evaluate("document.querySelector('#search-query').value"), 'RAM 32 GB für meinen PC');
      assert(await evaluate("document.querySelector('#intent-summary').textContent.includes('von der App vorgeschlagen, von dir gewählt')"));
      assert(await evaluate("document.querySelector('#intent-question').hidden"));
      await evaluate("document.querySelector('#search-query').value='RAM für meinen PC'; document.querySelector('#search-query').dispatchEvent(new Event('input',{bubbles:true}))");
      await click('#intent-question button:last-child');
      assert.equal(await evaluate("document.querySelector('#search-query').value"), 'RAM für meinen PC');
      assert(await evaluate("document.querySelector('#intent-summary').textContent.includes('Kapazität offen')"));
      await checkQuickSearch('DDR5 RAM für einen PC mit 96 GB',{suggestion:false});

      await evaluate("document.querySelector('#search-query').value='Bitte gebraucht.'; document.querySelector('#search-query').dispatchEvent(new Event('input',{bubbles:true}))");
      await click('[data-mic]');
      await until(() => evaluate("document.querySelector('#search-query').value === 'Bitte gebraucht. Mein PC braucht mehr Speicher'"), 'dictation appends without losing typed text');
      await until(() => evaluate("!document.querySelector('[data-audio-preview]').hidden"), 'recording ready for playback');
      assert(await evaluate("(async()=>{const audio=document.querySelector('[data-audio]');await audio.play();const playing=!audio.paused;audio.pause();return playing;})()"));
      await click('[data-delete-audio]');
      assert(await evaluate("document.querySelector('[data-audio-preview]').hidden && !document.querySelector('[data-audio]').getAttribute('src')"));
      assert.equal(await evaluate("document.querySelector('#search-query').value"), 'Bitte gebraucht. Mein PC braucht mehr Speicher');

      await evaluate("window.udiGetMedia=navigator.mediaDevices.getUserMedia; navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('denied','NotAllowedError'))");
      await click('[data-mic]');
      await until(() => evaluate("document.querySelector('[data-voice-status]').textContent.includes('Kein Mikrofonzugriff')"), 'microphone refusal explained');
      assert.equal(await evaluate("document.querySelector('#search-query').value"), 'Bitte gebraucht. Mein PC braucht mehr Speicher');
      await evaluate("navigator.mediaDevices.getUserMedia=window.udiGetMedia; window.udiSpeechError='no-speech'");
      await click('[data-mic]');
      await until(() => evaluate("document.querySelector('[data-voice-status]').textContent.includes('nicht verstehen')"), 'speech recognition failure explained');
      assert.equal(await evaluate("document.querySelector('#search-query').value"), 'Bitte gebraucht. Mein PC braucht mehr Speicher');
      await evaluate("window.udiSpeechError='not-allowed'");
      await click('[data-mic]');
      await until(() => evaluate("document.querySelector('[data-voice-status]').textContent.includes('nicht erlaubt')"), 'speech service refusal explained');
      await evaluate("window.udiSpeechError=null; window.udiHoldSpeech=true");
      await evaluate("window.udiFinalOnStop='Samsung 990 PRO 2 TB';document.querySelector('#search-query').value='Eine';document.querySelector('#search-query').dispatchEvent(new Event('input',{bubbles:true}))");
      await click('[data-mic]');
      await until(() => evaluate("document.querySelector('[data-mic-label]').textContent==='Aufnahme stoppen'"), 'ready to stop recording');
      await click('[data-mic]');
      await until(() => evaluate("document.querySelector('#search-query').value==='Eine Samsung 990 PRO 2 TB'"), 'final words after manual stop preserved');
      await evaluate("window.udiFinalOnStop=null");
      await click('[data-mic]');
      await until(() => evaluate("document.querySelector('[data-voice-status]').textContent.includes('0:01')"), 'visible recording duration');
      const previousResults = await evaluate("document.querySelector('#web-results').textContent");
      await click('#suche button[type=submit]');
      assert.equal(await evaluate("document.querySelector('[data-mic]').getAttribute('aria-pressed')"), 'false');
      assert.equal(await evaluate("document.querySelector('#web-results').textContent"), previousResults, 'stopping a recording does not start a search');
      await evaluate("window.udiHoldSpeech=false");
      const unsupported = await send('Page.addScriptToEvaluateOnNewDocument', { source: "Object.defineProperty(window,'SpeechRecognition',{value:undefined,configurable:true});Object.defineProperty(window,'webkitSpeechRecognition',{value:undefined,configurable:true})" });
      await send('Page.reload');
      await until(() => evaluate("Boolean(document.querySelector('[data-mic]')?.disabled)"), 'unsupported browser offers text fallback');
      assert(await evaluate("document.querySelector('[data-voice-status]').textContent.includes('Textfeld')"));
      await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: unsupported.identifier });
    }
    if (!live && [390,1365].includes(width)) {
      // Trusted-publication fixtures are intercepted only in this isolated test
      // browser. Production observations and real merchant pages stay untouched.
      let fixture = [];
      const intercept = async event => {
        const message = JSON.parse(event.data);
        if (message.method !== 'Fetch.requestPaused') return;
        const body = message.params.request.url.includes('/observations.json') ? fixture
          : {kind:'results',items:[],attemptedUrls:[]};
        await send('Fetch.fulfillRequest', {requestId:message.params.requestId,responseCode:200,
          responseHeaders:[{name:'Content-Type',value:'application/json'}],
          body:Buffer.from(JSON.stringify(body)).toString('base64')});
      };
      socket.addEventListener('message', intercept);
      await send('Fetch.enable', {patterns:[{urlPattern:origin+'/observations.json'}, {urlPattern:origin+'/api/discovery'}]});
      for (const variant of ['matching','different','unconfirmed']) {
        fixture = catalog[0].sources.slice(0,2).map((source,index) => ({
          marketId:source.marketId,sourceId:source.sourceId,
          mpn:catalog[0].mpn, seller:source.seller, url:source.url, finalUrl:source.url,
          checkedAt:new Date().toISOString(),currency:'CHF',stock:'in-stock',condition:'Neu',
          delivery:'Browser-Testbeobachtung',price:20000+index*1000,shipping:0,taxes:0,imports:0,fees:0,
          deliveryDestination:{country:'CH',postalCode:index && variant==='different'?'3000':'8000'},
          ...(variant==='unconfirmed' && index===0 ? {} : {priceConfirmation:{kind:'merchant-quote',country:'CH',
            postalCode:index && variant==='different'?'3000':'8000',total:20000+index*1000}}),
        }));
        const evidenceQuery = '?evidence=' + variant;
        await send('Page.navigate',{url:origin+'/'+evidenceQuery+'#suche'});
        await until(()=>evaluate(`location.search === ${JSON.stringify(evidenceQuery)} && document.readyState === 'complete' && document.getElementById('suche')?.hidden === false`),'comparison evidence start');
        await evaluate("if(!document.querySelector('#delete-draft').hidden)document.querySelector('#delete-draft').click();document.querySelector('#search-query').focus()");
        await type('Samsung 990 PRO 2 TB'); await key('Enter');
        await until(()=>evaluate("Boolean(document.querySelector('#results .button'))"),'product comparison action');
        await click('#results a[href="#vergleich"]');
        if (variant==='matching') {
          await until(()=>evaluate("document.querySelector('#comparison .value-proof')?.textContent.includes('Möglicher Preisvorteil')"),'possible price advantage with traceable basis');
          const proof=await evaluate("document.querySelector('#comparison .value-proof').textContent");
          assert(proof.includes('CHF') && proof.includes('10.00') && proof.includes('8000') && proof.includes('keine bereits erzielte Ersparnis'));
          assert.equal(await evaluate("document.querySelector('#comparison .value-proof a').href"),catalog[0].sources[1].url);
        } else {
          const reason=variant==='different'?'Zustand oder Lieferort':'aktuell bestätigten Gesamtkosten';
          await until(()=>evaluate(`document.querySelector('#comparison').textContent.includes(${JSON.stringify(reason)})`),'why a comparison is unavailable');
          assert(await evaluate("!document.querySelector('#comparison .value-proof')"));
          assert(await evaluate("document.querySelector('#comparison').textContent.includes('Kaufentscheid offen')"));
        }
        await noOverflow();
      }
      await send('Fetch.disable');
      socket.removeEventListener('message',intercept);
    }
    console.log('Browser workflow passed at ' + width + 'px');
  }
  if(!live&&!layoutOnly&&!nativeOnly)for(const width of [390,1365]) {
    await closeTestServer();app=server(appOptions);app.listen(0,'127.0.0.1');await once(app,'listening');
    origin='http://127.0.0.1:'+app.address().port;
    await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<500});
    await send('Page.navigate',{url:origin+'/#suche'});await until(()=>visible('suche'),'bilingual app start');
    await evaluate("document.querySelector('#search-query').value='Samsung 990 PRO 2 TB up to CHF 600';document.querySelector('#max-price').value='600';document.querySelector('#condition').value='used';document.querySelector('#search-query').dispatchEvent(new Event('input',{bubbles:true}))");
    const draft=await evaluate("JSON.stringify([document.querySelector('#search-query').value,document.querySelector('#max-price').value,document.querySelector('#condition').value])");
    await evaluate("document.querySelector('#ui-language').value='en';document.querySelector('#ui-language').dispatchEvent(new Event('change',{bubbles:true}))");
    assert.equal(await evaluate("JSON.stringify([document.querySelector('#search-query').value,document.querySelector('#max-price').value,document.querySelector('#condition').value])"),draft);
    assert.equal(await evaluate('document.documentElement.lang'),'en');
    await evaluate("document.querySelector('#search-query').value='SSD under 500 €';document.querySelector('#search-query').dispatchEvent(new Event('input',{bubbles:true}))");
    assert(await evaluate("document.querySelector('#intent-summary').textContent.includes('supports budgets in CHF only')"),'foreign currency error is English in the search compass');
    await evaluate("document.querySelector('#search-query').value='Samsung 990 PRO 2 TB up to CHF 600';document.querySelector('#condition').value='';document.querySelector('#search-query').dispatchEvent(new Event('input',{bubbles:true}))");
    assert(await evaluate("document.querySelector('.market-label').textContent.includes('Switzerland')"));
    assert(await evaluate("performance.getEntriesByType('resource').every(entry=>!entry.name.includes('/api/discovery'))"),'language change never scans');
    const manifest=await send('Page.getAppManifest');assert.equal(JSON.parse(manifest.data).lang,'en');assert.equal(manifest.errors.length,0);
    await noOverflow();await evaluate("document.documentElement.style.fontSize='200%'");await noOverflow();await evaluate("document.documentElement.style.fontSize=''");
    if(process.env.UDI_SCREENSHOT_DIR){await evaluate("document.querySelector('main').scrollTo(0,0)");const shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(process.env.UDI_SCREENSHOT_DIR,'english-start-'+width+'.png'),Buffer.from(shot.data,'base64'));}
    await pointerClick('#suche button[type=submit]');
    await until(()=>evaluate("Boolean(document.querySelector('#web-results article a[href=\"#passport\"]'))"),'English current offer').catch(async error=>{console.error(await evaluate("document.querySelector('#web-results').textContent"));console.error(await evaluate("document.querySelector('#results').textContent"));throw error;});
    const partialVerdict = await evaluate(
      "document.querySelectorAll('#web-results article').length===1 ? 'Final price still unknown' : 'Final prices still unknown'");
    assert.equal(await evaluate("document.querySelector('#web-results .offer-receipt').textContent"), partialVerdict);
    assert(await evaluate("document.querySelector('#web-results').textContent.includes('total costs still unknown')"));
    assert(await evaluate("document.querySelector('#web-results article h3').textContent.includes('Samsung 990 PRO')"),'product identity remains unchanged');
    assert(await evaluate("!document.querySelector('#web-results .value-proof')"),'English partial costs never imply savings');
    const direct=await evaluate("document.querySelector('#web-results article .actions a[target=_blank]').href");
    if(process.env.UDI_SCREENSHOT_DIR){await evaluate("document.querySelector('#web-results').scrollIntoView()");const shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(process.env.UDI_SCREENSHOT_DIR,'english-offers-'+width+'.png'),Buffer.from(shot.data,'base64'));}
    await click('#web-results a[href="#passport"]');assert(await visible('passport'));
    assert(await evaluate("document.querySelector('#detail').textContent.includes('Incomplete / estimate') && document.querySelector('#detail').textContent.includes('Total cost') && document.querySelector('#detail').textContent.includes('Final price unknown')"));
    assert.equal(await evaluate("document.querySelector('#detail a[target=_blank]').href"),direct);
    await click('nav a[href="#vergleich"]');assert(await evaluate("document.querySelector('#comparison').textContent.includes('Buying decision open')"));await noOverflow();
    await click('nav a[href="#suche"]');await click('#results button');
    await until(()=>evaluate("document.querySelector('#results button').textContent==='Search saved'"),'English save search');
    await click('nav a[href="#watchlist"]');const savedBefore=await evaluate("localStorage.getItem('udi.searches.v2')");
    assert(savedBefore&&JSON.parse(savedBefore)[0].marketId==='CH','saved request has an explicit market');
    assert(await evaluate("document.querySelector('#saved').textContent.includes('Total budget up to CHF')"));
    await evaluate("document.querySelector('#ui-language').value='de';document.querySelector('#ui-language').dispatchEvent(new Event('change',{bubbles:true}))");
    assert.equal(await evaluate("localStorage.getItem('udi.searches.v2')"),savedBefore,'switching language preserves saved requests byte for byte');
    await evaluate("document.querySelector('#ui-language').value='en';document.querySelector('#ui-language').dispatchEvent(new Event('change',{bubbles:true}))");
    await send('Page.reload');await until(()=>evaluate("document.documentElement.lang==='en' && document.querySelector('#saved')?.textContent.includes('Samsung 990 PRO 2 TB up to CHF 600')"),'English preference and saved search survive restart');
    await click('#saved .button');await until(async ()=>(await evaluate("document.querySelector('#web-results .offer-receipt')?.textContent"))===partialVerdict,'English saved search reruns');
    assert.equal(await evaluate("document.querySelector('#condition').value"),'any');
    assert(await evaluate(`(()=>{const original=Date.now;Date.now=()=>original()+300001;try{document.querySelector('#web-results article .actions a[target=_blank]').click();return document.querySelector('#web-results').textContent.includes('expired')&&!document.querySelector('#web-results a')}finally{Date.now=original}})()`),'English expired offers are removed');
    await evaluate("document.querySelector('#search-query').value='SSD for my PC';document.querySelector('#max-price').value='';document.querySelector('#condition').value='';document.querySelector('#search-query').dispatchEvent(new Event('input',{bubbles:true}))");
    assert(await evaluate("document.querySelector('#intent-question').textContent.includes('How much SSD storage')"));
    if (width===390) {
      await checkQuickSearch('SSD for my photo library');
      await checkQuickSearch('I want RAM, ideally 2 × 48 GB or 128 GB DDR5',{suggestion:false});
    }
    await evaluate("document.querySelector('#search-query').value='';document.querySelector('#search-query').dispatchEvent(new Event('input',{bubbles:true}));window.udiTranscript='My PC needs more storage'");
    await click('[data-mic]');await until(()=>evaluate("document.querySelector('#search-query').value==='My PC needs more storage' && document.querySelector('[data-mic]').getAttribute('aria-pressed')==='false'"),'English dictation with test adapter');
    assert.equal(await evaluate('window.udiSpeechLanguage'),'en-GB');
    await click('[data-delete-audio]');
    await evaluate("navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('denied','NotAllowedError'))");await click('[data-mic]');
    await until(()=>evaluate("document.querySelector('[data-voice-status]').textContent.includes('No microphone access')"),'English microphone permission refusal');
    await click('.share-search summary');await click('[data-share-prepare]');assert(await evaluate("document.querySelector('[data-share-status]').textContent.toLowerCase().includes('local test link')"));
    if(width===390) {
      await checkDigitalKeyGap('Steam key for Switzerland not verified yet');
      await checkDigitalOfferRanking('en');
      await checkEmptyTestResults('en');
      await checkKnownRamModules('en');
    }
    await click('a[href="#hilfe"]');await until(()=>visible('hilfe'),'English installation and privacy help');
    assert(await evaluate("document.querySelector('#hilfe').textContent.includes('Dictation needs microphone permission')"));
    await noOverflow();
    console.log('English workflow passed at '+width+'px (CH/CHF, persistence, expiry, dictation adapter, permissions, sharing)');
  }
  if(!live&&!layoutOnly)for(const platform of ['android','ios','unsupported']) {
    await closeTestServer();app=server(appOptions);app.listen(0,'127.0.0.1');await once(app,'listening');
    origin='http://127.0.0.1:'+app.address().port;
    const simulateAndroidFlow=platform==='android'&&process.argv.includes('--native-flow-simulation');
    const voiceFixture=simulateAndroidFlow
      ? ',NativeSpeech:{recognize:async()=>{throw new Error("Unexpected recording in touch simulation")},stop:async()=>{},cancel:async()=>{},addListener:async()=>{}}'
      : '';
    const chatShareFixture=platform==='android'
      ? ',NativeChatShare:{addListener:(name,callback)=>{if(name==="textShared")window.qaDeliverChat=callback;return "qa-callback-id"}}'
      : '';
    const legacySearches=JSON.stringify([{query:'Samsung 990 PRO 2 TB',scope:null,maxPrice:'',condition:'any',completeCostsOnly:false}]);
    const adapter=await send('Page.addScriptToEvaluateOnNewDocument',{source:`window.Capacitor={getPlatform:()=>${JSON.stringify(platform)},Plugins:{Preferences:{get:async({key})=>{if(Capacitor.getPlatform()==='ios'&&sessionStorage.getItem('udi.qa.native-start-ready')!=='1')await new Promise(resolve=>{window.qaReleasePrefs=resolve});return {value:localStorage.getItem('udi.qa.pref:'+key)}},set:async({key,value})=>{localStorage.setItem('udi.qa.pref:'+key,value)}}${voiceFixture}${chatShareFixture}}};try{localStorage.setItem('udi.language.v1','en');if(localStorage.getItem('udi.searches.v1')===null)localStorage.setItem('udi.searches.v1',${JSON.stringify(legacySearches)})}catch{}`});
    const savedRows=platform==='unsupported'?"JSON.parse(localStorage.getItem('udi.searches.v2'))":"JSON.parse(JSON.parse(localStorage.getItem('udi.qa.pref:udi.searches.native.v1')).values['udi.searches.v2'])";
    await send('Emulation.setDeviceMetricsOverride',{width:nativeSmall?320:390,height:nativeSmall?640:780,deviceScaleFactor:1,mobile:true});
    await send('Page.navigate',{url:origin+'/#suche'});
    if(platform==='ios') {
      await until(()=>evaluate("typeof window.qaReleasePrefs==='function' && !!document.querySelector('[data-mic]')"),'native startup waits for Preferences');
      assert(await evaluate("document.querySelector('[data-mic]').hidden"),'microphone is hidden until its native action is installed');
      await evaluate("sessionStorage.setItem('udi.qa.native-start-ready','1');window.qaReleasePrefs()");
    }
    await until(()=>evaluate(`document.documentElement.dataset.platform===${JSON.stringify(platform)}`),'native boundary simulation initialized');
    assert(await evaluate("document.querySelector('.brand').textContent.includes('udi.') && document.title.includes('udi.')"),'the working identity is consistent across header and document');
    assert(await evaluate("document.querySelector('[data-brand-wordmark]').textContent==='udi.' && document.querySelector('[data-brand-descriptor]').textContent==='Find what you need.'"),'working mark has a visible functional line, without changing technical identity');
    assert(await evaluate("document.activeElement.id!=='search-query'"),'the initial screen must not open the keyboard through autofocus');
    assert(await evaluate("!!document.querySelector('.native-settings summary') && !document.querySelector('.native-settings').open"),'market and language are available through one closed compact control');
    assert(await evaluate("document.querySelector('#recent-searches').hidden && document.querySelectorAll('.suggestions button').length===1"),'saved searches have their own destination and only one example competes with input');
    if(platform==='android') {
      assert.equal(await evaluate('typeof window.qaDeliverChat'),'function','Android registers a text-share listener');
      const offer='https://www.loaded.com/warhammer-40000-dawn-of-war-iv-commander-edition-pc-steam';
      const catalogOffer=catalog.find(product=>product.mpn==='MZ-V9P2T0BW').sources.find(source=>source.sourceId==='dq-solutions.ch').url;
      await evaluate(`window.qaDeliverChat({text:${JSON.stringify('Test excerpt CHF 44.99: '+offer+' '+catalogOffer)}})`);
      assert.equal(await evaluate("document.querySelector('#chat-review ul a')?.href"),offer+'?__currency=chf');
      assert.equal(await evaluate("document.querySelector('#chat-review ul li:nth-child(2) a')?.href"),catalogOffer);
      const shippingSource=await evaluate("document.querySelector('#chat-review ul li:nth-child(2) a + a')?.href");
      assert.equal(shippingSource,'https://www.dq-solutions.ch/de/wissenswert/versandinformationen');
      assert.equal(await evaluate("document.querySelectorAll('#chat-review [data-chat-check]').length"),0,'a build without the offer service offers direct links without a dead in-app verification action');
      assert(await evaluate("document.querySelector('#chat-review').open && document.querySelector('#chat-review form').hidden && !document.querySelector('#chat-review textarea').value && !document.querySelector('#chat-review').textContent.includes('44.99')"),'a shared answer opens the compact review without retaining the chat or accepting its price');
      assert(await evaluate("!document.querySelector('#chat-review ul a').href.includes('44.99') && location.hash==='#suche' && document.querySelector('#search-outcome').hidden"),'no automatic offer search');
      await evaluate("document.querySelector('#chat-review').open=false");
      await until(()=>evaluate("!document.querySelector('#chat-review ul a')"),'closed review clears chat candidates');
      await evaluate("document.querySelector('#search-query').value='Existing draft'");
      const sharedSeats='https://tickets.opernhaus.ch/webshop/webticket/selectseat?eventId=15434';
      await evaluate(`window.qaDeliverChat({text:${JSON.stringify(sharedSeats)}})`);
      assert.equal(await evaluate("document.querySelector('#chat-review ul a')?.href"),
        'https://tickets.opernhaus.ch/webshop/webticket/shop?event=15434&language=de');
      await evaluate("document.querySelector('#chat-review').open=false");
      await until(()=>evaluate("!document.querySelector('#chat-review ul a')"),'closed review clears the imported ticket link');
      await evaluate("window.qaDeliverChat({text:'https://chatgpt.com/share/example'})");
      assert(await evaluate("document.querySelector('#chat-review').open && !document.querySelector('#chat-review form').hidden && !document.querySelector('#chat-review ul a') && document.querySelector('#chat-review [role=status]').textContent.includes('copy the relevant answer text')"),'conversation links remain manual and offer a specific copy action');
      assert.equal(await evaluate("document.querySelector('#search-query').value"),'Existing draft','chat share preserves the existing search wish');
      await evaluate("document.querySelector('#chat-review').open=false;document.querySelector('#search-query').value=''");
    }
    await captureBoundary(platform,'en',send);
    if(simulateAndroidFlow) {
      await evaluate("localStorage.removeItem('udi.searches.v1');localStorage.removeItem('udi.searches.v2')");
      await androidFlow({send,evaluate},false);
      console.log('Desktop simulation of Android QA sequence passed; this is not device acceptance.');
      break;
    }
    assert(await evaluate("document.querySelector('#native-runtime-status').textContent.includes('cannot show current offers')"));
    assert.equal(await evaluate("document.querySelectorAll('nav a:not([hidden])').length"),2,'native navigation has the two usable main destinations');
    assert.equal(await evaluate("document.querySelector('nav a[href=\"#watchlist\"]').textContent.trim()"),'Saved');
    assert(await evaluate("document.querySelector('[data-mic]').disabled"),'native voice is not pretended from browser support');
    assert(await evaluate("document.querySelector('.composer-tools').hidden&&document.querySelector('[data-voice]').hidden"),'native entry offers text without inactive microphone or desktop keyboard hints');
    assert(await evaluate("document.querySelector('.primary-search').getBoundingClientRect().bottom<=document.querySelector('nav').getBoundingClientRect().top"),'native primary action fits above navigation without an initial scroll');
    assert(await evaluate("document.querySelector('.primary-search').getBoundingClientRect().bottom<=document.querySelector('.search-options summary').getBoundingClientRect().top"),'search is the next step after input; optional criteria follow the primary action');
    if(platform==='ios') {
      // Represent the short usable region above the iOS keyboard accessory bar.
      await send('Emulation.setDeviceMetricsOverride',{width:nativeSmall?320:390,height:440,deviceScaleFactor:1,mobile:true});
      await evaluate("window.qaMicHidden=document.querySelector('[data-mic]').hidden;document.querySelector('[data-mic]').hidden=false;document.querySelector('.composer-tools').hidden=false;document.querySelector('#search-query').focus({preventScroll:true})");
      assert(await evaluate(`(()=>{
        const intro=document.querySelector('.search-intro'), button=document.querySelector('.primary-search');
        const previous=intro.getBoundingClientRect(), rect=button.getBoundingClientRect();
        const target=document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2);
        return previous.height===0 && rect.bottom<=document.querySelector('.app-content').getBoundingClientRect().bottom
          && button.contains(target);
      })()`),'iOS editing keeps the whole search action clear of the keyboard area');
      assert(await evaluate(`(() => {
        const button=document.querySelector('.primary-search');
        const contextPress=new MouseEvent('mousedown',{button:2,bubbles:true,cancelable:true});
        const searchPress=new MouseEvent('mousedown',{button:0,bubbles:true,cancelable:true});
        return button.dispatchEvent(contextPress) && !button.dispatchEvent(searchPress);
      })()`),'iOS prevents a compatibility mouse press from dismissing the editor before Search');
      const searchPoint=await evaluate("(()=>{const r=document.querySelector('.primary-search').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()");
      await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...searchPoint});
      assert.equal(await evaluate('document.activeElement.id'),'search-query','iOS search keeps the focused editor and button position until release');
      await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...searchPoint});
      await evaluate("document.querySelector('#search-query').blur();document.querySelector('[data-mic]').hidden=window.qaMicHidden;document.querySelector('.composer-tools').hidden=true;delete window.qaMicHidden");
      assert(await evaluate("document.querySelector('.search-intro').getBoundingClientRect().height>0"),'iOS introductory copy returns after editing');
      await send('Emulation.setDeviceMetricsOverride',{width:nativeSmall?320:390,height:nativeSmall?640:780,deviceScaleFactor:1,mobile:true});
    }
    await pointerClick('.search-options summary');
    assert(await evaluate("document.querySelector('.search-options').open && document.querySelector('#max-price').getBoundingClientRect().height>0"),'optional criteria remain available below the primary action');
    await pointerClick('.search-options summary');
    await pointerClick('#search-query');await type('Samsung 990 PRO 2 TB');
    await pointerClick('.native-settings summary');
    assert(await evaluate("document.querySelector('.native-settings').open"),'settings open through a real pointer action');
    await captureBoundary(platform,'en-settings',send);
    assert(await evaluate("Array.from(document.querySelectorAll('[data-language-value]')).length===2&&Array.from(document.querySelectorAll('[data-language-value]')).every(node=>{const r=node.getBoundingClientRect();return r.width>=44&&r.height>=44})"),'both native language actions have usable touch targets');
    assert(await evaluate("['de','en'].every(code=>{const b=document.querySelector('[data-language-value='+code+']'),r=b?.getBoundingClientRect();return b?.tagName==='BUTTON'&&r.width>=44&&r.height>=44})"),'native languages must be directly reachable touch actions');
    await evaluate("document.querySelector('#search-query').value='Samsung 990 PRO 2 TB';document.querySelector('#search-query').focus()");
    const languagePoint=await evaluate("(()=>{const r=document.querySelector('[data-language-value=de]').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()");
    await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...languagePoint});
    assert.equal(await evaluate('document.activeElement.id'),'search-query','pressing a language action must not dismiss editing before the click can commit');
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...languagePoint});
    assert.equal(await evaluate("document.documentElement.lang"),'de-CH');
    assert.equal(await evaluate("document.querySelector('#search-query').value"),'Samsung 990 PRO 2 TB','language tap preserves editing draft');
    assert.equal(await evaluate("document.querySelector('[data-language-value=de]').getAttribute('aria-pressed')"),'true');
    assert(await evaluate("!document.querySelector('.native-settings').open && document.querySelector('[data-language-current]').textContent==='Deutsch'"),'language selection closes disclosure and updates its visible label');
    assert(await evaluate("document.querySelector('.native-settings summary').getAttribute('aria-label').includes(document.querySelector('[data-language-current]').textContent)"),'settings accessible name includes the visible current language for voice control');
    await pointerClick('.native-settings summary');
    await pointerClick('[data-language-value=en]');
    assert.equal(await evaluate("document.querySelector('[data-language-value=de]').getAttribute('aria-pressed')"),'false');
    await pointerClick('.native-settings summary');await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
    assert(await evaluate("!document.querySelector('.native-settings').open && document.activeElement.id==='native-settings-toggle'"),'Escape closes settings and restores focus');
    await pointerClick('.native-settings summary');await pointerClick('.brand');
    assert(await evaluate("!document.querySelector('.native-settings').open"),'outside brand tap closes settings without trapping focus');
    await pointerClick('.suggestions [data-example]');
    assert.equal(await evaluate("document.querySelector('#search-query').value"),'Samsung 990 PRO 2 TB','the single example prepares an editable wish without automatically searching');
    assert(await evaluate("document.querySelector('#ui-language').closest('label').hidden"),'old picker is not a second visible control');
    await evaluate("document.querySelector('#search-query').value='';document.querySelector('#search-query').dispatchEvent(new Event('input',{bubbles:true}))");
    assert(await evaluate("document.querySelector('.search-intro p').textContent.startsWith('Describe what you need.')"),'native introduction must not promise unavailable voice input');
    await evaluate("document.querySelector('#ui-language').value='de';document.querySelector('#ui-language').dispatchEvent(new Event('change',{bubbles:true}))");
    assert(await evaluate("document.querySelector('.search-intro p').textContent.startsWith('Beschreibe deinen Wunsch.')"),'native text-first introduction follows German language selection');
    await captureBoundary(platform,'de',send);
    await evaluate("document.querySelector('#ui-language').value='en';document.querySelector('#ui-language').dispatchEvent(new Event('change',{bubbles:true}))");
    await send('Emulation.setDeviceMetricsOverride',{width:nativeSmall?320:390,height:360,deviceScaleFactor:1,mobile:true});
    await evaluate("document.querySelector('#search-query').focus()");await type('Samsung 990 PRO 2 TB');
    await noOverflow();await pointerClick('.primary-search');
    await until(()=>evaluate("document.querySelector('#web-results').textContent.includes('not connected')"),'native search explains missing service');
    assert.equal(await evaluate("document.querySelector('#web-results button').textContent"),'Refine search','a disconnected build offers an action that can help');
    assert(await evaluate("!document.querySelector('#results .surface:not(.request-context)')"),'native result keeps unverified catalogue cards out of the save path');
    assert.equal(await evaluate("document.querySelector('#search-query').value"),'Samsung 990 PRO 2 TB','service failure preserves the exact editable wish');
    assert(await evaluate("(()=>{const title=document.querySelector('#search-outcome-title').getBoundingClientRect(),main=document.querySelector('main').getBoundingClientRect();return title.top>=main.top && title.bottom<=main.bottom})()"),'a submitted search reveals the outcome instead of leaving it below the composer');
    await send('Emulation.setDeviceMetricsOverride',{width:nativeSmall?320:390,height:nativeSmall?640:780,deviceScaleFactor:1,mobile:true});
    await evaluate("document.querySelector('#results button').scrollIntoView({block:'center',behavior:'instant'})");
    assert(await evaluate("(()=>{const button=document.querySelector('#results button'),r=button.getBoundingClientRect(),main=document.querySelector('main').getBoundingClientRect();return r.top>=main.top && r.bottom<=main.bottom && button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})()"),'save action is visible and unobscured after showing the submitted outcome');
    await captureBoundary(platform,'en-error',send);
    assert(await evaluate("!document.querySelector('.share-search').offsetHeight && !document.querySelector('#web-results article a, [data-manual-key-merchants]')"),'a hardware request without a service has no fake live or digital merchant actions');
    assert(await evaluate("performance.getEntriesByType('resource').every(entry=>!entry.name.includes('/api/discovery')&&!entry.name.includes('observations.json'))"),'native path never falls back to device API or bundled observations');
    assert(await evaluate("document.querySelector('#native-runtime-status').getBoundingClientRect().height>0"),'service warning survives submitted search');
    if(['android','ios'].includes(platform)) {
      await evaluate("window.udiQASave=Capacitor.Plugins.Preferences.set;Capacitor.Plugins.Preferences.set=async()=>{throw new Error('QA_STORAGE_FAILURE_do_not_display')}");
      for(let retry=0;retry<2;retry++) {
        await click('#results button');
        await until(()=>evaluate("document.querySelector('#results button').disabled===false && document.querySelector('#notice').textContent.includes('could not be saved')"),'failed native-boundary save remains retryable');
      }
      assert.equal(await evaluate("Array.from(document.querySelectorAll('#results p')).filter(p=>p.textContent==='This action could not be completed. Try again.').length"),1,'retries must replace the visible save failure instead of stacking identical messages');
      assert.equal(await evaluate("document.querySelector('#search-query').value"),'Samsung 990 PRO 2 TB','a storage failure must preserve the editable request');
      assert(await evaluate("!document.querySelector('main').textContent.includes('QA_STORAGE_FAILURE') && document.querySelector('#results button').textContent!=='Search saved'"),'failure must not expose internal details or claim a successful save');
      await evaluate("Capacitor.Plugins.Preferences.set=window.udiQASave");
    }
    await evaluate("if(navigator.locks){const request=navigator.locks.request.bind(navigator.locks);navigator.locks.request=async(...args)=>{await new Promise(resolve=>setTimeout(resolve,250));return request(...args)}}");
    await click('#results button');
    await until(()=>evaluate("document.querySelector('#results button')?.textContent==='Search saved'"),'native-boundary save completion before restart');
    assert(await evaluate("!Array.from(document.querySelectorAll('#results p')).some(p=>p.textContent==='This action could not be completed. Try again.')"),'successful retry clears the obsolete error');
    assert.equal(await evaluate("localStorage.getItem('udi.searches.v1')"),legacySearches,'legacy backup is preserved during explicit native save');
    assert(await evaluate(`(${savedRows})[0].marketId==='CH' && (${savedRows})[0].schemaVersion===2`),'native shared code writes explicit market-bound requests');
    await click('nav a[href="#watchlist"]');await send('Page.reload');
    await until(()=>evaluate("document.querySelector('#saved')?.textContent.includes('Samsung 990 PRO 2 TB')"),'saved request persists in native-boundary simulation');
    assert.equal(await evaluate("document.querySelector('[data-language-value=en]').getAttribute('aria-pressed')"),'true','visible language choice is restored too');
    await captureBoundary(platform,'en-saved',send);
    const switchSelector='#daily-update input';
    assert(await evaluate("document.querySelector('#daily-update input').disabled && !document.querySelector('#daily-update input').checked"),'guest cannot opt in to a missing service');
    // Test account only, through the actual preference client and switch controller.
    await evaluate(`(async()=>{const {bindDailyUpdate,dailyUpdateAccount}=await import('./daily-update.mjs');let stored=false;window.qaDailyFail=false;
      const account=dailyUpdateAccount({approvedOrigin:'https://daily.example',getAccessToken:async()=>'qa-token',fetchImpl:async(url,options)=>{
        if(options.headers.Authorization!=='Bearer qa-token'||url.pathname!=='/api/v1/preferences/daily-update')throw Error('wrong contract');
        if(options.method==='PUT')stored=JSON.parse(options.body).enabled;
        if(window.qaDailyFail)throw Error('lost reply');
        return Response.json({schemaVersion:1,enabled:stored,updatedAt:null});}});
      window.qaDailyDispose=bindDailyUpdate(document.querySelector('#daily-update'),account);})()`);
    await until(()=>evaluate("!document.querySelector('#daily-update input').disabled"),'account preference loaded');
    await pointerClick(switchSelector);
    await until(()=>evaluate("document.querySelector('#daily-update input').checked && !document.querySelector('#daily-update input').disabled"),'opt in confirmed');
    await evaluate('window.qaDailyFail=true');await pointerClick(switchSelector);
    await until(()=>evaluate("!document.querySelector('#daily-update button').hidden && document.querySelector('#daily-update-status').textContent.includes('unknown')"),'ambiguous write offers refresh');
    await evaluate('window.qaDailyFail=false');await pointerClick('#daily-update button');
    await until(()=>evaluate("!document.querySelector('#daily-update input').disabled && !document.querySelector('#daily-update input').checked"),'confirmed opt out recovered after lost response');
    await evaluate('window.qaDailyDispose()');
    await click('#saved .text-button');
    await until(()=>evaluate("document.querySelector('#saved').textContent.includes('No saved searches yet')"),'native saved request removal');
    await captureBoundary(platform,'en-empty',send);
    assert(await evaluate(`JSON.parse(localStorage.getItem('udi.searches.v1')).length===0 && (${savedRows}).length===0`),'removing a migrated request clears both versions');
    await click('a[href="#hilfe"]');await until(()=>visible('hilfe'),'native version help');
    assert(await evaluate("document.querySelector('[data-install-status]').textContent.includes('not connected') && document.querySelector('[data-install]').hidden"));
    assert(await evaluate("document.querySelector('[data-help-voice]').textContent.includes('not available in this app version')"),'native help explains actual voice availability');
    await evaluate("document.documentElement.style.fontSize='200%'");await noOverflow();
    await pointerClick('.native-settings summary');await noOverflow();
    assert(await evaluate("(()=>{const r=document.querySelector('.native-settings-panel').getBoundingClientRect();return r.left>=0 && r.right<=innerWidth})()"),'settings remain within the screen with enlarged text');
    await pointerClick('.native-settings summary');
    await evaluate("document.documentElement.style.fontSize=''");
    if(platform!=='unsupported') {
      await pointerClick('nav a[href="#suche"]');
      await checkDigitalKeyGap('not connected');
      if(platform==='android') {
        for(const strictCosts of [true,false]) {
          await evaluate(`(()=>{const field=document.querySelector('#search-query');
            if(!${strictCosts})field.value='Dawn of War IV Standard Edition – Steam-Key, Schweiz';
            field.form.elements.completeCostsOnly.checked=${strictCosts};
            field.dispatchEvent(new Event('input',{bubbles:true}));field.form.requestSubmit()})()`);
          await until(()=>evaluate("document.querySelector('#web-results').textContent.includes('not connected')"),'unconnected error for the narrower request');
          assert(await evaluate("!document.querySelector('#web-results a')"),'verified-cost filter and unsupported editions must hide the manual path');
          await click('#web-results button');
        }
      }
    }
    await noOverflow();await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:adapter.identifier});
    console.log('Native boundary simulation passed for '+platform+' (browser test; no native emulator/device claim)');
  }
  if(!live&&!layoutOnly)for(const [platform,language,magicLink=false] of [
    ['android','de'],['ios','en'],['android','de',true],['ios','en',true]
  ]) {
    const openWish='Suche eine schwarze Filterkaffeemaschine unter CHF 100';
    const mixelUrl='https://shop.mixel.ch/product/tristar-filterkaffeemaschine-cm-1246-schwarz-1935335';
    const officeUrl='https://officemarkt.ch/produkte/tristar-filterkaffeemaschine-cm-1246-schwarz/';
    const comparisonProfile=magicLink&&platform==='android';
    await closeTestServer();
    app=server(appOptions);
    app.listen(0,'127.0.0.1');
    await once(app,'listening');
    origin='http://127.0.0.1:'+app.address().port;
    const fixture=await send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{
      let voiceListener;
      window.qaCancelledForAccount=0;
      window.Capacitor={getPlatform:()=>${JSON.stringify(platform)},Plugins:{NativeSpeech:{
        addListener:async(_event,listener)=>{voiceListener=listener;},
        recognize:({id})=>new Promise(resolve=>{window.qaLateSpeech=resolve;voiceListener({id,status:'listening'});}),
        stop:async()=>{},
        cancel:()=>new Promise(resolve=>{
          window.qaCancelledForAccount++;
          window.qaStopConfirmed=resolve;
        }),
      },Preferences:{get:async({key})=>({value:localStorage.getItem('udi.qa.pref:'+key)}),
        set:async({key,value})=>{localStorage.setItem('udi.qa.pref:'+key,value)}},
        App:{addListener:(name,listener)=>{if(name==='appUrlOpen')window.qaLinkOpen=listener;return 'qa-callback-id';},
        getLaunchUrl:async()=>undefined}}};
      localStorage.setItem('udi.language.v1',${JSON.stringify(language)});
      localStorage.setItem('udi.searches.v1',JSON.stringify([{query:'Previous local wish',maxPrice:'',condition:'any',completeCostsOnly:false}]));
      const authOrigin='https://abcdefghijklmnopqrst.supabase.co';
      const approvedOrigin='https://udi.example';
      const attach=new MutationObserver(()=>{
        if(!document.head?.querySelector('meta[name=viewport]'))return;
        const meta=document.createElement('meta');
        meta.name='udi-native-pilot';
        Object.assign(meta.dataset,{authOrigin,approvedOrigin,publishableKey:'sb_publishable_synthetic_qa'});
        if(${magicLink}) {
          meta.dataset.signIn='magic-link';
          meta.dataset.deviceSearches='';
          meta.dataset.openProducts='';
          if(${comparisonProfile})meta.dataset.productComparison='';
        }
        document.head.append(meta);
        attach.disconnect();
      });
      attach.observe(document,{childList:true,subtree:true});
      window.qaPilotCalls=[];
      let saved=[];
      const original=window.fetch;
      window.fetch=async (url,options)=>{
        const address=new URL(url,location.href);
        if(![authOrigin,approvedOrigin].includes(address.origin))return original(url,options);
        window.qaPilotCalls.push(address.pathname);
        if(address.pathname.endsWith('/token')) {
          if(address.searchParams.get('grant_type')!=='pkce'||!JSON.parse(options.body).code_verifier)throw Error('Expected a bound code exchange');
          return Response.json({access_token:'synthetic.account.session',token_type:'bearer',expires_in:120});
        }
        if(address.pathname.endsWith('/otp'))return Response.json({});
        if(address.pathname.endsWith('/verify'))return JSON.parse(options.body).token==='123456'
          ?Response.json({access_token:'synthetic.account.session',token_type:'bearer',expires_in:120})
          :new Response(null,{status:403});
        if(address.pathname==='/api/v1/saved-searches') {
          if(options.method==='PUT')saved=[JSON.parse(options.body)];
          if(options.method==='DELETE')saved=[];
          return Response.json({schemaVersion:1,items:saved});
        }
        const search=JSON.parse(options.body);
        window.qaLastPilotSearch=search;
        const status=window.qaPilotSearchStatus;
        if(search.query===${JSON.stringify(openWish)}||search.query==='Flug nach Osaka') {
          const {openProductsAccept}=await import(new URL('/deal-contract.mjs',location.origin));
          const {comparisonAccept}=await import(new URL('/product-comparison.mjs',location.origin));
          const useComparison=${comparisonProfile};
          if(options.headers.Accept!==(useComparison?comparisonAccept:openProductsAccept))throw Error('Unexpected product profile');
          const {criteriaFor}=await import(new URL('/criteria.mjs',location.origin));
          const {requestId,marketId,deliveryCountry,currency}=search;
          const url=${JSON.stringify(mixelUrl)};
          const now=Date.now(),completedAt=new Date(now).toISOString();
          const sourceId='shop.mixel.ch',title='Tristar Filterkaffeemaschine CM-1246 Schwarz',mpn='CM-1246';
          const offer={url,sourceId,marketId,title,mpn,type:'shop',status:'partial',expiresAt:new Date(now+60000).toISOString(),
            check:{url,sourceId,marketId,currency,seller:'MIXEL Shop',productName:title,mpn,gtin:'8713016047977',
              availability:'active',status:'http-200',productMatch:true,checkedAt:completedAt,price:3590,
              condition:null,shipping:null,taxes:0,imports:0,fees:0,total:null}};
          if(useComparison){
            const office='officemarkt.ch';
            const officeUrl=${JSON.stringify(officeUrl)};
            const competing={...offer,url:officeUrl,sourceId:office,check:{...offer.check,url:officeUrl,sourceId:office,seller:'Officemarkt.ch',price:3000}};
            const found=search.query!=='Flug nach Osaka';
            return Response.json({kind:'results',schemaVersion:1,dataMode:'live',requestId,marketId,deliveryCountry,currency,
              criteria:criteriaFor(search),sourceMode:'comparison',completedAt,items:found?[competing,offer]:[],
              coverage:{web:'limited',unreviewed:0,merchants:found?[{id:sourceId,status:'checked'},{id:office,status:'checked'}]:[]}});
          }
          return Response.json({kind:'results',schemaVersion:1,dataMode:'live',requestId,marketId,deliveryCountry,currency,
            criteria:criteriaFor(search),sourceMode:'index',indexLinks:8775,completedAt,items:search.query==='Flug nach Osaka'?[]:[offer]});
        }
        if(status===200) {
          const {criteriaFor}=await import(new URL('/criteria.mjs',location.origin));
          const {requestId,marketId,deliveryCountry,currency}=search;
          return Response.json({kind:'results',schemaVersion:1,dataMode:'live',requestId,marketId,deliveryCountry,currency,
            criteria:criteriaFor(search),sourceMode:'web',completedAt:new Date().toISOString(),items:[]});
        }
        if(status)return new Response(null,{status});
        if(search.query==='Kingston NV3 2 TB')return Response.json({kind:'outside-catalog'},{status:422});
        if(search.query==='UDI fixture timeout')return new Promise(resolve=>{window.qaSlowResult=()=>resolve(new Response(null,{status:504}));});
        return new Response(null,{status:429,headers:{'X-UDI-Limit':'monthly'}});
      };
    })()`});
    await send('Emulation.setDeviceMetricsOverride',{width:320,height:600,deviceScaleFactor:1,mobile:true});
    await send('Page.navigate',{url:origin+'/#suche'});
    await until(()=>evaluate("!document.querySelector('#pilot-entry').hidden && !document.querySelector('#suche').hidden"),'configured pilot entry');
    assert.equal(await evaluate('window.qaPilotCalls.length'),0);
    assert(await evaluate("!document.querySelector('#search-query').getClientRects().length && document.querySelector('#pilot-manual').hidden"),'protected pilot offers sign-in before the composer and has no fixture access');
    assert(await evaluate("document.querySelector('#suche .suggestions').hidden && document.querySelector('#hilfe [data-example]').hidden"),'the protected user flow starts from a personal query, without fixed examples');
    await pointerClick('#pilot-enter');
    await until(()=>evaluate("document.querySelector('#pilot-sign-in').open"),'first action opens sign-in');
    if(magicLink) {
      const waitForEmail=language==='de'?'Öffne den Link aus der E-Mail auf diesem Gerät.':'Open the link in your email on this device.';
      const resume='stream.soundweave.udi://auth/callback?code=34e770dd-9ff9-416c-87fa-43b31d7ef225';
      await until(()=>evaluate("typeof window.qaLinkOpen==='function' && document.activeElement.id==='pilot-email'"),'magic link is routed to the installed-app boundary');
      await type('pilot@example.test');
      await pointerClick('[data-pilot-email] button');
      await until(()=>evaluate(`document.querySelector('#pilot-sign-in [role=status]').textContent===${JSON.stringify(waitForEmail)}`),'magic link instructions visible');
      assert(await evaluate("document.querySelector('#pilot-code').hidden"),'Magic Link profile has no six-digit input');
      await evaluate("window.qaLinkOpen({url:'https://other.example/callback?code=abcdefgh'})");
      assert.deepEqual(await evaluate('window.qaPilotCalls'),['/auth/v1/otp']);
      await evaluate(`window.qaLinkOpen({url:${JSON.stringify(resume)}})`);
      await until(()=>evaluate("!document.querySelector('#pilot-sign-in').open && !document.querySelector('.search-desk').hidden"),'callback opens authenticated search');
      assert.deepEqual(await evaluate('window.qaPilotCalls'),['/auth/v1/otp','/auth/v1/token'],'code exchange never starts a search');
      await pointerClick('nav a[href="#watchlist"]');
      await until(()=>evaluate("!document.querySelector('#watchlist').hidden && document.querySelector('#saved').textContent.includes('Previous local wish')"),
        'the search-only pilot opens device searches saved by the previous APK');
      assert.deepEqual(await evaluate('window.qaPilotCalls'),['/auth/v1/otp','/auth/v1/token'],'the search-only Worker never receives a saved-search request');
      await pointerClick('nav a[href="#suche"]');
      await until(()=>evaluate("!document.querySelector('#suche').hidden"),'return to the pilot search');
      for(const query of [openWish,'Flug nach Osaka']) {
        await evaluate(`document.querySelector('#search-query').value=${JSON.stringify(query)};document.querySelector('#search-query').dispatchEvent(new Event('input',{bubbles:true}))`);
        await evaluate(`(()=>{
          const readings=window.qaOpenTiming={};
          const results=document.querySelector('#web-results');
          const watch=new MutationObserver(()=>{
            if(results.querySelector('[data-cancel-search]')&&readings.feedback===undefined)readings.feedback=performance.now()-readings.start;
            if(!results.querySelector('[data-cancel-search]')&&readings.feedback!==undefined) {
              readings.reply=performance.now()-readings.start;
              watch.disconnect();
            }
          });
          document.querySelector('.primary-search').addEventListener('click',()=>{
            readings.start=performance.now();
            watch.observe(results,{childList:true});
          },{once:true,capture:true});
        })()`);
        await pointerClick('.primary-search');
        const label=comparisonProfile?'Quellen und Abdeckung':language==='de'?'MIXEL-Stichprobe':'MIXEL sample';
        await until(()=>evaluate(`document.querySelector('#web-results').textContent.includes(${JSON.stringify(label)})`),'source coverage is visible');
        if(query===openWish) {
          const name=language==='de'?'Angebotsseite öffnen':'Open offer page';
          const price=comparisonProfile?'Endpreise noch offen':language==='de'?'Endpreis noch offen':'Final price still unknown';
          assert(await evaluate(`[...document.querySelectorAll('#web-results article a')].some(a=>a.href===${JSON.stringify(mixelUrl)}&&a.textContent.trim()===${JSON.stringify(name)})`),'the exact offer URL has a visible action label');
          assert(await evaluate(`document.querySelector('#web-results').textContent.includes(${JSON.stringify(price)})`));
          if(comparisonProfile){
            assert.equal(await evaluate("document.querySelector('#web-results article a').href"),officeUrl);
            assert(await evaluate("document.querySelector('#web-results details[open]').textContent.includes('Kontingent der Websuche erreicht')"));
          }
          const {feedback,reply}=await evaluate('window.qaOpenTiming');
          assert(feedback>=0&&reply>=feedback,'the visible progress state precedes the offer');
          console.log(JSON.stringify({platform,scope:'Chromium fixture',feedbackMs:Math.round(feedback),replyMs:Math.round(reply)}));
          await evaluate("document.documentElement.style.fontSize='200%'");
          await noOverflow();
          await evaluate("document.documentElement.style.fontSize=''");
        } else {
          assert.equal(await evaluate("document.querySelectorAll('#web-results article').length"),0);
          assert.equal(await evaluate("document.querySelector('#web-results button').textContent"),
            language==='de'?'Mit KI weitersuchen':'Continue with AI');
          await pointerClick('#web-results button');
          await until(()=>evaluate("!document.querySelector('#search-outcome').getClientRects().length"
            +" && document.querySelector('#research-brief').open && document.querySelector('#research-text').value.includes('Flug nach Osaka')"),
            'the retained draft reaches the optional AI research brief in one tap');
          continue;
        }
        await pointerClick('#outcome-edit');
        assert.equal(await evaluate("document.querySelector('#search-query').value"),query);
      }
      if(comparisonProfile){
        const pasted='CHF 5.00 laut Chat '+officeUrl+'?utm_source=chat\n'+officeUrl;
        await evaluate(`(()=>{
          document.querySelector('#research-brief').open=false;
          const wish=document.querySelector('#search-query');
          wish.value=${JSON.stringify(openWish)};
          wish.dispatchEvent(new Event('input',{bubbles:true}));
        })()`);
        await pointerClick('#chat-review summary');
        await evaluate(`document.querySelector('#chat-answer').value=${JSON.stringify(pasted)}`);
        await pointerClick('#chat-review form button');
        assert.equal(await evaluate("document.querySelector('[data-chat-query]').value"),openWish);
        assert.equal(await evaluate("document.querySelectorAll('#chat-review ul a').length"),1);
        assert.equal(await evaluate("document.querySelector('#chat-review ul a').href"),officeUrl);
        await pointerClick('[data-chat-check]');
        await until(()=>evaluate("document.querySelector('#web-results article a')?.href==="+JSON.stringify(officeUrl)),
          'AI review continues through the approved product comparison');
        assert.equal(await evaluate('window.qaLastPilotSearch.query'),openWish);
        assert.equal(await evaluate('JSON.stringify(window.qaLastPilotSearch).includes("https://")'),false);
        assert.equal(await evaluate("document.querySelector('#web-results').textContent.includes('5.00')"),false);
        await pointerClick('#outcome-edit');
      }
      const wish='Samsung T7 Shield 4 TB';
      await evaluate("document.querySelector('#search-query').value='';document.querySelector('#search-query').dispatchEvent(new Event('input',{bubbles:true}))");
      await pointerClick('#search-query');
      await type(wish);
      const states=[
        [200,'Keine passenden aktuellen Angebote gefunden','No matching current offers found','Suche anpassen','Refine search'],
        [429,'Die Websuche ist gerade ausgelastet','Web search is busy','Erneut versuchen','Try again'],
        [503,'Die Websuche ist vorübergehend nicht erreichbar','Web search is temporarily unavailable','Erneut versuchen','Try again'],
        [401,'Deine Anmeldung am Angebotsdienst ist abgelaufen','Your sign-in to the offer service has expired','Erneut anmelden','Sign in again'],
      ];
      for(const [status,descriptionDE,descriptionEN,actionDE,actionEN] of states) {
        await evaluate('window.qaPilotSearchStatus='+status);
        await pointerClick('.primary-search');
        const description=JSON.stringify(language==='de'?descriptionDE:descriptionEN);
        const action=JSON.stringify(language==='de'?actionDE:actionEN);
        await until(()=>evaluate(`document.querySelector('#web-results').textContent.includes(${description}) &&
          [...document.querySelectorAll('#web-results button')].some(button=>button.textContent===${action})`),
          'protected pilot result '+status);
        assert.equal(await evaluate("document.querySelector('#search-query').value"),wish);
        if(status!==401)await pointerClick('#outcome-edit');
      }
      await pointerClick('#web-results button');
      await until(()=>evaluate("document.querySelector('#pilot-sign-in').open"),'a rejected session offers sign-in again');
      await send('Page.reload');
      await until(()=>evaluate("typeof window.qaLinkOpen==='function' && !document.querySelector('#pilot-entry').hidden"),'pilot session expires across reload');
      await evaluate(`window.qaLinkOpen({url:${JSON.stringify(resume)}})`);
      await until(()=>evaluate("document.querySelector('#pilot-sign-in').open && !!document.querySelector('#pilot-sign-in [role=status]').textContent"),'old link on a restarted app offers a fresh link');
      assert.deepEqual(await evaluate('window.qaPilotCalls'),[]);
      await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:fixture.identifier});
      console.log('Magic-link UI passed for '+platform+' / '+language+' (synthetic provider and native callback)');
      continue;
    }
    await pointerClick('[data-pilot-close]');
    await pointerClick('#pilot-prepare');
    assert.equal(await evaluate("document.querySelector('.primary-search').textContent.trim()"),language==='de'?'Zur Suche anmelden':'Sign in to search');
    await pointerClick('#search-query');
    await type('Kingston NV3 2 TB');
    assert.equal(await evaluate("document.querySelector('#search-query').value"),'Kingston NV3 2 TB');
    await pointerClick('.primary-search');
    await until(()=>evaluate("document.querySelector('#pilot-sign-in').open && document.activeElement.id==='pilot-email'"),'search opens sign-in on request');
    assert.equal(await evaluate('window.qaPilotCalls.length'),0);
    await pointerClick('[data-pilot-close]');
    assert(await evaluate("!document.querySelector('#pilot-sign-in').open && document.querySelector('#search-query').value==='Kingston NV3 2 TB'"));
    await pointerClick('[data-mic]');
    await pointerClick('[data-native-voice-start]');
    await until(()=>evaluate("typeof window.qaLateSpeech==='function'"),'speech is active before opening account');
    await pointerClick('#pilot-account');
    await until(()=>evaluate("window.qaCancelledForAccount===1"),'opening sign-in cancels microphone access first');
    assert(await evaluate("!document.querySelector('#pilot-sign-in').open"),'account stays closed until native stop is confirmed');
    await evaluate('window.qaStopConfirmed()');
    await until(()=>evaluate("document.querySelector('#pilot-sign-in').open"),'sign-in opens after the microphone is released');
    await evaluate("window.qaLateSpeech({status:'transcript',text:'do not keep this'})");
    assert.equal(await evaluate("document.querySelector('#search-query').value"),'Kingston NV3 2 TB');
    await type('tester@example.com');
    await pointerClick('[data-pilot-email] [type=submit]');
    await until(()=>evaluate("!document.querySelector('[data-pilot-code]').hidden && document.activeElement.id==='pilot-code'"),'code entry reachable');
    assert(await evaluate("document.querySelector('[data-pilot-intro]').hidden"),'code screen avoids repeating the introduction');
    if(process.env.UDI_SCREENSHOT_DIR) {
      await mkdir(process.env.UDI_SCREENSHOT_DIR,{recursive:true});
      const shot=await send('Page.captureScreenshot',{format:'png'});
      await writeFile(join(process.env.UDI_SCREENSHOT_DIR,'pilot-code-'+platform+'.png'),Buffer.from(shot.data,'base64'));
    }
    await type('999999');
    await pointerClick('[data-pilot-code] [type=submit]');
    const rejected=language==='de'?'falsch oder abgelaufen':'incorrect or has expired';
    await until(()=>evaluate(`document.querySelector('#pilot-sign-in [role=status]').textContent.includes(${JSON.stringify(rejected)})`),'incorrect or expired code is actionable');
    await pointerClick('[data-pilot-resend]');
    await until(()=>evaluate("document.activeElement.id==='pilot-code' && !document.querySelector('#pilot-code').value"),'resend clears previous code');
    await type('123456');
    await pointerClick('[data-pilot-code] [type=submit]');
    await until(()=>evaluate("!document.querySelector('#pilot-sign-in').open && document.activeElement.matches('.primary-search')"),'confirmation returns to search');
    assert.equal(await evaluate("document.querySelector('.primary-search').textContent.trim()"),language==='de'?'Suchen':'Search');
    const artworkFits=()=>evaluate(`(()=>{
      const logo=document.querySelector('.brand-mark svg[aria-hidden="true"]');
      const artwork=document.querySelector('.udi-search-art').getBoundingClientRect();
      const mic=document.querySelector('[data-mic]').getBoundingClientRect();
      const label=document.querySelector('label[for="search-query"]').getBoundingClientRect();
      const input=document.querySelector('#search-query').getBoundingClientRect();
      const search=document.querySelector('.primary-search').getBoundingClientRect();
      return Boolean(logo?.querySelector('path') && artwork.width && mic.width && input.height &&
        label.bottom<=input.top && mic.right<=artwork.left && input.bottom<=artwork.top && artwork.bottom<=search.top);
    })()`);
    assert(await artworkFits(),'Astra artwork fits between the input and search action without covering the microphone');
    await evaluate("document.documentElement.style.fontSize='200%'");
    await noOverflow();
    assert(await evaluate(`(()=>{
      const art=document.querySelector('.udi-search-art');
      const input=document.querySelector('#search-query').getBoundingClientRect();
      const mic=document.querySelector('[data-mic]').getBoundingClientRect();
      const search=document.querySelector('.primary-search').getBoundingClientRect();
      return getComputedStyle(art).display==='none' && input.height>0 && mic.height>0 && search.height>0 &&
        input.bottom<=mic.top && mic.bottom<=search.top;
    })()`),'On narrow screens the decoration makes room for the controls at 200% text size');
    await evaluate("document.documentElement.style.fontSize=''");
    if(process.env.UDI_SCREENSHOT_DIR) {
      await evaluate("document.querySelector('main').scrollTop=0");
      const shot=await send('Page.captureScreenshot',{format:'png'});
      await writeFile(join(process.env.UDI_SCREENSHOT_DIR,'astra-search-'+platform+'.png'),Buffer.from(shot.data,'base64'));
    }
    assert(await evaluate("document.querySelector('#search-query').value==='Kingston NV3 2 TB' && !window.qaPilotCalls.includes('/api/v1/search')"));
    await evaluate("(()=>{const fields=document.querySelector('#search-query').form.elements;fields.maxPrice.value='350';fields.condition.value='new';fields.completeCostsOnly.checked=true})()");
    await pointerClick('.primary-search');
    const outside=language==='de'?'fehlt eine prüfbare Quelle':'No source can verify';
    await until(()=>evaluate(`document.querySelector('#web-results').textContent.includes(${JSON.stringify(outside)})`),'supported-source boundary is explained');
    await pointerClick('#web-results button');
    assert.deepEqual(await evaluate("(()=>{const input=document.querySelector('#search-query'),fields=input.form.elements;return [input.value,fields.maxPrice.value,fields.condition.value,fields.completeCostsOnly.checked,window.qaPilotCalls.filter(path=>path==='/api/v1/search').length,document.activeElement===input]})()"),
      ['Kingston NV3 2 TB','350','new',true,1,true], 'editing preserves every criterion and never starts another search');
    await evaluate("(()=>{const field=document.querySelector('#search-query');field.value='UDI fixture timeout';field.dispatchEvent(new Event('input',{bubbles:true}));})()");
    await pointerClick('.primary-search');
    await until(()=>evaluate("typeof window.qaSlowResult==='function'"),'delayed protected search starts');
    await pointerClick('#web-results [data-cancel-search]');
    const cancelled=language==='de'?'Die Suche wurde abgebrochen':'The search was cancelled';
    await until(()=>evaluate("document.querySelector('#web-results').textContent.includes("+JSON.stringify(cancelled)+")"),'manual cancellation is visible');
    await evaluate('window.qaSlowResult()');
    assert(await evaluate("document.querySelector('#search-query').value==='UDI fixture timeout' && !document.querySelector('#web-results article')"),'late response after cancellation never replaces the draft or renders an offer');
    await evaluate("document.querySelector('#search-query').value='Samsung 990 PRO 2 TB';document.querySelector('#search-query').dispatchEvent(new Event('input',{bubbles:true}))");
    await pointerClick('.primary-search');
    const limit=language==='de'?'Suchkontingent ist aufgebraucht':'used your search allowance';
    await until(()=>evaluate(`document.querySelector('#web-results').textContent.includes(${JSON.stringify(limit)})`),'explicit search reaches the protected client');
    await pointerClick('#results .text-button');
    await until(()=>evaluate("document.querySelector('#results .text-button').disabled"),'account wish save confirmed');
    await pointerClick('nav a[href="#watchlist"]');
    await until(()=>evaluate("document.querySelector('#saved').textContent.includes('Samsung 990 PRO 2 TB')"),'account wish visible');
    assert(await evaluate("!document.querySelector('#saved').textContent.includes('Previous local wish')"));
    await pointerClick('#saved .text-button');
    await until(()=>evaluate("!document.querySelector('#saved').textContent.includes('Samsung 990 PRO 2 TB')"),'account wish removal confirmed');
    await pointerClick('nav a[href="#suche"]');
    await until(()=>visible('suche'),'account returns to search');
    await pointerClick('#pilot-account');
    assert(await evaluate("!document.querySelector('#search-query').value && !document.querySelector('#web-results').textContent"));
    await click('nav a[href="#watchlist"]');
    assert(await evaluate("!document.querySelector('#saved').textContent.includes('Previous local wish')"));
    assert(await evaluate("!document.querySelector('#saved').textContent.includes('Samsung 990 PRO 2 TB')"));
    await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:fixture.identifier});
    console.log('Pilot email-code UI passed at 320px for '+platform+' / '+language+' (Chromium simulation)');
  }
  if(!live&&!layoutOnly)for(const [platform,language] of [['android','de'],['ios','en']]) {
    await closeTestServer();
    app=server(appOptions);
    app.listen(0,'127.0.0.1');
    await once(app,'listening');
    origin='http://127.0.0.1:'+app.address().port;
    const fixture=await send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{
      localStorage.setItem('udi.language.v1',${JSON.stringify(language)});
      let speechListener, pending;
      window.qaSpeechCalls=[];
      window.qaSpeechStatus='transcript';
      window.qaSpeechReply=(status,text)=>{
        const call=pending;
        pending=null;
        call.resolve({status,text});
      };
      window.Capacitor={getPlatform:()=>${JSON.stringify(platform)},Plugins:{
        Preferences:{get:async()=>({value:null}),set:async()=>{}},
        NativeSpeech:{
          addListener:async(_event,listener)=>{speechListener=listener;},
          recognize:({id,locale})=>{
            window.qaSpeechCalls.push({locale});
            if(window.qaSpeechStatus!=='transcript')return Promise.resolve({status:window.qaSpeechStatus});
            return new Promise(resolve=>{
              pending={id,resolve};
              speechListener({id,status:'listening'});
            });
          },
          stop:async({id})=>{
            if(pending?.id===id)window.qaSpeechReply('transcript','2 TB SSD');
          },
          cancel:async()=>{}, // Deliberately allow a stale result to exercise the guard.
        },
      }};
    })()`});
    await send('Emulation.setDeviceMetricsOverride',{width:320,height:600,deviceScaleFactor:1,mobile:true});
    await send('Page.navigate',{url:origin+'/#suche'});
    await until(()=>visible('suche'),'native speech boundary startup');
    assert.equal(await evaluate('window.qaSpeechCalls.length'),0);
    await pointerClick('#search-query');
    await type('Samsung');
    await pointerClick('[data-mic]');
    assert.equal(await evaluate('window.qaSpeechCalls.length'),0,'opening the explanation does not start recognition');
    assert(await evaluate("document.querySelector('[data-mic]').getAttribute('aria-expanded') === 'true' && !document.querySelector('[data-mic]').hasAttribute('aria-pressed')"),'microphone opens as a disclosure instead of a switch');
    const voiceControl=await evaluate("document.getElementById(document.querySelector('[data-mic]').getAttribute('aria-controls'))?.hasAttribute('data-native-voice-options')");
    assert.equal(voiceControl,true,'accessibility state refers to the options being disclosed');
    assert(await evaluate("!document.querySelector('[data-native-voice-options]').hidden && !document.querySelector('[data-native-voice-start]').disabled"));
    await pointerClick('[data-native-voice-cancel]');
    assert(await evaluate("document.querySelector('[data-voice]').hidden"),'closing the explanation leaves no extra row under the typed draft');
    assert.equal(await evaluate("document.querySelector('[data-mic]').getAttribute('aria-expanded')"),'false');
    await pointerClick('[data-mic]');
    await evaluate("document.querySelector('#dictation-language').value='en-GB';document.querySelector('#dictation-language').dispatchEvent(new Event('change',{bubbles:true}))");
    await pointerClick('[data-native-voice-start]');
    const listening=language==='de'?'Aufnahme läuft':'Listening';
    await until(()=>evaluate(`document.querySelector('[data-voice-status]').textContent.includes(${JSON.stringify(listening)})`),'visible recording status');
    assert.equal(await evaluate("window.qaSpeechCalls[0].locale"),'en-GB');
    await pointerClick('[data-mic]');
    await until(()=>evaluate("document.querySelector('#search-query').value==='Samsung 2 TB SSD'"),'stopped transcription becomes editable draft');
    assert(await evaluate("!document.querySelector('#web-results').textContent && !document.querySelector('#results').textContent"),'dictation never submits a search');
    assert(await evaluate("document.querySelector('[data-audio-preview]').hidden"),'native UI never exposes an audio recording');

    assert(await evaluate("!document.querySelector('[data-native-voice-resume]')?.hidden && document.querySelector('[data-native-voice-resume]')?.getClientRects().length"),'continue is available after recognition ends');
    await pointerClick('[data-native-voice-resume]');
    await until(()=>evaluate("window.qaSpeechCalls.length===2"),'continue starts without reopening language choices');
    await evaluate("window.qaSpeechReply('partial-transcript','bis CHF 500')");
    await until(()=>evaluate("document.querySelector('#search-query').value==='Samsung 2 TB SSD bis CHF 500'"),'interrupted recognition preserves final segments');
    assert.equal(await evaluate("window.qaSpeechCalls[1].locale"),'en-GB');
    await pointerClick('[data-native-voice-resume]');
    await until(()=>evaluate("window.qaSpeechCalls.length===3"),'third local dictation started');
    await pointerClick('[data-native-voice-cancel]');
    await evaluate("window.qaSpeechReply('transcript','must not appear')");
    assert.equal(await evaluate("document.querySelector('#search-query').value"),'Samsung 2 TB SSD bis CHF 500');
    for(const [status,de,en] of [['denied','Systemeinstellungen','system settings'],['unsupported','nicht verfügbar','unavailable'],['empty','Kein Text erkannt','No text was recognised']]) {
      await evaluate(`window.qaSpeechStatus=${JSON.stringify(status)}`);
      await pointerClick('[data-mic]');
      await pointerClick('[data-native-voice-start]');
      await until(()=>evaluate(`document.querySelector('[data-voice-status]').textContent.includes(${JSON.stringify(language==='de'?de:en)})`),'local dictation '+status);
      assert.equal(await evaluate("document.querySelector('#search-query').value"),'Samsung 2 TB SSD bis CHF 500');
    }
    await pointerClick('#search-query');
    await type(' korrigiert');
    assert(await evaluate("document.querySelector('#search-query').value.includes('korrigiert')"));
    await pointerClick('.primary-search');
    assert(await evaluate("!document.querySelector('#results').hidden && document.querySelector('#results').textContent"));
    await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:fixture.identifier});
    console.log('On-device dictation UI passed for '+platform+' / '+language+' at 320px (simulated speech bridge)');
  }
  }
  assert.equal(pageErrors.length,0,'no unhandled app errors or console errors');
} catch (error) {
  if(pageErrors.length)console.error(JSON.stringify({pageErrors}));
  if (browserError) console.error(browserError.trim());
  throw error;
} finally {
  // Closing the browser through its own protocol lets child processes flush
  // their profile databases. Killing just the launcher left locked WAL files.
  if(socket?.readyState===WebSocket.OPEN) {
    socket.send(JSON.stringify({id:2147483647,method:'Browser.close'}));
    await Promise.race([once(socket,'close'),pause(2500)]);
  }
  socket?.close();
  if (browser?.pid && browser.exitCode === null) {
    const closed = once(browser, 'exit');
    if(process.platform==='win32')spawnSync('taskkill',['/PID',String(browser.pid),'/T','/F'],{windowsHide:true,stdio:'ignore',timeout:5000});
    else browser.kill();
    await Promise.race([closed, pause(2500)]);
  }
  await closeTestServer();
  assert(resolve(profile).startsWith(resolve(tmpdir())+sep)&&basename(profile).startsWith('udi-browser-'),'cleanup stays inside this test profile');
  await rm(profile, { recursive: true, force: true, maxRetries: 4, retryDelay: 200 });
}
