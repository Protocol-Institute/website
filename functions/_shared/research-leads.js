// Who is a Research Lead (Session 74, Option A). The directory, profiles and prospectus all use this rule:
//   - declared by an admin: members.tier = 'community_lead' (the admin editor's "Research lead" tier), or
//   - a host of an active research group (programs.kind = 'sig'; only admins assign hosts), or
//   - the lead of an approved project with an approved tag to the Research Roadmap (moderated tags).
// Tagging a project to a research group does NOT make its lead a Research Lead: those tags are unmoderated.
// The title is the hand-set community_lead_title, else "Research Group Host", else "Roadmap PI".
// `slug` is the SQL expression for the member's slug (e.g. 'members.slug' or 'm.slug').

const hostsGroup = slug => `EXISTS (SELECT 1 FROM program_hosts rl_h JOIN programs rl_p ON rl_p.slug = rl_h.program_slug
  WHERE rl_h.member_slug = ${slug} AND rl_p.kind = 'sig' AND rl_p.status = 'active')`;
const leadsRoadmap = slug => `EXISTS (SELECT 1 FROM projects rl_pr JOIN project_programs rl_pp ON rl_pp.project_id = rl_pr.id
  WHERE rl_pr.lead_slug = ${slug} AND rl_pr.status = 'approved'
    AND rl_pp.program_slug = 'research-roadmap' AND rl_pp.status = 'approved')`;

export const researchLeadSql = (slug, tier = 'tier') =>
  `(${tier} = 'community_lead' OR ${hostsGroup(slug)} OR ${leadsRoadmap(slug)})`;

export const researchLeadTitleSql = (slug, title = 'community_lead_title') =>
  `COALESCE(NULLIF(TRIM(${title}), ''),
    CASE WHEN ${hostsGroup(slug)} THEN 'Research Group Host' WHEN ${leadsRoadmap(slug)} THEN 'Roadmap PI' END)`;
