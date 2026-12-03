import assert from 'node:assert/strict';
import test from 'node:test';
import {bootIosSimulator} from '../scripts/native-boot-ios.mjs';

const udid='6AEC027E-125C-4780-B4BA-5E4F1C4B716C';
const timeout=()=>new Error('bootstatus timed out',{cause:Object.assign(new Error('timed out'),{code:'ETIMEDOUT'})});

function runner(steps) {
  return (command,args,limit)=>{
    assert.equal(command,'xcrun');
    const [action,budget,output]=steps.shift();
    assert.deepEqual(args,['simctl',action,udid,...(action==='bootstatus'?['-b']:[])]);
    assert.equal(limit,budget);
    if(output instanceof Error)throw output;
    return output;
  };
}

test('an ordinary simulator startup is not restarted',()=>{
  const steps=[['boot',120000],['bootstatus',480000,'Ready']];
  assert.equal(bootIosSimulator(udid,{run:runner(steps),report:()=>assert.fail('Unexpected restart')}),'Ready');
  assert.equal(steps.length,0);
});

test('a readiness timeout gives the same disposable simulator one bounded warm restart',()=>{
  const steps=[['boot',120000],['bootstatus',480000,timeout()],
    ['shutdown',45000],['boot',60000],['bootstatus',180000,'Ready after restart']];
  const records=[];
  const result=bootIosSimulator(udid,{run:runner(steps),report:value=>records.push(value)});
  assert.equal(result,'Ready after restart');
  assert.equal(steps.length,0);
  assert.equal(records.length,1);
});

test('other failures propagate and a second timeout does not cause another restart',()=>{
  const nonTimeout=new Error('missing runtime');
  for(const [steps,expected] of [
    [[['boot',120000],['bootstatus',480000,nonTimeout]],nonTimeout],
    [[['boot',120000],['bootstatus',480000,timeout()],['shutdown',45000],['boot',60000],
      ['bootstatus',180000,timeout()]],/timed out/],
  ]) {
    assert.throws(()=>bootIosSimulator(udid,{run:runner(steps),report:()=>{}}),expected);
    assert.equal(steps.length,0);
  }
  assert.throws(()=>bootIosSimulator('all',{run:()=>assert.fail('Invalid device reached simctl')}),/disposable simulator/);
});
