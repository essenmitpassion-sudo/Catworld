import { catalog } from '../../src/catalog.mjs';
import { additionalSourcesAccept } from '../../src/deal-contract.mjs';
import { createOfferSearch } from '../offer-search.mjs';
import { readServiceRequest, serializeScanReply } from '../service-contract.mjs';
import { pilotSourceDomains, sources } from '../sources.mjs';
import { inspectMerchantPage } from './merchant-html.mjs';

const productSources = new Map(catalog.flatMap(product => product.sources)
  .filter(source => pilotSourceDomains.includes(source.sourceId)).map(source => [source.url, source.sourceId]));
const excludedSources = sources.filter(source => !pilotSourceDomains.includes(source.id)).map(source => source.id);
const appOrigins = new Set(['https://localhost', 'capacitor://localhost']);
const encoder = new TextEncoder();

async function readText(message, limit) {
  if (!message.body) throw new Error('Missing body');
  const reader = message.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0, text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return text + decoder.decode();
      size += value.byteLength;
      if (size > limit) throw new RangeError('Body exceeds limit');
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

async function checkMerchant(item, fetchMerchant, signal) {
  try {
    const response = await fetchMerchant(item.url, {
      method: 'GET', redirect: 'manual', credentials: 'omit', cache: 'no-store',
      signal: AbortSignal.any([signal, AbortSignal.timeout(2500)]),
      headers: { 'User-Agent': 'UDI/0.1 (offer verification)', Accept: 'text/html' },
    });
    if (response.status !== 200 || response.redirected || !/^text\/html(?:\s*;|$)/i.test(response.headers.get('content-type') ?? '')) {
      void response.body?.cancel().catch(() => {});
      return inspectMerchantPage(item, { status: response.status, reason: 'unsupported-response' });
    }
    const html = await readText(response, 1_048_576);
    return inspectMerchantPage(item, { status: 200, html });
  } catch {
    return inspectMerchantPage(item, { reason: 'fetch-failed' });
  }
}

// The operator supplies authentication and a global source admission check.
// This module has no listener, credentials or default live deployment.
export function createPilotWorker({ authenticate, reserve, fetchMerchant = globalThis.fetch } = {}) {
  if (typeof authenticate !== 'function' || typeof reserve !== 'function' || typeof fetchMerchant !== 'function') {
    throw new Error('Pilot authentication, source budget and transport are required');
  }
  return async function handleSearch(request) {
    const url = new URL(request.url);
    const origin = request.headers.get('origin');
    const headers = new Headers({
      'Content-Type': 'application/vnd.udi.deals.v1+json',
      'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin, Accept',
    });
    if (appOrigins.has(origin)) headers.set('Access-Control-Allow-Origin', origin);
    const reject = (status, kind = 'unavailable') =>
      new Response(JSON.stringify({ kind }), { status, headers });
    if (url.pathname !== '/api/v1/search' || url.search) return reject(404);
    if (origin !== null && !appOrigins.has(origin)) return reject(403, 'access-denied');
    if (request.method === 'OPTIONS') {
      const requested = (request.headers.get('access-control-request-headers') ?? '')
        .toLowerCase().split(',').map(name => name.trim()).filter(Boolean);
      if (!appOrigins.has(origin) || request.headers.get('access-control-request-method') !== 'POST'
        || requested.some(name => !['authorization', 'content-type', 'accept'].includes(name))) return reject(403, 'access-denied');
      headers.set('Access-Control-Allow-Methods', 'POST');
      headers.set('Access-Control-Allow-Headers', 'authorization, content-type, accept');
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== 'POST') return reject(405, 'invalid');
    if (request.headers.has('cookie')) return reject(403, 'access-denied');
    const token = /^Bearer ([-A-Za-z0-9._~+/]+=*)$/.exec(request.headers.get('authorization') ?? '')?.[1];
    if (!token || token.length > 4096) return reject(401, 'authentication-required');
    if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get('content-type') ?? '')) return reject(415, 'invalid');
    if (Number(request.headers.get('content-length')) > 2048) return reject(413, 'invalid');

    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(8000)]);
    let subject;
    try { subject = await authenticate(token, { signal }); }
    catch { return reject(signal.aborted ? 504 : 503); }
    if (!subject) return reject(401, 'authentication-required');
    let envelope;
    try { envelope = readServiceRequest(JSON.parse(await readText(request, 2048))); }
    catch (error) { return reject(error instanceof RangeError ? 413 : 400, 'invalid'); }

    const admission = new Map();
    const search = createOfferSearch({
      excludedSources,
      verify: async (item) => {
        const sourceId = productSources.get(item.url);
        if (!sourceId || sourceId !== item.sourceId) return inspectMerchantPage(item, { reason: 'missing-evidence' });
        // At most one detail request per allowed merchant in a search.
        if (admission.has(sourceId)) return inspectMerchantPage(item, { reason: 'source-cooldown' });
        let allowed;
        try {
          allowed = await reserve({ sourceId, subject, requestId: envelope.requestId, signal });
        } catch {
          admission.set(sourceId, 'failed');
          return inspectMerchantPage(item, { reason: 'fetch-failed' });
        }
        admission.set(sourceId, allowed === true ? 'allowed' : 'limited');
        if (allowed !== true) return inspectMerchantPage(item, { reason: 'source-cooldown' });
        signal.throwIfAborted();
        return checkMerchant(item, fetchMerchant, signal);
      },
    });
    try {
      const additionalSources = request.headers.get('accept') === additionalSourcesAccept;
      const result = await search(envelope.input, { subject, requestId: envelope.requestId, signal, additionalSources });
      if (result.kind === 'outside-catalog') return reject(422, 'outside-catalog');
      if (result.kind === 'unavailable') {
        const statuses = [...admission.values()];
        if (!statuses.includes('allowed')) {
          if (statuses.includes('failed')) return reject(503);
          if (statuses.includes('limited')) {
            headers.set('Retry-After', '60');
            return reject(429, 'busy');
          }
        }
        return reject(502);
      }
      const payload = JSON.stringify(serializeScanReply(result, envelope));
      if (encoder.encode(payload).byteLength > 65536) return reject(502);
      return new Response(payload, { status: 200, headers });
    } catch {
      return reject(signal.aborted ? 504 : 502);
    }
  };
}
