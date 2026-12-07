import {createDealClient} from './deal-client.mjs';
import {normalizeSearch,SavedSearchLimitError} from './saved-searches.mjs';

const projectOrigin=/^https:\/\/[a-z0-9]{20}\.supabase\.co$/;
const publishable=/^sb_publishable_[A-Za-z0-9_-]{10,128}$/;
const accessToken=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const refreshToken=/^[A-Za-z0-9_-]{8,512}$/;
const result=kind=>({kind});
export const pilotCallback='stream.soundweave.udi://auth/callback';
const pkceExchange='/auth/v1/token?grant_type=pkce';
const refreshExchange='/auth/v1/token?grant_type=refresh_token';
const linkRequest='/auth/v1/otp?'+new URLSearchParams({redirect_to:pilotCallback});

export function isPilotCallback(value) {
  return typeof value==='string' && value.length<=1024
    && (value.startsWith(pilotCallback+'?') || value.startsWith(pilotCallback+'#') || value===pilotCallback);
}

function signInAddress(value) {
  const address=typeof value==='string'?value.trim():'';
  return address.length<=254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)?address:null;
}

async function readJson(response) {
  if (!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type')??'') || !response.body) {
    void response.body?.cancel().catch(()=>{});
    throw new Error('Invalid confirmation');
  }
  const reader=response.body.getReader();
  const data=new Uint8Array(65536);
  let length=0;
  try {
    for (;;) {
      const {done,value}=await reader.read();
      if(done)break;
      if(value.length>data.length-length)throw new Error('Invalid confirmation');
      data.set(value,length);
      length+=value.length;
    }
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data.subarray(0,length)));
  } finally {
    void reader.cancel().catch(()=>{});
    reader.releaseLock();
  }
}

async function readConfirmation(response) {
  const {access_token:token,expires_in:expires,token_type:type,refresh_token:refresh}=await readJson(response);
  if(type!=='bearer' || typeof token!=='string' || token.length>4096 || !accessToken.test(token)
    || !Number.isSafeInteger(expires) || expires<1 || expires>86400)throw new Error('Invalid confirmation');
  return {token,expires,refresh};
}

export function validatePilotSearchOrigin(approvedOrigin) {
  const service=new URL(approvedOrigin);
  if(service.protocol!=='https:' || service.origin!==approvedOrigin || service.port
    || !service.hostname.includes('.') || /^[\d.]+$/.test(service.hostname)
    || /(?:^|\.)(?:localhost|local|internal)$/.test(service.hostname))throw new TypeError('Invalid pilot configuration');
  return approvedOrigin;
}

export function validatePilotConfig({authOrigin,publishableKey,approvedOrigin}={}) {
  validatePilotSearchOrigin(approvedOrigin);
  if(typeof authOrigin!=='string' || !projectOrigin.test(authOrigin) || typeof publishableKey!=='string'
    || !publishable.test(publishableKey) || approvedOrigin===authOrigin)throw new TypeError('Invalid pilot configuration');
  return {authOrigin,publishableKey,approvedOrigin};
}

export async function restoreNativePilotSession(options) {
  validatePilotConfig(options);
  const {authOrigin,approvedOrigin,vault,now=Date.now}=options;
  let restored=null;
  try {
    const {version,auth,service,session}=await vault.read()??{};
    if(version===1 && auth===authOrigin && service===approvedOrigin
      && typeof session?.token==='string' && session.token.length<=4096 && accessToken.test(session.token)
      && typeof session.refreshToken==='string' && refreshToken.test(session.refreshToken)
      && typeof session.draftScope==='string' && /^[a-f0-9]{64}$/.test(session.draftScope)
      && Number.isSafeInteger(session.endsAt) && session.endsAt>0 && session.endsAt<=now()+86400000) {
      const {token,refreshToken,draftScope,endsAt}=session;
      restored={token,refreshToken,draftScope,endsAt};
    }
  } catch { /* A vault that cannot be read leaves the login prompt available. */ }
  return createPilotSession({...options,restored});
}

