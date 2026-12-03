import assert from 'node:assert/strict';
import {once} from 'node:events';
import test from 'node:test';
import {checkRemotePilot} from '../scripts/remote-pilot-check.mjs';
import {createSearchService} from '../scripts/search-service.mjs';

const env={UDI_AUTH_ORIGIN:'https://abcdefghijklmnopqrst.supabase.co',
  UDI_AUTH_PUBLISHABLE_KEY:'sb_publishable_fixtureKey12',
  UDI_PILOT_SEARCH_ORIGIN:'https://udi.example.test'};

test('the remote preflight covers both real UDI origin policies without a token, OTP or offer lookup',async t=>{
  const service=createSearchService({mode:'pilot',authenticate:()=>assert.fail('No valid credential is sent'),
    search:()=>assert.fail('Preflight must not use account quota or call a merchant')});
  service.listen(0,'127.0.0.1');
  await once(service,'listening');
  t.after(()=>new Promise(resolve=>service.close(resolve)));
  const seen=[];
  const checks=await checkRemotePilot(env,{fetchImpl:async(url,options)=>{
    assert.equal(url.protocol,'https:');
    assert.equal(options.redirect,'error');
    assert.equal(options.credentials,'omit');
    const headers=new Headers(options.headers);
    assert(!headers.has('apikey')&&!headers.has('cookie'));
    assert.notEqual(headers.get('authorization')?.startsWith('Bearer '),true);
    seen.push([url.origin,url.pathname,options.method,headers.get('origin')]);
    if(url.origin===env.UDI_AUTH_ORIGIN){
      assert.equal(options.method,'OPTIONS');
      assert.equal(url.pathname,'/auth/v1/otp');
      return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':'*',
        'Access-Control-Allow-Methods':'POST, GET','Access-Control-Allow-Headers':'apikey, content-type, x-client-info'}});
    }
    assert.equal(url.origin,env.UDI_PILOT_SEARCH_ORIGIN);
    return fetch('http://127.0.0.1:'+service.address().port+url.pathname,options);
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
