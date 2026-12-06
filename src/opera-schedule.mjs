export const scheduleAccept='application/vnd.udi.deals.v1+json; profile=opera-schedule';
export const operaCalendar='https://www.opernhaus.ch/spielplan/kalendarium/';

/** @returns {import('./deal-types.d.ts').ScheduleMode|null} */
export function scheduleMode(query) {
  const text=query.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  if(!/\b(?:zurich|zuerich|opernhaus)\b/.test(text))return null;
  if(/\bkammerkonzert(?:e|en)?\b/.test(text))return 'chamber';
  if(/\b(?:konzert(?:e|en)?|concerts?)\b/.test(text) && /\b(?:ticket\w*|opernhaus|oper)\b/.test(text))return 'concert';
  if(/\bopern?auffuhrung(?:en)?\b/.test(text))return 'opera';
  return null;
}

export function zurichTime(now) {
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Zurich',
    year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
    .formatToParts(now).map(({type,value})=>[type,value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function operaLink(value, ticket=false) {
  if(typeof value!=='string'||value.length>500)return null;
  try {
    const url=new URL(value);
    if(url.username||url.password||url.hash)return null;
    if(ticket) {
      if(url.origin!=='https://tickets.opernhaus.ch'||url.pathname!=='/webshop/webticket/shop'
        || !/^\d{1,9}$/.test(url.searchParams.get('event')??'')
        || url.searchParams.size!==2 || !['de','en'].includes(url.searchParams.get('language')))return null;
    } else if(url.origin!=='https://www.opernhaus.ch'||url.search
      || !/^\/spielplan\/kalendarium\/[a-z0-9_-]+\/(?:\d{4}-\d{4}\/)?$/.test(url.pathname))return null;
    return url.href;
  } catch {return null;}
}

/** @returns {import('./deal-types.d.ts').ScheduleEvent[]} */
export function validateEvents(rows,now) {
  if(!Array.isArray(rows)||rows.length>3)throw new Error('Invalid schedule');
  const local=zurichTime(now);
  const seen=new Set();
  return rows.map(({title,start,venue,url,ticket,state,fromPrice})=>{
    const key=start+url;
    const label=value=>typeof value==='string'&&value.trim().length>0&&value.length<=160
      && !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(value);
    const date=new Date(start+'Z');
    if(!label(title)||!label(venue)||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(start)
      || !Number.isFinite(date.valueOf()) || date.toISOString().slice(0,16)!==start || start<=local || seen.has(key)
      || !operaLink(url) || !['available','sold-out','unknown'].includes(state)
      || (state==='available'?!operaLink(ticket,true):ticket!==null)
      || (fromPrice!==null&&(!Number.isSafeInteger(fromPrice)||fromPrice<0||fromPrice>10000000))) {
      throw new Error('Invalid event');
    }
    seen.add(key);
    return {title,start,venue,url,ticket,state,fromPrice};
  });
}
