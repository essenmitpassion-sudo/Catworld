import assert from 'node:assert/strict';
import test from 'node:test';
import {checkPilotSearch,checkRemotePilot} from '../scripts/remote-pilot-check.mjs';
import {createPilotWorker} from '../scripts/cloudflare/pilot-worker.mjs';

const env={UDI_AUTH_ORIGIN:'https://abcdefghijklmnopqrst.supabase.co',
  UDI_AUTH_PUBLISHABLE_KEY:'sb_publishable_fixtureKey12',
  UDI_PILOT_SEARCH_ORIGIN:'https://udi.example.test'};
const diagnosticToken='udi-diagnostic.invalid.session';

test('the signed-in check uses the app contract and records priced and excluded catalogue offers',async()=>{
  const url='https://www.dq-solutions.ch/de/samsung-2-tb-ssd-990-pro-nvme-m-2-ssd-m-2-hs2011';
  const webUrl='https://www.dq-solutions.ch/de/samsung-4-tb-t7-shield-portable-ssd-schwarz-hs4010';
  const token='synthetic.pilot.session';
  const worker=createPilotWorker({
    authenticate: async received => received===token?'fixture':null,
    reserve: async ({sourceId}) => sourceId==='dq-solutions.ch',
    webSearch: async () => [{url:webUrl}],
    fetchMerchant: async merchantUrl => new Response('<script type="application/ld+json">'+JSON.stringify({
      '@type':'Product',url:merchantUrl,mpn:merchantUrl===webUrl?'MU-PE4T0S/EU':'MZ-V9P2T0BW',
      name:merchantUrl===webUrl?'Samsung T7 Shield 4 TB Schwarz':'Samsung 990 PRO 2 TB',
      offers:{'@type':'Offer',url:merchantUrl,price:'439.00',priceCurrency:'CHF',seller:'DQ Solutions',
        availability:'https://schema.org/InStock',itemCondition:'https://schema.org/NewCondition'},
    })+'</script>',{headers:{'Content-Type':'text/html'}}),
  });
  const fetchImpl=async(endpoint,options)=>{
    assert.equal(endpoint,'https://udi.soundweave.stream/api/v1/search');
    assert.equal(options.headers.Origin,'https://localhost');
    assert.equal(options.redirect,'error');
    assert.equal(options.credentials,'omit');
    assert.equal(options.headers.Authorization,'Bearer '+token);
    const response=await worker(new Request(endpoint,options));
    response.headers.set('CF-Ray','dead1234abcd9876-ZRH');
    return response;
  };
  const regular=await checkPilotSearch({UDI_PILOT_ACCESS_TOKEN:token},{mode:'catalog',fetchImpl});
  assert.equal(regular.ok,true);
  assert.equal(regular.status,200);
  assert.equal(regular.sourceMode,'catalog');
  assert.equal(regular.ray,'dead1234abcd9876-ZRH');
  assert.match(regular.requestId,/^[a-f0-9]{32}$/);
  assert.equal(regular.offers[0].url,url);
  assert.equal(regular.offers[0].total,null);
  const strict=await checkPilotSearch({UDI_PILOT_ACCESS_TOKEN:token},{mode:'endprice',fetchImpl});
  assert.equal(strict.ok,true);
  assert.equal(strict.status,200);
  assert.equal(strict.offers.length,0);
  assert.equal(strict.missingCompleteCosts,1);
  const web=await checkPilotSearch({UDI_PILOT_ACCESS_TOKEN:token},{
    mode:'web',query:'Samsung T7 Shield 4 TB schwarz',fetchImpl,
  });
  assert.equal(web.ok,true);
  assert.equal(web.sourceMode,'web');
  assert.equal(web.offers[0].url,webUrl);
  const wrongRoute=await checkPilotSearch({UDI_PILOT_ACCESS_TOKEN:token},{
    mode:'web',query:'Samsung 990 PRO 2 TB',fetchImpl,
  });
  assert.equal(wrongRoute.sourceMode,'catalog');
  assert.equal(wrongRoute.ok,false);
  const wish=await checkPilotSearch({UDI_PILOT_ACCESS_TOKEN:token},{
    mode:'wish',query:'Samsung 990 PRO 2 TB',fetchImpl,
  });
  assert.equal(wish.ok,true);
  assert.equal(wish.sourceMode,'catalog');
  assert(!JSON.stringify({regular,strict,web,wrongRoute}).includes(token));
});

