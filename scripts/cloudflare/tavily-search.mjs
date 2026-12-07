import { withoutRefinements } from '../../src/criteria.mjs';
import { partNumbers } from '../../src/deals.mjs';
import { sourceFor } from '../sources.mjs';
import { readText } from './read-body.mjs';

export const tavilyMerchant = 'dq-solutions.ch';
const maxResults = 6;
const contactDetails = /@|\b(?:adresse|address|e-mail|email|telefon(?:nummer)?|phone|mobile number|natel|strasse|straße)\b|(?:^|\s)\+?\d(?:[\s().-]*\d){8,}(?!\d)/iu;
const publicHostname = /^(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+(?:[a-z]{2,}|xn--[a-z\d-]+)$/i;

export class TavilySearchFailure extends Error {
  constructor(status, reason) {
    super('Tavily search did not complete');
    this.status = status;
    this.reason = reason;
  }
}

export function createTavilySearch({ apiKey, reserve, fetchSearch, publicWeb = false }) {
  if (typeof apiKey !== 'string' || !/^tvly-[A-Za-z0-9_-]{12,160}$/.test(apiKey)) return null;
  return async ({ query, domains }, { signal }) => {
    // Delivery, budget and free-form preferences are kept in UDI. Retain the product phrase.
    const product = withoutRefinements(query).split(/[,;\r\n]/u, 1)[0].trim();
    if (!publicWeb && !domains.includes(tavilyMerchant)) throw new TavilySearchFailure(422, 'coverage');
    if (!product || product.length > 160 || contactDetails.test(product)) {
      throw new TavilySearchFailure(422, 'provider-query-rejected');
    }
    const deadline = AbortSignal.any([signal, AbortSignal.timeout(2500)]);
    try {
      deadline.throwIfAborted();
      if (!await reserve(deadline)) throw new TavilySearchFailure(429);
      deadline.throwIfAborted();
      const response = await fetchSearch('https://api.tavily.com/search', {
        method: 'POST', signal: deadline, redirect: 'error', credentials: 'omit', cache: 'no-store',
        headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          query: product, search_depth: 'basic', topic: 'general', auto_parameters: false,
          max_results: maxResults,
          ...(publicWeb ? {} : {include_domains: [tavilyMerchant], include_domains_mode: 'restrict'}),
          include_answer: false, include_raw_content: false, include_images: false,
        }),
      });
      if (!response.ok || response.redirected || !/^application\/json(?:\s*;|$)/i.test(response.headers.get('Content-Type') ?? '')) {
        void response.body?.cancel().catch(() => {});
        const status = response.status;
        throw new TavilySearchFailure(status === 429 ? 429 : status === 408 || status === 504 ? 504 : 503);
      }
      const payload = JSON.parse(await readText(response, 65_536));
      deadline.throwIfAborted();
      if (!Array.isArray(payload?.results)) throw new TavilySearchFailure(503);
      const requestedParts = new Set(partNumbers(product));
      const requestedPart = requestedParts.size === 1 ? requestedParts.values().next().value : null;
      const candidates = new Map();
      for (const result of payload.results.slice(0, maxResults)) {
        if (typeof result?.url !== 'string' || result.url.length > 1000) continue;
        let url;
        try { url = new URL(result.url); } catch { continue; }
        if (publicWeb) {
          // Discovery records URLs only. A candidate never authorizes a server fetch.
          if (url.protocol !== 'https:' || url.username || url.password || url.port
            || !publicHostname.test(url.hostname) || /\.(?:local|localhost|internal|invalid|test|example)$/i.test(url.hostname)) continue;
          url.hash = '';
        } else if (sourceFor(url)?.id !== tavilyMerchant) continue;
        let priority = 0;
        if (requestedPart) {
          const titleParts = new Set(partNumbers(typeof result.title === 'string' ? result.title.slice(0, 200) : ''));
          if (titleParts.size && !titleParts.has(requestedPart)) continue;
          if (titleParts.size === 1) priority = 2;
          else if (!titleParts.size && typeof result.content === 'string') {
            const excerptParts = new Set(partNumbers(result.content.slice(0, 2000)));
            if (excerptParts.size === 1 && excerptParts.has(requestedPart)) priority = 1;
          }
        }
        // Discovery metadata ranks URLs only. The merchant must still confirm the part.
        const existing = candidates.get(url.href);
        if (existing === undefined || priority > existing) candidates.set(url.href,priority);
      }
      return [...candidates].sort((left, right) => right[1] - left[1]).map(([url]) => ({ url }));
    } catch (error) {
      if (error instanceof TavilySearchFailure) throw error;
      throw new TavilySearchFailure(deadline.aborted || error?.name === 'TimeoutError' ? 504 : 503);
    }
  };
}
