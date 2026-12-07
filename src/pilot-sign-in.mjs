import {m,setText} from './i18n.mjs';
import {createPilotSession,isPilotCallback,restoreNativePilotSession} from './pilot-session.mjs';

const messages={
  'invalid-email':'Prüfe deine E-Mail-Adresse.',
  'invalid-code':'Gib den sechsstelligen Code ein.',
  'code-rejected':'Der Code ist falsch oder abgelaufen. Versuche es erneut oder fordere einen neuen Code an.',
  'request-rejected':'Die Codeanfrage wurde abgelehnt. Prüfe deine Einladung und versuche es erneut.',
  'link-required':'Fordere einen neuen Link in dieser App an.',
  'invalid-link':'Dieser Anmeldelink ist ungültig. Fordere einen neuen Link an.',
  'link-rejected':'Der Anmeldelink ist abgelaufen oder wurde bereits verwendet. Fordere einen neuen Link an.',
  busy:'Warte kurz, bevor du es erneut versuchst.',
  timeout:'Die Anmeldung hat zu lange gedauert. Versuche es erneut.',
  unavailable:'Die Anmeldung ist gerade nicht erreichbar. Versuche es erneut.',
};

export function localTestEnabled(document,platform) {
  return platform==='web' && document.location?.protocol==='http:' && document.location.hostname==='127.0.0.1'
    && Boolean(document.querySelector('meta[name="udi-local-test"][content="test"]'));
}

export function configuredPilotSession(document,platform) {
  const modal=document.getElementById('pilot-sign-in');
  if(typeof modal?.showModal!=='function' ||
      typeof AbortSignal.any!=='function' || typeof AbortSignal.timeout!=='function')return null;
  if(localTestEnabled(document,platform)) {
    return import('./native-fixture-transport.mjs').then(async ({browserFixtureOptions}) =>
      createPilotSession(await browserFixtureOptions()));
  }
  if(!['android','ios'].includes(platform))return null;
  const profile=document.querySelector('meta[name="udi-native-pilot"]');
  if(!profile)return null;
  const magicLink=profile.dataset.signIn==='magic-link';
  if(magicLink&&typeof globalThis.Capacitor?.Plugins?.App?.addListener!=='function')return null;
  const options={...profile.dataset,magicLink,openProductSearch:profile.hasAttribute('data-open-products'),
    productComparison:profile.hasAttribute('data-product-comparison')};
  const store=globalThis.Capacitor?.Plugins?.PilotVault;
  if(magicLink&&['read','write','clear'].every(method=>typeof store?.[method]==='function')) {
    return restoreNativePilotSession({...options,vault:{
      async read() {
        const {value}=await store.read()??{};
        return typeof value==='string' && value.length<=8192 ? JSON.parse(value) : null;
      },
      write:value=>value===null?store.clear():store.write({value:JSON.stringify(value)}),
    }});
  }
  return createPilotSession(options);
}

