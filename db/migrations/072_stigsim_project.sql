-- 072: Stigsim project, led by Daniel Schmidt (Session 74, 2026-12-24).
--
-- Details from the public repo (Protocol-Institute/stigsim) README; the site at
-- stigsim.protocol-institute.org is a single-page app. Tagged to SIGFPT, under which it was
-- built, and to the 2026 Stigmergy hackathon edition it was made for. Daniel can edit it.

INSERT INTO projects
  (slug, title, description, short_abstract, lead_slug, state, type, artifact_type, artifact_kind, url, submitted_by, status, realm)
VALUES (
  'stigsim',
  'Stigsim: Stigmergy Simulator',
  'Stigsim is a browser-based ant-colony simulator for studying stigmergy: coordination through a shared environment, in which agents respond to traces left by other agents instead of communicating directly or following a central controller. Ants explore mazes, discover food, and reinforce useful routes with pheromone trails.

It was built for the Stigmergy Workshop at the Protocol Symposium 2026, as part of the Formal Protocol Theory Research Group (SIGFPT), and is the experimental platform of the [Stigmergic AI Safety](/projects/project?slug=stigmergic-ai-safety) project.

Stigsim has four modes:

- **Maze Simulator**: a private sandbox in the browser, with up to four colonies, live edits to walls and food, and control of an individual ant.
- **Local War**: a two-colony survival match in one browser, with adjustable doctrines.
- **Online War**: networked two-player matches with spectators and stored match history.
- **Infinite World**: one shared, persistent multiplayer world.

Every run is reproducible from a seed. A trace file records the seed, the configuration, every edit and when it was made, and periodic state fingerprints, and a replay checks itself against them.

[Open Stigsim](https://stigsim.protocol-institute.org/) · [Source on GitHub](https://github.com/Protocol-Institute/stigsim)',
  'Stigsim is a browser-based ant-colony simulator for studying stigmergy, coordination through traces left in a shared environment. Built for the Stigmergy Workshop at the Protocol Symposium 2026, it offers a private maze sandbox, local and online two-colony war matches, and a persistent multiplayer world, with every run reproducible from a seed.',
  'danielfschmidt', 'beta', 'accretive', 'code', 'code',
  'https://stigsim.protocol-institute.org/', 'session-74', 'approved', 'research'
);

INSERT INTO project_programs (project_id, program_slug, edition_id, status, linked_by, approved_by, approved_at)
SELECT id, 'sigfpt', NULL, 'approved', 'session-74', 'session-74', datetime('now') FROM projects WHERE slug = 'stigsim';
INSERT INTO project_programs (project_id, program_slug, edition_id, status, linked_by, approved_by, approved_at)
SELECT id, 'stigmergy-hackathon', 12, 'approved', 'session-74', 'session-74', datetime('now') FROM projects WHERE slug = 'stigsim';
