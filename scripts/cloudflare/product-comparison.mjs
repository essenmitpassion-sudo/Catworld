import {catalogSearch} from '../catalog-search.mjs';
import {acceptsOffer,criteriaFor,offerForDelivery} from '../../src/criteria.mjs';
import {costs,maxObservationAge,priceStatus} from '../../src/costs.mjs';
import {canonicalMixelGtin,mixelIntent} from '../../src/mixel-open.mjs';
import {comparisonSource,comparisonSourceIds,confirmsComparisonProduct} from '../../src/product-comparison.mjs';

function candidateFor(row){
  if(typeof row?.url!=='string'||row.url.length>1000)return null;
  try {
    const url=new URL(row.url);
    url.hash='';
    for(const key of [...url.searchParams.keys()])if(/^utm_[a-z]+$|^(?:gclid|fbclid)$/i.test(key))url.searchParams.delete(key);
    const source=comparisonSource(url);
    return source&&{url:url.href,source:source.name,sourceId:source.id};
  } catch {return null;}
}

async function withDeadline(work,signal,fallback){
  if(signal.aborted)return fallback;
  let abort;
  const boundary=new Promise(resolve=>{
    abort=()=>resolve(fallback);
    signal.addEventListener('abort',abort,{once:true});
  });
  try {return await Promise.race([work(),boundary]);}
  finally {signal.removeEventListener('abort',abort);}
}

export async function compareProducts(input,{lookups=[],webCandidates,mixelIndex,verify,reserve,signal,now=Date.now}){
  const criteria=criteriaFor(input);
  const context={marketId:input.marketId,deliveryCountry:input.deliveryCountry,currency:input.currency};
  const scope={comparison:true,mixelCandidates:mixelIndex?.scope.mixelCandidates};
  const coverage={web:webCandidates?'searched':'disabled',merchants:[],unreviewed:0};
  const result={kind:'results',sourceMode:'comparison',...context,criteria,coverage,items:[],unconfirmed:0,excluded:0};
  const intent=mixelIntent(input.query);
  if(!intent||intent.identifiers.length>1)return {...result,completedAt:new Date(now()).toISOString()};
  const indexed=mixelIndex?.find(input.query).candidates??[];
  const webLookup=webCandidates?withDeadline(async()=>{
    try {return (await webCandidates({query:input.query},{signal})).slice(0,6);}
    catch(error){
      coverage.web=error?.status===429?'limited':'unavailable';
      return [];
    }
  },signal,null):Promise.resolve([]);
  const checks=new Map();
  const seenUrls=new Set();
  async function checkCandidate(candidate){
    const {sourceId,url}=candidate;
    const failure=status=>({id:sourceId,status});
    try {
      if(!await reserve({sourceId,signal}))return failure('limited');
      signal.throwIfAborted();
      const check=await verify({...candidate,marketId:input.marketId},signal,scope);
      if(!check.httpStatus||check.httpStatus>=500||[403,429].includes(check.httpStatus))return failure('unavailable');
      if(check.availability==='inactive')return failure('inactive');
      const source=comparisonSource(new URL(url));
      if(check.status!=='partial'||check.availability!=='active'||!check.price||!confirmsComparisonProduct(intent.text,source,check)){
        return failure('unconfirmed');
      }
      if(!acceptsOffer(check,criteria)){
        return {...failure('checked'),excluded:true,
          missingCosts:criteria.completeCostsOnly&&acceptsOffer(check,{...criteria,completeCostsOnly:false})};
      }
      return {...failure('checked'),item:{...candidate,title:check.productName,mpn:check.mpn,marketId:input.marketId,
        type:'shop',status:'partial',check:offerForDelivery(check,criteria),
        expiresAt:new Date(Date.parse(check.checkedAt)+maxObservationAge).toISOString()}};
    } catch(error){
      return failure('unavailable');
    }
  }
  function addCandidates(rows,fromWeb=false){
    for(const row of rows){
      const candidate=candidateFor(row);
      if(!candidate){if(fromWeb)coverage.unreviewed++;continue;}
      if(seenUrls.has(candidate.url))continue;
      seenUrls.add(candidate.url);
      // One detail request per source. Local candidates can start while discovery runs.
      if(!checks.has(candidate.sourceId)){
        checks.set(candidate.sourceId,withDeadline(()=>checkCandidate(candidate),signal,{id:candidate.sourceId,status:'unavailable'}));
      } else if(fromWeb)coverage.unreviewed++;
    }
  }
  const known=await catalogSearch({...input,domains:comparisonSourceIds});
  addCandidates([...known,...indexed]);
  await Promise.all(lookups.map(async find=>{
    const rows=await withDeadline(()=>Promise.resolve().then(()=>find(input,{signal,indexed})).catch(()=>[]),signal,[]);
    addCandidates(rows);
  }));
  const publicRows=await webLookup;
  if(publicRows===null)coverage.web='unavailable';
  else addCandidates(publicRows,true);
  const checked=await Promise.all(checks.values());
  const time=now();
  const sellers=new Set();
  const verified=checked.flatMap(({item})=>item?[item]:[]);
  const score=item=>priceStatus(item.check,time)==='confirmed'?[0,costs(item.check).total]:[1,item.check.price];
  verified.sort((left,right)=>{
    const [leftBasis,leftPrice]=score(left),[rightBasis,rightPrice]=score(right);
    return leftBasis-rightBasis||leftPrice-rightPrice;
  });
  result.items=verified.filter(({check})=>{
    const key=check.seller.toLowerCase()+'|'+(canonicalMixelGtin(check.gtin)??check.mpn);
    if(sellers.has(key))return false;
    sellers.add(key);
    return true;
  }).slice(0,3);
  coverage.merchants=checked.map(({id,status})=>({id,status}));
  result.excluded=checked.filter(row=>row.excluded).length;
  const incomplete=checked.filter(row=>row.missingCosts).length;
  if(incomplete)result.missingCompleteCosts=incomplete;
  result.unconfirmed=checked.filter(row=>row.status==='unconfirmed'||row.status==='unavailable').length;
  return {...result,completedAt:new Date(time).toISOString()};
}
