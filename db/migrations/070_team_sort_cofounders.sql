-- 070: team_sort after the role rename (Session 74, 2026-12-24).
--
-- The prospectus team appendix lists Admins plus co-founders (scripts/pitch/build_pitch.py),
-- ordered by team_sort: Venkat, Rafael, Timber, Tim Beiko. Migration 069 gave Tim and Timber
-- the same value; this restores a strict order. The Admin view (1, 2, 4) and the Managers view
-- (Timber first) only depend on relative order.
UPDATE members SET team_sort = 4 WHERE slug = 'tim-beiko';
UPDATE members SET team_sort = 3 WHERE slug = 'timber-stinson-schroff';
