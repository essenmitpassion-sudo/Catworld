import { createPilotWorker } from './pilot-worker.mjs';

// For a loopback Wrangler session only. Use a new random token in the
// untracked local environment and discard the process after the check.
let nextRequest = 0;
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
      reserve: async () => {
        const now = Date.now();
        if (attempts >= 4 || now < nextRequest) return false;
        attempts++;
        nextRequest = now + 13_000;
        return true;
      },
    })(request);
  },
};
