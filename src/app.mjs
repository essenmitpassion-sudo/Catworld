import { catalog, search, compare, costFields, directLink, isAmount, maxObservationAge } from './deals.mjs';
import { criteriaFor, knownRamModuleCount, unverifiedCriteriaFor } from './criteria.mjs';
import {catalogueCategories} from './catalog.mjs';
import {digitalKeyMerchantPages,digitalKeyRequest,matchesDigitalKey} from './digital-key.mjs';
import { readSearches, storeSearch, removeSearch, searchStorageKey } from './saved-searches.mjs';
import {createSearchPersistence,nativeSearchPreferences} from './search-persistence.mjs';
import {bindDailyUpdate} from './daily-update.mjs';
import {configureNativeUI} from './native-ui.mjs';
import {configuredPilotSession,bindPilotSignIn,localTestEnabled} from './pilot-sign-in.mjs';
import {operaCalendar,scheduleMode} from './opera-schedule.mjs';
import { applyChecks } from './observations.mjs';
import { icon, mountIcons } from './ui.mjs';
import { intentFor, addCapacity } from './intent.mjs';
import { setupVoice } from './voice.mjs';
import { costs, priceStatus } from './costs.mjs';
import { setupInstall } from './install.mjs';
import { setupSharing, readSharedSearch, setupResearchBrief, setupChatReview } from './share.mjs';
import {runtimePlatform,discoverOffers,loadObservations} from './runtime.mjs';
import {activeMarket,searchContext} from './markets.mjs';
import {pilotSourceDomains,sourceFor} from './sources.mjs';
import {comparisonMerchantName,sameComparedModel} from './product-comparison.mjs';
import { m,t,setText,uiError,initializeLanguage,setLanguage,getLanguage,formatMoney,formatDate } from './i18n.mjs';

