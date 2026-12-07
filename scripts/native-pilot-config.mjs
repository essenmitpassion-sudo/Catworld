import {validatePilotConfig} from '../src/pilot-session.mjs';

export function nativePilotProfile(env) {
  const fixture=env.UDI_NATIVE_FIXTURE==='1';
  const usbCatalog=env.UDI_NATIVE_USB_CATALOG==='1';
  const pilot=env.UDI_NATIVE_PILOT==='1';
  if(Number(fixture)+Number(usbCatalog)+Number(pilot)>1)throw new Error('Choose only one native profile');
  if(usbCatalog)return {connectSrc:"'none'",meta:'<meta name="udi-native-usb-catalog" content="live">',usbCatalog:true};
  if(fixture) {
    return {connectSrc:"'none'",meta:'<meta name="udi-native-fixture" content="test">\n<meta name="udi-native-pilot" content="fixture">',fixture:true};
  }
  if(env.UDI_NATIVE_PILOT!=='1')return {connectSrc:"'none'",meta:''};
  const {authOrigin,publishableKey,approvedOrigin}=validatePilotConfig({
    authOrigin:env.UDI_AUTH_ORIGIN,
    publishableKey:env.UDI_AUTH_PUBLISHABLE_KEY,
    approvedOrigin:env.UDI_PILOT_SEARCH_ORIGIN,
  });
  const connectSrc=authOrigin+' '+approvedOrigin;
  const deviceSearches=approvedOrigin==='https://udi.soundweave.stream'?' data-device-searches=""':'';
  const openProducts=env.UDI_NATIVE_OPEN_PRODUCTS==='1'?' data-open-products=""':'';
  const productComparison=env.UDI_NATIVE_PRODUCT_COMPARISON==='1'?' data-product-comparison=""':'';
  // The validator accepts canonical HTTPS origins and a public key alphabet.
  const meta=`<meta name="udi-native-pilot" data-sign-in="magic-link" data-auth-origin="${authOrigin}" data-publishable-key="${publishableKey}" data-approved-origin="${approvedOrigin}"${deviceSearches}${openProducts}${productComparison}>`;
  return {connectSrc,meta};
}
