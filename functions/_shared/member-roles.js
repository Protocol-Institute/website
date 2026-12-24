// Member roles the site declares (member_roles, migration 067) and the BDFX contributor rule.
// Admins assign roles in the admin console (PATCH /api/admin/members, `roles`); members can't.
import { researchLeadSql } from './research-leads.js';

export const CONTRIBUTOR_ROLE = 'bdfx-contributor';

// Roles the admin console can grant or remove.
export const ASSIGNABLE_ROLES = new Map([
  ['partner', 'Partner'],
  [CONTRIBUTOR_ROLE, 'BDFX Contributor'],
]);

// Contributor by default: every human admin, Manager (tier 'team'), Research Lead, host of
// any program, or Partner. None of these can be self-set. AI records never qualify by
// default (they don't file claims); a member_roles row grants the role to anyone else.
// `m` is the members table alias or name in the surrounding query.
export const contributorDefaultSql = (m = 'members') => `(COALESCE(${m}.type, '') <> 'ai' AND (
  ${m}.is_admin = 1 OR ${m}.tier = 'team' OR ${researchLeadSql(`${m}.slug`, `${m}.tier`)}
  OR EXISTS (SELECT 1 FROM program_hosts cd_h WHERE cd_h.member_slug = ${m}.slug)
  OR EXISTS (SELECT 1 FROM member_roles cd_r WHERE cd_r.member_slug = ${m}.slug AND cd_r.role = 'partner')))`;
