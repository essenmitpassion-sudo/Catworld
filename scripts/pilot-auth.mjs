const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const authError=()=>new Error('Pilot authentication service unavailable');

async function readUser(response) {
  if (!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type')??'') || !response.body) {
    await response.body?.cancel();
    throw authError();
  }
  const reader=response.body.getReader();
  const bytes=new Uint8Array(32768);
  let size=0;
  try {
    for (;;) {
      const {done,value}=await reader.read();
      if(done)break;
      if(value.length>bytes.length-size)throw authError();
      bytes.set(value,size);
      size+=value.length;
    }
    const user=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,size)));
    if(!user || typeof user.id!=='string' || !uuid.test(user.id) || typeof user.role!=='string')throw authError();
    return user;
  } finally {
    void reader.cancel().catch(()=>{});
    reader.releaseLock();
  }
}

export function createAuthenticator({authOrigin,publishableKey,allowedAccounts,fetchUser}) {
  const project=typeof authOrigin==='string' && /^https:\/\/([a-z0-9]{20})\.supabase\.co$/.exec(authOrigin)?.[1];
  if(!project || typeof publishableKey!=='string' || !/^sb_publishable_[A-Za-z0-9_-]{10,128}$/.test(publishableKey)
    || !Array.isArray(allowedAccounts) || !allowedAccounts.length
    || allowedAccounts.some(id=>typeof id!=='string' || !uuid.test(id)))throw new Error('Invalid pilot authentication configuration');
  const permitted=new Set(allowedAccounts);
  const endpoint=new URL('/auth/v1/user',authOrigin);
  return async(token,{signal})=>{
    // A personal Supabase JWT has three segments. The provider verifies it.
    if(!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token))return null;
    const authSignal=AbortSignal.any([signal,AbortSignal.timeout(2500)]);
    const response=await fetchUser(endpoint,{method:'GET',signal:authSignal,redirect:'error',credentials:'omit',
      cache:'no-store',headers:{apikey:publishableKey,Authorization:'Bearer '+token,Accept:'application/json'}});
    if(response.status!==200 || response.redirected) {
      void response.body?.cancel().catch(()=>{});
      if(!response.redirected && (response.status===401 || response.status===403))return null;
      throw authError();
    }
    const user=await readUser(response);
    authSignal.throwIfAborted();
    if(user.role!=='authenticated' || user.is_anonymous!==false || typeof user.email_confirmed_at!=='string'
        || !Number.isFinite(Date.parse(user.email_confirmed_at)) || !permitted.has(user.id))return null;
    return 'sb:'+project+':'+user.id;
  };
}
