import assert from 'node:assert/strict';
import {readFile,lstat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {appFiles} from './public-files.mjs';
import {nativePilotProfile} from './native-pilot-config.mjs';

const config=JSON.parse(await readFile(new URL('../capacitor.config.json',import.meta.url),'utf8'));
assert.equal(config.webDir,'native-dist');assert.equal(config.server.cleartext,false);
assert(!config.server.url&&!config.server.allowNavigation);assert.equal(config.loggingBehavior,'none');
assert.deepEqual(config.includePlugins,['@capacitor/app','@capacitor/preferences']);
assert.equal(config.plugins.App.disableBackButtonHandler,true);
assert.deepEqual(JSON.parse(await readFile(new URL('../android/app/src/main/assets/capacitor.plugins.json',import.meta.url),'utf8')),[
  {pkg:'@capacitor/app',classpath:'com.capacitorjs.plugins.app.AppPlugin'},
  {pkg:'@capacitor/preferences',classpath:'com.capacitorjs.plugins.preferences.PreferencesPlugin'}
]);
assert.deepEqual(JSON.parse(await readFile(new URL('../ios/App/App/capacitor.config.json',import.meta.url),'utf8')).packageClassList,['AppPlugin','PreferencesPlugin']);
const destinations=['android/app/src/main/assets/public/','ios/App/App/public/'];
const files=appFiles.map(([file])=>file).filter(file=>file!=='observations.json');
const profile=nativePilotProfile(process.env);
const transport='native-fixture-transport.mjs';
const usbFiles=['native-usb-catalog.mjs','native-usb-catalog-address.mjs'];
if(profile.fixture)files.push(transport);
if(profile.usbCatalog)files.push(...usbFiles);
for(const file of files) {
  const original=await readFile(new URL('../native-dist/'+file,import.meta.url));
  for(const destination of destinations)assert.equal(createHash('sha256').update(await readFile(new URL('../'+destination+file,import.meta.url))).digest('hex'),createHash('sha256').update(original).digest('hex'),destination+file);
}
for(const destination of ['native-dist/',...destinations]) {
  const index=await readFile(new URL('../'+destination+'index.html',import.meta.url),'utf8');
  assert(index.includes('name="udi-runtime" content="native"'));assert(index.includes('connect-src '+profile.connectSrc+';'));
  if(profile.meta)assert(index.includes(profile.meta));
  else assert(!index.includes('name="udi-native-pilot"'));
  assert.equal(index.includes('name="udi-native-fixture"'),Boolean(profile.fixture));
  assert.equal(index.includes('name="udi-native-usb-catalog"'),Boolean(profile.usbCatalog));
  if(!profile.usbCatalog)for(const file of usbFiles)await assert.rejects(lstat(new URL('../'+destination+file,import.meta.url)),{code:'ENOENT'});
  const signIn=await readFile(new URL('../'+destination+'pilot-sign-in.mjs',import.meta.url),'utf8');
  assert.equal(signIn.includes(`from './${transport}'`),Boolean(profile.fixture));
  if(profile.usbCatalog)assert(!signIn.includes('123456')&&!signIn.includes('@udi.test'));
  if(!profile.fixture)await assert.rejects(lstat(new URL('../'+destination+transport,import.meta.url)),{code:'ENOENT'});
  assert(index.includes('data-native-ui=""'));
  await assert.rejects(lstat(new URL('../'+destination+'observations.json',import.meta.url)),{code:'ENOENT'});
}
const manifest=await readFile(new URL('../android/app/src/main/AndroidManifest.xml',import.meta.url),'utf8');
for(const file of ['android/capacitor-cordova-android-plugins/build.gradle','android/capacitor-cordova-android-plugins/cordova.variables.gradle'])assert((await readFile(new URL('../'+file,import.meta.url),'utf8')).length>0,'Missing generated Android build input: '+file);
assert(manifest.includes('android:allowBackup="false"'));assert(manifest.includes('android:usesCleartextTraffic="false"'));
assert(manifest.includes('android.permission.RECORD_AUDIO')&&manifest.includes('android.speech.RecognitionService'));
assert(manifest.includes('android:scheme="stream.soundweave.udi" android:host="auth" android:path="/callback"'));
const speechInfo=await readFile(new URL('../ios/App/App/Info.plist',import.meta.url),'utf8');
assert(speechInfo.includes('NSMicrophoneUsageDescription')&&speechInfo.includes('NSSpeechRecognitionUsageDescription'));
assert(/<key>CFBundleURLSchemes<\/key>\s*<array>\s*<string>stream\.soundweave\.udi<\/string>/.test(speechInfo));
assert(!speechInfo.includes('NSAppTransportSecurity'));
assert(!speechInfo.includes('UDIUseFixtureVault'));
const fixturePlist=new URL('../ios/App/App/Info.fixture.plist',import.meta.url);
if(profile.fixture||profile.usbCatalog) {
  const fixtureInfo=await readFile(fixturePlist,'utf8');
  assert(fixtureInfo.includes('NSAllowsLocalNetworking')&&!fixtureInfo.includes('NSAllowsArbitraryLoads'));
  assert.equal(/<key>UDIUseFixtureVault<\/key>\s*<true\/>/.test(fixtureInfo),Boolean(profile.fixture));
  const fixtureAndroid=await readFile(new URL('../android/app/src/nativeFixture/res/xml/udi_fixture_network_security.xml',import.meta.url),'utf8');
  assert(fixtureAndroid.includes('cleartextTrafficPermitted="false"')&&fixtureAndroid.includes('includeSubdomains="false">localhost<'));
} else await assert.rejects(lstat(fixturePlist),{code:'ENOENT'});
for(const lang of ['de','en']) {
  const purpose=await readFile(new URL('../ios/App/App/'+lang+'.lproj/InfoPlist.strings',import.meta.url),'utf8');
  assert(purpose.includes('NSMicrophoneUsageDescription')&&purpose.includes('NSSpeechRecognitionUsageDescription'));
}
const packageFile=await readFile(new URL('../ios/App/CapApp-SPM/Package.swift',import.meta.url),'utf8');
const deps=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8')).dependencies;
assert(packageFile.includes('exact: "'+deps['@capacitor/ios']+'"'));
assert(packageFile.includes('CapacitorApp')&&packageFile.includes('CapacitorPreferences'));
const privacy=await readFile(new URL('../ios/App/App/PrivacyInfo.xcprivacy',import.meta.url),'utf8');
assert(privacy.includes('NSPrivacyAccessedAPICategoryUserDefaults')&&privacy.includes('CA92.1'));
const project=await readFile(new URL('../ios/App/App.xcodeproj/project.pbxproj',import.meta.url),'utf8');
assert(project.includes('PrivacyInfo.xcprivacy in Resources'));
const definitions=Array.from(project.matchAll(/^\t\t([A-F0-9]{24})(?: \/\*.*?\*\/)? = \{/gm),match=>match[1]);
assert.equal(new Set(definitions).size,definitions.length,'Duplicate Xcode project object identifier');
const icon=await readFile(new URL('../ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png',import.meta.url));
assert.equal(icon.readUInt32BE(16),1024);assert.equal(icon.readUInt32BE(20),1024);assert.equal(icon[25],2,'iOS icon is RGB without alpha channel');
console.log(JSON.stringify({filesPerPlatform:files.length,identicalBundledUi:true,networkDisabled:!profile.meta,
  fixtureOnly:Boolean(profile.fixture),usbCatalog:Boolean(profile.usbCatalog),observationSnapshotsExcluded:true,nativeCompilationVerified:false,deviceParityVerified:false}));