export function createPilotSession({authOrigin,publishableKey,approvedOrigin,magicLink=false,openProductSearch=false,productComparison=false,
  now=Date.now,fetchImpl=globalThis.fetch,fixture,vault,restored}={}) {
  validatePilotConfig({authOrigin,publishableKey,approvedOrigin});
  if(fixture && fetchImpl===globalThis.fetch)throw new Error('Fixture requires a separate transport');

  let lifetime=new AbortController();
  let pendingEmail=null,pendingLink=null,active=false,session=fixture?.restoredSession??restored??null;
  let refreshFlight=null,vaultWrites=Promise.resolve();
  const isSignedIn=()=>Boolean(session && (now()<session.endsAt || session.refreshToken));
  const client=createDealClient({endpoint:new URL('/api/v1/search',approvedOrigin).href,approvedOrigin,fetchImpl,now,
    getAccessToken:async()=>session?.token??null,allowTestData:Boolean(fixture),openProductSearch,productComparison});

  function persist(value) {
    if(!vault)return Promise.resolve();
    const save=vaultWrites.then(()=>vault.write(value===null?null:{version:1,auth:authOrigin,service:approvedOrigin,session:value}));
    vaultWrites=save.catch(()=>{});
    return save;
  }

  async function exchange(path,body,{signal,email=body.email,verifier}={}) {
    const owner=lifetime;
    if(active)return result('busy');
    if(signal?.aborted)return result('cancelled');
    active=true;
    const deadline=AbortSignal.timeout(8000);
    const combined=AbortSignal.any([owner.signal,deadline,...(signal?[signal]:[])]);
    const confirmsCode=path==='/auth/v1/verify';
    const confirmsLink=path===pkceExchange;
    const renewsSession=path===refreshExchange;
    const interrupted=()=>result(deadline.aborted && !owner.signal.aborted && !signal?.aborted?'timeout':'cancelled');
    let abort;
    const boundary=new Promise(resolve=>{
      abort=()=>resolve(interrupted());
      combined.addEventListener('abort',abort,{once:true});
    });
    async function send() {
      try {
        const response=await fetchImpl(new URL(path,authOrigin),{method:'POST',redirect:'error',credentials:'omit',
          referrerPolicy:'no-referrer',cache:'no-store',signal:combined,
          headers:{apikey:publishableKey,Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify(body)});
        if(!response.redirected && response.status===200 && (confirmsCode||confirmsLink||renewsSession))return {kind:'confirmed',...await readConfirmation(response)};
        void response.body?.cancel().catch(()=>{});
        if(response.redirected)return result('unavailable');
        if(response.status===429)return result('busy');
        if(response.status===200)return result(verifier?'link-requested':'code-requested');
        if([400,401,403,422].includes(response.status))return result(renewsSession?'refresh-rejected':confirmsLink?'link-rejected':confirmsCode?'code-rejected':'request-rejected');
        return result('unavailable');
      } catch {
        return combined.aborted?interrupted():result('unavailable');
      }
    }
    try {
      const answer=await Promise.race([send(),boundary]);
      if(combined.aborted)return interrupted();
      if(answer.kind==='code-requested')pendingEmail=body.email;
      if(answer.kind==='link-requested')pendingLink={verifier,email,endsAt:now()+3600000};
      if(answer.kind==='confirmed') {
        let draftScope=session?.draftScope;
        if(!renewsSession) {
          const digest=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(authOrigin+'\u0000'+email.toLowerCase()));
          draftScope=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
        }
        if(combined.aborted)return interrupted();
        const confirmation={token:answer.token,endsAt:now()+answer.expires*1000,draftScope};
        if(vault) {
          if(typeof answer.refresh!=='string'||!refreshToken.test(answer.refresh))return result('unavailable');
          confirmation.refreshToken=answer.refresh;
          try {await persist(confirmation);}
          catch {return result('unavailable');}
          if(combined.aborted) {
            if(owner===lifetime)void persist(null).catch(()=>{});
            return interrupted();
          }
        }
        if(fixture?.saveSession) {
          try {await fixture.saveSession(confirmation);}
          catch {return result('unavailable');}
          if(combined.aborted) {
            if(owner===lifetime)void fixture.saveSession(null).catch(()=>{});
            return interrupted();
          }
        }
        pendingEmail=null;
        pendingLink=null;
        session=confirmation;
        return result('signed-in');
      }
      return answer;
    } finally {
      combined.removeEventListener('abort',abort);
      if(owner===lifetime)active=false;
    }
  }

  function signOut() {
    lifetime.abort();
    lifetime=new AbortController();
    session=null;
    pendingEmail=null;
    pendingLink=null;
    active=false;
    refreshFlight=null;
    return Promise.all([persist(null),fixture?.saveSession?.(null)]).then(()=>true,()=>false);
  }

  async function ensureSession() {
    if(!session)return 'authentication-required';
    if(now()<session.endsAt)return null;
    if(!session.refreshToken) {
      void signOut();
      return 'authentication-required';
    }
    const owner=lifetime;
    refreshFlight??=exchange(refreshExchange,{refresh_token:session.refreshToken}).finally(()=>{
      if(owner===lifetime)refreshFlight=null;
    });
    const answer=await refreshFlight;
    if(owner!==lifetime)return 'cancelled';
    if(answer.kind==='signed-in')return null;
    if(answer.kind==='refresh-rejected') {
      void signOut();
      return 'authentication-expired';
    }
    return answer.kind==='unavailable'?'network-error':answer.kind;
  }
  async function savedSearches(method,input,{signal}={}) {
    signal?.throwIfAborted();
    const owner=lifetime;
    const unavailable=await ensureSession();
    if(unavailable==='authentication-required'||unavailable==='authentication-expired') {
      throw new Error('Melde dich an, um deine gespeicherten Suchen zu sehen.');
    }
    if(unavailable)throw new Error('Die gespeicherten Suchen konnten nicht synchronisiert werden.');
    const timeout=AbortSignal.timeout(8000);
    const combined=AbortSignal.any([owner.signal,timeout,...(signal?[signal]:[])]);
    combined.throwIfAborted();
    const headers={Accept:'application/json',Authorization:'Bearer '+session.token};
    if(method!=='GET')headers['Content-Type']='application/json';
    const response=await fetchImpl(new URL('/api/v1/saved-searches',approvedOrigin),{
      method,headers,signal:combined,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
      body:method==='GET'?undefined:JSON.stringify(normalizeSearch(input)),
    });
    if(!response.ok||response.redirected) {
      void response.body?.cancel().catch(()=>{});
      if(!owner.signal.aborted && [401,403].includes(response.status) && !response.redirected)signOut();
      if(response.status===409 && !response.redirected)throw new SavedSearchLimitError();
      throw new Error('Die gespeicherten Suchen konnten nicht synchronisiert werden.');
    }
    const {schemaVersion,items}=await readJson(response);
    combined.throwIfAborted();
    if(schemaVersion!==1||!Array.isArray(items)||items.length>20||items.some(item=>item?.schemaVersion!==2)) {
      throw new Error('Invalid saved searches');
    }
    return items.map(normalizeSearch);
  }
  return Object.freeze({
    magicLink,
    isSignedIn,
    draftScope:()=>isSignedIn()?session.draftScope??null:null,
    ...(fixture?.readAccount?{fixtureCredentials:fixture.credentials,async getFixtureAccount() {
      if(!session || now()>=session.endsAt)return null;
      const owner=lifetime;
      const account=await fixture.readAccount(session.token,owner.signal);
      return owner===lifetime?account:null;
    }}:{}),
    listSearches:options=>savedSearches('GET',null,options),
    saveSearch:(input,options)=>savedSearches('PUT',input,options),
    removeSearch:(input,options)=>savedSearches('DELETE',input,options),
    requestCode(email,options) {
      const address=signInAddress(email);
      if(!address)return Promise.resolve(result('invalid-email'));
      if(session) {
        if(isSignedIn())return Promise.resolve(result('already-signed-in'));
        signOut();
      }
      return exchange('/auth/v1/otp',{email:address,create_user:false},options);
    },
    verifyCode(code,options) {
      if(!pendingEmail)return Promise.resolve(result('code-required'));
      if(typeof code!=='string' || !/^\d{6}$/.test(code))return Promise.resolve(result('invalid-code'));
      return exchange('/auth/v1/verify',{email:pendingEmail,token:code,type:'email'},options);
    },
    async requestMagicLink(email,options={}) {
      if(!magicLink)return result('unavailable');
      const address=signInAddress(email);
      if(!address)return result('invalid-email');
      if(active)return result('busy');
      if(session) {
        if(isSignedIn())return result('already-signed-in');
        signOut();
      }
      const owner=lifetime;
      const verifier=Array.from(crypto.getRandomValues(new Uint8Array(32)),byte=>byte.toString(16).padStart(2,'0')).join('');
      const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier));
      if(owner!==lifetime || options.signal?.aborted)return result('cancelled');
      const challenge=btoa(String.fromCharCode(...new Uint8Array(hash))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
      return exchange(linkRequest,{email:address,create_user:false,code_challenge:challenge,code_challenge_method:'s256'},{...options,verifier});
    },
    confirmMagicLink(url,options) {
      if(!magicLink || !pendingLink || now()>=pendingLink.endsAt)return Promise.resolve(result('link-required'));
      if(!isPilotCallback(url) || url.includes('#'))return Promise.resolve(result('invalid-link'));
      const params=new URLSearchParams(url.slice(pilotCallback.length+1));
      const code=params.get('code');
      if(params.size!==1 || !code || !/^[a-zA-Z0-9_-]{8,128}$/.test(code))return Promise.resolve(result('invalid-link'));
      return exchange(pkceExchange,{auth_code:code,code_verifier:pendingLink.verifier},{...options,email:pendingLink.email});
    },
    async search(input,{signal}={}) {
      if(signal?.aborted)return result('cancelled');
      const owner=lifetime;
      const unavailable=await ensureSession();
      if(unavailable)return result(unavailable);
      if(signal?.aborted || owner!==lifetime)return result('cancelled');
      const combined=signal?AbortSignal.any([signal,owner.signal]):owner.signal;
      const answer=await client.search(input,{signal:combined});
      if(owner!==lifetime)return result('cancelled');
      if(['authentication-expired','access-denied'].includes(answer.kind))signOut();
      return answer;
    },
    signOut,
  });
}
