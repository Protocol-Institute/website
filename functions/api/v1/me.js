// GET /api/v1/me — the member an OAuth access token acts for (scope pi:self:read).
// Tokens come from PI's OpenID Connect provider at auth.protocol-institute.org (migration 076).
// `id` is the permanent member id, the same value as the ID token's `sub`.
// Pilot: every client sees all of the member's groups; per-client group mapping comes later.

import { checkAccessToken, tokenProblem } from '../../_shared/oauth.js';
import { hostPerson } from '../../_shared/host-api.js';

export async function onRequestGet({ request, env }) {
  const r = await checkAccessToken(request, env, 'pi:self:read');
  if (r.error) return tokenProblem(r);
  const p = await hostPerson(env, r.member, new URL(request.url).origin);
  return new Response(JSON.stringify({
    id: p.uid, slug: p.slug, name: p.name, url: p.url, photo: p.photo, type: p.type,
    operator: p.operator_uid, groups: p.groups,
  }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' } });
}
