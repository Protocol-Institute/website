// GET /api/v1/people/{ref} — any member, for an app checking someone's current authority
// (BDFX records it in each entry's basis at write time). {ref} is the permanent member id,
// the current slug or a retired slug (migration 075). Needs an app token:
// client_credentials at auth.protocol-institute.org (migration 077), scope people:read. Members who keep their
// profile private are included, as in the Host API; `url` is null for them.
// Part of the BDFX host contract, bdfx-host/1 (docs/authentication.md).

import { checkAppToken, tokenProblem } from '../../../_shared/oauth.js';
import { hostPerson, PERSON_COLUMNS } from '../../../_shared/host-api.js';
import { findMember } from '../../../_shared/member-ids.js';

const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' };

export async function onRequestGet({ request, env, params }) {
  const r = await checkAppToken(request, env, 'people:read');
  if (r.error) return tokenProblem(r);
  const row = await findMember(env, String(params.ref || ''), PERSON_COLUMNS);
  if (!row) {
    return new Response(JSON.stringify({ status: 404, title: 'No such member' }),
      { status: 404, headers: { ...headers, 'Content-Type': 'application/problem+json' } });
  }
  const p = await hostPerson(env, row, new URL(request.url).origin);
  return new Response(JSON.stringify({
    id: p.uid, uid: p.uid, slug: p.slug, name: p.name, url: p.url, photo: p.photo, type: p.type,
    operator: p.operator_uid, groups: p.groups,
  }), { headers });
}
