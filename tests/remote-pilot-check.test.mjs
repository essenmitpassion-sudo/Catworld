import assert from 'node:assert/strict';
import test from 'node:test';
import {checkRemotePilot} from '../scripts/remote-pilot-check.mjs';
import {createPilotWorker} from '../scripts/cloudflare/pilot-worker.mjs';

const env={UDI_AUTH_ORIGIN:'https://abcdefghijklmnopqrst.supabase.co',
  UDI_AUTH_PUBLISHABLE_KEY:'sb_publishable_fixtureKey12',
  UDI_PILOT_SEARCH_ORIGIN:'https://udi.example.test'};

test('the remote preflight covers both Worker origin policies without a token, OTP or offer lookup',async()=>{
  const worker=createPilotWorker({authenticate:()=>assert.fail('No valid credential is sent'),
    reserve:()=>assert.fail('Preflight must not use merchant budget'),
    fetchMerchant:()=>assert.fail('Preflight must not call a merchant')});
  const seen=[];
  const checks=await checkRemotePilot(env,{fetchImpl:async(url,options)=>{
    assert.equal(url.protocol,'https:');
    assert.equal(options.redirect,'error');
    assert.equal(options.credentials,'omit');
    const headers=new Headers(options.headers);
    assert(!headers.has('apikey')&&!headers.has('cookie'));
    assert.equal(headers.get('authorization'),options.method==='POST'?'invalid':null);
    seen.push([url.origin,url.pathname,options.method,headers.get('origin')]);
    if(url.origin===env.UDI_AUTH_ORIGIN){
      assert.equal(options.method,'OPTIONS');
      assert.equal(url.pathname,'/auth/v1/otp');
      return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':'*',
        'Access-Control-Allow-Methods':'POST, GET','Access-Control-Allow-Headers':'apikey, content-type, x-client-info'}});
    }
    assert.equal(url.origin,env.UDI_PILOT_SEARCH_ORIGIN);
    return worker(new Request(url,options));
  }});
  assert.deepEqual(checks,[
    {platform:'Android',authCors:true,searchCors:true,protectedSearch:true},
    {platform:'iOS',authCors:true,searchCors:true,protectedSearch:true},
  ]);
  assert.deepEqual(new Set(seen.map(row=>row[3])),new Set(['https://localhost','capacitor://localhost']));
  assert.equal(seen.length,6);
});

test('invalid configuration and a generic gateway error cannot be mistaken for a ready UDI pilot',async()=>{
  await assert.rejects(checkRemotePilot({...env,UDI_PILOT_SEARCH_ORIGIN:'http://127.0.0.1:4188'},
    {fetchImpl:()=>assert.fail('Unapproved endpoint must be rejected locally')}));
  const failures=await checkRemotePilot(env,{fetchImpl:async(url,options)=>{
    if(options.method==='POST')return new Response('Sign in to hosting',{status:401,headers:{'Content-Type':'text/html'}});
    return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':'*',
      'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'authorization, apikey, accept, content-type'}});
  }});
  assert(failures.every(item=>item.authCors&&!item.searchCors&&!item.protectedSearch));
});

test('the Worker can be verified before setting up the local Supabase profile',async()=>{
  const seen=[];
  const checks=await checkRemotePilot({}, {fetchImpl:async(url,options)=>{
    assert.equal(url.href,'https://udi.soundweave.stream/api/v1/search');
    const headers=new Headers(options.headers);
    assert(!headers.has('apikey')&&!headers.has('cookie'));
    assert.equal(headers.get('authorization'),options.method==='POST'?'invalid':null);
    seen.push(options.method);
    const cors={'Access-Control-Allow-Origin':headers.get('origin'),
      'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'authorization, accept, content-type'};
    return options.method==='OPTIONS'?new Response(null,{status:204,headers:cors}):
      Response.json({kind:'authentication-required'},{status:401,
        headers:{...cors,'Content-Type':'application/vnd.udi.deals.v1+json'}});
  }});
  assert.deepEqual(seen.sort(),['OPTIONS','OPTIONS','POST','POST']);
  assert.deepEqual(checks,[
    {platform:'Android',authCors:null,searchCors:true,protectedSearch:true},
    {platform:'iOS',authCors:null,searchCors:true,protectedSearch:true},
  ]);
});

test('reports a Worker DNS failure without printing fetch error details',async()=>{
  const checks=await checkRemotePilot({}, {fetchImpl:async()=>{
    throw new TypeError('private request details',{cause:{code:'ENOTFOUND'}});
  }});
  assert(checks.every(item=>item.authCors===null&&!item.searchCors&&!item.protectedSearch&&
    item.workerNetworkErrors.join()==='dns'));
});
