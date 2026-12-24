// GET /api/host/groups — every group an app can grant rights to, for its settings page.
// Host API secret required. Names only; who is in a group is asked per person.

import { authorizedApp, unauthorized } from '../../_shared/host-api.js';
import { sessionVaryingJson } from '../../_shared/response.js';

// Roles listed even with an empty roster. The site declares every member role (migration
// 069); BDFX takes its partner set from `role:partner`. `role:bdfx-contributor` is held by
// every admin, Manager, Research Lead, program host and Partner (humans only) by default (see hostPerson), plus
// anyone given the role row. Contributor eligibility per fund stays in BDFX.
const BDFX_ROLES = new Map([
  ['partner', 'Partners'],
  ['bdfx-contributor', 'BDFX Contributor'],
]);

export async function onRequestGet({ request, env }) {
  if (!await authorizedApp(request, env)) return unauthorized();
  const [tiers, roles, programs] = await Promise.all([
    env.DB.prepare('SELECT DISTINCT tier FROM members WHERE tier IS NOT NULL ORDER BY tier').all(),
    env.DB.prepare('SELECT DISTINCT role FROM member_roles ORDER BY role').all(),
    env.DB.prepare('SELECT DISTINCT p.slug, p.title FROM program_hosts h JOIN programs p ON p.slug = h.program_slug ORDER BY p.slug').all(),
  ]);
  const roleNames = [...new Set([...roles.results.map(({ role }) => role), ...BDFX_ROLES.keys()])].sort();
  const groups = [
    { ref: 'admin', title: 'Admins' },
    ...tiers.results.map(t => ({ ref: `tier:${t.tier}`, title: `Tier: ${t.tier}` })),
    ...roleNames.map(role => ({ ref: `role:${role}`, title: BDFX_ROLES.get(role) ?? `Role: ${role}` })),
    ...programs.results.map(p => ({ ref: `hosts:${p.slug}`, title: `Hosts of ${p.title}` })),
  ];
  return sessionVaryingJson({ groups });
}
