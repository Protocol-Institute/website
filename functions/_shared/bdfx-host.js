// PI's side of the BDFX host contract, bdfx-host/1 (agreed in Protocol-Institute/bdfx issue #2,
// 2026-12-24; reference: docs/authentication.md, "BDFX host contract"). BDFX attaches to any host
// through these, and PI is the first host: no PI-only path.
//
// Refs are permanent: projects `pi-project:<projects.id>`, units `pi-unit:<programs.slug>`
// (program slugs are the primary key and are never renamed or reissued). Person ids are
// members.uid. Only active items are listed; BDFX decides which have funds.

import { contributorDefaultSql, CONTRIBUTOR_ROLE } from './member-roles.js';

export const CONTRACT = 'bdfx-host/1';
export const projectRef = id => `pi-project:${id}`;
export const unitRef = slug => `pi-unit:${slug}`;

export function hostMetadata() {
  const site = 'https://protocol-institute.org', auth = 'https://auth.protocol-institute.org';
  return {
    contract: CONTRACT,
    name: 'Protocol Institute',
    issuer: auth,
    people_endpoint: `${site}/api/v1/people/{ref}`,
    group_members_endpoint: `${site}/api/v1/groups/{group}/members`,
    projects_endpoint: `${site}/api/v1/host/projects`,
    units_endpoint: `${site}/api/v1/host/units`,
    signing: {
      formats: ['pi-sign/2'],      // host-sign/1 joins after migration 078 (held until BDFX's first voucher is recorded)
      rp_id: 'auth.protocol-institute.org',
      request_endpoint: `${auth}/api/signing-requests`,
      redeem_endpoint: `${auth}/api/signing-results/redeem`,
      passkeys_endpoint: `${auth}/api/people/{id}/passkeys`,
    },
  };
}

/** Member uids in a group, or null for a group name the host doesn't have. */
export async function groupMembers(env, group) {
  let sql, args = [];
  let m;
  if (group === 'admin') sql = 'SELECT uid FROM members WHERE is_admin = 1';
  else if ((m = group.match(/^tier:([a-z_]+)$/))) { sql = 'SELECT uid FROM members WHERE tier = ?'; args = [m[1]]; }
  else if (group === `role:${CONTRIBUTOR_ROLE}`) {
    sql = `SELECT m.uid FROM members m WHERE ${contributorDefaultSql('m')}
           OR EXISTS (SELECT 1 FROM member_roles r WHERE r.member_slug = m.slug AND r.role = ?)`;
    args = [CONTRIBUTOR_ROLE];
  } else if ((m = group.match(/^role:([a-z0-9-]+)$/))) {
    sql = 'SELECT m.uid FROM members m JOIN member_roles r ON r.member_slug = m.slug WHERE r.role = ?'; args = [m[1]];
  } else if ((m = group.match(/^hosts:([a-z0-9-]+)$/))) {
    sql = 'SELECT m.uid FROM members m JOIN program_hosts h ON h.member_slug = m.slug WHERE h.program_slug = ?'; args = [m[1]];
  } else return null;
  const { results } = await env.DB.prepare(`${sql} ORDER BY 1`).bind(...args).all();
  return [...new Set(results.map(r => r.uid))];
}

/** Active approved projects: [{ ref, title, ownerIds, unitRefs }]. */
export async function hostProjects(env) {
  const { results } = await env.DB.prepare(
    `SELECT p.id, p.title, (SELECT m.uid FROM members m WHERE m.slug = p.lead_slug) AS lead_uid,
            (SELECT group_concat(pp.program_slug) FROM project_programs pp
               JOIN programs g ON g.slug = pp.program_slug AND g.kind = 'sig' AND g.status = 'active'
              WHERE pp.project_id = p.id AND pp.status = 'approved') AS units
       FROM projects p WHERE p.status = 'approved' ORDER BY p.id`
  ).all();
  return results.map(p => ({
    ref: projectRef(p.id), title: p.title, ownerIds: p.lead_uid ? [p.lead_uid] : [],
    unitRefs: p.units ? p.units.split(',').sort().map(unitRef) : [],
  }));
}

/** Active research groups: [{ ref, title, ownerIds }]. */
export async function hostUnits(env) {
  const { results } = await env.DB.prepare(
    `SELECT g.slug, g.title, (SELECT group_concat(m.uid) FROM program_hosts h JOIN members m ON m.slug = h.member_slug
                               WHERE h.program_slug = g.slug) AS hosts
       FROM programs g WHERE g.kind = 'sig' AND g.status = 'active' ORDER BY g.sort_order, g.title`
  ).all();
  return results.map(g => ({ ref: unitRef(g.slug), title: g.title, ownerIds: g.hosts ? g.hosts.split(',').sort() : [] }));
}
