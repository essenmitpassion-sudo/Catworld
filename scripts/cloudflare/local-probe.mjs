import { createPilotWorker } from './pilot-worker.mjs';

// For a loopback Wrangler session only. Use a new random token in the
// untracked local environment and discard the process after the check.
const nextRequest = new Map();
let attempts = 0;
export default {
  async fetch(request, env) {
    const hostname = new URL(request.url).hostname;
    const secret = env.UDI_LOCAL_PROBE_TOKEN;
    if (!['localhost', '127.0.0.1'].includes(hostname) || !/^[a-f0-9]{64}$/.test(secret ?? '')) {
      return new Response(null, { status: 503 });
    }
    return createPilotWorker({
      authenticate: async token => token === secret ? 'local-worker-probe' : null,
      reserve: async ({ sourceId }) => {
        const now = Date.now();
        if (attempts >= 4 || now < (nextRequest.get(sourceId) ?? 0)) return false;
        attempts++;
        nextRequest.set(sourceId, now + 13_000);
        return true;
      },
    })(request);
  },
};
