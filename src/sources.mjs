import {catalog} from './catalog.mjs';

// Shared identity policy only; listing a source is not permission to fetch it.
export const pilotSourceDomains=Object.freeze(['dq-solutions.ch','shop.mixel.ch']);
const registeredDqPaths = catalog.filter(product => product.category !== 'ssd')
  .flatMap(product => product.sources.filter(source => source.sourceId === 'dq-solutions.ch'))
  .map(source => new URL(source.url).pathname)
  .filter(path => /^\/de\/[a-z0-9-]+$/.test(path));
const dqPaths = new RegExp('^(?:' + ['/de/[a-z0-9-]+-hs\\d+', ...registeredDqPaths].join('|') + ')$');
const mixelPaths = new RegExp('^(?:' + catalog.flatMap(product => product.sources)
  .filter(source => source.sourceId === 'shop.mixel.ch')
  .map(source => new URL(source.url).pathname)
  .filter(path => /^\/product\/[a-z0-9-]+$/.test(path))
  .join('|') + ')$');
const swissSources = [
  { domain:'digitec.ch',name:'Digitec',path:/^\/de\/s1\/product\/[\w-]+-\d+$/ },
  { domain:'interdiscount.ch',name:'Interdiscount',path:/^\/de\/product\/[\w-]+-\d+$/ },
  { domain:'conrad.ch',name:'Conrad',path:/^\/de\/p\/[\w-]+-\d+\.html$/ },
  { domain:'dq-solutions.ch',name:'DQ Solutions',path:dqPaths,verifiable:true,interval:10_000,
    shippingInfo:'https://www.dq-solutions.ch/de/wissenswert/versandinformationen' },
  { domain:'shop.mixel.ch',hostname:'shop.mixel.ch',name:'MIXEL Shop',path:mixelPaths,
    verifiable:true,interval:10_000,shippingInfo:'https://shop.mixel.ch/versand' },
  { domain:'ricardo.ch',name:'Ricardo',path:/^\/de\/a\/[\w-]+-(\d{8,})\/?$/,marketplace:true,verifiable:true },
  { domain:'tutti.ch',name:'tutti.ch',path:/^\/de\/vi\/(?:[\w-]+\/)*(\d{6,})\/?$/,marketplace:true,verifiable:true },
  { domain:'greenmangaming.com',name:'Green Man Gaming',digitalKey:true,path:/^\/games\/warhammer-40000-dawn-of-war-iv-commander-edition-pc\/$/ },
  { domain:'dreamgame.com',name:'DreamGame',digitalKey:true,path:/^\/de\/warhammer-40000-dawn-of-war-iv-commander-edition$/ },
];
export const sources=swissSources.map(source=>Object.freeze({
  ...source, id:source.domain, hostname:source.hostname ?? 'www.'+source.domain, marketId:'CH',
}));
export function sourceFor(url) {
  if(url.protocol!=='https:'||url.username||url.password||url.port)return null;
  return sources.find(source=>(url.hostname===source.domain||url.hostname===source.hostname)&&source.path.test(url.pathname));
}
