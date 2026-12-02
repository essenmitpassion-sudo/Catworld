
import {parseUsbDealReply,prepareSearch} from './deal-contract.mjs';

import {usbCatalogHeader,usbCatalogPath,usbCatalogPort} from './native-usb-catalog-address.mjs';

const failures={
  400:'invalid', 422:'outside-catalog', 429:'busy', 504:'timeout',
};

export function usbCatalogClient(bridge) {
  const http=bridge?.Plugins?.CapacitorHttp;
  if(typeof http?.request!=='function')return null;
  const url='http://localhost:'+usbCatalogPort+usbCatalogPath;
  return Object.freeze({
    async search(input,{signal}={}) {
      let prepared;
      try {prepared=prepareSearch(input);}
      catch {return {kind:'invalid'};}
      if(signal?.aborted)return {kind:'cancelled'};
      const requestId=globalThis.crypto.randomUUID().replaceAll('-','');
      let reply;
      try {
        reply=await http.request({url,method:'POST',data:{...prepared,schemaVersion:1,requestId},
          headers:{'Content-Type':'application/json',[usbCatalogHeader]:'1'},
          responseType:'json',connectTimeout:2000,readTimeout:9000,disableRedirects:true});
      } catch {return {kind:signal?.aborted?'cancelled':'network-error'};}
      if(signal?.aborted)return {kind:'cancelled'};
      if(reply?.url!==url || !Number.isInteger(reply.status))return {kind:'invalid-response'};
      if(reply.status>=300 && reply.status<400)return {kind:'invalid-response'};
      if(reply.status!==200)return {kind:failures[reply.status]??'unavailable'};
      try {
        if(new TextEncoder().encode(JSON.stringify(reply.data)).length>65536)return {kind:'invalid-response'};
        return await parseUsbDealReply(reply.data,prepared,requestId,signal);
      } catch {return {kind:'invalid-response'};}
    },
  });
}