export function bindPilotSignIn({dialog,openButton,searchButton,session,testAccess,onSignOut,onSessionChange,beforeOpen,onOpen,onClose}) {
  const emailForm=dialog.querySelector('[data-pilot-email]');
  const codeForm=dialog.querySelector('[data-pilot-code]');
  const email=emailForm.elements.email;
  const code=codeForm.elements.code;
  const resend=dialog.querySelector('[data-pilot-resend]');
  const status=dialog.querySelector('[role="status"]');
  const introduction=dialog.querySelector('[data-pilot-intro]');
  const requestButton=emailForm.querySelector('[type="submit"]');
  const confirmButton=codeForm.querySelector('[type="submit"]');
  const actions=[resend,requestButton,confirmButton];
  const controls=[email,code,...actions];
  if(session.magicLink) {
    setText(requestButton,m('Anmeldelink anfordern'));
    setText(resend,m('Neuen Link anfordern'));
    codeForm.querySelector('label').hidden=true;
    code.hidden=true;
    code.required=false;
    confirmButton.hidden=true;
  }
  for(const action of actions) {
    action.addEventListener('pointerdown',event=>{
      // Keep the keyboard viewport steady until the complete tap delivers the click.
      if(event.button===0 && [email,code].includes(dialog.ownerDocument.activeElement)) event.preventDefault();
    });
  }
  let operation,opening=false,clearPending=false;
  let returnFocus;

  function updateButton() {
    const signedIn=session.isSignedIn();
    setText(openButton,m(signedIn?'Abmelden':'Anmelden'));
    setText(searchButton,m(signedIn?'Suchen':'Zur Suche anmelden'));
    onSessionChange(signedIn);
  }
  async function open(anchor=openButton,{manual=false}={}) {
    if(dialog.open||opening)return;
    opening=true;
    let ready;
    try {ready=await beforeOpen();}
    finally {opening=false;}
    if(!ready)return;
    returnFocus=anchor;
    const quick=testAccess && !manual;
    emailForm.hidden=quick;
    codeForm.hidden=true;
    introduction.hidden=quick;
    if(testAccess) {
      setText(introduction,m('Testzugang {email} · Code {code}',session.fixtureCredentials));
    }
    email.value='';
    code.value='';
    setText(status,'');
    dialog.showModal();
    onOpen?.();
    if(quick)void run('test');
    else email.focus();
  }
  function close(anchor=returnFocus) {
    if(!dialog.open)return;
    const current=operation;
    operation=null;
    current?.abort();
    for(const control of controls)control.disabled=false;
    if(!session.isSignedIn())session.signOut();
    dialog.close();
    email.value='';
    code.value='';
    anchor?.focus();
    onClose?.(anchor);
  }
  async function run(action,callback) {
    if(operation)return;
    const request=new AbortController();
    operation=request;
    const address=email.value;
    const token=code.value;
    for(const control of controls)control.disabled=true;
    const progress=action==='test'?'Testkonto wird geöffnet …':action==='verify'?'Code wird geprüft …'
      :action==='link'?'Anmeldelink wird geprüft …':session.magicLink?'Anmeldelink wird angefordert …':'Code wird angefordert …';
    setText(status,m(progress));
    let answer;
    try {
      const options={signal:request.signal};
      if(action==='test') {
        const {email,code}=session.fixtureCredentials;
        answer=await session.requestCode(email,options);
        if(answer.kind==='code-requested')answer=await session.verifyCode(code,options);
      } else if(action==='verify')answer=await session.verifyCode(token,options);
      else if(action==='link')answer=await session.confirmMagicLink(callback,options);
      else if(session.magicLink)answer=await session.requestMagicLink(address,options);
      else answer=await session.requestCode(address,options);
    } catch {
      answer={kind:'unavailable'};
    }
    if(operation!==request)return;
    operation=null;
    for(const control of controls)control.disabled=false;
    if(answer.kind==='signed-in') {
      updateButton();
      close(searchButton);
    } else if(answer.kind==='link-requested') {
      emailForm.hidden=true;
      codeForm.hidden=false;
      introduction.hidden=true;
      resend.focus();
      setText(status,m('Öffne den Link aus der E-Mail auf diesem Gerät.'));
    } else if(answer.kind==='code-requested') {
      emailForm.hidden=true;
      codeForm.hidden=false;
      introduction.hidden=true;
      code.value='';
      code.focus();
      setText(status,testAccess?m('Testcode {code}',session.fixtureCredentials):m('Gib den Code aus deiner E-Mail ein.'));
    } else {
      const message=action==='test'?'Testdienst nicht erreichbar. Schliessen und erneut versuchen.'
        :session.magicLink&&answer.kind==='request-rejected'?'Die Linkanfrage wurde abgelehnt. Prüfe deine Einladung.'
        :messages[answer.kind]??messages.unavailable;
      setText(status,m(message));
      if(action!=='test')(codeForm.hidden?email:session.magicLink?resend:code).focus();
    }
  }
  openButton.hidden=false;
  updateButton();
  openButton.addEventListener('click',async()=>{
    if(!clearPending&&!session.isSignedIn())return open();
    openButton.disabled=true;
    const cleared=await session.signOut();
    onSignOut();
    clearPending=!cleared;
    updateButton();
    if(clearPending)setText(openButton,m('Abmelden erneut versuchen'));
    openButton.disabled=false;
  });
  dialog.querySelector('[data-pilot-close]').addEventListener('click',()=>close());
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  emailForm.addEventListener('submit',event=>{event.preventDefault();void run('request');});
  codeForm.addEventListener('submit',event=>{event.preventDefault();void run('verify');});
  resend.addEventListener('click',()=>void run('request'));
  if(session.magicLink) {
    const nativeApp=globalThis.Capacitor.Plugins.App;
    const receive=async ({url}={})=>{
      if(!isPilotCallback(url)||session.isSignedIn())return;
      if(!dialog.open)await open();
      if(dialog.open)await run('link',url);
    };
    void Promise.resolve().then(async()=>{
      // The native bridge can return a callback ID instead of a promise.
      await nativeApp.addListener('appUrlOpen',value=>void receive(value).catch(()=>{}));
      await receive(await nativeApp.getLaunchUrl());
    }).catch(()=>{});
  }
  return {open,close,updateButton};
}
