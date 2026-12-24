// Worker entry for auth.protocol-institute.org. Logic lives in handlers.js so tests can call it.
import { handle } from './handlers.js';

export default {
  async fetch(request, env) {
    try {
      return await handle(request, env);
    } catch (err) {
      console.error('auth worker error:', err);
      return new Response(JSON.stringify({ error: 'Server error' }), {
        status: 500, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' },
      });
    }
  },
};
