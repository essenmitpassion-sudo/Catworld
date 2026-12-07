import { criteriaFor, refinementFields } from './criteria.mjs';
import {searchContext,legacySearchMarket} from './markets.mjs';
import {pilotSourceDomains,sourceFor} from './sources.mjs';
import {comparisonSource} from './product-comparison.mjs';
import {catalog} from './catalog.mjs';
import {operaLink,scheduleMode} from './opera-schedule.mjs';
import {formatMoney,m,t,setText,uiError} from './i18n.mjs';

function queryText(value) {
  if(typeof value!=='string'||!value.trim()||value.trim().length>300||/https?:\/\/|www\.|[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/i.test(value))throw new Error('Gib einen Kaufwunsch mit höchstens 300 Zeichen ohne Webadresse ein.');
  return value.trim();
}

export function sharedSearchUrl(input,base) {
  const query=queryText(input.query), {maxTotal,condition,completeCostsOnly,...refinements}=criteriaFor({...input,query});
  const url=new URL('./',base);
  const localOnly=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if(url.username||url.password||!(url.protocol==='https:'||(url.protocol==='http:'&&localOnly)))throw new Error('Für einen allgemeinen Freigabelink ist eine sichere UDI-Adresse nötig.');
  const payload={v:2,...searchContext(input),q:query,maxPrice:maxTotal===null?'':(maxTotal/100).toFixed(2),condition,completeCostsOnly,...refinements};
  url.search='';url.hash='suche?'+new URLSearchParams({auftrag:JSON.stringify(payload)});
  return {url:url.href,localOnly};
}

export function readSharedSearch(hash) {
  if(!hash.startsWith('#suche?'))return null;
  if(hash.length>8192)throw new Error('Der geteilte Suchauftrag ist zu lang.');
  const params=new URLSearchParams(hash.slice(7));
  if([...params].length!==1||!params.has('auftrag'))throw new Error('Der geteilte Suchauftrag ist nicht eindeutig.');
  let value;try{value=JSON.parse(params.get('auftrag'));}catch{throw new Error('Der geteilte Suchauftrag ist nicht lesbar.');}
  const keys=['v','q','maxPrice','condition','completeCostsOnly',...(value?.v===2?['marketId','deliveryCountry','currency',...refinementFields]:[])];
  if(!value||Array.isArray(value)||![1,2].includes(value.v)||Object.keys(value).some(key=>!keys.includes(key))
    || (value.v===2&&(!Object.hasOwn(value,'marketId')||!Object.hasOwn(value,'deliveryCountry')||!Object.hasOwn(value,'currency')))
    ||typeof value.maxPrice!=='string'||typeof value.completeCostsOnly!=='boolean'||!['any','new','used'].includes(value.condition))throw new Error('Dieser geteilte Suchauftrag wird nicht unterstützt.');
  const fields=Object.fromEntries(refinementFields.filter(field=>Object.hasOwn(value,field)).map(field=>[field,value[field]]));
  const input={...searchContext(value.v===1?legacySearchMarket:value),query:queryText(value.q),maxPrice:value.maxPrice,condition:value.condition,completeCostsOnly:value.completeCostsOnly};
  const {maxTotal,condition,completeCostsOnly,...refinements}=criteriaFor({...input,...fields});
  return {...input,...refinements};
}

export function buildResearchBrief(input) {
  const query=queryText(input.query);
  const {maxTotal,condition,deliveryLocation,mustHave,preferences,allowAlternatives,completeCostsOnly}=criteriaFor({...input,query});
  const request=[
    t('Kaufwunsch – {query}',{query}),
    t('Liefermarkt – Schweiz · CHF'),
    deliveryLocation && t('Lieferort – {location}',{location:deliveryLocation}),
    maxTotal!==null && t('Gesamtbudget – {budget}',{budget:formatMoney(maxTotal)}),
    condition!=='any' && t('Zustand – {condition}',{condition:t(condition==='new'?'Nur neu':'Gebraucht oder generalüberholt')}),
    mustHave && t('Muss-Kriterien – {criteria}',{criteria:mustHave}),
    preferences && t('Wünsche – {preferences}',{preferences}),
    t(allowAlternatives?'Alternativen separat nennen.':'Keine Ersatzprodukte vorschlagen.')
  ].filter(Boolean).join('\n');
  const checks=[
    t('Finde aktuell kaufbare Angebote. Gib je Angebot Händler-Direktlink, genaue Variante, Herstellerartikelnummer soweit relevant, Bestand, Prüfzeitpunkt und CHF-Gesamtpreis mit Versand, Steuern und Pflichtgebühren an. Prüfe bei digitalen Angeboten Edition, Auslieferung und Einlösung in der Schweiz. Rechne Gutscheine nur bei belegter Anwendbarkeit ein. Kennzeichne offene Angaben ausdrücklich.'),
    completeCostsOnly && t('Nur Angebote mit im Checkout oder beim Händler bestätigten Gesamtkosten in die Empfehlung aufnehmen.')
  ].filter(Boolean).join('\n');
  return request+'\n\n'+checks;
}

export function setupResearchBrief(panel,getDraft) {
  const field=panel.querySelector('textarea');
  const copy=panel.querySelector('button');
  const status=panel.querySelector('[role="status"]');
  function clear() {
    field.value='';
    copy.disabled=true;
    setText(status,'');
  }

  panel.addEventListener('toggle',()=>{
    clear();
    if(!panel.open)return;
    try {
      field.value=buildResearchBrief(getDraft());
      copy.disabled=false;
    } catch (error) {
      setText(status,uiError(error));
    }
  });
  copy.addEventListener('click',async()=>{
    const value=field.value;
    if(!value)return;
    try {
      await navigator.clipboard.writeText(value);
      if(field.value===value)setText(status,m('Auftrag kopiert. Du kannst ihn in deinen Chat einfügen.'));
    } catch {
      if(field.value!==value)return;
      field.focus();
      field.select();
      setText(status,m('Kopiere den markierten Auftrag von Hand.'));
    }
  });
  return {
    update(query) {
      panel.hidden=!query;
      panel.open=false;
      clear();
    }
  };
}

const reviewMerchants = [
  {seller:'GamersGate',host:'www.gamersgate.com',path:/^\/en-ch\/product\/[a-z0-9-]+\/?$/},
  {seller:'Loaded',host:'www.loaded.com',path:/^\/[a-z0-9-]+-pc-steam\/?$/,currency:'chf'},
  {seller:'BRACK',host:'www.brack.ch',path:/^\/[a-z0-9][a-z0-9-]*-\d{5,10}\/?$/},
  {seller:'MediaMarkt',host:'www.mediamarkt.ch',path:/^\/de\/product\/_[a-z0-9-]+-\d+\.html$/},
  {seller:'Gamesplanet',host:'de.gamesplanet.com',path:/^\/game\/[a-z0-9-]+-steam-key--\d+-\d+\/?$/}
];
const manualRetailerIds=['digitec.ch','interdiscount.ch'];

function cleanOperaLink(url) {
  if(!['https://www.opernhaus.ch','https://tickets.opernhaus.ch'].includes(url.origin))return null;
  const candidate=new URL(url);
  for(const key of [...candidate.searchParams.keys()])if(/^utm_[a-z]+$/.test(key))candidate.searchParams.delete(key);
  candidate.searchParams.sort();
  candidate.hash='';
  const eventId=candidate.searchParams.get('eventId');
  if(candidate.origin==='https://tickets.opernhaus.ch'&&candidate.pathname==='/webshop/webticket/selectseat'
    &&candidate.searchParams.size===1&&eventId!==null&&/^\d{1,9}$/.test(eventId)) {
    // The public shop entry opens a session before the seat plan is shown.
    return operaLink(new URL('/webshop/webticket/shop?event='+eventId+'&language=de',candidate.origin).href,true);
  }
  return operaLink(candidate.href)??operaLink(candidate.href,true);
}

export function chatMerchantLinks(text) {
  if(typeof text!=='string'||text.length>16000)return [];
  const found=new Map();
  for(const [raw] of text.matchAll(/https:\/\/[^\s<>"'()[\]\\\x60]+/gi)) {
    let url;
    try { url=new URL(raw.replace(/[.,;!?]+$/u,'')); } catch { continue; }
    if(url.username||url.password||url.port)continue;
    const event=cleanOperaLink(url);
    if(event) {
      found.set(event,{seller:'Opernhaus Zürich',url:event});
      if(found.size===6)break;
      continue;
    }
    const direct=new URL(url);
    direct.search='';
    direct.hash='';
    const comparison=comparisonSource(direct);
    if(comparison&&['officemarkt.ch','galaxus.ch'].includes(comparison.id)) {
      found.set(direct.href,{seller:comparison.name,url:direct.href});
      if(found.size===6)break;
      continue;
    }
    const manual=reviewMerchants.find(entry=>(
      url.hostname===entry.host || (entry.host.startsWith('www.') && url.hostname===entry.host.slice(4))
    )&&entry.path.test(url.pathname));
    const source=sourceFor(url);
    if(!manual&&!manualRetailerIds.includes(source?.id)&&!pilotSourceDomains.includes(source?.id))continue;
    url.hostname=manual?.host??source.hostname;
    url.hash='';
    url.search=manual?.currency?new URLSearchParams({__currency:manual.currency}).toString():'';
    if(manual)url.pathname=url.pathname.replace(/\/$/,'')+(manual.seller==='GamersGate'?'/':'');
    found.set(url.href,{seller:manual?.seller??source.name,url:url.href});
    if(found.size===6)break;
  }
  return [...found.values()];
}

const catalogByMerchantUrl = new Map(catalog.flatMap(product => product.sources
  .filter(source => pilotSourceDomains.includes(source.sourceId)).map(source => [source.url, product])));

export function chatCatalogProducts(links) {
  return [...new Set(links.map(({url}) => catalogByMerchantUrl.get(url)).filter(Boolean))];
}

function isConversationLink(text) {
  return /^https:\/\/(?:chatgpt\.com\/share\/|claude\.ai\/share\/|gemini\.google\.com\/share\/|g\.co\/gemini\/share\/)[\w-]+\/?(?:\?[^\s]*)?$/i.test(text.trim());
}

export function hasChatPriceConflict(answer,links) {
  const recognized=new Set(links.map(link=>link.url));
  const reported=new Map();
  for(const line of answer.split(/\r?\n/)) {
    const amounts=[...line.matchAll(/\bCHF\s*(\d+(?:[.,]\d{1,2})?)(?![\d.,])/gi)];
    if(amounts.length!==1)continue;
    for(const {url} of chatMerchantLinks(line)) {
      if(!recognized.has(url))continue;
      const value=Number(amounts[0][1].replace(',','.'));
      if(reported.has(url)&&reported.get(url)!==value)return true;
      reported.set(url,value);
    }
  }
  return false;
}

export function setupChatReview(panel, link, checkProduct, readDraft, describeCriteria, compareProducts=false) {
  const form=panel.querySelector('form'), input=form.querySelector('textarea');
  const status=panel.querySelector('[role="status"]'), list=panel.querySelector('ul');
  const preview=panel.querySelector('[data-chat-preview]');
  const query=preview.querySelector('[data-chat-query]');
  const budget=preview.querySelector('[data-chat-budget]');
  const location=preview.querySelector('[data-chat-location]');
  const model=preview.querySelector('select');
  const action=preview.querySelector('[data-chat-check]');
  function clearResults() {
    setText(status,'');
    list.replaceChildren();
    preview.hidden=true;
    action.removeAttribute('data-chat-check');
  }
  model.addEventListener('change',()=>{query.value=model.value;});
  action.addEventListener('click',()=>{
    if(preview.hidden||!checkProduct)return;
    try {checkProduct(queryText(query.value),{maxPrice:budget.value,deliveryLocation:location.value});}
    catch(error){setText(status,uiError(error));query.focus();}
  });
  clearResults();
  input.addEventListener('input',clearResults);
  panel.addEventListener('toggle',()=>{
    if(panel.open)return;
    input.value='';
    form.hidden=false;
    clearResults();
  });
  function showLinks(text) {
    clearResults();
    const links=chatMerchantLinks(text);
    const rows=links.map(({seller,url})=>{
      const row=document.createElement('li');
      row.append(link(seller,url,'',true));
      const shippingInfo=sourceFor(new URL(url))?.shippingInfo;
      if(shippingInfo)row.append(' · ',link(m('Versandbedingungen'),shippingInfo,'',true));
      return row;
    });
    list.replaceChildren(...rows);
    setText(status,links.length
      ?m('Händlerlinks aus dem Chat. Preis, Bestand und Gutschein sind ungeprüft.')
      :isConversationLink(text)?m('Öffne die Unterhaltung und kopiere den relevanten Antworttext. Füge ihn hier ein.')
      :m('Keine unterstützten Händlerlinks. Füge die Antwort mit direkten Produktlinks ein.'));
    if(links.length&&hasChatPriceConflict(text,links)) {
      const warning=document.createElement('li');
      setText(warning,m('Der Chat nennt unterschiedliche CHF-Beträge zur selben Quelle. Prüfe den Preis beim Anbieter.'));
      list.append(warning);
    }
    const products=chatCatalogProducts(links);
    const draft=readDraft();
    const event=links.some(({seller})=>seller==='Opernhaus Zürich');
    const canCompare=compareProducts&&links.some(({url})=>comparisonSource(new URL(url)));
    if(checkProduct&&(products.length||event||canCompare)) {
      model.replaceChildren(...products.map(product=>new Option(product.name+' · '+product.mpn,product.mpn)));
      model.parentElement.hidden=products.length<2;
      query.value=products[0]?.mpn??(event?(scheduleMode(draft.query)?draft.query:'Ticket Konzert Zürich Oper'):draft.query);
      budget.value=draft.maxPrice??'';
      location.value=draft.deliveryLocation??'';
      setText(preview.querySelector('[data-chat-criteria]'),describeCriteria(draft));
      if(products.length>1) {
        const warning=document.createElement('li');
        setText(warning,m('Die Antwort enthält unterschiedliche Modelle. Wähle die gewünschte Variante.'));
        list.append(warning);
      }
      action.dataset.chatCheck='';
      preview.hidden=false;
    }
    return links.length;
  }
  form.addEventListener('submit',event=>{
    event.preventDefault();
    showLinks(input.value);
    input.blur();
  });
  return text=>{
    input.value='';
    panel.open=true;
    form.hidden=showLinks(text)>0;
    const summary=panel.querySelector('summary');
    summary.focus({preventScroll:true});
    summary.scrollIntoView({block:'nearest'});
  };
}

export function setupSharing(root,getDraft) {
  const panel=root.querySelector('#share-preview'), field=root.querySelector('[data-share-url]');
  const status=root.querySelector('[data-share-status]'), native=root.querySelector('[data-share-native]');
  const copy=root.querySelector('[data-share-copy]');
  let prepared;
  root.querySelector('[data-share-prepare]').addEventListener('click',()=>{
    try {
      prepared=sharedSearchUrl(getDraft(),location.href);field.value=prepared.url;panel.hidden=false;
      setText(copy,m(prepared.localOnly?m('Lokalen Testlink kopieren'):m('Link kopieren')));
      native.hidden=prepared.localOnly||typeof navigator.share!=='function';
      setText(status,m(prepared.localOnly?m('Nur ein lokaler Testlink: Er funktioniert auf diesem Computer, nicht als Einladung auf andere Geräte. Eine freigegebene HTTPS-Testadresse fehlt noch.')
        :m('Prüfe den Link und deinen Suchtext vor dem Teilen. Er enthält Wunsch und Kriterien, keine Preise, Aufnahme oder Zugangsdaten. Beim Empfänger startet keine Suche automatisch.')));
    }catch(error){prepared=null;panel.hidden=false;field.value='';native.hidden=true;setText(status,uiError(error));}
  });
  copy.addEventListener('click',async()=>{
    if(!prepared)return;
    try {await navigator.clipboard.writeText(prepared.url);setText(status,m(prepared.localOnly?m('Lokaler Testlink kopiert. Nur auf diesem Computer nutzbar.'):m('Link kopiert. Teile ihn nur mit Personen, die deinen Suchtext sehen dürfen.')));}
    catch {field.focus();field.select();setText(status,m('Automatisches Kopieren ist hier nicht möglich. Kopiere den markierten Link von Hand.'));}
  });
  native.addEventListener('click',async()=>{
    if(!prepared||prepared.localOnly)return;
    try{await navigator.share({title:t('UDI · Geteilte Suche'),url:prepared.url});setText(status,m('Teilen abgeschlossen. Das bestätigt keine Installation oder Nutzung.'));}
    catch(error){setText(status,m(error.name==='AbortError'?m('Teilen abgebrochen. Dein Suchwunsch bleibt erhalten.'):m('Teilen war nicht möglich. Du kannst den Link kopieren.')));}
  });
  return {invalidate(){prepared=null;panel.hidden=true;field.value='';native.hidden=true;}};
}
