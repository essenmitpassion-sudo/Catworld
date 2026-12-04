import { createAuthenticator } from '../pilot-auth.mjs';
import { createPilotWorker } from './pilot-worker.mjs';

// Leave a full ten-second source pause even when the previous request takes 8 s.
const interval = 20_000;
const dayLength = 86_400_000;
const dailyAttempts = 24;

// One private object per source. Reserve before I/O and count every attempt,
// including an interrupted request. Storage contains no account or query data.
export class OfferBudget {
  constructor(state, _env, now = Date.now) {
    this.storage = state.storage;
    this.now = now;
  }

  async fetch(request) {
    if (request.method !== 'POST' || new URL(request.url).pathname !== '/reserve') {
      return new Response(null, { status: 404 });
    }
    const now = this.now();
    const day = Math.floor(now / dayLength);
    const granted = await this.storage.transaction(async transaction => {
      const previous = await transaction.get('budget');
      if (previous && (!Number.isSafeInteger(previous.next) || !Number.isSafeInteger(previous.day)
        || !Number.isSafeInteger(previous.attempts) || previous.attempts < 1 || previous.attempts > dailyAttempts)) {
        throw new Error('Invalid persisted budget');
      }
      if (previous && (now < previous.next || day < previous.day)) return false;
      const attempts = previous?.day === day ? previous.attempts : 0;
      if (attempts >= dailyAttempts) return false;
      await transaction.put('budget', { day, attempts: attempts + 1, next: now + interval });
      return true;
    });
    return new Response(null, { status: granted ? 204 : 429 });
  }
}

export function createProtectedPilot(env, { fetchUser = globalThis.fetch, fetchMerchant = globalThis.fetch } = {}) {
  try {
    if (typeof env.OFFER_BUDGET?.getByName !== 'function') throw new Error('Missing durable budget');
    const authenticate = createAuthenticator({
      authOrigin: env.UDI_AUTH_ORIGIN, publishableKey: env.UDI_AUTH_PUBLISHABLE_KEY,
      allowedAccounts: env.UDI_PILOT_ACCOUNTS?.split(',').map(value => value.trim()), fetchUser,
    });
    return createPilotWorker({
      authenticate, fetchMerchant,
      reserve: async ({ signal }) => {
        const budget = env.OFFER_BUDGET.getByName('dq-solutions.ch');
        const response = await budget.fetch(new Request('https://budget.invalid/reserve', { method: 'POST', signal }));
        if (response.status === 204) return true;
        if (response.status === 429) return false;
        throw new Error('Budget unavailable');
      },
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
