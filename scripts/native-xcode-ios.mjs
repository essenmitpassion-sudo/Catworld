export function runIosTestPhases({ project, udid, derivedData, resultBundle, fixture }, runPhase) {
  const common = [
    '-project', project, '-scheme', 'App',
    '-destination', 'platform=iOS Simulator,id=' + udid,
    '-derivedDataPath', derivedData, '-parallel-testing-enabled', 'NO',
    // Keep local signing enabled for the fixture's Simulator Keychain test.
    ...(fixture ? ['CODE_SIGN_IDENTITY=-', 'UDI_INFOPLIST_FILE=App/Info.fixture.plist'] : ['CODE_SIGNING_ALLOWED=NO']),
  ];
  const prepared = runPhase('build-for-testing', common, 300_000);
  if (prepared.error || prepared.status !== 0) {
    const reason = prepared.error?.code ?? prepared.signal ?? prepared.status;
    throw new Error('iOS build-for-testing failed: ' + reason, { cause: prepared.error });
  }
  const testMethod = fixture
    ? 'testProtectedFixtureSearchAndRestoration'
    : 'testUnconnectedSearchAndPersistenceInBothLanguages';
  return runPhase('test-without-building', [
    ...common, '-resultBundlePath', resultBundle, '-only-testing:UDIFlowTests/UDIFlowTests/' + testMethod,
  ], 480_000);
}
