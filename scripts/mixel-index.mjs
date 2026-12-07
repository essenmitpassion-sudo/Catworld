import {merchantWords} from '../src/deals.mjs';
import {isMixelProduct,matchesMixelWish,mixelIntent,normalizeMixelProductText} from '../src/mixel-open.mjs';
import {comparisonSource} from '../src/product-comparison.mjs';

const compact=value=>value.toLowerCase().replace(/[^a-z0-9]+/g,'');

function compileIndexedProducts(urls,describe) {
  if(!Array.isArray(urls)||urls.length>50_000)throw new Error('Invalid bounded product index');
  const records=new Map();
  for(const raw of urls) {
    if(typeof raw!=='string'||raw.length>1000)continue;
    let url;
    try {url=new URL(raw);}catch{continue;}
    const title=describe(url);
    if(!title)continue;
    records.set(url.href,{url:url.href,title,compactTitle:compact(title)});
  }
  const sorted=[...records.values()].sort((left,right)=>left.title.length-right.title.length);
  const indexedUrls=Object.fromEntries(sorted.map(({url},position)=>[url,position]));
  const postings=Object.create(null);
  sorted.forEach((record,position)=>{
    for(const term of new Set(merchantWords(normalizeMixelProductText(record.title)))) {
      (postings[term]??=[]).push(position);
    }
  });
  return {records:sorted,indexedUrls,postings};
}

export function compileMixelIndex({urls,source,complete,capturedAt}={}) {
  const index=compileIndexedProducts(urls,url=>isMixelProduct(url)
    ?url.pathname.slice('/product/'.length).replace(/-\d+$/,'').replaceAll('-',' '):null);
  const coverage={source:'MIXEL',indexedLinks:index.records.length};
  if(typeof source==='string'&&/^https:\/\/shop\.mixel\.ch\/sitemap-products-\d{1,2}\.xml$/.test(source)) {
    coverage.snapshotSource=source;
    coverage.completeSitemapPart=complete===true;
    const captured=Date.parse(capturedAt);
    if(Number.isFinite(captured))coverage.capturedAt=new Date(captured).toISOString();
  }
  return {...index,coverage};
}

export function compileOfficemarktIndex({urls,source,capturedAt,category}={}) {
  if(typeof source!=='string'||!/^https:\/\/officemarkt\.ch\/product-sitemap\d{1,5}\.xml$/.test(source)
    ||!Number.isFinite(Date.parse(capturedAt)))throw new Error('Expected an official Officemarkt product sitemap snapshot');
  if(category&&(!/^https:\/\/officemarkt\.ch\/(?:[a-z0-9-]+\/){4}$/.test(category.source??'')
    ||!Number.isFinite(Date.parse(category.capturedAt))||!Array.isArray(category.urls)))throw new Error('Invalid public Officemarkt category snapshot');
  const index=compileIndexedProducts(category?[...urls,...category.urls]:urls,url=>comparisonSource(url)?.id==='officemarkt.ch'
    ?url.pathname.slice('/produkte/'.length,-1).replaceAll('-',' '):null);
  return {...index,coverage:{source:'Officemarkt.ch',indexedLinks:index.records.length,snapshotSource:source,capturedAt,
    ...(category&&{categorySource:category.source,categoryCapturedAt:category.capturedAt})}};
}

// Construction of the postings stays outside Worker startup.
export function openMixelIndex({records,indexedUrls,postings,coverage}) {
  return {
    scope:{mixelCandidates:{has:url=>Object.hasOwn(indexedUrls,url)}},coverage,
    find(query) {
      const intent=mixelIntent(query);
      if(!intent||intent.identifiers.length>1)return {candidates:[]};
      const part=intent.identifiers[0]??'';
      const terms=intent.terms.length?intent.terms:merchantWords(part);
      if(!terms.length)return {candidates:[]};
      const posting=terms.map(term=>Object.hasOwn(postings,term)?postings[term]:[])
        .reduce((left,right)=>left.length<=right.length?left:right);
      const candidates=[];
      for(const position of posting.slice(0,256)) {
        const {url,title,compactTitle}=records[position];
        if((!part||compactTitle.includes(compact(part)))&&matchesMixelWish(intent.text,title,part))candidates.push({url,title});
        if(candidates.length===3)break;
      }
      return {intent:intent.text,part,candidates};
    },
  };
}

export function createMixelIndex(snapshot) {
  return openMixelIndex(compileMixelIndex(snapshot));
}
