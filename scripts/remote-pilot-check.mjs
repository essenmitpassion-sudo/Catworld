import {pathToFileURL} from 'node:url';
import {validatePilotConfig,validatePilotSearchOrigin} from '../src/pilot-session.mjs';

const platforms=[
  ['Android','https://localhost'],
  ['iOS','capacitor://localhost'],
];
const csv=value=>(value??'').split(',').map(entry=>entry.trim().toLowerCase());
const defaultPilotOrigin='https://udi.soundweave.stream';
const authVariables=['UDI_AUTH_ORIGIN','UDI_AUTH_PUBLISHABLE_KEY'];
const invalidBearer='Bearer udi-diagnostic.invalid.session';

export async function checkRemotePilot(env,{fetchImpl=fetch}={}) {
  const approvedOrigin=validatePilotSearchOrigin(env.UDI_PILOT_SEARCH_ORIGIN??defaultPilotOrigin);
  const authOrigin=env.UDI_AUTH_ORIGIN;
  let authUrl=null;
  if(authOrigin===approvedOrigin)throw new TypeError('The pilot and auth origins must be separate');
  if(authVariables.every(name=>env[name])) {
    validatePilotConfig({authOrigin,publishableKey:env.UDI_AUTH_PUBLISHABLE_KEY,approvedOrigin});
    authUrl=new URL('/auth/v1/otp',authOrigin);
  }
  const searchUrl=new URL('/api/v1/search',approvedOrigin);
  const signal=AbortSignal.timeout(7000);
  const send=(url,options)=>fetchImpl(url,{...options,signal,redirect:'error',credentials:'omit',cache:'no-store'});
  async function checkAuthProject() {
    try {
      const response=await send(new URL('/auth/v1/settings',authOrigin),{
        method:'GET',headers:{apikey:env.UDI_AUTH_PUBLISHABLE_KEY,Accept:'application/json'},
      });
      if(!response.ok||response.redirected||!/^application\/json(?:\s*;|$)/i.test(response.headers.get('Content-Type')??'')){
        void response.body?.cancel().catch(()=>{});
        return false;
      }
      return (await response.json())?.external?.email===true;
    } catch {return false;}
  }
  const authProject=authUrl?checkAuthProject():null;
  const preflight=async(url,origin,required,{allowWildcard=false,request=send}={})=>{
    try {
      const response=await request(url,{method:'OPTIONS',headers:{Origin:origin,
        'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':required.join(', ')}});
      void response.body?.cancel().catch(()=>{});
      const allowed=response.headers.get('Access-Control-Allow-Origin');
      const methods=csv(response.headers.get('Access-Control-Allow-Methods'));
      const headers=csv(response.headers.get('Access-Control-Allow-Headers'));
      return response.ok&&!response.redirected&&(allowed===origin||(allowWildcard&&allowed==='*'))
        && (methods.includes('post')||(allowWildcard&&methods.includes('*')))
        && (required.every(header=>headers.includes(header))||(allowWildcard&&headers.includes('*')));
    } catch {return false;}
  };
  const rejectsInvalidSession=async(origin,request,authorization)=>{
    try {
      const response=await request(searchUrl,{method:'POST',headers:{Origin:origin,Authorization:authorization,
        'Content-Type':'application/json'},body:'{}'});
      if(response.status!==401||response.redirected||response.headers.get('Access-Control-Allow-Origin')!==origin
        ||!/^application\/vnd\.udi\.deals\.v1\+json(?:;|$)/i.test(response.headers.get('Content-Type')??'')) {
        void response.body?.cancel().catch(()=>{});
        return false;
      }
      return (await response.json())?.kind==='authentication-required';
    } catch {return false;}
  };
  return Promise.all(platforms.map(async([platform,origin])=>{
    const workerNetworkErrors=new Set();
    const sendWorker=async(url,options)=>{
      try {
        return await send(url,options);
      } catch(error) {
        const code=error?.cause?.code;
        workerNetworkErrors.add(code==='ENOTFOUND'||code==='EAI_AGAIN'?'dns'
          :signal.aborted||code==='UND_ERR_CONNECT_TIMEOUT'?'timeout':'connection');
        throw error;
      }
    };
    const [authProjectReady,authCors,searchCors,protectedSearch,authRoundTrip]=await Promise.all([
      authProject,
      authUrl?preflight(authUrl,origin,['apikey','content-type'],{allowWildcard:true}):null,
      preflight(searchUrl,origin,['authorization','content-type','accept'],{request:sendWorker}),
      rejectsInvalidSession(origin,sendWorker,'invalid'),
      // This deliberately invalid value reaches the Worker’s upstream session check.
      rejectsInvalidSession(origin,sendWorker,invalidBearer),
    ]);
    return {platform,authProjectReady,authCors,searchCors,protectedSearch,authRoundTrip,
      ...(workerNetworkErrors.size?{workerNetworkErrors:[...workerNetworkErrors].sort()}: {})};
  }));
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url) {
  try {
    const checks=await checkRemotePilot(process.env);
    console.log(JSON.stringify({checks,scope:'HTTPS and invalid-session preflight; no sign-in or offer calls'}));
    const missing=authVariables.filter(name=>!process.env[name]);
    if(missing.length)console.error('Für den Supabase-Check fehlen '+missing.join(' und ')+'.');
    else if(checks.some(check=>!check.authProjectReady))console.error('Supabase hat den öffentlichen Schlüssel und die E-Mail-Anmeldung für dieses Projekt nicht bestätigt.');
    if(checks.some(check=>check.protectedSearch&&!check.authRoundTrip))console.error('Der Worker konnte den ungültigen Sitzungstoken nicht wie erwartet ablehnen. Prüfe seine Verbindung zur Sitzungsprüfung.');
    if(checks.some(check=>!check.authProjectReady||!check.authCors||!check.searchCors||!check.protectedSearch||!check.authRoundTrip))process.exitCode=1;
  } catch {
    console.error('Die freigegebenen HTTPS- und Auth-Einstellungen für den UDI-Pilot fehlen oder sind ungültig.');
    process.exitCode=1;
  }
}