test('the wish probe checks the app calendar contract and records original links',async()=>{
  const token='synthetic.pilot.session';
  const page='https://www.opernhaus.ch/spielplan/kalendarium/';
  const ticket='https://tickets.opernhaus.ch/webshop/webticket/shop?event=123&language=de';
  const date=new Date(Date.now()+86400000).toISOString().slice(0,10);
  const event={'@type':'Event',name:'Konzert',startDate:date+'T19:00',url:page+'konzert/',
    location:{name:'Hauptbühne Opernhaus'}};
  const worker=createPilotWorker({authenticate:async received=>received===token?'fixture':null,
    reserve:async ({sourceId})=>sourceId==='opernhaus.ch',
    fetchMerchant:async url=>{
      assert.equal(url,page+'?filter=3');
      return new Response('<div class="el-eventlistitem"><h2>Konzert</h2><script type="application/ld+json">'
        +JSON.stringify(event)+'</script><a class="brand" href="'+ticket+'">Tickets</a></div>',
      {headers:{'Content-Type':'text/html'}});
    }});
  const result=await checkPilotSearch({UDI_PILOT_ACCESS_TOKEN:token},{mode:'wish',
    query:'Ticket Konzert Zürich Oper',fetchImpl:(url,options)=>worker(new Request(url,options))});
  assert.equal(result.ok,true);
  assert.deepEqual(result.events,[{url:event.url,ticket,start:event.startDate,venue:event.location.name,state:'available'}]);
});

test('the signed-in check refuses invalid settings before network and records rejection without raw data',async()=>{
  const fetchImpl=()=>assert.fail('A session must never go to a different host');
  await assert.rejects(checkPilotSearch({UDI_PILOT_ACCESS_TOKEN:'bad'},{mode:'catalog',fetchImpl}));
  await assert.rejects(checkPilotSearch({...env,UDI_PILOT_ACCESS_TOKEN:'synthetic.pilot.session'},{mode:'catalog',fetchImpl}));
  await assert.rejects(checkPilotSearch({UDI_PILOT_ACCESS_TOKEN:'synthetic.pilot.session'},{mode:'web',fetchImpl}));
  const result=await checkPilotSearch({UDI_PILOT_ACCESS_TOKEN:'synthetic.pilot.session'},{mode:'catalog',
    fetchImpl:()=>new Response('private account details',{status:401,headers:{'CF-Ray':'not a Ray'}})});
  assert.equal(result.ok,false);
  assert.equal(result.status,401);
  assert.equal(result.kind,'authentication-expired');
  assert.equal(result.ray,null);
  assert(!JSON.stringify(result).includes('private account details'));
  for(const value of ['provider-disabled','private query text']) {
    const gap=await checkPilotSearch({UDI_PILOT_ACCESS_TOKEN:'synthetic.pilot.session'},{mode:'web',
      query:'65 Zoll OLED TV',fetchImpl:()=>new Response(null,{status:422,headers:{'X-UDI-Search-Reason':value}})});
    assert.equal(gap.kind,'outside-catalog');
    assert.equal(gap.reason,value==='provider-disabled'?value:undefined);
    assert(Number.isInteger(gap.elapsedMs)&&gap.elapsedMs>=0);
  }
});

