import {parseDocument,DomUtils} from 'htmlparser2';
import {operaLink,zurichTime,validateEvents} from '../../src/opera-schedule.mjs';

const classNames=node=>(node.attribs?.class??'').split(/\s+/);
const clean=text=>text.replace(/\s+/gu,' ').trim();
const venues=new Set(['Opernhaus','Hauptbühne Opernhaus','Spiegelsaal']);

export function readOperaCalendar(html, mode, criteria, now) {
  const document=parseDocument(html);
  const rows=DomUtils.findAll(node=>classNames(node).includes('el-eventlistitem'),document.children);
  if(!rows.length)throw new Error('Calendar layout unavailable');
  const local=zurichTime(now);
  const unique=new Map();
  let dated=0;
  for(const row of rows) {
    const select=predicate=>DomUtils.findAll(predicate,row.children);
    const data=select(node=>node.name==='script'&&node.attribs.type==='application/ld+json');
    if(data.length!==1)continue;
    let event;
    try {event=JSON.parse(DomUtils.textContent(data[0]));}catch{continue;}
    if(event?.['@type']!=='Event'||typeof event.startDate!=='string')continue;
    if(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(event.startDate))dated++;
    if(event.startDate<=local||!venues.has(event.location?.name))continue;
    const heading=select(node=>node.name==='h2')[0];
    const title=heading?clean(DomUtils.textContent(heading)):'';
    if(!title||title!==event.name)continue;
    const description=select(node=>classNames(node).includes('description'))[0];
    const note=description?clean(DomUtils.textContent(description)):'';
    if(mode==='chamber'?!/kammerkonzert/i.test(title):mode==='concert'
      ? !/konzert|liederabend|recital/i.test(title)
      : !/\b(?:oper|kinderoper)\s+(?:von|in)\b/iu.test(note))continue;
    const url=operaLink(event.url);
    if(!url)continue;
    const [button]=select(node=>node.name==='a'&&classNames(node).includes('brand'));
    const action=button?clean(DomUtils.textContent(button)):'';
    const soldOut=/^ausverkauft$/iu.test(action);
    const ticket=!soldOut&&action==='Tickets'&&!classNames(button).includes('disabled')
      ? operaLink(button.attribs.href,true):null;
    const rawPrice=event.offers?.price;
    const fromPrice=event.offers?.priceCurrency==='CHF'&&typeof rawPrice==='string'&&/^\d{1,5}(?:\.\d{1,2})?$/.test(rawPrice)
      ? Math.round(Number(rawPrice)*100):null;
    if(criteria.completeCostsOnly || (criteria.maxTotal!==null&&fromPrice!==null&&fromPrice>criteria.maxTotal))continue;
    const key=event.startDate+url;
    if(!unique.has(key))unique.set(key,{title,start:event.startDate,venue:event.location.name,url,ticket,
      state: soldOut ? 'sold-out' : ticket ? 'available' : 'unknown',fromPrice});
  }
  if(!dated)throw new Error('Calendar structure unavailable');
  return validateEvents([...unique.values()].sort((a,b)=>a.start.localeCompare(b.start)).slice(0,3),now);
}
