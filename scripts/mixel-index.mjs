import {merchantWords} from '../src/deals.mjs';
import {isMixelProduct,matchesMixelWish,mixelIntent,normalizeMixelProductText} from '../src/mixel-open.mjs';

const compact=value=>value.toLowerCase().replace(/[^a-z0-9]+/g,'');

export function createMixelIndex({urls,source,complete,capturedAt}={}) {
  if(!Array.isArray(urls)||urls.length>50_000)throw new Error('Invalid bounded MIXEL index');
  const records=new Map();
  for(const raw of urls) {
    if(typeof raw!=='string'||raw.length>1000)continue;
    let url;
    try {url=new URL(raw);}catch{continue;}
    if(!isMixelProduct(url))continue;
    const title=url.pathname.slice('/product/'.length).replace(/-\d+$/,'').replaceAll('-',' ');
    records.set(url.href,{url:url.href,title,compactTitle:compact(title)});
  }
  const postings=new Map();
  for(const record of [...records.values()].sort((left,right)=>left.title.length-right.title.length)) {
    for(const term of new Set(merchantWords(normalizeMixelProductText(record.title)))) {
      let entries=postings.get(term);
      if(!entries)postings.set(term,entries=[]);
      entries.push(record);
    }
  }
  const coverage={source:'MIXEL',indexedLinks:records.size};
  if(typeof source==='string'&&/^https:\/\/shop\.mixel\.ch\/sitemap-products-\d{1,2}\.xml$/.test(source)) {
    coverage.snapshotSource=source;
    coverage.completeSitemapPart=complete===true;
    const captured=Date.parse(capturedAt);
    if(Number.isFinite(captured))coverage.capturedAt=new Date(captured).toISOString();
  }
  return {
    scope:{mixelCandidates:new Set(records.keys())},coverage,
    find(query) {
      const intent=mixelIntent(query);
      if(!intent||intent.identifiers.length>1)return {candidates:[]};
      const part=intent.identifiers[0]??'';
      const terms=intent.terms.length?intent.terms:merchantWords(part);
      if(!terms.length)return {candidates:[]};
      const posting=terms.map(term=>postings.get(term)??[]).reduce((left,right)=>left.length<=right.length?left:right);
      const candidates=[];
      for(const {url,title,compactTitle} of posting.slice(0,256)) {
        if((!part||compactTitle.includes(compact(part)))&&matchesMixelWish(intent.text,title,part))candidates.push({url,title});
        if(candidates.length===3)break;
      }
      return {intent:intent.text,part,candidates};
    },
  };
}
