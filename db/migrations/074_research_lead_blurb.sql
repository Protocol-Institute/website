-- 074: Research Leads blurb (Session 74, 2026-12-24).
--
-- Research Lead is now a rule (functions/_shared/research-leads.js): declared by an admin
-- (tier 'community_lead'), host of an active research group, or lead of an approved Research
-- Roadmap project. The directory blurb says so.
UPDATE managed_pages SET content_md =
  'Members who lead PI research: Research Group hosts, Research Roadmap project leads, and others named by the Institute.',
  updated_at = datetime('now')
WHERE page_key = 'static/members-community-lead';