const get = id => document.getElementById(id);
const storageKey = 'udi.watchlist.v1';
const money = formatMoney;
const conditionText = (value,fallback) => ['Neu','Gebraucht','Generalüberholt','Beschädigt'].includes(value) ? m(value) : value || fallback;
const priceLabels = {
  confirmed: m('Verbindlich bestätigt'),
  checked: m('Preis geprüft'),
  incomplete: m('Unvollständig / Schätzung'),
  unverifiable: m('Nicht verifizierbar'),
};
const routes = ['radar', 'suche', 'vergleich', 'passport', 'watchlist', 'hilfe'];
const searchSteps = ['ergebnis','angebot','verfeinern','anmelden'];
const refineFields = ['maxPrice','condition','deliveryLocation','mustHave','preferences','allowAlternatives','completeCostsOnly'];
const offerDetails = new Map();
const routeHash = () => location.hash.slice(1).split('?')[0];
let pendingFocus;
let refinementSnapshot;
let retainedOutcome=false;
let activeProduct = null;
let activeSeller = null;
let observations = [];
let sourceState = 'loading';
let watched = new Set();
let storageError = false;
let activeSearch;
let outcomeDraft;
let resultsExpiry;
let observationExpiry;
let savedLoad;
let activeCriteria = {};
let skippedQuestion = null;
let suggestionReceipt = null;
let voice;
let sharer;
let researchBrief;
mountIcons();
initializeLanguage();
const platform=runtimePlatform();
const localTestMode=localTestEnabled(document,platform);
const compactLayout=localTestMode || platform!=='web';
const usbCatalogMode=['android','ios'].includes(platform) && Boolean(document.querySelector('meta[name="udi-native-usb-catalog"][content="live"]'));
const usbCatalog=usbCatalogMode?(await import('./native-usb-catalog.mjs')).usbCatalogClient(globalThis.Capacitor):null;
const fixtureMode=localTestMode || (['android','ios'].includes(platform) && Boolean(document.querySelector('meta[name="udi-native-fixture"]')));
if (fixtureMode) {
  const notice = element('p', m(localTestMode?'Lokale Testansicht im Browser · Nur simulierte Konten und Preise':'Testumgebung · Nur simulierte Konten und Preise'), 'surface shared-notice');
  notice.id = 'native-fixture-notice';
  const account = element('span');
  account.id = 'native-fixture-account';
  notice.append(account);
  get('main').querySelector('.shell').prepend(notice);
}
const pilotSession=await configuredPilotSession(document,platform);
const testAccess=fixtureMode && Boolean(pilotSession?.fixtureCredentials);
if(usbCatalogMode || (pilotSession && !fixtureMode)) {
  get('suche').querySelector('.suggestions').hidden=true;
  const example=get('hilfe').querySelector('[data-example]');
  example.hidden=true;
  setText(example.previousElementSibling,m('Suche mit deinen eigenen Worten. Prüfe Preis, Quelle und offene Kosten am Angebot.'));
}
let fixtureAccountRead=0;
async function refreshFixtureAccount(signedIn) {
  const label = get('native-fixture-account');
  if (!label || !pilotSession?.getFixtureAccount) return;
  const read = ++fixtureAccountRead;
  if (!signedIn) { setText(label, ''); return; }
  try {
    const account = await pilotSession.getFixtureAccount();
    if (read !== fixtureAccountRead || !account) return;
    setText(label, m(' · Testabo {plan} · {used} von {limit} Suchen',
      {plan:account.plan==='plus'?'Plus':'Free',used:account.used,limit:account.limit}));
  } catch {
    if (read === fixtureAccountRead) setText(label, m(' · Testkontingent nicht verfügbar'));
  }
}
const pilotConfigured=localTestMode || (['android','ios'].includes(platform)&&Boolean(document.querySelector('meta[name="udi-native-pilot"]')));
const pilotDeviceSearches=pilotConfigured && Boolean(document.querySelector('meta[name="udi-native-pilot"][data-device-searches]'));
const accountSearches=Boolean(pilotSession) && !pilotDeviceSearches;
const pilotSystemMessage='Aktualisiere dein Betriebssystem, um dich im Pilot anzumelden. Du kannst deinen Wunsch weiterhin eingeben.';
document.documentElement.toggleAttribute('data-native-ui',compactLayout);
let searchPersistence;
if(!pilotConfigured||pilotDeviceSearches) {
  try {
    const preferences=['android','ios'].includes(platform)?nativeSearchPreferences(globalThis.Capacitor):undefined;
    let timer;
    try {searchPersistence=await Promise.race([createSearchPersistence({storage:localStorage,preferences}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Gespeicherte Suchen konnten nicht gelesen werden.')),5000);})]);}
    finally {clearTimeout(timer);}
  } catch(error) {
    searchPersistence={storage:{getItem(){throw error;}},update:async()=>{throw error;}};
  }
}
if(compactLayout) {
  configureNativeUI(document);
  if(fixtureMode||usbCatalogMode) {
    get('suche').querySelector('.search-intro p').hidden=true;
    document.querySelector('label[for="search-query"]').classList.add('sr-only');
  }
  if(pilotConfigured&&!pilotSession)setText(get('native-runtime-status'),m(pilotSystemMessage));
  if(usbCatalogMode) {
    get('suche').classList.add('search-art-ready');
    setText(get('native-runtime-status'),m('Schweizer Produktkatalog · per USB'));
  }
}
let composerPrepared=false;
let draftScope=pilotConfigured?null:'device-'+(usbCatalogMode?'usb':platform);
let lastAccountDraftScope=null;
function showPilotEntry(signedIn) {
  const search=get('suche');
  const show=!signedIn && !composerPrepared;
  get('pilot-entry').hidden=!show;
  search.querySelector('.search-desk').hidden=show;
  search.classList.toggle('search-art-ready',Boolean(signedIn));
  get('pilot-account').hidden=show;
  search.setAttribute('aria-labelledby',show?'pilot-entry-title':'search-title');
}
const pilotSignIn=pilotSession && bindPilotSignIn({
  dialog:get('pilot-sign-in'),
  openButton:get('pilot-account'),
  searchButton:get('suche').querySelector('.primary-search'),
  session:pilotSession,
  testAccess,
  onOpen(){navigate('anmelden',{udiParent:routeHash()},false);},
  onClose(anchor){if(routeHash()==='anmelden')backFrom('suche',anchor);},
  async beforeOpen() {
    let timer;
    try {
      const deadline=new Promise(resolve=>{timer=setTimeout(()=>resolve(false),4000);});
      if(await Promise.race([voice?.stop(),deadline])!==false)return true;
      const form=get('search-query').form;
      form.querySelector('[data-voice]').hidden=false;
      setText(form.querySelector('[data-voice-status]'),m('Beende dein Diktat, bevor du dich anmeldest.'));
      return false;
    } finally {clearTimeout(timer);}
  },
  onSessionChange(signedIn) {
    if(signedIn) {
      composerPrepared=true;
      const scope=pilotSession.draftScope();
      draftScope=scope;
      if(scope!==lastAccountDraftScope) {
        if(lastAccountDraftScope) {
          activeSearch?.abort();
          activeSearch=null;
          clearTimeout(resultsExpiry);
          outcomeDraft=undefined;
          retainedOutcome=false;
          offerDetails.clear();
          get('web-results').replaceChildren();
          get('results').replaceChildren();
        }
        if(lastAccountDraftScope || !get('search-query').value)restoreDraft(scope);
        lastAccountDraftScope=scope;
        refreshIntent();
      }
      saveDraft();
    } else draftScope=null;
    showPilotEntry(signedIn);
    void refreshFixtureAccount(signedIn);
    const status=get('native-runtime-status');
    const field=get('search-query');
    status.hidden=signedIn;
    setText(status,m('Melde dich an, wenn du deinen Wunsch prüfen möchtest.'));
    if(signedIn)field.removeAttribute('aria-describedby');
    else field.setAttribute('aria-describedby',status.id);
  },
  onSignOut() {
    draftScope=null;
    lastAccountDraftScope=null;
    refinementSnapshot=null;
    void voice?.stop();
    activeSearch?.abort();
    clearTimeout(resultsExpiry);
    activeProduct=null;
    activeSeller=null;
    activeCriteria={};
    get('search-query').form.reset();
    get('shared-notice').hidden=true;
    get('results').replaceChildren();
    outcomeDraft=undefined;
    retainedOutcome=false;
    get('search-outcome').hidden=true;
    get('web-results').replaceChildren();
    get('comparison').replaceChildren();
    get('detail').replaceChildren();
    savedLoad?.abort();
    get('saved').replaceChildren();
    get('suche').classList.remove('has-search');
    get('search-home').hidden=false;
    refreshIntent();
    composerPrepared=false;
    showPilotEntry(false);
    navigate('suche');
    get('pilot-enter').focus();
  },
});
if(pilotSignIn) {
  const entry=get('pilot-enter');
  if(testAccess) {
    setText(get('pilot-entry-title'),m('UDI ausprobieren'));
    setText(entry,m('Test starten'));
    get('pilot-manual').hidden=false;
    get('pilot-prepare').hidden=true;
    get('pilot-manual').addEventListener('click',event=>void pilotSignIn.open(event.currentTarget,{manual:true}));
  }
  entry.addEventListener('click',()=>void pilotSignIn.open(entry));
  get('pilot-prepare').addEventListener('click',()=>{
    composerPrepared=true;
    showPilotEntry(false);
    get('search-query').focus();
  });
}
bindDailyUpdate(get('daily-update'));
if (!localTestMode) setupInstall();

function formValues() {
  const form=get('search-query').form;
  return Object.fromEntries(['query',...refineFields].map(name=>{
    const field=form.elements[name];
    return [name,field.type==='checkbox'?field.checked:field.value];
  }));
}

function fillForm(values) {
  const form=get('search-query').form;
  for(const [name,value] of Object.entries(values)) {
    const field=form.elements[name];
    if(field.type==='checkbox')field.checked=value===true;
    else field.value=value??'';
  }
}

function draftInput(query = get('search-query').value.trim()) {
  const values=formValues();
  const input={...searchContext(),query,maxPrice:values.maxPrice.trim(),condition:values.condition||undefined,
    completeCostsOnly:values.completeCostsOnly};
  for(const name of ['deliveryLocation','mustHave','preferences']) {
    const value=values[name].trim();
    if(value)input[name]=value;
  }
  if(values.allowAlternatives)input.allowAlternatives=true;
  return input;
}

function matchesOutcome(input) {
  if(!outcomeDraft)return false;
  const fields=new Set([...Object.keys(input),...Object.keys(outcomeDraft)]);
  return [...fields].every(key=>(key==='scope'&&!Object.hasOwn(input,key))||input[key]===outcomeDraft[key]);
}

function draftKey(scope) {
  return scope?'udi.search.draft.v1.'+scope:null;
}

function saveDraft() {
  const values=formValues();
  const present=Object.values(values).some(value=>typeof value==='string'?value.trim():value);
  get('delete-draft').hidden=!present;
  const key=draftKey(draftScope);
  if(!key)return;
  try {
    if(present)localStorage.setItem(key,JSON.stringify(values));
    else localStorage.removeItem(key);
  } catch { /* The editable form remains available if device storage is unavailable. */ }
}

function restoreDraft(scope) {
  const form=get('search-query').form;
  form.reset();
  if(!scope)return;
  try {
    const saved=JSON.parse(localStorage.getItem(draftKey(scope))??'null');
    if(!saved||typeof saved!=='object')return;
    const values={};
    for(const name of ['query',...refineFields]) {
      const field=form.elements[name];
      const value=saved[name];
      if(field.type==='checkbox')values[name]=value===true;
      else if(typeof value==='string')values[name]=field.maxLength>0?value.slice(0,field.maxLength):value;
    }
    fillForm(values);
  } catch { /* A bad draft must not prevent the app from opening. */ }
}

function refreshIntent({invalidate=true}={}) {
  if(!refinementSnapshot)saveDraft();
  if(invalidate)sharer?.invalidate();
  const input = draftInput();
  researchBrief?.update(input.query);
  if(outcomeDraft && !matchesOutcome(input)) {
    outcomeDraft=undefined;
    activeSearch?.abort();
    activeSearch=null;
    clearTimeout(resultsExpiry);
    get('results').replaceChildren();
    get('web-results').replaceChildren(element('p',m('Suchwunsch geändert. Starte die Suche erneut.'),'surface muted'));
  }
  const target = get('intent-summary');
  const panel = get('intent-compass');
  panel.hidden = true;
  target.replaceChildren();
  get('suche').querySelector('.share-search').hidden = !input.query || compactLayout;
  const questionBox = get('intent-question');
  questionBox.replaceChildren();
  questionBox.hidden = true;
  if (!input.query) {
    return;
  }
  let intent;
  try { intent = intentFor(input); }
  catch (error) { panel.hidden=false;target.replaceChildren(element('p', uiError(error), 'muted')); return; }
  if(suggestionReceipt?.query===input.query)target.append(element('p',suggestionReceipt.note,'intent-origin'));
  const tags = element('div', null, 'intent-tags');
  const criteriaLabel = describeCriteria(intent.criteria);
  if (criteriaLabel) tags.append(element('span', criteriaLabel, 'intent-tag'));
  for(const [field,label] of [['deliveryLocation','Lieferort: {value}'],['mustHave','Muss: {value}'],['preferences','Wunsch: {value}']]) {
    if(intent.criteria[field])tags.append(element('span',m(label,{value:intent.criteria[field]}),'intent-tag'));
  }
  if(intent.criteria.allowAlternatives)tags.append(element('span',m('Alternativen einbeziehen'),'intent-tag'));
  if (skippedQuestion === input.query) tags.append(element('span', m('Kapazität offen · von dir bestätigt'), 'intent-tag'));
  if(tags.childNodes.length)target.append(tags);
  if (intent.question && skippedQuestion !== input.query) {
    questionBox.hidden = false;
    const title = element('h3', m(intent.question.title));
    const choices = element('div', null, 'intent-choices');
    for (const capacity of intent.question.options) {
      const button = element('button', capacity);
      button.type = 'button';
      button.addEventListener('click', () => {
        const next = addCapacity(input.query, capacity);
        if (!next) { setText(get('notice'),m('Die Ergänzung passt nicht mehr in das Textfeld. Kürze deinen Wunsch.')); return; }
        get('search-query').value = next;
        suggestionReceipt = { query: next, note: m('{capacity} · von UDI vorgeschlagen, von dir gewählt. Im Text bearbeitbar.',{capacity}) };
        refreshIntent();
        get('search-query').focus();
      });
      choices.append(button);
    }
    const skip = element('button', m('Noch offen'));
    skip.type = 'button';
    skip.addEventListener('click', () => { skippedQuestion = input.query; refreshIntent(); get('search-query').focus(); });
    choices.append(skip);
    questionBox.append(title, element('p', m(intent.question.reason)), choices);
  }
  panel.hidden=!target.childNodes.length&&questionBox.hidden;
}

function restoreSearch(request) {
  fillForm(Object.fromEntries(refineFields.map(name=>[name,request[name]])));
  submit(request.query,request.scope??undefined);
}

function renderRecent() {
  const target = get('recent-searches');
  target.replaceChildren();
  if(compactLayout){target.hidden=true;return;}
  try {
    const saved = readSearches(searchPersistence.storage).slice(0, 3);
    target.hidden = !saved.length;
    if (saved.length) target.append(element('h2', m('Hier kannst du anknüpfen')));
    for (const request of saved) {
      const button = element('button', m('{query} · Erneut prüfen',{query:request.query}));
      button.type = 'button';
      button.addEventListener('click', () => restoreSearch(request));
      target.append(button);
    }
  } catch { target.hidden = true; }
}

async function updateSearches(operation) {
  const run = () => searchPersistence.update(operation);
  if (navigator.locks) return navigator.locks.request(searchStorageKey, run);
  return run();
}

function saveSearchButton(input) {
  const button = element('button', m('Suche speichern'), 'text-button');
  let errorNote;
  button.type = 'button';
  button.addEventListener('click', async () => {
    errorNote?.remove();
    button.disabled = true;
    try {
      if(accountSearches)await pilotSession.saveSearch(input);
      else await updateSearches(storage => storeSearch(storage, input));
      if(!button.isConnected)return;
      setText(button,m('Suche gespeichert'));
      renderRecent();
      setText(get('notice'),m('Suchwunsch und Kaufkriterien wurden in deiner Watchlist gespeichert.'));
    } catch (error) {
      if(!button.isConnected)return;
      pilotSignIn?.updateButton();
      button.disabled = false;
      setText(get('notice'),m('Die Suche konnte auf diesem Gerät nicht gespeichert werden.'));
      errorNote=element('p',uiError(error),'muted');
      errorNote.setAttribute('role','alert');
      button.insertAdjacentElement('afterend',errorNote);
    }
  });
  return button;
}

function describeCriteria(criteria) {
  if(criteria.maxTotal==null&&!['new','used'].includes(criteria.condition)&&!criteria.completeCostsOnly)return '';
  return m('{value}',()=>({value:[criteria.maxTotal==null?null:t('Gesamtbudget bis {amount}',{amount:money(criteria.maxTotal)}),
    {new:t('Nur neu'),used:t('Gebraucht oder generalüberholt')}[criteria.condition],criteria.completeCostsOnly?t('Nur bestätigte Gesamtkosten'):null].filter(Boolean).join(' · ')}));
}

if(!pilotConfigured) {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    if (!Array.isArray(saved)) throw new Error('Invalid watchlist');
    watched = new Set(saved.filter(mpn => catalog.some(product => product.mpn === mpn)));
  } catch {
    storageError = true;
  }
}

function element(tag, content, className) {
  const node = document.createElement(tag);
  if (content != null) setText(node,content);
  if (className) node.className = className;
  return node;
}

function link(label, url, className = 'button', external = false) {
  const anchor = element('a', label, className);
  anchor.href = url;
  if (external) {
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
  }
  return anchor;
}

function productAction(label, route, product, seller = null) {
  const anchor = link(label, '#' + route);
  anchor.addEventListener('click', event => {
    event.preventDefault();
    activeProduct = product;
    activeSeller = seller;
    navigate(route);
  });
  return anchor;
}

function message(title, body) {
  const box = element('div', null, 'surface');
  box.append(element('h2', title));
  if(body!=null)box.append(element('p', body, 'muted'));
  return box;
}

function openCosts(observation) {
  const summary = costs(observation);
  if (summary.total !== null) return null;
  return element('p',m('Noch offen: {names}.',()=>({names:costFields.filter(([key])=>summary.missing.includes(key)).map(([,label])=>t(label)).join(', ')||t('vollständiger CHF-Endpreis')})),'cost-open');
}

function appendPriceAdvantage(target, advantage) {
  if (!advantage) return;
  const box = element('section', null, 'value-proof');
  box.append(element('h3',m('Möglicher Preisvorteil: {amount}',()=>({amount:money(advantage.amount)}))),
    element('p',m('Gegenüber {seller} mit {total} Gesamtkosten. Dieselbe Variante, Zustand {condition}, Lieferung an {postalCode} (CH).',()=>({seller:advantage.referenceSeller,total:money(advantage.referenceTotal),condition:t(advantage.condition),postalCode:advantage.deliveryDestination.postalCode})),'muted'),
    element('p',m('Älteste Angebotsprüfung im Vergleich: {checkedAt} (CH). Ein Kauf ist nicht bestätigt; dies ist keine bereits erzielte Ersparnis.',()=>({checkedAt:formatDate(advantage.checkedAt)})),'muted'),
    link(m('Vergleichsangebot bei {seller}',{seller:advantage.referenceSeller}),advantage.referenceUrl,'text-button',true));
  target.append(box);
}

function watchAction(product, remove = false) {
  const button = element('button', remove ? m('Entfernen') : m('Auf die Watchlist'), 'text-button');
  button.type = 'button';
  if (!remove && watched.has(product.mpn)) {
    setText(button,m('Auf der Watchlist'));
    button.disabled = true;
  }
  button.addEventListener('click', () => {
    const next = new Set(watched);
    if (remove) next.delete(product.mpn);
    else next.add(product.mpn);
    try {
      localStorage.setItem(storageKey, JSON.stringify([...next]));
      watched = next;
      storageError = false;
      setText(get('notice'),m(remove ? m('Produkt entfernt.') : m('Produkt gespeichert.')));
      if (remove) {
        renderWatchlist();
        get('saved').querySelector('button, a')?.focus();
      } else {
        button.replaceWith(link(m('Watchlist öffnen'), '#watchlist'));
        const anchors = get('detail').querySelectorAll('a');
        [...anchors].find(anchor => anchor.hash === '#watchlist')?.focus();
      }
    } catch {
      storageError = true;
      setText(get('notice'),m('Die Watchlist konnte auf diesem Gerät nicht gespeichert werden.'));
      button.insertAdjacentElement('afterend', element('p', m('Die Watchlist konnte auf diesem Gerät nicht gespeichert werden.'), 'muted'));
    }
  });
  return button;
}

function productCard(product) {
  const card = message(product.name,m('{variant} · {mpn}',()=>({variant:t(product.variant),mpn:product.mpn})));
  if (!fixtureMode) card.append(productAction(m('Händler vergleichen'), 'vergleich', product));
  return card;
}

function renderRadar() {
  const target = get('radar-content');
  const opportunities = catalog.flatMap(product => {
    const { recommendation } = compare(product, observations);
    return recommendation ? [{ product, recommendation }] : [];
  });
  target.replaceChildren();
  if (sourceState !== 'ready' || !opportunities.length) {
    const text = {
      loading: m('Daten werden geladen …'),
      error: m('Angebotsdaten konnten nicht geladen werden. Der Produktvergleich ist weiterhin verfügbar.'),
      ready: m('Derzeit gibt es keine bestätigte Kaufempfehlung. In der Suche findest du die bekannten Händlerseiten.'),
    };
    target.append(element('p', text[sourceState], 'muted'));
    return;
  }
  for (const { product, recommendation } of opportunities) {
    target.append(element('h3',m('{name} · {variant}',()=>({name:product.name,variant:t(product.variant)}))),
      element('p',m('{amount} bei {seller}',()=>({amount:money(recommendation.total),seller:recommendation.seller}))),
      productAction(m('Deal Passport ansehen'), 'passport', product, recommendation.seller));
  }
}

function appendUnverifiedCriteria(target,result) {
  const limits=result.unverifiedCriteria??unverifiedCriteriaFor(activeCriteria,result.items??[]);
  if(!limits.length)return;
  const labels={delivery:'Lieferort nicht bestätigt: {value}','must-have':'Muss-Kriterium nicht geprüft: {value}',preference:'Wunsch nicht geprüft: {value}'};
  const list=element('ul',null,'offer-limitations muted');
  for(const {kind,value} of limits)if(labels[kind])list.append(element('li',m(labels[kind],{value})));
  target.append(list);
}

function appendManualKeyMerchants(note, request) {
  const pages=digitalKeyMerchantPages(request);
  if(fixtureMode || activeCriteria?.completeCostsOnly || !pages.length)return;
  const disclosure=element('details',null,'offer-details');
  disclosure.dataset.manualKeyMerchants='';
  disclosure.append(element('summary',m('Händlerseiten selbst prüfen')),
    element('p',m('Gesamtpreis, Verfügbarkeit und Gutschein sind ungeprüft.'),'muted'));
  const actions=element('div',null,'actions');
  for(const {seller,url} of pages)actions.append(link(seller,url,'button',true));
  disclosure.append(actions);
  note.append(disclosure);
}

function scheduleActions(note,mode) {
  const choices=element('div',null,'actions');
  const alternate=element('button',m(mode==='opera'?'Konzerte am Opernhaus':'Opernaufführungen'),'button');
  alternate.type='button';
  alternate.addEventListener('click',()=>{
    const field=get('search-query');
    field.value=mode==='opera'?'Konzerte am Opernhaus Zürich':'Opernaufführungen Zürich Opernhaus';
    field.dispatchEvent(new Event('input',{bubbles:true}));
    field.form.requestSubmit();
  });
  choices.append(alternate,link(m('Weitere Zürcher Bühnen'), 'https://tonhalle-orchester.ch/konzerte/kalender/','button',true),
    link(m('Offiziellen Spielplan öffnen'),operaCalendar,'text-button',true));
  note.append(choices);
}

function renderSchedule(target,result) {
  const descriptions={concert:'Konzerte am Opernhaus Zürich',chamber:'Kammerkonzerte am Opernhaus Zürich',opera:'Opernaufführungen am Opernhaus Zürich'};
  const note=message(m(descriptions[result.mode]),m('Geprüfte Quelle · Kalendarium des Opernhauses Zürich'));
  if(!result.items.length)note.append(element('p',m(result.criteria.completeCostsOnly
    ?'Im Spielplan ist kein Gesamtpreis bestätigt.'
    :'Im geprüften Spielplanausschnitt gibt es keine passenden bevorstehenden Termine.')));
  scheduleActions(note,result.mode);
  const date=new Intl.DateTimeFormat(document.documentElement.lang,{dateStyle:'full',timeZone:'UTC'});
  const cards=result.items.map(event=>{
    const day=date.format(new Date(event.start.slice(0,10)+'T12:00:00Z'));
    const card=element('article',null,'surface offer');
    card.append(element('h3',event.title),element('p',m('{day} · {time} Uhr · {venue}',{day,time:event.start.slice(11),venue:event.venue})),
      element('p',m(event.state==='available'?'Buchbar laut Spielplan':event.state==='sold-out'?'Ausverkauft':'Verfügbarkeit offen'),'badge'),
      element('p',event.fromPrice===null?m('Ticketpreis und Gebühren offen'):
        m('Ab {amount} · Gebühren offen',()=>({amount:money(event.fromPrice)})),'muted'),
      link(event.ticket?m('Offizielle Ticketseite öffnen'):m('Veranstaltung beim Opernhaus öffnen'),event.ticket??event.url,'button',true));
    return card;
  });
  target.replaceChildren(note,...cards);
}

function renderWebResults(result, query) {
  clearTimeout(resultsExpiry);
  const target = get('web-results');
  offerDetails.clear();
  try{searchContext(result);}catch(error){target.replaceChildren(message(m('Bitte prüfe deine Kaufkriterien'),uiError(error)));return;}
  if(result.kind==='events') {
    renderSchedule(target,result);
    return;
  }
  const digitalKey=digitalKeyRequest(query);
  if(!result.testData)observations = applyChecks(observations, catalog, result);
  refreshAtExpiry();
  if (!get('passport').hidden || !get('vergleich').hidden) renderRoute();
  if (result.kind === 'clarification') {
    const question = message(m('Darf ein Gebrauchtangebot dabei sein?'), m('Wenn ein Upgrade allein sinnvoll ist, bleibt es im Vergleich.'));
    const choices = element('div', null, 'actions');
    for (const [label, scope] of [[m('Neue Angebote'), 'component'], [m('Auch gebraucht'), 'both']]) {
      const button = element('button', label, 'button');
      button.addEventListener('click', () => submit(query, scope));
      choices.append(button);
    }
    question.append(choices);
    target.replaceChildren(question);
    if (!get('suche').hidden && get('results').contains(document.activeElement)) choices.firstElementChild.focus();
    return;
  }
  if(result.kind==='outside-catalog') {
    let note;
    if (digitalKey) {
      note=message(m('Steam-Key für die Schweiz noch nicht verifiziert'),
        m('Für diese Edition fehlt ein prüfbares Angebot mit belegter Schweizer Aktivierung.'));
    } else if (digitalKey===null) {
      note=message(m('Diese digitale Suche wird im Pilot noch nicht unterstützt'));
    } else {
      note=usbCatalogMode
        ? message(m('Dieses Produkt ist noch nicht im Katalog'))
        : message(m('Für diese Suche fehlt eine prüfbare Quelle'),m('Der Pilot kann nur bestimmte Angebote prüfen. Dein Suchkontingent bleibt unverändert.'));
    }
    const edit=element('button',m('Suchwunsch bearbeiten'),'text-button');
    edit.type='button';
    edit.addEventListener('click',backToSearch);
    note.append(edit);
    const calendarMode=scheduleMode(query);
    if(calendarMode)scheduleActions(note,calendarMode);
    if(!result.testData)appendManualKeyMerchants(note,digitalKey);
    if(usbCatalogMode && digitalKey===undefined) {
      const disclosure=element('details',null,'offer-details');
      disclosure.append(element('summary',m('Prüfbare Produkte ansehen')));
      for(const [category,label] of Object.entries(catalogueCategories)) {
        const products=catalog.filter(item=>item.category===category&&item.sources.some(source=>pilotSourceDomains.includes(source.sourceId)));
        if(!products.length)continue;
        disclosure.append(element('h3',m(label)));
        const choices=element('div',null,'actions');
        for(const product of products) {
          const button=element('button',m('{name} · {variant}',()=>({name:product.name,variant:t(product.variant)})),'button');
          button.type='button';
          button.addEventListener('click',()=>{
            get('search-query').value=product.mpn;
            refreshIntent();
            backToSearch();
          });
          choices.append(button);
        }
        disclosure.append(choices);
      }
      note.append(disclosure);
    }
    appendUnverifiedCriteria(note,result);
    target.replaceChildren(note);
    return;
  }
  const testDataNote = result.testData
    ? element('p',m('TESTDATEN – keine aktuellen Kaufangebote. Es wurde kein Anbieter geprüft.'),'fixture-price-note') : null;
  const indexNote=result.sourceMode==='index'
    ? element('p',m('MIXEL-Stichprobe · {count} Produktseiten im Index',
      ()=>({count:new Intl.NumberFormat(activeMarket.formatLocales[getLanguage()]).format(result.indexLinks)})),'muted'):null;
  let sourceNote=indexNote;
  if(result.coverage){
    const web={searched:'Web nach Angeboten durchsucht',disabled:'Websuche für diesen Lauf nicht verbunden',
      limited:'Kontingent der Websuche erreicht',unavailable:'Websuche für diesen Lauf ausgefallen'};
    const source={checked:'Originalseite geprüft',inactive:'Angebot nicht verfügbar',unconfirmed:'Angaben nicht bestätigt',
      limited:'Quellenkontingent erreicht',unavailable:'Quelle vorübergehend nicht erreichbar'};
    const report=element('details',null,'offer-details');
    report.append(element('summary',m('Quellen und Abdeckung')),element('p',m(web[result.coverage.web]),'muted'));
    const list=element('ul');
    for(const row of result.coverage.merchants)list.append(element('li',m('{name} · {status}',()=>({
      name:comparisonMerchantName(row.id),status:t(source[row.status]),
    }))));
    if(list.childElementCount)report.append(list);
    if(result.coverage.unreviewed)report.append(element('p',m('Weitere Webhinweise blieben ungeprüft.'),'muted'));
    if(result.coverage.web==='limited'||result.coverage.web==='unavailable')report.open=true;
    sourceNote=report;
  }
  if (result.kind === 'results' && !result.items.length && result.missingCompleteCosts > 0) {
    const note = message(m('Kein Gesamtpreis bestätigt'), m('Bei den passenden Angeboten fehlen Kostenangaben oder ein Beleg für den Endpreis.'));
    const review = element('button', m('Kostenfilter prüfen'), 'text-button');
    review.type = 'button';
    review.addEventListener('click', () => {
      openRefinement();
      get('search-query').form.elements.completeCostsOnly.focus();
    });
    note.append(review);
    if(testDataNote)note.prepend(testDataNote);
    if(sourceNote)note.append(sourceNote);
    if(result.unconfirmed>0)note.append(element('p',m('Weitere Quellen blieben ungeprüft.'),'muted'));
    appendUnverifiedCriteria(note,result);
    target.replaceChildren(note);
    return;
  }
  if (result.kind !== 'results' || !result.items.length) {
    const messages = {
      disabled: m('Die Websuche ist in dieser Installation noch nicht verbunden.'),
      'native-unavailable':m('Die Angebotssuche ist in dieser App-Version noch nicht verbunden. Gespeicherte Suchen bleiben verfügbar.'),
      'configuration-error':m('Der Angebotsdienst ist noch nicht richtig verbunden. Gespeicherte Suchen bleiben verfügbar.'),
      'authentication-required':m('Für diese Suche fehlt eine gültige Anmeldung am Angebotsdienst.'),
      'authentication-expired':m('Deine Anmeldung am Angebotsdienst ist abgelaufen. Dein Suchwunsch bleibt erhalten.'),
      'access-denied':m('Deine Anmeldung hat keinen Zugriff auf diesen Angebotsdienst.'),
      'invalid-response':m('Die Antwort konnte nicht sicher geprüft werden. Es werden keine Angebote angezeigt.'),
      timeout:m('Die Suche dauert zu lange. Versuche es erneut.'),
      offline:m('Du bist offline. Gespeicherte Suchen bleiben verfügbar.'),
      'network-error':m(usbCatalogMode?'Der lokale Angebotsdienst ist nicht erreichbar. Prüfe die USB-Verbindung.':'Die Verbindung zum Angebotsdienst ist fehlgeschlagen. Prüfe deine Verbindung und versuche es erneut.'),
      cancelled:m('Die Suche wurde abgebrochen. Dein Suchtext bleibt erhalten.'),
      busy: m('Die Websuche ist gerade ausgelastet. Versuche es in einer Minute erneut.'),
      'quota-exhausted': m('Dein Suchkontingent ist aufgebraucht. Im nächsten Abrechnungszeitraum kannst du wieder suchen.'),
      unavailable: m('Die Websuche ist vorübergehend nicht erreichbar.'),
      invalid: m('Gib einen Kaufwunsch als Text ohne Webadresse ein.'),
      results: result.excluded
        ? m('Die geprüften Angebote erfüllen deine Kaufkriterien nicht. Du kannst dein Budget oder den Zustand anpassen.')
        : result.unconfirmed ? m('Wir konnten die gefundenen Angebote gerade nicht aktuell bestätigen. Versuche es später erneut.')
        : result.testData ? m('Keine passenden Testangebote gefunden.')
        : indexNote ? m('In der MIXEL-Stichprobe ist kein passendes verfügbares Angebot bestätigt.')
        : result.coverage ? m('Bei den geprüften Quellen ist kein passendes verfügbares Angebot bestätigt.')
        : m('Keine passenden aktuellen Angebote gefunden. Ändere deinen Suchwunsch oder versuche es später erneut.'),
      expired: m('Die Angebotsprüfung ist abgelaufen. Suche erneut für den aktuellen Stand.'),
    };
    if (pilotSignIn && ['authentication-required','authentication-expired','access-denied'].includes(result.kind)) {
      const note=element('div',null,'surface');
      const login=element('button',m('Erneut anmelden'),'button');
      login.type='button';
      login.addEventListener('click',()=>void pilotSignIn.open(login));
      note.append(element('p',messages[result.kind]),login);
      get('results').replaceChildren();
      target.replaceChildren(note);
      return;
    }
    const failed=['expired','unavailable','invalid-response','network-error','timeout','offline','busy','disabled','native-unavailable','configuration-error'].includes(result.kind)
      || (result.kind==='results' && result.unconfirmed>0 && !result.excluded);
    const note=failed?message(priceLabels.unverifiable,messages[result.kind]):element('div',null,'surface');
    if(!failed)note.append(element('p',messages[result.kind]??messages.unavailable,'muted'));
    if(testDataNote)note.prepend(testDataNote);
    if(sourceNote)note.append(sourceNote);
    if(result.kind==='results' && result.excluded>0 && result.unconfirmed>0) {
      note.append(element('p',m('Weitere Quellen blieben ungeprüft.'),'muted'));
    }
    appendUnverifiedCriteria(note,result);
    const retry=failed && outcomeDraft && !['disabled','native-unavailable','configuration-error'].includes(result.kind);
    const research = Boolean(sourceNote&&!failed&&!result.excluded);
    const next=element('button',m(retry?'Erneut versuchen':research?'Mit KI weitersuchen':'Suche anpassen'),'text-button');
    next.type='button';
    next.addEventListener('click',()=>{
      if(retry)void submit(query,outcomeDraft.scope);
      else if(research) {
        const panel=get('research-brief');
        panel.open=true;
        backFrom('suche',panel.querySelector('summary'));
      } else backToSearch();
    });
    note.append(next);
    if(result.kind==='native-unavailable')appendManualKeyMerchants(note,digitalKey);
    target.replaceChildren(note);
    return;
  }
  const now=Date.now();
  const current = digitalKey ? result.items.filter(item=>item.check.availability==='active'
    && Date.parse(item.expiresAt)>now && matchesDigitalKey(item.check.digitalKey,digitalKey)) : result.items;
  const priced = current.map(item => ({ item, status:priceStatus(item.check,now) }));
  const digitalChoices = digitalKey ? priced.filter(({item,status})=>status==='confirmed'
    && !unverifiedCriteriaFor(activeCriteria,[item]).some(({kind})=>kind!=='preference')) : [];
  const comparable = digitalChoices.every(({item})=>
    item.check.priceConfirmation.postalCode===digitalChoices[0].item.check.priceConfirmation.postalCode);
  const best = comparable ? digitalChoices.toSorted((a,b)=>a.item.check.total-b.item.check.total)[0] : undefined;
  const count = priced.length;
  const confirmed = priced.filter(({status}) => status === 'confirmed').length;
  const checked = priced.filter(({status}) => status === 'checked').length;
  let verdict = m(count === 1 ? 'Endpreis noch offen' : 'Endpreise noch offen');
  if (confirmed === count) verdict = m(count === 1 ? 'Endpreis bestätigt' : 'Endpreise bestätigt');
  else if (confirmed > 0) verdict = m('Endpreis für {confirmed} von {count} bestätigt', {confirmed,count});
  else if (checked === count) verdict = m(count === 1 ? 'Endpreis laut Quelle' : 'Endpreise laut Quellen');
  else if (checked > 0) verdict = m('Endpreise teilweise offen');
  if(digitalKey) verdict=m(best?'Günstigster bestätigter Endpreis der geprüften Treffer'
    :comparable?'Kein kaufbereiter Treffer belegt':'Lieferort für den Preisvergleich angeben');
  const intro = element('div', null, 'section-heading');
  intro.append(element('p', verdict, 'offer-receipt'));
  if(!digitalKey) intro.append(element('span',m(count===1?'{count} Angebot':'{count} Angebote',{count}),'unit'));
  if(digitalKey && !comparable) {
    const refine=element('button',m('Suche verfeinern'),'text-button');
    refine.type='button';
    refine.addEventListener('click',openRefinement);
    intro.append(refine);
  }
  if (result.sourceMode === 'catalog' && !result.testData && !usbCatalogMode) intro.append(element('p', m('Prüfung der bekannten Katalogquellen'), 'muted'));
  if(sourceNote)intro.append(sourceNote);
  if(result.coverage&&count>1&&confirmed<count){
    intro.append(element('p',m('Bei offenen Pflichtkosten sind die Artikelpreise vergleichbar.'),'muted'));
  }
  if(result.unconfirmed>0)intro.append(element('p',m('Teilweise geprüfte Quellen'),'muted'));
  appendUnverifiedCriteria(intro,result);
  const previousCard = get('results').querySelector('.surface');
  previousCard?.setAttribute('hidden', '');
  const renderOffer = (row, group) => {
    const {item,status}=row;
    const box = element('article', null, 'surface offer');
    const heading = element('div', null, 'offer-heading');
    const source=element('p',item.check.seller||item.source,'eyebrow');
    source.prepend(icon('shop'));
    const check = item.check;
    heading.append(source, element('span', priceLabels[status], 'badge ' + status));
    const product = catalog.find(product => product.mpn === check.mpn && product.sources.some(source => source.url === item.url));
    const layout = element('div', null, 'offer-layout');
    const identity = element('div');
    const television=product?.category==='tv';
    identity.append(element('h3', product
      ? television?product.name:m('{name} · {variant}',()=>({name:product.name,variant:t(product.variant)}))
      : item.title));
    if (television) identity.append(element('p', m('Passt zum Wunsch · {variant}',()=>({variant:t(product.variant)})), 'price-caption'));
    else if (check.mpn) identity.append(element('p', check.mpn, 'price-caption'));
    const amount = element('div', null, 'offer-cost');
    amount.append(element('p',m('{value}',()=>({value:money(check.total??check.price)})), 'offer-price'),
      element('p', status === 'confirmed'
        ? m('Bestätigter Endpreis für {postalCode} (CH)', {postalCode:check.priceConfirmation.postalCode})
        : check.total === null ? m('Artikelpreis · Gesamtkosten noch offen')
        : m('Gesamtkosten laut Quelle'), 'price-caption'));
    if(!isAmount(check.shipping))amount.append(element('p',m('Versandkosten offen'),'cost-open'));
    const costSummary = costs(check);
    if (costSummary.total === null && costSummary.minimum > check.price) amount.append(element('p',
      m('Bisher bekannte Kosten: {amount}. Der Endpreis ist noch offen.',()=>({amount:money(costSummary.minimum)})), 'price-caption'));
    layout.append(identity, amount);
    const meta = element('p',m(result.testData?'Testdaten · beispielhafte Prüfzeit {checkedAt}':'Quelle meldet verfügbar · geprüft {checkedAt} (CH)',()=>({checkedAt:formatDate(check.checkedAt)})), 'offer-meta');
    meta.prepend(icon('clock'));
    box.append(heading, layout, meta);
    if(result.coverage&&item!==current[0]&&!sameComparedModel(check,current[0].check)){
      box.append(element('p',m('Weitere passende Option'),'muted'));
    }
    if(check.digitalKey) box.append(element('p',m('Steam-Key · Aktivierung in der Schweiz bestätigt'),'muted'));
    if (item.budgetStatus === 'unknown-total') box.append(element('p', m('Ob der Endpreis in dein Budget passt, ist noch offen.'), 'muted'));
    const details=element('details',null,'offer-details');
    const summary=element('summary',m('Preisdetails und Quelle'));
    const identifier=item.url;
    summary.addEventListener('click',event=>{
      event.preventDefault();
      if(details.open)backFrom('ergebnis',summary);
      else navigate('angebot',{udiParent:routeHash(),udiOffer:identifier});
    });
    const back=element('button',m('Zurück zu den Ergebnissen'),'text-button offer-back');
    back.type='button';
    back.addEventListener('click',()=>backFrom('ergebnis',summary));
    const moduleCount = knownRamModuleCount(check);
    details.append(summary,back,facts([
      ...(moduleCount === null ? [] : [[m('RAM-Module laut Hersteller'), String(moduleCount)]]),
      ...(product?.compatibility ? [[m('Kompatibilität'), m(product.compatibility)]] : []),
      [m('Preisquelle'),new URL(item.url).hostname],
      ...(check.mpn?[[m('Herstellernummer'),check.mpn]]:[]),
      ...(check.condition?[[m('Zustand laut Quelle'),conditionText(check.condition)]]:[]),
      ...(check.seller&&check.seller!==item.source?[[m('Quelle'),item.source]]:[]),
      ...costFields.filter(([key])=>isAmount(check[key])).map(([key,label])=>[label,money(check[key])]),
      ...(status==='confirmed' && check.discount>0?[[m('Angerechneter Rabatt'),money(check.discount)]]:[]),
      ...(check.deliveryDestination?[[m('Lieferziel des Preises'),checkedDelivery(check)]]:[]),
    ]));
    const costNote=openCosts(check);
    if(costNote)details.append(costNote);
    if (!result.testData && !isAmount(check.shipping)) {
      const merchant=sourceFor(new URL(item.url));
      if (merchant?.id===check.sourceId && merchant.shippingInfo) {
        details.append(link(m('Versandbedingungen'),merchant.shippingInfo,'shipping-terms',true));
      }
    }
    offerDetails.set(identifier,{details,summary,back,group});
    const actions = element('div', null, 'actions');
    if (result.testData) actions.append(element('p',m('Testdaten: Anbieterlink deaktiviert.'),'muted'));
    else if (!digitalKey || (comparable && digitalChoices.includes(row))) {
      const action=link(item.type === 'listing' ? m('Inserat öffnen') : m('Angebotsseite öffnen'), item.url, 'button', true);
      action.addEventListener('click', event => {
        if (Date.now() >= Date.parse(item.expiresAt)) {
          event.preventDefault();
          renderWebResults({ kind: 'expired' }, query);
        }
      });
      actions.append(action);
    }
    if (!result.testData && product) {
      actions.append(productAction(m('Deal Passport'), 'passport', product, item.source));
    }
    box.append(details);
    if(actions.childElementCount) box.append(actions);
    return box;
  };
  const visible = digitalKey ? (best ? [best] : []) : priced;
  target.replaceChildren(intro, ...visible.map(row=>renderOffer(row)));
  const alternatives = digitalKey ? priced.filter(row=>row!==best) : [];
  if (alternatives.length) {
    const group=element('details',null,'surface');
    const offers=element('div',null,'stack');
    offers.append(...alternatives.map(row=>renderOffer(row,group)));
    group.append(element('summary',m('Weitere Angebote prüfen')),offers);
    target.append(group);
  }
  if(testDataNote)intro.append(testDataNote);
  applyOfferHistory();
  const expiry = Math.min(...result.items.map(item => Date.parse(item.expiresAt)));
  resultsExpiry = setTimeout(() => renderWebResults({ kind: 'expired' }, query), Math.max(1, expiry - Date.now()));
}

function cancelSearch() {
  if (!activeSearch) return;
  activeSearch.abort();
  activeSearch = null;
  renderWebResults({kind:'cancelled'}, get('search-query').value);
}

async function submit(query, scope) {
  if (voice?.isRecording()) { voice.stop(); return; }
  const input = {...draftInput(query), scope};
  if (activeSearch && matchesOutcome(input)) return;
  cancelSearch();
  get('search-query').value = query;
  refreshIntent();
  const form = get('search-query').form;
  let criteria;
  try {
    criteria = criteriaFor(input);
    get('max-price').removeAttribute('aria-invalid');
  } catch (error) {
    clearTimeout(resultsExpiry);
    outcomeDraft=input;
    retainedOutcome=true;
    get('results').replaceChildren(message(m('Bitte prüfe deine Kaufkriterien'), uiError(error)));
    get('web-results').replaceChildren();
    openRefinement();
    get('max-price').setAttribute('aria-invalid', 'true');
    get('max-price').focus();
    return;
  }
  if(pilotConfigured&&!pilotSession) {
    const status=get('native-runtime-status');
    status.tabIndex=-1;
    status.focus();
    return;
  }
  if(pilotSession && !pilotSession.isSignedIn()) {
    pilotSignIn.updateButton();
    void pilotSignIn.open(form.querySelector('.primary-search'));
    return;
  }
  const products = search(query);
  get('suche').classList.add('has-search');
  get('search-home').hidden = true;
  activeCriteria = criteria;
  outcomeDraft=input;
  retainedOutcome=true;
  offerDetails.clear();
  const context = message(m('Dein Suchwunsch'), query);
  context.classList.add('request-context');
  get('results').replaceChildren(...(products.length && !compactLayout ? products.map(productCard) : [context]));
  const criteriaLabel = describeCriteria(criteria);
  if (criteriaLabel) get('results').append(element('p', criteriaLabel, 'muted'));
  get('results').append(saveSearchButton(input));
  const request = new AbortController();
  activeSearch = request;
  clearTimeout(resultsExpiry);
  const loading = element('div', null, 'surface');
  const calendarMode=scheduleMode(query);
  const status = element('p', m(calendarMode==='opera'?'Opernaufführungen am Opernhaus Zürich werden geprüft …'
    :calendarMode?'Konzerte am Opernhaus Zürich werden geprüft …':'Wir suchen und prüfen die Angebote …'), 'muted');
  status.setAttribute('role', 'status');
  const cancel = element('button', m('Suche abbrechen'), 'text-button');
  cancel.type = 'button';
  cancel.dataset.cancelSearch = '';
  cancel.addEventListener('click', () => {
    form.querySelector('.primary-search').focus();
    cancelSearch();
  });
  loading.append(status, cancel);
  get('web-results').replaceChildren(loading);
  if(routeHash()==='angebot') {
    history.replaceState({udiParent:'suche'},'','#ergebnis');
    renderRoute();
  } else if(routeHash()!=='ergebnis') {
    if(routeHash()!=='suche')navigate('suche',null,false);
    navigate('ergebnis',{udiParent:'suche'});
  } else renderRoute();
  const outcome = get('search-outcome');
  get('search-outcome-title').focus({preventScroll:true});
  // This anchor survives loading and the final reply, so focus remains stable.
  outcome.scrollIntoView({block:'start',behavior:'instant'});
  const deadline = AbortSignal.timeout(20_000);
  try {
    const result = await discoverOffers(input, {
      signal: AbortSignal.any([request.signal, deadline]),
      client:pilotSession??usbCatalog??undefined,
    });
    if (!request.signal.aborted) {
      pilotSignIn?.updateButton();
      renderWebResults(result, query);
    }
  } catch {
    if (!request.signal.aborted) renderWebResults({kind: deadline.aborted ? 'timeout' : 'unavailable'}, query);
  } finally {
    if (activeSearch === request) activeSearch = null;
  }
}

function facts(rows) {
  const list = element('dl');
  for (const [name, value] of rows) {
    const row = element('div');
    row.append(element('dt',m(name)), element('dd', value));
    list.append(row);
  }
  return list;
}

function recommendationText(recommendation, comparisonStatus) {
  if (sourceState === 'loading') return m('Angebotsdaten werden geladen …');
  if (sourceState === 'error') return m('Angebotsdaten konnten nicht geladen werden. Öffne die Händlerseite für den aktuellen Stand.');
  if (!recommendation) {
    if (comparisonStatus === 'missing-basis') return m('Kaufentscheid offen. Zustand oder Lieferort sind nicht für alle Angebote belegt. Ein fairer Preisvorteil lässt sich noch nicht bestätigen.');
    if (comparisonStatus === 'different-basis') return m('Kaufentscheid offen. Zustand oder Lieferort unterscheiden sich. Diese Angebote begründen keinen gemeinsamen Preisvorteil.');
    if (comparisonStatus === 'same-price') return m('Kaufentscheid offen. Die vergleichbaren Angebote haben dieselben Gesamtkosten; ein Preisvorteil ist nicht belegt.');
    return m('Kaufentscheid offen. Für eine Empfehlung braucht es zwei verfügbare Angebote mit aktuell bestätigten Gesamtkosten, demselben Zustand und demselben belegten Lieferort.');
  }
  return m('{seller} hat im belegten Vergleich für denselben Zustand und Lieferort die tiefsten Gesamtkosten ({amount}).',()=>({seller:recommendation.seller,amount:money(recommendation.total)}));
}

function checkedDelivery(observation) {
  const destination = observation?.deliveryDestination;
  return destination?.country === 'CH' && /^[1-9]\d{3}$/.test(destination.postalCode)
    ? destination.postalCode + ' (CH)' : m('Nicht belegt');
}

function factsFor(offer) {
  const observation = offer.observation;
  const available=observation?.stock==='in-stock'?m('Verfügbar')
    : observation?.stock==='out-of-stock'?m('Nicht verfügbar'):m('Verfügbarkeit nicht belegt');
  return [
    ...(isAmount(observation?.price)&&observation.price>0?[[m('Artikelpreis'),money(observation.price)]]:[]),
    [m('Gesamtkosten'), offer.total === null ? m('Endpreis offen') : money(offer.total)],
    ...(observation?.condition?[[m('Zustand laut Quelle'),conditionText(observation.condition)]]:[]),
    ...(observation?.deliveryDestination?[[m('Lieferziel des Preises'),checkedDelivery(observation)]]:[]),
    [m('Verfügbarkeit'), available],
    [m('Prüfzeitpunkt'), observation ? m('{checkedAt} (CH)',()=>({checkedAt:formatDate(observation.checkedAt)})) : m('Keine aktuelle Prüfung')],
  ];
}

function renderComparison() {
  const target = get('comparison');
  if (!activeProduct) {
    const box = message(m('Wähle ein Produkt'), m('Öffne die Suche und wähle ein Produkt für den Händlervergleich.'));
    box.append(link(m('Zur Suche'), '#suche'));
    target.replaceChildren(box);
    return;
  }
  const { offers, recommendation, priceAdvantage, comparisonStatus } = compare(activeProduct, observations, Date.now(), activeCriteria);
  const columns = element('div', null, 'columns');
  for (const offer of offers) {
    const box = element('article', null, 'surface');
    box.append(element('h3', offer.seller), element('span', priceLabels[priceStatus(offer.observation)], 'badge ' + offer.state),
      facts(factsFor(offer)));
    if (offer.excluded) box.append(element('p', m('Erfüllt deine Kaufkriterien nicht.'), 'muted'));
    else box.append(productAction(m('Deal Passport · {seller}',{seller:offer.seller}), 'passport', activeProduct, offer.seller));
    columns.append(box);
  }
  const heading = message(m('{name} · {variant}',()=>({name:activeProduct.name,variant:t(activeProduct.variant)})), activeProduct.mpn);
  const criteriaLabel = describeCriteria(activeCriteria);
  if (criteriaLabel) heading.append(element('p', criteriaLabel, 'muted'));
  const unresolved=unverifiedCriteriaFor(activeCriteria,offers.filter(offer=>!offer.excluded&&offer.observation).map(offer=>({check:offer.observation})))
    .some(item=>item.kind==='must-have'||item.kind==='delivery');
  heading.append(element('p',unresolved?m('Muss-Kriterien sind noch nicht bestätigt.'):recommendationText(recommendation,comparisonStatus)));
  if(!unresolved)appendPriceAdvantage(heading,priceAdvantage);
  target.replaceChildren(heading, columns);
}

function renderPassport() {
  const target = get('detail');
  if (!activeProduct || !activeSeller) {
    const box = message(m('Wähle einen Händler'), m('Im Vergleich findest du den Deal Passport für jede Händlerseite.'));
    box.append(link(m('Zum Vergleich'), '#vergleich'));
    target.replaceChildren(box);
    return;
  }
  const { offers, recommendation, priceAdvantage, comparisonStatus } = compare(activeProduct, observations, Date.now(), activeCriteria);
  const offer = offers.find(row => row.seller === activeSeller);
  if (offer.excluded) {
    const box = message(m('Angebot erfüllt deine Kaufkriterien nicht'), m('Suche mit angepassten Kriterien oder öffne den Vergleich.'));
    box.append(link(m('Zum Vergleich'), '#vergleich'));
    target.replaceChildren(box);
    return;
  }
  const box = message(offer.seller + ' · ' + activeProduct.name,m('{variant} · {mpn}',()=>({variant:t(activeProduct.variant),mpn:activeProduct.mpn})));
  const observation = offer.observation;
  const risk = {
    verified: m('Preis und Bestand können sich seit der Prüfung ändern. Kontrolliere die Angaben vor dem Kauf.'),
    partial: observation
      ? m('Die vorliegenden Angebotsdaten sind unvollständig. Kontrolliere die offenen Angaben vor dem Kauf.')
      : m('Die Produktvariante wurde der Händlerseite zugeordnet. Preis, Bestand, Lieferbedingungen und Weiterleitungen sind derzeit nicht aktuell bestätigt.'),
    unconfirmed: m('Die letzte Prüfung konnte dieses Angebot nicht bestätigen. Eine aktuelle passende Angebotsprüfung fehlt.'),
  };
  const expenses=costFields.filter(([key])=>isAmount(observation?.[key])).map(([key,label])=>[label,money(observation[key])]);
  const delivery = typeof observation?.delivery === 'string' && observation.delivery.trim();
  const status=priceStatus(observation);
  box.append(element('span', priceLabels[status], 'badge ' + offer.state),
    facts([...factsFor(offer), ...expenses,
      ...(status==='confirmed' && observation?.discount>0?[[m('Angerechneter Rabatt'),money(observation.discount)]]:[]),
      ...(delivery?[[m('Lieferbedingungen'),delivery]]:[]),
      [m('Quelle'), new URL(offer.url).hostname]]), element('p', risk[offer.state], 'muted'));
  const costNote = openCosts(observation);
  if (costNote) box.append(costNote);
  const actions = element('div', null, 'actions');
  const url = directLink(offer.url, activeProduct);
  if (url && offer.state !== 'unconfirmed') actions.append(link(m('{seller} öffnen',{seller:offer.seller}), url, 'button', true));
  if(!pilotConfigured)actions.append(watchAction(activeProduct));
  box.append(actions);
  const unresolved=unverifiedCriteriaFor(activeCriteria,observation?[{check:observation}]:[]).some(item=>item.kind==='must-have'||item.kind==='delivery');
  const guidance=message(m('Kaufentscheid'),unresolved?m('Muss-Kriterien sind noch nicht bestätigt.'):recommendationText(recommendation,comparisonStatus));
  if (!unresolved && recommendation?.seller===offer.seller)appendPriceAdvantage(guidance,priceAdvantage);
  guidance.append(element('p', m(activeProduct.compatibility)),
    link(m('Technische Daten beim Hersteller'), activeProduct.manufacturer, 'text-button', true),
    link(m('Händler vergleichen'), '#vergleich'));
  target.replaceChildren(box, guidance);
}

function savedSearchCard(request) {
  const box = message(request.query, describeCriteria(criteriaFor(request)) || m('Alle Zustände'));
  const actions = element('div', null, 'actions');
  const searchAgain = element('button', m('Erneut prüfen'), 'button');
  searchAgain.type = 'button';
  searchAgain.addEventListener('click', () => restoreSearch(request));
  const remove = element('button', m('Suche entfernen'), 'text-button');
  remove.type = 'button';
  remove.addEventListener('click', async () => {
    remove.disabled = true;
    try {
      let updated;
      if(accountSearches)updated=await pilotSession.removeSearch(request);
      else await updateSearches(storage => removeSearch(storage, request));
      if(!remove.isConnected)return;
      if(accountSearches)showAccountSearches(updated);
      else renderWatchlist();
      setText(get('notice'),m('Gespeicherte Suche entfernt.'));
      get('saved').querySelector('button, a')?.focus();
    } catch (error) {
      if(!remove.isConnected)return;
      remove.disabled = false;
      if(pilotSession&&!pilotSession.isSignedIn()) {
        pilotSignIn.updateButton();
        renderWatchlist();
      } else {
        box.append(element('p',m('Die Suche konnte nicht entfernt werden. {error}',()=>({error:uiError(error)})), 'muted'));
      }
    }
  });
  actions.append(searchAgain, remove);
  box.append(actions);
  return box;
}

function showAccountSearches(items) {
  const target=get('saved');
  if(items.length)target.replaceChildren(...items.map(savedSearchCard));
  else target.replaceChildren(message(m('Noch keine Suchwünsche gespeichert'),
    m('Speichere deinen Suchwunsch mit Budget und Kriterien. Du kannst später mit einem Klick erneut prüfen.')),
    link(m('Zur Suche'),'#suche'));
}

async function renderAccountWatchlist() {
  savedLoad?.abort();
  const target=get('saved');
  if(!pilotSession.isSignedIn()) {
    const note=message(m('Deine gespeicherten Suchen'),m('Melde dich an, um deine gespeicherten Suchen zu sehen.'));
    const signIn=element('button',m('Anmelden'),'button');
    signIn.type='button';
    signIn.addEventListener('click',()=>{navigate('suche');pilotSignIn.open(composerPrepared?get('pilot-account'):get('pilot-enter'));});
    note.append(signIn);
    target.replaceChildren(note);
    return;
  }
  const load=new AbortController();
  savedLoad=load;
  target.replaceChildren(element('p',m('Gespeicherte Suchen werden geladen …'),'muted'));
  try {
    const items=await pilotSession.listSearches({signal:load.signal});
    if(load.signal.aborted)return;
    showAccountSearches(items);
  } catch {
    if(load.signal.aborted)return;
    if(!pilotSession.isSignedIn()) {
      pilotSignIn.updateButton();
      void renderAccountWatchlist();
      return;
    }
    const note=message(m('Die gespeicherten Suchen konnten nicht synchronisiert werden.'));
    const retry=element('button',m('Erneut versuchen'),'text-button');
    retry.type='button';
    retry.addEventListener('click',()=>void renderAccountWatchlist());
    note.append(retry);
    target.replaceChildren(note);
  }
}

function renderWatchlist() {
  if(pilotConfigured&&!pilotSession) {
    get('saved').replaceChildren(message(m(pilotSystemMessage)));
    return;
  }
  if(pilotSession && (accountSearches || !pilotSession.isSignedIn())) {
    void renderAccountWatchlist();
    return;
  }
  const items = catalog.filter(product => watched.has(product.mpn));
  const boxes = items.map(product => {
    const box = message(product.name,m('{variant} · {mpn}',()=>({variant:t(product.variant),mpn:product.mpn})));
    const actions = element('div', null, 'actions');
    actions.append(productAction(m('Händler vergleichen'), 'vergleich', product), watchAction(product, true));
    box.append(actions);
    return box;
  });
  try {
    boxes.push(...readSearches(searchPersistence.storage).map(savedSearchCard));
  } catch {
    boxes.push(message(m('Gespeicherte Suchen nicht lesbar'), m('Die gespeicherten Daten bleiben auf diesem Gerät. Prüfe die Browsereinstellungen für lokalen Speicher.')));
  }
  if (!boxes.length) {
    const empty = message(m(platform==='web'?'Deine Watchlist ist leer':'Noch keine Suchwünsche gespeichert'), m('Speichere deinen Suchwunsch mit Budget und Kriterien. Du kannst später mit einem Klick erneut prüfen.'));
    empty.append(link(m('Zur Suche'), '#suche'));
    boxes.push(empty);
  }
  boxes.push(element('p', m(platform==='web'?'Die Watchlist bleibt in diesem Browser. Automatische Benachrichtigungen sind noch nicht verfügbar.':'Deine Suchwünsche bleiben in dieser App auf diesem Gerät. Automatische Hinweise sind noch nicht verfügbar.'), 'muted'));
  if (storageError) boxes.push(element('p', m('Der lokale Speicher ist zurzeit nicht lesbar oder beschreibbar.'), 'muted'));
  get('saved').replaceChildren(...boxes);
}

function applyOfferHistory() {
  const selected=routeHash()==='angebot'?history.state?.udiOffer:null;
  for(const [identifier,entry] of offerDetails) {
    entry.details.open=identifier===selected;
    if (entry.details.open && entry.group) entry.group.open=true;
  }
  get('search-outcome').toggleAttribute('data-offer-view',offerDetails.has(selected));
}

function openRefinement() {
  if(refinementSnapshot)return;
  const values=formValues();
  refinementSnapshot=Object.fromEntries(refineFields.map(name=>[name,values[name]]));
  try {
    const detected=criteriaFor(draftInput());
    const suggested={};
    if(!values.maxPrice&&Number.isSafeInteger(detected.maxTotal))suggested.maxPrice=String(detected.maxTotal/100);
    if(!values.condition&&detected.condition!=='any')suggested.condition=detected.condition;
    for(const name of ['deliveryLocation','mustHave','preferences'])if(!values[name]&&detected[name])suggested[name]=detected[name];
    fillForm(suggested);
  } catch { /* Keep invalid fields available for editing. */ }
  get('refine-status').hidden=true;
  get('search-options').open=true;
  get('search-query').form.setAttribute('data-refining','');
  navigate('verfeinern',{udiParent:routeHash()},false);
  get('search-options').querySelector('summary').focus();
}

function finishRefinement(apply) {
  if(apply) {
    try {criteriaFor(draftInput());}
    catch(error) {
      setText(get('refine-status'),uiError(error));
      get('refine-status').hidden=false;
      return;
    }
  } else if(refinementSnapshot)fillForm(refinementSnapshot);
  refinementSnapshot=null;
  get('search-options').open=false;
  get('search-query').form.removeAttribute('data-refining');
  refreshIntent();
  backFrom('suche',get('search-options').querySelector('summary'));
}

function renderRoute(focus = false) {
  const hash=routeHash();
  const current=routes.find(id=>!get(id).hidden);
  const requestedRoute=searchSteps.includes(hash)?'suche':routes.includes(hash)?hash:(hash==='main'?current??'suche':'suche');
  if(hash!=='verfeinern' && refinementSnapshot) {
    fillForm(refinementSnapshot);
    refinementSnapshot=null;
    get('search-options').open=false;
    get('search-query').form.removeAttribute('data-refining');
  }
  if(hash!=='anmelden' && get('pilot-sign-in').open)pilotSignIn?.close();
  const route = fixtureMode && !['suche','watchlist','hilfe'].includes(requestedRoute) ? 'suche' : requestedRoute;
  if(route!=='watchlist')savedLoad?.abort();
  if(route!=='suche')cancelSearch();
  if (route !== 'suche' && voice?.isRecording()) voice.stop();
  if (route === 'suche') renderRecent();
  for (const id of routes) get(id).hidden = id !== route;
  const step=['anmelden','verfeinern'].includes(hash)?history.state?.udiParent:hash;
  const showOutcome=route==='suche' && retainedOutcome && (step==='ergebnis'||step==='angebot');
  get('search-outcome').hidden=!showOutcome;
  get('suche').classList.toggle('has-search',showOutcome);
  get('search-home').hidden=showOutcome;
  const chatReview=get('chat-review');
  chatReview.hidden=route!=='suche'||showOutcome||['verfeinern','anmelden'].includes(hash);
  if(chatReview.hidden)chatReview.open=false;
  applyOfferHistory();
  for (const anchor of document.querySelectorAll('nav a')) {
    const tab=compactLayout?(route==='watchlist'?'watchlist':'suche'):(route==='passport'?'vergleich':route);
    if (anchor.hash === '#' + tab) anchor.setAttribute('aria-current', 'page');
    else anchor.removeAttribute('aria-current');
  }
  if (route === 'vergleich') renderComparison();
  if (route === 'passport') renderPassport();
  if (route === 'watchlist') renderWatchlist();
  if(focus && hash!=='main') {
    const destination=pendingFocus?.isConnected?pendingFocus:hash==='angebot'&&offerDetails.has(history.state?.udiOffer)
      ?offerDetails.get(history.state.udiOffer).back:showOutcome?get('search-outcome-title'):
      route==='suche' && !get('pilot-entry').hidden?get('pilot-entry-title'):get(route).querySelector('h1');
    pendingFocus=null;
    if(!destination.matches('button, a, textarea, input, select, summary, [tabindex]'))destination.tabIndex=-1;
    destination.focus({preventScroll:true});
    if(destination===get('search-query')||destination===get('search-outcome-title')||destination.closest('#research-brief')) {
      destination.scrollIntoView({block:'nearest'});
    }
  }
}

function navigate(route,state={udiParent:routeHash()},focus=true) {
  if(location.hash!=='#'+route)history.pushState(state,'','#'+route);
  renderRoute(focus);
}

function backFrom(fallback,focus) {
  pendingFocus=focus;
  if(history.state?.udiParent)history.back();
  else {
    history.replaceState(null,'','#'+fallback);
    renderRoute(true);
  }
}

function backToSearch() {
  const field=get('search-query');
  if(routeHash()==='ergebnis')backFrom('suche',field);
  else if(routeHash()!=='suche')navigate('suche');
  field.focus({preventScroll:true});
  field.scrollIntoView({block:'nearest'});
}

get('outcome-edit').addEventListener('click',backToSearch);
for(const button of document.querySelectorAll('[data-route-back]'))button.addEventListener('click',()=>backFrom(button.dataset.routeBack));
get('search-options').querySelector('summary').addEventListener('click',event=>{
  event.preventDefault();
  if(refinementSnapshot)finishRefinement(false);
  else openRefinement();
});
get('refine-apply').addEventListener('click',()=>finishRefinement(true));
get('refine-cancel').addEventListener('click',()=>finishRefinement(false));
get('delete-draft').addEventListener('click',()=>{
  try {const key=draftKey(draftScope??lastAccountDraftScope);if(key)localStorage.removeItem(key);}catch { /* The current draft can still be cleared. */ }
  get('search-query').form.reset();
  skippedQuestion=null;
  suggestionReceipt=null;
  refreshIntent();
  backToSearch();
});
for (const form of document.querySelectorAll('[data-search]')) {
  form.addEventListener('submit', event => {
    event.preventDefault();
    if(refinementSnapshot&&form===get('search-query').form){finishRefinement(true);return;}
    const query = new FormData(form).get('query').trim();
    if (query) submit(query);
    else form.querySelector('input').focus();
  });
}
for (const button of document.querySelectorAll('[data-example]')) {
  button.addEventListener('click', () => {
    get('search-query').value = 'Samsung 990 PRO 2 TB';
    refreshIntent();
    navigate('suche');
    get('search-query').focus();
  });
}
for (const button of document.querySelectorAll('[data-prompt]')) {
  button.addEventListener('click', () => {
    get('search-query').value = button.dataset.prompt;
    refreshIntent(); get('search-query').focus();
  });
}
const composer = get('search-query').form;
get('ui-language').addEventListener('change',event=>{
  if(voice?.isRecording())voice.stop();
  const saved=setLanguage(event.target.value,{persist:true});
  refreshIntent({invalidate:false});renderRadar();renderRoute();
  setText(get('notice'),m(saved?'Sprache geändert. Dein Suchtext und deine Kriterien bleiben erhalten.':'Sprache für diese Sitzung geändert. Die Einstellung konnte nicht gespeichert werden.'));
});
for(const type of ['input','change'])composer.addEventListener(type,event=>{
  if(refinementSnapshot&&get('search-options').contains(event.target))return;
  refreshIntent();
});
get('search-query').addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault(); composer.requestSubmit();
  }
});
voice = setupVoice(composer, refreshIntent,{allowBrowser:!localTestMode});
if (!localTestMode) sharer = setupSharing(document, draftInput);
researchBrief=setupResearchBrief(get('research-brief'),draftInput);
const verifyChatProduct=platform==='web'||pilotSession||usbCatalog?(query,criteria)=>{
  const current={...draftInput(query),...criteria};
  criteriaFor(current);
  fillForm({query,...criteria});
  refreshIntent();
  void submit(query);
}:undefined;
const showSharedChat=setupChatReview(get('chat-review'),link,verifyChatProduct,draftInput,input=>{
  try {return describeCriteria(criteriaFor(input));}
  catch {return '';}
},Boolean(pilotSession&&document.querySelector('meta[name="udi-native-pilot"][data-product-comparison]')));
let lastImportedSearch;
function importSharedSearch() {
  try {
    if(location.hash===lastImportedSearch)return;
    const input=readSharedSearch(location.hash);
    if(!input)return;
    lastImportedSearch=location.hash;
    if(voice?.isRecording())throw new Error('Beende zuerst deine Aufnahme. Dein Text bleibt erhalten; öffne den geteilten Link danach erneut.');
    activeSearch?.abort();clearTimeout(resultsExpiry);
    get('results').replaceChildren();
    get('web-results').replaceChildren();
    outcomeDraft=undefined;
    retainedOutcome=false;
    get('search-outcome').hidden=true;
    get('suche').classList.remove('has-search');get('search-home').hidden=false;
    fillForm({query:input.query,...Object.fromEntries(refineFields.map(name=>[name,input[name]]))});
    refreshIntent();
    get('shared-notice').hidden=false;
    setText(get('shared-notice'),m('Geteilte Suche übernommen. Prüfe oder ändere Text und Kriterien und starte die Prüfung bewusst. Nach einer Installation kannst du den Original-Link erneut öffnen; eine automatische Übergabe ist nicht garantiert.'));
  }catch(error){get('shared-notice').hidden=false;setText(get('shared-notice'),m('Geteilte Suche nicht übernommen. {error} Du kannst deinen Wunsch selbst eingeben.',()=>({error:uiError(error)})));}
}
if(!pilotConfigured)restoreDraft(draftScope);
if(!routeHash())history.replaceState(null,'','#suche');
refreshIntent();
importSharedSearch();
window.addEventListener('hashchange', event => {
  if (event.newURL === location.href) {importSharedSearch();renderRoute(true);}
});
window.addEventListener('storage', event => {
  if (event.key === searchStorageKey && !get('watchlist').hidden) renderWatchlist();
});
renderRoute();
document.documentElement.dataset.platform=platform;

