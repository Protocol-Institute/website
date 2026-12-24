// GET /api/host/people/{slug} — one member, for an app refreshing a byline or checking
// that someone still holds a group. Host API secret required. {slug} may be the member's uid,
// current slug or a retired slug (migration 075). 404 if none matches.

import { authorizedApp, hostPerson, notFound, unauthorized, PERSON_COLUMNS } from '../../../_shared/host-api.js';
import { sessionVaryingJson } from '../../../_shared/response.js';
import { findMember } from '../../../_shared/member-ids.js';

export async function onRequestGet({ request, env, params }) {
  if (!await authorizedApp(request, env)) return unauthorized();
  const row = await findMember(env, params.slug, PERSON_COLUMNS);
  if (!row) return notFound();
  return sessionVaryingJson({ person: await hostPerson(env, row, new URL(request.url).origin) });
}
