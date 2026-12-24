// Run with Node 22.13+ from the repository root.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { onRequestGet as profile } from '../../functions/api/v1/members/[slug].js';
import { onRequestGet as spec } from '../../functions/api/v1/openapi.json.js';

import { onRequestGet as project } from '../../functions/api/v1/projects/[slug].js';
import { onRequestGet as program } from '../../functions/api/v1/programs/[slug].js';

import { onRequestGet as projects } from '../../functions/api/v1/projects.js';
import { onRequestGet as programs } from '../../functions/api/v1/programs.js';

const db = new DatabaseSync(':memory:');
db.exec(`
  CREATE TABLE members(slug, name, bio, website, github_username, is_public, email, is_admin, uid);
  INSERT INTO members VALUES ('public', 'Ada', NULL, NULL, NULL, 1, 'private@example.test', 1, 'pim_00000000000000000001'),
                            ('hidden', 'Bea', NULL, NULL, NULL, 0, 'hidden@example.test', 0, 'pim_00000000000000000002');
  CREATE TABLE member_slug_history(slug, uid);
  INSERT INTO member_slug_history VALUES ('ada-old', 'pim_00000000000000000001'), ('bea-old', 'pim_00000000000000000002');
`);
const env = { DB: { prepare(sql) {
  return { bind(...values) { return {
    first: () => db.prepare(sql).get(...values),
    all: () => ({ results: db.prepare(sql).all(...values) }),
  }; } };
} } };
const read = slug => profile({ params: { slug }, env });
const contract = await spec().json();
const operation = contract.paths['/members/{slug}'].get;
assert.deepEqual(operation.security, []);
const visible = await read('public');
assert.equal(visible.status, 200);
const member = await visible.json();
assert.deepEqual(member, { id: 'pim_00000000000000000001', slug: 'public', name: 'Ada', bio: null, website: null, github_username: null });
// The permanent id and a retired slug find the same member, under the current slug.
for (const ref of ['pim_00000000000000000001', 'ada-old']) assert.deepEqual(await (await read(ref)).json(), member);
assert.deepEqual(Object.keys(member).sort(), operation.responses[200].content['application/json'].schema.required.toSorted());
for (const slug of ['hidden', 'missing', 'pim_00000000000000000002', 'bea-old', 'pim_00000000000000000009']) {
  const denied = await read(slug);
  assert.equal(denied.status, 404);
  assert.equal(denied.headers.get('content-type'), 'application/problem+json');
  assert.deepEqual(await denied.json(), { title: 'Member not found', status: 404 });
}
db.exec(`
  CREATE TABLE projects(id, slug, title, short_abstract, lead_slug, status, realm);
  INSERT INTO projects VALUES (1, 'study', 'Study', NULL, 'hidden', 'approved', 'research');
  CREATE TABLE project_team(project_id, member_slug, status);
  INSERT INTO project_team VALUES (1, 'public', 'approved'), (1, 'hidden', 'approved');
  CREATE TABLE programs(slug, title, kind, status);
  INSERT INTO programs VALUES ('group', 'Group', 'sig', 'active');
  CREATE TABLE areas(slug, realm);
  INSERT INTO areas VALUES ('science', 'research');
  CREATE TABLE program_areas(program_slug, area_slug, is_primary);
  INSERT INTO program_areas VALUES ('group', 'science', 1);
  CREATE TABLE program_hosts(program_slug, member_slug);
  INSERT INTO program_hosts VALUES ('group', 'public'), ('group', 'hidden');
`);
const getProject = () => project({ env, params: { slug: 'study' } });
const getProgram = () => program({ env, params: { slug: 'group' } });
const person = { id: 'pim_00000000000000000001', slug: 'public', name: 'Ada' };
assert.deepEqual(await (await getProject()).json(), {
  slug: 'study', title: 'Study', short_abstract: null, lead: null, team: [person],
});
assert.deepEqual(await (await getProgram()).json(), {
  slug: 'group', title: 'Group', kind: 'sig', status: 'active', hosts: [person],
});
db.exec("UPDATE projects SET lead_slug = 'public'; UPDATE project_team SET status = 'pending'");
const changed = await (await getProject()).json();
assert.deepEqual(changed.lead, person);
assert.deepEqual(changed.team, []);
db.exec("UPDATE members SET is_public = 0");
assert.equal((await (await getProject()).json()).lead, null);
assert.deepEqual((await (await getProgram()).json()).hosts, []);
db.exec("UPDATE projects SET realm = 'admin'; UPDATE areas SET realm = 'admin'");
assert.equal((await getProject()).status, 404);
assert.equal((await getProgram()).status, 404);
db.exec(`
  UPDATE members SET is_public = 1 WHERE slug = 'public';
  UPDATE areas SET realm = 'research';
  INSERT INTO projects VALUES (2, 'alpha', 'Alpha', NULL, 'public', 'approved', 'research'),
                              (3, 'beta', 'Beta', NULL, 'hidden', 'approved', 'research'),
                              (4, 'pending', 'Pending', NULL, 'public', 'pending', 'research');
  INSERT INTO project_team VALUES (3, 'public', 'approved');
  CREATE TABLE project_programs(project_id, program_slug, edition_id, status);
  INSERT INTO project_programs VALUES (2, 'group', 7, 'approved'), (3, 'group', 7, 'pending');
`);
const list = (handler, query) => handler({ env, request: new Request('https://example.test/?' + query) });
const firstPage = await (await list(projects, 'member=public&limit=1')).json();
assert.deepEqual(firstPage.items.map(p => p.slug), ['alpha']);
const cursor = encodeURIComponent(firstPage.next_cursor);
const lastPage = await (await list(projects, 'member=public&cursor=' + cursor)).json();
assert.deepEqual(lastPage.items.map(p => p.slug), ['beta']);
assert.equal(lastPage.items[0].lead, null);
assert.equal(lastPage.next_cursor, null);
// The member filter also takes the permanent id.
assert.deepEqual((await (await list(projects, 'member=pim_00000000000000000001')).json()).items.map(p => p.slug), ['alpha', 'beta']);
for (const query of ['member=hidden', 'member=missing', 'member=pim_00000000000000000002']) {
  assert.deepEqual(await (await list(projects, query)).json(), { items: [], next_cursor: null });
}
for (const query of ['limit=101', 'limit=0', 'edition=bad', 'cursor=bad', 'member=hidden&cursor=' + cursor]) {
  assert.equal((await list(projects, query)).status, 400);
}
assert.deepEqual((await (await list(projects, 'program=group&edition=7')).json()).items.map(p => p.slug), ['alpha']);
assert.deepEqual((await (await list(programs, 'kind=sig&status=active')).json()).items.map(p => p.slug), ['group']);
db.close();
assert.equal((await read('public')).status, 500);
console.log('Public catalog contract and visibility checks passed.');
