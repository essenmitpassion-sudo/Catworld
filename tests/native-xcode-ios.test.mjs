import assert from 'node:assert/strict';
import test from 'node:test';
import { runIosTestPhases } from '../scripts/native-xcode-ios.mjs';

const options = {
  project: '/runner/ios/App.xcodeproj', udid: '6AEC027E-125C-4780-B4BA-5E4F1C4B716C',
  derivedData: '/runner/temp/udi-ios', resultBundle: '/runner/temp/udi-flow.xcresult',
  fixture: true,
};

test('the existing native assertions run without spending their deadline on Xcode preparation', () => {
  const phases = [];
  const passed = { status: 0 };
  const result = runIosTestPhases(options, (phase, args, timeout) => {
    phases.push({ phase, args, timeout });
    return passed;
  });
  assert.equal(result, passed);
  const [build, test] = phases;
  assert.deepEqual(phases.map(phase => phase.phase), ['build-for-testing', 'test-without-building']);
  assert.equal(build.timeout, 300_000);
  assert.equal(test.timeout, 480_000);
  const common = [
    '-project', options.project, '-scheme', 'App',
    '-destination', 'platform=iOS Simulator,id=' + options.udid,
    '-derivedDataPath', options.derivedData, '-parallel-testing-enabled', 'NO',
    'CODE_SIGN_IDENTITY=-', 'UDI_INFOPLIST_FILE=App/Info.fixture.plist',
  ];
  assert.deepEqual(build.args, common);
  assert.deepEqual(test.args, [...common, '-resultBundlePath', options.resultBundle,
    '-only-testing:UDIFlowTests/UDIFlowTests/testProtectedFixtureSearchAndRestoration']);
});

test('a failed build stops the test and a standard test keeps its own assertions', () => {
  const failed = { status: null, error: Object.assign(new Error('timed out'), { code: 'ETIMEDOUT' }) };
  assert.throws(() => runIosTestPhases({ ...options, fixture: false }, (phase, args) => {
    assert.equal(phase, 'build-for-testing');
    assert.equal(args.some(arg => arg.includes('fixture.plist')), false);
    return failed;
  }), /build-for-testing.*ETIMEDOUT/);

  runIosTestPhases({ ...options, fixture: false }, (phase, args) => {
    assert.ok(args.includes('CODE_SIGNING_ALLOWED=NO'));
    assert.ok(!args.includes('CODE_SIGN_IDENTITY=-'));
    if (phase === 'test-without-building') {
      assert.ok(args.includes('-only-testing:UDIFlowTests/UDIFlowTests/testUnconnectedSearchAndPersistenceInBothLanguages'));
    }
    return { status: 0 };
  });
});
