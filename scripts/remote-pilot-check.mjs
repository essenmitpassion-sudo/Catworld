import {pathToFileURL} from 'node:url';
import {validatePilotConfig} from '../src/pilot-session.mjs';

const platforms=[
  ['Android','https://localhost'],
  ['iOS','capacitor://localhost'],
];
const csv=value=>(value??'').split(',').map(entry=>entry.trim().toLowerCase());

export async function checkRemotePilot(env,{fetchImpl=fetch}={}) {
  const {authOrigin,approvedOrigin}=validatePilotConfig({
    authOrigin:env.UDI_AUTH_ORIGIN,publishableKey:env.UDI_AUTH_PUBLISHABLE_KEY,approvedOrigin:env.UDI_PILOT_SEARCH_ORIGIN,
  });
  const authUrl=new URL('/auth/v1/otp',authOrigin);
  const searchUrl=new URL('/api/v1/search',approvedOrigin);
  const signal=AbortSignal.timeout(7000);
  const send=(url,options)=>fetchImpl(url,{...options,signal,redirect:'error',credentials:'omit',cache:'no-store'});
  const preflight=async(url,origin,required,allowWildcard=false)=>{
    try {
      const response=await send(url,{method:'OPTIONS',headers:{Origin:origin,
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
  const rejectsInvalidSession=async origin=>{
    try {
      // A deliberately invalid scheme hits the UDI gate without a user token.
      const response=await send(searchUrl,{method:'POST',headers:{Origin:origin,Authorization:'invalid',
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
    const [authCors,searchCors,protectedSearch]=await Promise.all([
      preflight(authUrl,origin,['apikey','content-type'],true),
      preflight(searchUrl,origin,['authorization','content-type','accept']),
      rejectsInvalidSession(origin),
    ]);
    return {platform,authCors,searchCors,protectedSearch};
  }));
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url) {
  try {
    const checks=await checkRemotePilot(process.env);
    console.log(JSON.stringify({checks,scope:'HTTPS preflight only; no account or offer calls'}));
    if(checks.some(check=>!check.authCors||!check.searchCors||!check.protectedSearch))process.exitCode=1;
  } catch {
    console.error('Die freigegebenen HTTPS- und Auth-Einstellungen für den UDI-Pilot fehlen oder sind ungültig.');
    process.exitCode=1;
  }
}
