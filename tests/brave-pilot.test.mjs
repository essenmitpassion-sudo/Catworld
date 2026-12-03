import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openBravePilot} from '../scripts/brave-pilot.mjs';

const marker='synthetic-token-no-api-access';
const request={query:'External SSD 4 TB',marketId:'CH',domains:['dq-solutions.ch']};

test('a key by itself leaves paid discovery disabled',()=>{
  assert.equal(openBravePilot({UDI_BRAVE_API_KEY:marker}),null);
  assert.throws(()=>openBravePilot({UDI_BRAVE_PILOT_APPROVED:'1'}),/missing/);
});

test('the approved pilot consumes at most four attempts across reopen and month boundaries',async t=>{
  const directory=await mkdtemp(join(tmpdir(),'udi-brave-pilot-'));
  t.after(()=>rm(directory,{recursive:true,force:true}));
  const env={UDI_BRAVE_PILOT_APPROVED:'1',UDI_BRAVE_API_KEY:marker,
    UDI_BRAVE_BUDGET_DB:join(directory,'pilot.sqlite'),UDI_BRAVE_MONTH_USD_MICROS:'5000000'};
  let requests=0, now=Date.parse('2026-11-30T23:59:59Z');
  const observed=[];
  const configuration={now:()=>now,onAttempt:progress=>observed.push(progress),
    fetchImpl:async()=>{
      requests++;
      return requests===1?Response.json({}, {status:503}):Response.json({type:'search',web:{results:[]}});
    }};
  const first=openBravePilot(env,configuration),second=openBravePilot(env,configuration);
  try {
    assert.deepEqual(first.status(),{keyLoaded:true,reserved:0,limit:4});
    assert.equal(requests,0,'checking local readiness cannot call the provider');
    await assert.rejects(first.search(request),/provider unavailable/);
    assert.equal(requests,1,'a failed call is never retried automatically');
    await second.search(request);
  } finally {
    first.close();
    second.close();
  }
  now+=1000;
  const reopened=openBravePilot(env,configuration);
  try {
    assert.deepEqual(reopened.status(),{keyLoaded:true,reserved:2,limit:4});
    await reopened.search(request);
    await reopened.search(request);
    await assert.rejects(reopened.search(request),/budget exhausted/);
    assert.deepEqual(reopened.status(),{keyLoaded:true,reserved:4,limit:4});
    assert.equal(requests,4);
    assert.deepEqual(observed.map(state=>state.reserved),[1,2,3,4]);
    assert(!JSON.stringify(observed).includes(marker));
  } finally {
    reopened.close();
  }
});
