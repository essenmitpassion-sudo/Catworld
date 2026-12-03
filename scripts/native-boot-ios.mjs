import assert from 'node:assert/strict';

export function bootIosSimulator(udid,{run,report=console.log}) {
  assert(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(udid), 'Expected a disposable simulator ID');
  const sim=(args,timeout)=>run('xcrun',['simctl',...args],timeout);
  const ready=['bootstatus',udid,'-b'];

  sim(['boot',udid],120000);
  try {
    return sim(ready,480000);
  } catch (error) {
    if (error.cause?.code!=='ETIMEDOUT') throw error;
    // Keep the same freshly created test device and its initial migration data.
    report('iOS simulator did not become ready in eight minutes. Retrying the same device once.');
  }
  sim(['shutdown',udid],45000);
  sim(['boot',udid],60000);
  return sim(ready,180000);
}
