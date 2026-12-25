// GET /api/v1/host/units — bdfx-host/1. App token, scope projects:read. See functions/_shared/bdfx-host.js.
import { checkAppToken, tokenProblem } from '../../../_shared/oauth.js';
import { hostUnits } from '../../../_shared/bdfx-host.js';

export async function onRequestGet({ request, env }) {
  const r = await checkAppToken(request, env, 'projects:read');
  if (r.error) return tokenProblem(r);
  return new Response(JSON.stringify({ units: await hostUnits(env) }), { headers: {
    'Content-Type': 'application/json', 'Cache-Control': 'private, max-age=60',
  } });
}
