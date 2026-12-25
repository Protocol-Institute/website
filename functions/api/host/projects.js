// BDFX consumes project identity and ownership independently of member sign-in.
// Limit the contract to approved projects participating in the BDFX opt-in flow.

import { authorizedApp, unauthorized } from '../../_shared/host-api.js';
import { sessionVaryingJson } from '../../_shared/response.js';

export async function onRequestGet({ request, env }) {
  if (!await authorizedApp(request, env)) return unauthorized();
  const { results } = await env.DB.prepare(
    `SELECT p.id, p.slug, p.title, m.slug AS owner_slug, m.uid AS owner_uid, m.name AS owner_name, e.status, e.fund_ref
     FROM project_bdfx_enrollments e
     JOIN projects p ON p.id = e.project_id
     LEFT JOIN members m ON m.slug = p.lead_slug
     WHERE p.status = 'approved' AND e.status IN ('requested', 'active')
     ORDER BY p.id`,
  ).all();

  return sessionVaryingJson({
    projects: results.map((row) => ({
      ref: `pi-project:${row.id}`,
      slug: row.slug,
      title: row.title,
      ownerIds: row.owner_uid ? [row.owner_uid] : [],
      owners: row.owner_slug ? [{ id: row.owner_uid, uid: row.owner_uid, slug: row.owner_slug, name: row.owner_name }] : [],
      enrollment: { status: row.status, fundRef: row.fund_ref },
    })),
  });
}
