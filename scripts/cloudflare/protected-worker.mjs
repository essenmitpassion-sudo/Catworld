import { createAuthenticator } from '../pilot-auth.mjs';
import { pilotSourceDomains } from '../sources.mjs';
import { createPilotWorker } from './pilot-worker.mjs';
import { createTavilySearch } from './tavily-search.mjs';
import { comparisonSourceIds } from '../../src/product-comparison.mjs';

const dayLength = 86_400_000;
const budgetName = 'dq-solutions.ch'; // Keep the existing durable namespace key.
const providerBudget = { key: 'tavily-budget', sources: ['tavily'], limit: 4, interval: 0 };
// Leave a full ten-second source pause even when the previous request takes 8 s.
const merchantBudget = { key: 'budget', sources: [...pilotSourceDomains,'opernhaus.ch'], limit: 24, interval: 20_000 };
const comparisonOnlySources = comparisonSourceIds.filter(id => !merchantBudget.sources.includes(id));
const comparisonCooldownsKey = 'comparison-cooldowns';

// One private object with separate daily caps for provider and merchant attempts, including
// interrupted requests. Merchant pauses remain independent. No account or query data is stored.
export class OfferBudget {
  constructor(state, _env, now = Date.now) {
    this.storage = state.storage;
    this.now = now;
  }

  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (request.method !== 'POST' || (path !== '/reserve' && path !== '/reserve/search')) {
      return new Response(null, { status: 404 });
    }
    const policy = path === '/reserve/search' ? providerBudget : merchantBudget;
    const sourceId = policy === providerBudget ? 'tavily' : request.headers.get('X-UDI-Source') ?? budgetName;
    const comparisonSource = policy === merchantBudget && comparisonOnlySources.includes(sourceId);
    if (!comparisonSource && !policy.sources.includes(sourceId)) return new Response(null, { status: 400 });
    const now = this.now();
    const day = Math.floor(now / dayLength);
    const granted = await this.storage.transaction(async transaction => {
      const previous = await transaction.get(policy.key);
      const nextBySource = previous?.nextBySource ?? (previous ? { [budgetName]: previous.next } : {});
      if (previous && (!Number.isSafeInteger(previous.day)
        || !Number.isSafeInteger(previous.attempts) || previous.attempts < 1 || previous.attempts > policy.limit
        || typeof nextBySource !== 'object' || Array.isArray(nextBySource)
        || Object.entries(nextBySource).some(([key, value]) => !policy.sources.includes(key) || !Number.isSafeInteger(value)))) {
        throw new Error('Invalid persisted budget');
      }
      // Keep the shared counter readable by the previous worker on rollback.
      const nextByComparisonSource = comparisonSource ? await transaction.get(comparisonCooldownsKey) ?? {} : null;
      if (nextByComparisonSource && (typeof nextByComparisonSource !== 'object' || Array.isArray(nextByComparisonSource)
        || Object.entries(nextByComparisonSource).some(([id, value]) => !comparisonOnlySources.includes(id) || !Number.isSafeInteger(value)))) {
        throw new Error('Invalid comparison cooldowns');
      }
      const next = (nextByComparisonSource ?? nextBySource)[sourceId] ?? 0;
      if ((previous && day < previous.day) || now < next) return false;
      const attempts = previous?.day === day ? previous.attempts : 0;
      if (attempts >= policy.limit) return false;
      if (nextByComparisonSource) {
        await transaction.put(comparisonCooldownsKey, { ...nextByComparisonSource, [sourceId]: now + policy.interval });
      }
      await transaction.put(policy.key, { day, attempts: attempts + 1,
        nextBySource: comparisonSource ? nextBySource : { ...nextBySource, [sourceId]: now + policy.interval } });
      return true;
    });
    return new Response(null, { status: granted ? 204 : 429 });
  }
}

export function createProtectedPilot(env, {
  fetchUser = globalThis.fetch, fetchMerchant = globalThis.fetch, fetchSearch = globalThis.fetch,
  mixelIndex = null, lookups = [], comparisonIndex = false,
} = {}) {
  try {
    if (typeof env.OFFER_BUDGET?.getByName !== 'function') throw new Error('Missing durable budget');
    const authenticate = createAuthenticator({
      authOrigin: env.UDI_AUTH_ORIGIN, publishableKey: env.UDI_AUTH_PUBLISHABLE_KEY,
      allowedAccounts: env.UDI_PILOT_ACCOUNTS?.split(',').map(value => value.trim()), fetchUser,
    });
    const reserve = async (path, signal, headers) => {
      const budget = env.OFFER_BUDGET.getByName(budgetName);
      const response = await budget.fetch(new Request('https://budget.invalid' + path, { method: 'POST', signal, headers }));
      if (response.status === 204) return true;
      if (response.status === 429) return false;
      throw new Error('Budget unavailable');
    };
    const webSearch = createTavilySearch({
      apiKey: env.UDI_TAVILY_RESEARCHER_KEY, fetchSearch,
      reserve: signal => reserve('/reserve/search', signal),
    });
    const webComparison = env.UDI_COMPARE_PRODUCTS === '1';
    const compareEnabled = webComparison || (comparisonIndex && env.UDI_COMPARE_PRODUCTS !== '0');
    const webCandidates=webComparison?createTavilySearch({
      apiKey:env.UDI_TAVILY_RESEARCHER_KEY,fetchSearch,publicWeb:true,
      reserve:signal=>reserve('/reserve/search',signal),
    }):null;
    return createPilotWorker({
      authenticate,fetchMerchant,webSearch,mixelIndex,compareEnabled,webCandidates,lookups,
      reserve: ({ sourceId, signal }) => reserve('/reserve', signal, { 'X-UDI-Source': sourceId }),
    });
  } catch {
    return async () => Response.json({ kind: 'unavailable' }, {
      status: 503, headers: { 'Cache-Control': 'no-store' },
    });
  }
}

export default {
  fetch: (request, env) => createProtectedPilot(env)(request),
};
