import {writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {Parser} from 'htmlparser2';
import {isMixelProduct} from './offer-evidence.mjs';
import {comparisonSource} from '../src/product-comparison.mjs';

const maxBytes=8_000_000;

export async function sampleMixelIndex(part,{fetchImpl=fetch}={}) {
  if(!Number.isInteger(part)||part<1||part>99)throw new Error('Invalid MIXEL sitemap part');
  const source='https://shop.mixel.ch/sitemap-products-'+part+'.xml';
  return sampleProductIndex(source,isMixelProduct,fetchImpl);
}

export async function sampleOfficemarktIndex(part,{fetchImpl=fetch}={}) {
  if(!Number.isInteger(part)||part<1||part>9999)throw new Error('Invalid Officemarkt sitemap part');
  const source='https://officemarkt.ch/product-sitemap'+part+'.xml';
  return sampleProductIndex(source,url=>comparisonSource(url)?.id==='officemarkt.ch',fetchImpl);
}

async function sampleProductIndex(source,admit,fetchImpl) {
  const response=await fetchImpl(source,{method:'GET',redirect:'manual',credentials:'omit',signal:AbortSignal.timeout(8000)});
  if(response.status!==200||response.redirected||!response.body
    ||!/^(?:application|text)\/xml(?:;|$)/i.test(response.headers.get('Content-Type')??''))throw new Error('Product sitemap unavailable');
  const reader=response.body.getReader();
  const decoder=new TextDecoder('utf-8',{fatal:true});
  const urls=new Set();
  const tags=[];
  let location=null,sitemap=false,complete=false,bytes=0;
  const parser=new Parser({
    onopentag(name) {
      tags.push(name);
      if(tags.length===1&&name==='urlset')sitemap=true;
      if(sitemap&&tags.length===3&&tags[1]==='url'&&name==='loc')location='';
    },
    ontext(value) {
      if(location!==null)location=location.length+value.length<=1000?location+value:null;
    },
    onclosetag(name,implied) {
      if(name==='loc'&&location!==null&&!implied) {
        try {
          const url=new URL(location.trim());
          if(admit(url))urls.add(url.href);
        } catch {/* Only direct product URLs can enter the tentative index. */}
        location=null;
      }
      if(tags.length===1&&name==='urlset'&&!implied)complete=true;
      tags.pop();
    },
  },{xmlMode:true});
  try {
    while(bytes<maxBytes) {
      const {done,value}=await reader.read();
      if(done) {parser.end(decoder.decode());break;}
      const chunk=value.subarray(0,maxBytes-bytes);
      bytes+=chunk.byteLength;
      parser.write(decoder.decode(chunk,{stream:true}));
    }
  } finally {await reader.cancel().catch(()=>{});}
  if(!sitemap||!urls.size)throw new Error('No product links found in the sitemap');
  return {source,capturedAt:new Date().toISOString(),complete,bytes,urls:[...urls]};
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url) {
  try {
    const args=process.argv.slice(2);
    const office=args[0]==='--officemarkt';
    const [part,output,...rest]=office?args.slice(1):args;
    if(!output||rest.length)throw new Error('Usage: node scripts/mixel-index-sample.mjs [--officemarkt] PART OUTPUT.json');
    const snapshot=await (office?sampleOfficemarktIndex:sampleMixelIndex)(Number(part));
    await writeFile(output,JSON.stringify(snapshot),'utf8');
    console.log(JSON.stringify({source:snapshot.source,bytes:snapshot.bytes,complete:snapshot.complete,links:snapshot.urls.length}));
  } catch(error) {
    console.error(error.message);
    process.exitCode=1;
  }
}
