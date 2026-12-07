import { lookup } from 'node:dns/promises';
import { request } from 'node:https';
import { load } from 'cheerio';
import ipaddr from 'ipaddr.js';
import { sources } from './sources.mjs';
import { inspectOfferEvidence, offerSource } from './offer-evidence.mjs';

export function publicAddresses(addresses) {
  return addresses.length > 0 && addresses.every(({ address }) => {
    try { return ipaddr.parse(address).range() === 'unicast'; } catch { return false; }
  });
}

function extractDomEvidence(html, source) {
  const mixel = source.id === 'shop.mixel.ch';
  const $ = load(html, { scriptingEnabled: !mixel });
  const specs = heading => $('noscript main dl dt').filter((_, node) => $(node).text().trim() === heading);
  const label = mixel ? specs('Hersteller-Artikel-Nr.') : null;
  const mixelMpn = label?.length === 1 ? label.next('dd').text() : null;
  const mixelGtins = mixel ? specs('EAN / GTIN').toArray().map(node=>$(node).next('dd').text().trim()) : [];
  $('style, nav, footer, noscript').remove();
  const structuredData = $('script[type="application/ld+json"]').toArray().slice(0, 30).map(script => $(script).text());
  $('script').remove();
  return { mixelMpn, mixelGtins, structuredData, visibleText: $.root().text() };
}

export function inspectPage(item, page, now = Date.now(), scope) {
  return inspectOfferEvidence(item, page, extractDomEvidence, now, scope);
}

export function pageVerifier(domains = [], scope) {
  const allowed = new Set(domains.filter(domain => sources.some(source => source.domain === domain && source.verifiable)));
  if (!allowed.size) return null;
  const recent = new Map();
  const pending = new Map();
  const nextRequest = new Map();
  return async item => {
    const url = new URL(item.url);
    const source = offerSource(url,scope);
    const inspect = page => inspectPage(item,page,Date.now(),scope);
    const domain = source?.domain;
    if (!allowed.has(domain) || url.hostname !== source?.hostname || url.protocol !== 'https:'
      || url.port || url.username || url.password || url.search || url.hash || !source?.verifiable
      || (Object.hasOwn(item,'marketId')&&item.marketId!==source.marketId) || (Object.hasOwn(item,'sourceId')&&item.sourceId!==source.id)) {
      return inspect({ reason: 'url-rejected' });
    }
    const currentTime = Date.now();
    const key = source.marketId+'|'+source.id+'|'+item.url + '|' + (item.mpn ?? '');
    const cached = recent.get(key);
    if (cached && currentTime - cached.completedAt < (source.interval ?? 0)) return cached.check;
    if (pending.has(key)) return pending.get(key);
    if (currentTime < (nextRequest.get(domain) ?? 0)) {
      return inspect({ reason: 'source-cooldown' });
    }
    nextRequest.set(domain, currentTime + (source.interval ?? 0));
    const task = (async () => {
      try {
        const signal = AbortSignal.timeout(2500);
        const addresses = await Promise.race([
          lookup(url.hostname, { all: true, verbatim: true }),
          new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true })),
        ]);
        if (!publicAddresses(addresses)) return inspect({ reason: 'address-rejected' });
        const address = addresses.find(entry => entry.family === 4) ?? addresses[0];
        nextRequest.set(domain, Date.now() + (source.interval ?? 0));
        const page = await new Promise((resolve, reject) => {
          const req = request(url, {
            method: 'GET', signal, agent: false,
            headers: { 'User-Agent': 'UDI/0.1 (offer verification)', Accept: 'text/html', 'Accept-Encoding': 'identity' },
            lookup: (_hostname, options, callback) => options.all
              ? callback(null, [address]) : callback(null, address.address, address.family),
          }, response => {
            const status = response.statusCode;
            const contentType = response.headers['content-type'] ?? '';
            if (status !== 200 || !contentType.includes('text/html')
              || (response.headers['content-encoding'] && response.headers['content-encoding'] !== 'identity')) {
              response.destroy();
              resolve({ status, reason: status >= 300 && status < 400 ? 'redirect' : 'unsupported-response' });
              return;
            }
            const chunks = [];
            let size = 0;
            response.on('data', chunk => {
              size += chunk.length;
              if (size > 1_048_576) {
                response.destroy(new Error('Page too large'));
                return;
              }
              chunks.push(chunk);
            });
            response.on('end', () => resolve({ status, html: Buffer.concat(chunks).toString('utf8') }));
            response.on('error', reject);
          });
          req.on('error', reject);
          req.end();
        });
        return inspect(page);
      } catch {
        return inspect({ reason: 'fetch-failed' });
      }
    })();
    pending.set(key, task);
    try {
      const check = await task;
      if (recent.size >= 100) recent.delete(recent.keys().next().value);
      recent.set(key, { check, completedAt: Date.now() });
      return check;
    } finally {
      nextRequest.set(domain, Math.max(nextRequest.get(domain) ?? 0, Date.now() + (source.interval ?? 0)));
      pending.delete(key);
    }
  };
}
