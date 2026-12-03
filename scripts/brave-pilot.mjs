import {braveRequestUsdMicros,braveSearch} from './brave-search.mjs';
import {openProviderBudget} from './provider-budget.mjs';

const callLimit=4;

export function openBravePilot(env,{fetchImpl,now,onAttempt}={}) {
  if(env.UDI_BRAVE_PILOT_APPROVED!=='1')return null;
  const apiKey=env.UDI_BRAVE_API_KEY;
  if(typeof apiKey!=='string'||!/^\S+$/.test(apiKey))throw new Error('Approved Brave key missing or invalid');
  const budget=openProviderBudget({databasePath:env.UDI_BRAVE_BUDGET_DB,
    totalRequests:callLimit,requestMicros:braveRequestUsdMicros,now});
  const status=()=>({keyLoaded:true,reserved:budget.reservedMicros()/braveRequestUsdMicros,limit:callLimit});
  const search=braveSearch({apiKey,fetchImpl,budget:{reserve(){
    if(!budget.reserve())return false;
    onAttempt?.(status());
    return true;
  }}});
  return {search,status,close:budget.close};
}
