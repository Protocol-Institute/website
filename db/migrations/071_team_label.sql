-- 071: the directory label stays "Team" (Session 74, 2026-12-24).
--
-- Migration 069 relabelled Team as Admin. Team is the label; admin is the authority its
-- members hold (is_admin, kept equal to team_core), which BDFX reads as the host `admin`
-- group. This restores the Team wording in the managed blurbs and the About page.
UPDATE managed_pages SET content_md =
  'The Protocol Institute''s core team. For general inquiries, email [team@protocol-institute.org](mailto:team@protocol-institute.org).',
  updated_at = datetime('now')
WHERE page_key = 'static/members-team';

UPDATE managed_pages SET content_md = replace(content_md,
  'PI is run by its [Admins](/members?filter=team), working with',
  'PI is run by a small [Core Team](/members?filter=team), working with'),
  updated_at = datetime('now')
WHERE page_key = 'static/about';
