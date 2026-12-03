import {withoutRefinements} from '../src/criteria.mjs';
import {sourceFor,sources} from './sources.mjs';

export const braveRequestUsdMicros=5000;

export function braveSearch({apiKey,budget,fetchImpl=fetch}) {
  if(typeof apiKey!=='string'||!apiKey.trim()||typeof budget?.reserve!=='function') {
    throw new Error('Missing Brave search configuration');
  }
  return async ({query,domains,marketId},{signal}={})=>{
    const allowed=sources.filter(source=>source.marketId===marketId&&source.verifiable&&domains.includes(source.id));
    const product=withoutRefinements(query);
    if(!allowed.length||!product)return [];
    const deadline=AbortSignal.any([AbortSignal.timeout(2500),...(signal?[signal]:[])]);
    deadline.throwIfAborted();
    if(!budget.reserve())throw new Error('Provider budget exhausted');
    const goggles=['! name: UDI sources','! description: Approved offer domains',
      '! author: UDI','! public: false','$discard',...allowed.map(source=>'$boost,site='+source.domain)].join('\n');
    const url=new URL('https://api.search.brave.com/res/v1/web/search');
    url.search=new URLSearchParams({q:product,country:marketId,count:'10',result_filter:'web',
      spellcheck:'false',operators:'false',text_decorations:'false',goggles});
    const response=await fetchImpl(url,{signal:deadline,redirect:'error',cache:'no-store',
      headers:{Accept:'application/json','X-Subscription-Token':apiKey}});
    if(!response.ok) {
      await response.body?.cancel();
      throw new Error('Search provider unavailable');
    }
    const payload=await response.json();
    deadline.throwIfAborted();
    if(payload?.type!=='search'||(payload.web!==undefined&&!Array.isArray(payload.web?.results))) {
      throw new Error('Invalid search provider response');
    }
    const candidates=[];
    for(const row of (payload.web?.results??[]).slice(0,10)) {
      if(typeof row?.url!=='string'||row.url.length>1000)continue;
      let source;
      try {source=sourceFor(new URL(row.url));} catch {continue;}
      if(!allowed.includes(source))continue;
      candidates.push({url:row.url,...(typeof row.title==='string'?{title:row.title}:{})});
    }
    return candidates;
  };
}
