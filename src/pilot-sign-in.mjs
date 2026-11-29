import {m,setText} from './i18n.mjs';
import {createPilotSession} from './pilot-session.mjs';

const messages={
  'invalid-email':'Prüfe deine E-Mail-Adresse.',
  'invalid-code':'Gib den sechsstelligen Code ein.',
  'code-rejected':'Der Code ist falsch oder abgelaufen. Versuche es erneut oder fordere einen neuen Code an.',
  'request-rejected':'Die Codeanfrage wurde abgelehnt. Prüfe deine Einladung und versuche es erneut.',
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
  return createPilotSession(profile.dataset);
}

export function bindPilotSignIn({dialog,openButton,searchButton,session,testAccess,onSignOut,onSessionChange,beforeOpen,onOpen,onClose}) {
  const emailForm=dialog.querySelector('[data-pilot-email]');
  const codeForm=dialog.querySelector('[data-pilot-code]');
  const email=emailForm.elements.email;
  const code=codeForm.elements.code;
  const resend=dialog.querySelector('[data-pilot-resend]');
  const status=dialog.querySelector('[role="status"]');
  const introduction=dialog.querySelector('[data-pilot-intro]');
  const actions=[resend,emailForm.querySelector('[type="submit"]'),codeForm.querySelector('[type="submit"]')];
  const controls=[email,code,...actions];
  for(const action of actions) {
    action.addEventListener('pointerdown',event=>{
      // Keep the keyboard viewport steady until the complete tap delivers the click.
      if(event.button===0 && [email,code].includes(dialog.ownerDocument.activeElement)) event.preventDefault();
    });
  }
  let operation,opening=false;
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
  async function run(action) {
    if(operation)return;
    const request=new AbortController();
    operation=request;
    const address=email.value;
    const token=code.value;
    for(const control of controls)control.disabled=true;
    setText(status,m(action==='test'?'Testkonto wird geöffnet …':action==='verify'?'Code wird geprüft …':'Code wird angefordert …'));
    let answer;
    try {
      const options={signal:request.signal};
      if(action==='test') {
        const {email,code}=session.fixtureCredentials;
        answer=await session.requestCode(email,options);
        if(answer.kind==='code-requested')answer=await session.verifyCode(code,options);
      } else {
        answer=action==='verify'?await session.verifyCode(token,options):await session.requestCode(address,options);
      }
    } catch {
      answer={kind:'unavailable'};
    }
    if(operation!==request)return;
    operation=null;
    for(const control of controls)control.disabled=false;
    if(answer.kind==='signed-in') {
      updateButton();
      close(searchButton);
    } else if(answer.kind==='code-requested') {
      emailForm.hidden=true;
      codeForm.hidden=false;
      introduction.hidden=true;
      code.value='';
      code.focus();
      setText(status,testAccess?m('Testcode {code}',session.fixtureCredentials):m('Gib den Code aus deiner E-Mail ein.'));
    } else {
      setText(status,m(action==='test'?'Testdienst nicht erreichbar. Schliessen und erneut versuchen.':messages[answer.kind]??messages.unavailable));
      if(action!=='test')(codeForm.hidden?email:code).focus();
    }
  }
  openButton.hidden=false;
  updateButton();
  openButton.addEventListener('click',()=>{
    if(!session.isSignedIn())return open();
    session.signOut();
    onSignOut();
    updateButton();
  });
  dialog.querySelector('[data-pilot-close]').addEventListener('click',()=>close());
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  emailForm.addEventListener('submit',event=>{event.preventDefault();void run('request');});
  codeForm.addEventListener('submit',event=>{event.preventDefault();void run('verify');});
  resend.addEventListener('click',()=>void run('request'));
  return {open,close,updateButton};
}
