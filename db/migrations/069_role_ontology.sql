-- 069: member role ontology — Admin, Managers, Partners (Session 74, 2026-12-24).
--
-- Directory labels change: "Team" becomes **Admin** and "Extended Team" becomes **Managers**.
-- Admin and is_admin are now one concept: team_core is kept equal to is_admin, so the
-- people the directory lists as Admin are exactly the host admins that the Host API reports
-- as the `admin` group, whom BDFX treats as ex officio partners with proxy and veto powers.
-- functions/api/admin/members.js keeps the two in step on every is_admin write.
-- Admin: Venkat, Rafael, Tim Beiko. Timber moves to Managers (tier 'team', not core) and
-- Researchers (tag_sig). His Co-founder badge is unchanged.
--
-- Partners is a new role in member_roles ('partner'). The website declares every member role
-- and right; BDFX reads `role:partner` through the Host API as the source of truth for its
-- partner set. It replaces the placeholder role name 'bdfx-partner', which nobody held.
-- Spencer Norwick also becomes a Research Lead (tier 'community_lead').

UPDATE members SET is_admin = 1, updated_at = datetime('now')
WHERE slug = 'rafael-fernandez';

UPDATE members SET team_core = 0, is_admin = 0, tag_sig = 1, updated_at = datetime('now')
WHERE slug = 'timber-stinson-schroff';

UPDATE members SET team_sort = CASE slug
  WHEN 'venkatesh-rao'    THEN 1
  WHEN 'rafael-fernandez' THEN 2
  WHEN 'tim-beiko'        THEN 3
END
WHERE slug IN ('venkatesh-rao', 'rafael-fernandez', 'tim-beiko');

UPDATE members SET tier = 'community_lead', updated_at = datetime('now')
WHERE slug = 'norwick-spencer';

INSERT OR IGNORE INTO member_roles (member_slug, role) VALUES
  ('ben-mayhew', 'partner'),
  ('norwick-spencer', 'partner');

-- Directory blurbs (managed pages): the Team and Extended Team blurbs move with the labels.
UPDATE managed_pages SET content_md =
  'The Protocol Institute''s administrators. For general inquiries, email [team@protocol-institute.org](mailto:team@protocol-institute.org).',
  updated_at = datetime('now')
WHERE page_key = 'static/members-team';

UPDATE managed_pages SET content_md =
  'Editors, collaborators and AI systems who manage the Institute''s programs and operations.',
  updated_at = datetime('now')
WHERE page_key = 'static/members-extended-team';

UPDATE managed_pages SET content_md = replace(content_md,
  'PI is run by a small [Core Team](/members?filter=team), working with an [Extended Team](/members?filter=extended_team) of editors, collaborators, and AI systems.',
  'PI is run by its [Admins](/members?filter=team), working with [Managers](/members?filter=extended_team) (editors, collaborators, and AI systems) and [Partners](/members?filter=partner), who hold and distribute the Institute''s funds.'),
  updated_at = datetime('now')
WHERE page_key = 'static/about';