if(platform==='android') {
  const chatShare=globalThis.Capacitor?.Plugins?.NativeChatShare;
  void Promise.resolve().then(()=>chatShare?.addListener('textShared',({text})=>{
    if(typeof text!=='string'||!text.trim()||text.length>16000)return;
    if(get('chat-review').hidden)navigate('suche',null,false);
    showSharedChat(text);
  })).catch(()=>{});
}

try {
  const data = localTestMode ? [] : await loadObservations({signal:AbortSignal.timeout(5000)});
  const currentUrls = new Set(observations.map(row => row?.url));
  observations = [...data.filter(row => !currentUrls.has(row?.url)), ...observations];
  sourceState = 'ready';
} catch {
  sourceState = 'error';
}
renderRadar();
renderRoute();

function refreshAtExpiry() {
  clearTimeout(observationExpiry);
  const now = Date.now();
  const expiry = catalog.flatMap(product => compare(product, observations, now).offers)
    .filter(offer => offer.observation)
    .map(offer => Date.parse(offer.observation.checkedAt) + maxObservationAge);
  if (!expiry.length) return;
  observationExpiry = setTimeout(() => {
    renderRadar();
    renderRoute();
    refreshAtExpiry();
  }, Math.max(1, Math.min(...expiry) - now));
}
refreshAtExpiry();