test('the remote preflight validates the publishable key once and covers both Worker origins without an OTP or offer lookup',async()=>{
  const checkedTokens=[];
  const worker=createPilotWorker({authenticate:(token)=>{
    checkedTokens.push(token);
    return null;
  },
    reserve:()=>assert.fail('Preflight must not use merchant budget'),
    fetchMerchant:()=>assert.fail('Preflight must not call a merchant')});
  const seen=[];
  const checks=await checkRemotePilot(env,{fetchImpl:async(url,options)=>{
    assert.equal(url.protocol,'https:');
    assert.equal(options.redirect,'error');
    assert.equal(options.credentials,'omit');
    const headers=new Headers(options.headers);
    assert(!headers.has('cookie'));
    if(options.method==='POST')assert(['invalid',`Bearer ${diagnosticToken}`].includes(headers.get('authorization')));
    else assert.equal(headers.get('authorization'),null);
    seen.push([url.origin,url.pathname,options.method,headers.get('origin')]);
    if(url.origin===env.UDI_AUTH_ORIGIN&&url.pathname==='/auth/v1/settings'){
      assert.equal(options.method,'GET');
      assert.equal(headers.get('apikey'),env.UDI_AUTH_PUBLISHABLE_KEY);
      return Response.json({external:{email:true}});
    }
    assert(!headers.has('apikey'));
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
    {platform:'Android',authProjectReady:true,authCors:true,searchCors:true,protectedSearch:true,authRoundTrip:true},
    {platform:'iOS',authProjectReady:true,authCors:true,searchCors:true,protectedSearch:true,authRoundTrip:true},
  ]);
  assert.deepEqual(new Set(seen.map(row=>row[3]).filter(Boolean)),new Set(['https://localhost','capacitor://localhost']));
  assert.equal(seen.length,9);
  assert.deepEqual(checkedTokens,[diagnosticToken,diagnosticToken]);
  assert.equal(seen.filter(row=>row[1]==='/auth/v1/settings').length,1);
});

test('an upstream authentication failure is visible even when the early protection check passes',async()=>{
  const worker=createPilotWorker({authenticate:()=>{throw new TypeError('upstream fetch failed');},
    reserve:()=>assert.fail('Preflight must not use merchant budget'),
    fetchMerchant:()=>assert.fail('Preflight must not call a merchant')});
  const checks=await checkRemotePilot({}, {fetchImpl:(url,options)=>worker(new Request(url,options))});
  assert(checks.every(item=>item.searchCors&&item.protectedSearch&&item.authRoundTrip===false));
});

test('working CORS does not mark an invalid key or disabled email sign-in as ready',async()=>{
  for(const settings of [
    ()=>Response.json({message:'Invalid API key'},{status:401}),
    ()=>Response.json({external:{email:false}}),
  ]) {
    const checks=await checkRemotePilot(env,{fetchImpl:async(url,options)=>{
      if(url.pathname==='/auth/v1/settings')return settings();
      if(options.method==='OPTIONS')return new Response(null,{status:204,headers:{
        'Access-Control-Allow-Origin':options.headers.Origin,'Access-Control-Allow-Methods':'POST',
        'Access-Control-Allow-Headers':'authorization, apikey, accept, content-type'}});
      return Response.json({kind:'authentication-required'},{status:401,headers:{
        'Access-Control-Allow-Origin':options.headers.Origin,'Content-Type':'application/vnd.udi.deals.v1+json'}});
    }});
    assert(checks.every(item=>item.authProjectReady===false&&item.authCors&&item.searchCors&&item.protectedSearch));
  }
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
    if(options.method==='POST')assert(['invalid',`Bearer ${diagnosticToken}`].includes(headers.get('authorization')));
    else assert.equal(headers.get('authorization'),null);
    seen.push(options.method);
    const cors={'Access-Control-Allow-Origin':headers.get('origin'),
      'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'authorization, accept, content-type'};
    return options.method==='OPTIONS'?new Response(null,{status:204,headers:cors}):
      Response.json({kind:'authentication-required'},{status:401,
        headers:{...cors,'Content-Type':'application/vnd.udi.deals.v1+json'}});
  }});
  assert.deepEqual(seen.sort(),['OPTIONS','OPTIONS','POST','POST','POST','POST']);
  assert.deepEqual(checks,[
    {platform:'Android',authProjectReady:null,authCors:null,searchCors:true,protectedSearch:true,authRoundTrip:true},
    {platform:'iOS',authProjectReady:null,authCors:null,searchCors:true,protectedSearch:true,authRoundTrip:true},
  ]);
});

test('reports a Worker DNS failure without printing fetch error details',async()=>{
  const checks=await checkRemotePilot({}, {fetchImpl:async()=>{
    throw new TypeError('private request details',{cause:{code:'ENOTFOUND'}});
  }});
  assert(checks.every(item=>item.authCors===null&&!item.searchCors&&!item.protectedSearch&&
    item.workerNetworkErrors.join()==='dns'));
});
