
import {createServer} from 'node:http';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {createOfferSearch} from './offer-search.mjs';
import {braveSearch,braveRequestUsdMicros} from './brave-search.mjs';
import {readServiceRequest,serializeScanReply} from './service-contract.mjs';
import {pageVerifier} from './verification.mjs';
import {pilotSourceDomains,sources} from './sources.mjs';
import {usbCatalogHeader,usbCatalogPath,usbCatalogPort} from './native-usb-catalog-address.mjs';

async function readBody(request) {
  const chunks=[];
  let size=0;
  for await(const chunk of request) {
    size+=chunk.length;
    if(size>2048)throw new Error('Oversized request');
    chunks.push(chunk);
  }
  return readServiceRequest(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks))));
}

export function createUsbCatalogService({verify=pageVerifier(pilotSourceDomains),webSearch=null}={}) {
  const excludedSources=sources.filter(source=>!pilotSourceDomains.includes(source.id)).map(source=>source.id);
  const search=createOfferSearch({verify,webSearch,excludedSources});
  let running=false,calls=0,windowEnds=0;
  return createServer({requestTimeout:8000,headersTimeout:2500,maxHeaderSize:4096},async(request,response)=>{
    const send=(status,payload)=>{
      if(response.destroyed||response.writableEnded)return;
      response.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store',
        'X-Content-Type-Options':'nosniff','Connection':'close'}).end(JSON.stringify(payload));
    };
    const reject=status=>send(status,{kind:'unavailable'});
    const port=response.socket?.localPort;
    if(request.socket.remoteAddress!=='127.0.0.1'
      || !['127.0.0.1:'+port,'localhost:'+port].includes(request.headers.host)
      || ['origin','sec-fetch-site','cookie','authorization'].some(name=>request.headers[name]!==undefined))return reject(403);
    if(request.url!==usbCatalogPath||request.method!=='POST')return reject(404);
    if(request.headers[usbCatalogHeader.toLowerCase()]!=='1'
      || !/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers['content-type']??''))return reject(403);
    const now=performance.now();
    if(now>=windowEnds){calls=0;windowEnds=now+60000;}
    if(running||calls>=10)return reject(429);
    calls++;
    running=true;
    const controller=new AbortController();
    response.once('close',()=>controller.abort());
    const timer=setTimeout(()=>{reject(504);controller.abort();request.destroy();},8000);
    try {
      let envelope;
      try {envelope=await readBody(request);} catch {return reject(400);}
      const {input,requestId}=envelope;
      const result=await search(input,{subject:'local-usb-catalog',requestId,signal:controller.signal});
      if(result.kind==='outside-catalog')return send(422,{kind:'outside-catalog'});
      if(result.kind==='unavailable')return reject(503);
      const reply=serializeScanReply(result,envelope);
      if(Buffer.byteLength(JSON.stringify(reply))>65536)return reject(503);
      send(200,reply);
    } catch {
      reject(controller.signal.aborted?504:503);
    } finally {
      clearTimeout(timer);
      running=false;
    }
  });
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url) {
  const env=process.env;
  let budget,webSearch=null;
  if(env.UDI_BRAVE_API_KEY) {
    const {openProviderBudget}=await import('./provider-budget.mjs');
    try {
      budget=openProviderBudget({databasePath:env.UDI_BRAVE_BUDGET_DB,
        monthlyMicros:Number(env.UDI_BRAVE_MONTH_USD_MICROS),requestMicros:braveRequestUsdMicros});
      webSearch=braveSearch({apiKey:env.UDI_BRAVE_API_KEY,budget});
    } catch {
      budget?.close();
      console.error('UDI-USB-Katalog braucht eine gültige Brave-Konfiguration und ein separates Betreiberbudget.');
      process.exit(1);
    }
  }
  const server=createUsbCatalogService({webSearch});
  server.once('close',()=>budget?.close());
  server.once('error',()=>{budget?.close();console.error('UDI-USB-Katalog konnte nicht starten.');process.exitCode=1;});
  server.listen(usbCatalogPort,'127.0.0.1',()=>console.log('UDI-USB-Katalog auf 127.0.0.1:'+usbCatalogPort));
}
