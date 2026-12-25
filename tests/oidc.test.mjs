// PI's OpenID Connect provider (auth/src/oidc.js) end to end: an app sends a member to
// /oauth/authorize, the member consents, the app exchanges the code, checks the ID token
// against the published keys, and reads /oauth/userinfo and the website's /api/v1/me.
// node:sqlite stands in for D1. Run: node --test tests/oidc.test.mjs
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { handle } from '../auth/src/handlers.js';
import { onRequestGet as v1me } from '../functions/api/v1/me.js';
import { onRequestGet as v1person } from '../functions/api/v1/people/[ref].js';
import { hostPerson, PERSON_COLUMNS } from '../functions/_shared/host-api.js';
import { onRequestGet as v1groupMembers } from '../functions/api/v1/groups/[group]/members.js';
import { onRequestGet as v1projects } from '../functions/api/v1/host/projects.js';
import { onRequestGet as v1units } from '../functions/api/v1/host/units.js';
import { onRequestGet as bdfxHostMeta } from '../functions/.well-known/bdfx-host.js';
import { b64urlEncode, b64urlDecode, sha256, sha256hex } from '../functions/_shared/webauthn.js';

const ORIGIN = 'https://auth.example.test';
const SITE = 'https://protocol-institute.org';
const APP = 'https://bdfx.example.test/callback';
const SECRET = 'app-secret-' + 'x'.repeat(40);
const APP_SECRET = 'lookup-secret-' + 'y'.repeat(40);
const migration = n => readFileSync(new URL(`../db/migrations/${n}.sql`, import.meta.url), 'utf8');

function d1(db) {
  const stmt = (sql, args = []) => ({
    sql, args,
    bind: (...a) => stmt(sql, a),
    async first() { return db.prepare(sql).get(...args) ?? null; },
    async all() { return { results: db.prepare(sql).all(...args) }; },
    async run() { const r = db.prepare(sql).run(...args); return { meta: { changes: Number(r.changes) } }; },
  });
  return { prepare: sql => stmt(sql), async batch(list) { for (const s of list) await s.run(); return []; } };
}

let db, env, key;
beforeEach(async () => {
  db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE members (email TEXT PRIMARY KEY, slug TEXT UNIQUE, name TEXT, type TEXT DEFAULT 'human', photo_r2_key TEXT,
             is_public INTEGER DEFAULT 1, is_admin INTEGER DEFAULT 0, tier TEXT DEFAULT 'member', owner_email TEXT);
           CREATE TABLE auth_pins (email TEXT PRIMARY KEY, pin_hash TEXT, expires_at TEXT);
           CREATE TABLE signing_requests (id TEXT PRIMARY KEY, subject TEXT);
           CREATE TABLE projects (id INTEGER PRIMARY KEY, title TEXT, lead_slug TEXT, status TEXT); CREATE TABLE project_team (member_slug TEXT, approved_by TEXT);
           CREATE TABLE project_programs (project_id INTEGER, program_slug TEXT, status TEXT);
           CREATE TABLE project_challenges (linked_by TEXT); CREATE TABLE program_hosts (program_slug TEXT, member_slug TEXT);
           CREATE TABLE programs (slug TEXT, title TEXT, kind TEXT, status TEXT, sort_order INTEGER DEFAULT 0);
           CREATE TABLE member_roles (member_slug TEXT, role TEXT); CREATE TABLE challenges (posed_by_slug TEXT, communicated_by_slug TEXT);
           CREATE TABLE cogergo_items (contributed_by_slug TEXT); CREATE TABLE cogergo_comments (member_slug TEXT);
           CREATE TABLE passkey_challenges (member_slug TEXT); CREATE TABLE member_passkeys (member_slug TEXT);
           CREATE TABLE project_bdfx_enrollments (requested_by TEXT);`);
  db.exec(migration('075_member_uid'));
  db.exec(migration('076_oidc'));
  db.exec(migration('077_oauth_app_tokens'));
  for (const [slug, name, admin] of [['ann', 'Ann Example', 1], ['bo', 'Bo Example', 0]]) {
    db.prepare('INSERT INTO members (email, slug, name, is_admin) VALUES (?, ?, ?, ?)').run(`${slug}@example.test`, slug, name, admin);
    db.prepare('INSERT INTO auth_pins VALUES (?, ?, ?)').run(`session:${slug}@example.test`, await sha256hex(`tok-${slug}`), '2099-01-01T00:00:00Z');
  }
  db.prepare("INSERT INTO member_roles VALUES ('ann', 'partner')").run();
  db.prepare(`INSERT INTO oauth_clients (client_id, name, secret_hash, redirect_uris, scopes, owner) VALUES (?, ?, ?, ?, ?, ?)`)
    .run('bdfx', 'BDFX', await sha256hex(SECRET), JSON.stringify([APP]), 'openid profile pi:self:read', 'tests');
  db.prepare(`INSERT INTO oauth_clients (client_id, name, secret_hash, redirect_uris, scopes, owner, app_scopes) VALUES (?, ?, ?, '[]', '', 'tests', 'people:read groups:read projects:read')`)
    .run('app', 'Lookup app', await sha256hex(APP_SECRET));
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  key = { ...(await crypto.subtle.exportKey('jwk', pair.privateKey)), kid: 'k1' };
  env = { DB: d1(db), ORIGIN, SITE_ORIGIN: SITE, RP_ID: 'auth.example.test', OIDC_SIGNING_KEYS: JSON.stringify([key]) };
});

const uidOf = slug => db.prepare('SELECT uid FROM members WHERE slug = ?').get(slug).uid;
const cookie = slug => `pi_session=tok-${slug}:${encodeURIComponent(`${slug}@example.test`)}`;

async function call(method, path, { member, body, form, headers = {} } = {}) {
  const h = { ...headers };
  if (member) h.Cookie = cookie(member);
  let payload;
  if (form) { h['Content-Type'] = 'application/x-www-form-urlencoded'; payload = new URLSearchParams(form).toString(); }
  if (body !== undefined) { h['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  if (method !== 'GET') h.Origin ??= ORIGIN;
  const res = await handle(new Request(ORIGIN + path, { method, headers: h, body: payload, redirect: 'manual' }), env);
  let data = null; try { data = await res.clone().json(); } catch {}
  return { status: res.status, data, res, location: res.headers.get('Location') };
}

async function pkce() {
  const verifier = b64urlEncode(crypto.getRandomValues(new Uint8Array(32)));
  return { verifier, challenge: b64urlEncode(await sha256(verifier)) };
}

function authorizeUrl(over = {}, challenge) {
  const p = { client_id: 'bdfx', redirect_uri: APP, response_type: 'code', scope: 'openid profile pi:self:read',
    state: 'st-1', nonce: 'n-1', code_challenge: challenge, code_challenge_method: 'S256', ...over };
  for (const k of Object.keys(p)) if (p[k] === undefined) delete p[k];
  return '/oauth/authorize?' + new URLSearchParams(p);
}

/** Authorize and consent as `member`; returns { code, verifier, location }. */
async function getCode(member = 'ann', over = {}) {
  const { verifier, challenge } = await pkce();
  const a = await call('GET', authorizeUrl(over, challenge), { member });
  assert.equal(a.status, 302);
  let location = a.location;
  if (location.startsWith(ORIGIN + '/consent')) {
    const rid = new URL(location).searchParams.get('r');
    const info = await call('GET', `/api/oauth/requests/${rid}`, { member });
    assert.equal(info.status, 200);
    const d = await call('POST', `/api/oauth/requests/${rid}`, { member, body: { decision: 'allow' } });
    assert.equal(d.status, 200, JSON.stringify(d.data));
    location = d.data.redirect;
  }
  const u = new URL(location);
  return { code: u.searchParams.get('code'), verifier, location: u };
}

const basic = (id = 'bdfx', secret = SECRET) => ({ Authorization: 'Basic ' + btoa(`${id}:${secret}`) });
const exchange = (code, verifier, over = {}, headers = basic()) =>
  call('POST', '/oauth/token', { form: { grant_type: 'authorization_code', code, redirect_uri: APP, code_verifier: verifier, ...over }, headers });

async function verifyIdToken(jwt) {
  const [h, p, s] = jwt.split('.');
  const header = JSON.parse(new TextDecoder().decode(b64urlDecode(h)));
  const keys = (await call('GET', '/.well-known/jwks.json')).data.keys;
  const jwk = keys.find(k => k.kid === header.kid);
  assert.ok(jwk && !('d' in jwk), 'published key without its private part');
  const pub = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, b64urlDecode(s), new TextEncoder().encode(`${h}.${p}`)));
  assert.equal(header.alg, 'ES256');
  return JSON.parse(new TextDecoder().decode(b64urlDecode(p)));
}

const me = token => v1me({ request: new Request(SITE + '/api/v1/me', { headers: token ? { Authorization: `Bearer ${token}` } : {} }), env });

// ── tests ──────────────────────────────────────────────────────────────────

test('discovery describes the provider', async () => {
  const d = (await call('GET', '/.well-known/openid-configuration')).data;
  assert.equal(d.issuer, ORIGIN);
  assert.equal(d.token_endpoint, ORIGIN + '/oauth/token');
  assert.deepEqual(d.code_challenge_methods_supported, ['S256']);
  assert.deepEqual(d.grant_types_supported, ['authorization_code', 'client_credentials']);
  assert.ok(d.scopes_supported.includes('people:read'));
});

test('full flow: consent, code, tokens, ID token, userinfo and /api/v1/me', async () => {
  const { code, verifier, location } = await getCode();
  assert.equal(location.origin + location.pathname, APP);
  assert.equal(location.searchParams.get('state'), 'st-1');
  assert.equal(location.searchParams.get('iss'), ORIGIN);
  const t = await exchange(code, verifier);
  assert.equal(t.status, 200, JSON.stringify(t.data));
  assert.equal(t.res.headers.get('Cache-Control'), 'no-store');
  assert.equal(t.data.token_type, 'Bearer');
  const claims = await verifyIdToken(t.data.id_token);
  assert.equal(claims.iss, ORIGIN); assert.equal(claims.aud, 'bdfx'); assert.equal(claims.nonce, 'n-1');
  assert.equal(claims.sub, uidOf('ann')); assert.equal(claims.name, 'Ann Example'); assert.equal(claims.preferred_username, 'ann');
  assert.ok(claims.exp > claims.iat);

  const ui = await call('GET', '/oauth/userinfo', { headers: { Authorization: `Bearer ${t.data.access_token}` } });
  assert.deepEqual(ui.data, { sub: uidOf('ann'), name: 'Ann Example', preferred_username: 'ann' });

  const m = await me(t.data.access_token);
  assert.equal(m.status, 200);
  const body = await m.json();
  assert.equal(body.id, uidOf('ann')); assert.equal(body.slug, 'ann');
  assert.ok(body.groups.includes('admin') && body.groups.includes('role:partner') && body.groups.includes('role:bdfx-contributor'));
  assert.equal(m.headers.get('Cache-Control'), 'private, no-store');
});

test('a second sign-in skips the consent page; prompt=consent shows it again', async () => {
  await getCode();
  const { challenge } = await pkce();
  const again = await call('GET', authorizeUrl({}, challenge), { member: 'ann' });
  assert.ok(again.location.startsWith(APP + '?code='), again.location);
  const forced = await call('GET', authorizeUrl({ prompt: 'consent' }, challenge), { member: 'ann' });
  assert.ok(forced.location.startsWith(ORIGIN + '/consent'));
});

test('signed out: sent to the PI sign-in page, or login_required with prompt=none', async () => {
  const { challenge } = await pkce();
  const a = await call('GET', authorizeUrl({}, challenge));
  assert.ok(a.location.startsWith(SITE + '/members/join?return='));
  assert.equal(new URL(new URL(a.location).searchParams.get('return')).origin, ORIGIN);
  const none = await call('GET', authorizeUrl({ prompt: 'none' }, challenge));
  assert.equal(new URL(none.location).searchParams.get('error'), 'login_required');
  const noConsent = await call('GET', authorizeUrl({ prompt: 'none' }, challenge), { member: 'bo' });
  assert.equal(new URL(noConsent.location).searchParams.get('error'), 'consent_required');
});

test('unknown client or unregistered redirect_uri: an error page, never a redirect', async () => {
  const { challenge } = await pkce();
  for (const over of [{ client_id: 'nope' }, { redirect_uri: 'https://evil.example/cb' }, { redirect_uri: APP + '/extra' }]) {
    const r = await call('GET', authorizeUrl(over, challenge), { member: 'ann' });
    assert.equal(r.status, 200); assert.equal(r.location, null);
    assert.match(await r.res.text(), /can't continue/);
  }
});

test('bad requests come back to the app as OAuth errors', async () => {
  const { challenge } = await pkce();
  const cases = [
    [{ response_type: 'token' }, 'unsupported_response_type'],
    [{ scope: 'profile' }, 'invalid_scope'],
    [{ scope: 'openid admin' }, 'invalid_scope'],
    [{ code_challenge_method: 'plain' }, 'invalid_request'],
    [{ code_challenge: undefined }, 'invalid_request'],
    [{ nonce: undefined }, 'invalid_request'],
    [{ prompt: 'login' }, 'invalid_request'],
    [{ request: 'eyJ' }, 'request_not_supported'],
  ];
  for (const [over, error] of cases) {
    const r = await call('GET', authorizeUrl(over, challenge), { member: 'ann' });
    const u = new URL(r.location);
    assert.equal(u.searchParams.get('error'), error, JSON.stringify(over));
    assert.equal(u.searchParams.get('state'), 'st-1');
  }
});

test('denying consent returns access_denied', async () => {
  const { challenge } = await pkce();
  const a = await call('GET', authorizeUrl({}, challenge), { member: 'bo' });
  const rid = new URL(a.location).searchParams.get('r');
  const d = await call('POST', `/api/oauth/requests/${rid}`, { member: 'bo', body: { decision: 'deny' } });
  assert.equal(new URL(d.data.redirect).searchParams.get('error'), 'access_denied');
  assert.equal((await call('POST', `/api/oauth/requests/${rid}`, { member: 'bo', body: { decision: 'allow' } })).status, 410, 'answered once');
});

test('the consent request belongs to its member, and consent needs a same-origin POST', async () => {
  const { challenge } = await pkce();
  const a = await call('GET', authorizeUrl({}, challenge), { member: 'bo' });
  const rid = new URL(a.location).searchParams.get('r');
  assert.equal((await call('GET', `/api/oauth/requests/${rid}`, { member: 'ann' })).status, 403);
  assert.equal((await call('POST', `/api/oauth/requests/${rid}`, { member: 'bo', body: { decision: 'allow' }, headers: { Origin: 'https://evil.example' } })).status, 403);
  assert.equal((await call('GET', `/api/oauth/requests/${rid}`)).status, 401);
});

test('token endpoint: client authentication', async () => {
  const { code, verifier } = await getCode();
  assert.equal((await exchange(code, verifier, {}, basic('bdfx', 'wrong'))).status, 401);
  assert.equal((await exchange(code, verifier, {}, basic('nope', SECRET))).status, 401);
  assert.equal((await exchange(code, verifier, { client_secret: SECRET })).data.error, 'invalid_request', 'two methods at once');
  const post = await exchange(code, verifier, { client_id: 'bdfx', client_secret: SECRET }, {});
  assert.equal(post.status, 200, 'client_secret_post works');
});

test('token endpoint: PKCE, redirect_uri and single use', async () => {
  const a = await getCode();
  assert.equal((await exchange(a.code, (await pkce()).verifier)).data.error, 'invalid_grant', 'wrong verifier');
  const b = await getCode();
  assert.equal((await exchange(b.code, b.verifier, { redirect_uri: APP + '/x' })).data.error, 'invalid_grant');
  const c = await getCode();
  const first = await exchange(c.code, c.verifier);
  assert.equal(first.status, 200);
  assert.equal((await exchange(c.code, c.verifier)).data.error, 'invalid_grant', 'reused');
  assert.equal((await me(first.data.access_token)).status, 401, 'reuse revokes what the code issued');
});

test('token endpoint: expired codes and a missing signing key', async () => {
  const a = await getCode();
  db.prepare("UPDATE oauth_codes SET expires_at = '2000-01-01T00:00:00Z'").run();
  assert.equal((await exchange(a.code, a.verifier)).data.error, 'invalid_grant');
  const b = await getCode();
  env.OIDC_SIGNING_KEYS = '';
  const t = await exchange(b.code, b.verifier);
  assert.equal(t.status, 503);
  assert.equal((await call('GET', '/.well-known/jwks.json')).status, 503);
});

test('access tokens: scope, expiry, revocation, disconnecting the app, disabling the client', async () => {
  const narrow = await getCode('bo', { scope: 'openid' });
  const nt = (await exchange(narrow.code, narrow.verifier)).data.access_token;
  const r403 = await me(nt);
  assert.equal(r403.status, 403);
  assert.match(r403.headers.get('WWW-Authenticate'), /insufficient_scope/);
  assert.equal((await call('GET', '/oauth/userinfo', { headers: { Authorization: `Bearer ${nt}` } })).data.sub, uidOf('bo'));

  const bare = await me(null);
  assert.equal(bare.status, 401);
  assert.equal(bare.headers.get('WWW-Authenticate'), 'Bearer realm="protocol-institute"');

  const issue = async () => { const c = await getCode(); return (await exchange(c.code, c.verifier)).data.access_token; };
  let tok = await issue();
  db.prepare("UPDATE oauth_tokens SET expires_at = '2000-01-01T00:00:00Z'").run();
  assert.equal((await me(tok)).status, 401, 'expired');

  tok = await issue();
  assert.equal((await call('POST', '/oauth/revoke', { form: { token: tok }, headers: basic() })).status, 200);
  assert.equal((await me(tok)).status, 401, 'revoked');
  assert.equal((await call('POST', '/oauth/revoke', { form: { token: 'unknown-token-value-xxxxxxxx' }, headers: basic() })).status, 200);

  tok = await issue();
  const apps = await call('GET', '/api/me/apps', { member: 'ann' });
  assert.deepEqual(apps.data.apps.map(a => a.id), ['bdfx']);
  assert.equal((await call('POST', '/api/me/apps/bdfx/revoke', { member: 'ann', body: {} })).status, 200);
  assert.equal((await me(tok)).status, 401, 'disconnected');
  const { challenge } = await pkce();
  assert.ok((await call('GET', authorizeUrl({}, challenge), { member: 'ann' })).location.startsWith(ORIGIN + '/consent'), 'asks again');

  tok = await issue();
  db.prepare("UPDATE oauth_clients SET disabled_at = '2026-12-24T00:00:00Z'").run();
  assert.equal((await me(tok)).status, 401, 'client disabled');
  assert.match(await (await call('GET', authorizeUrl({}, challenge), { member: 'ann' })).res.text(), /disabled/);
});

test('sub is the permanent id and survives a slug rename', async () => {
  const before = await getCode();
  const t1 = await exchange(before.code, before.verifier);
  db.prepare("UPDATE members SET slug = 'ann-renamed' WHERE slug = 'ann'").run();
  db.prepare("UPDATE auth_pins SET email = email").run();
  const m = await (await me(t1.data.access_token)).json();
  assert.equal(m.id, uidOf('ann-renamed')); assert.equal(m.slug, 'ann-renamed');
  const after = await getCode();
  const claims = await verifyIdToken((await exchange(after.code, after.verifier)).data.id_token);
  assert.equal(claims.sub, m.id); assert.equal(claims.preferred_username, 'ann-renamed');
});

// ── app credentials (client_credentials, migration 077) ─────────────────────

const person = (ref, token) => v1person({ request: new Request(SITE + '/api/v1/people/' + ref, { headers: token ? { Authorization: `Bearer ${token}` } : {} }), env, params: { ref } });
const appToken = (form = {}, headers = basic('app', APP_SECRET)) => call('POST', '/oauth/token', { form: { grant_type: 'client_credentials', ...form }, headers });

test('app credentials: a lookup client gets a token and reads any member by uid, slug or retired slug', async () => {
  const t = await appToken();
  assert.equal(t.status, 200, JSON.stringify(t.data));
  assert.equal(t.data.scope, 'people:read groups:read projects:read', 'all registered app scopes by default'); assert.equal(t.data.id_token, undefined);
  const tok = t.data.access_token;
  const byUid = await person(uidOf('ann'), tok);
  assert.equal(byUid.status, 200);
  const p = await byUid.json();
  assert.equal(p.id, uidOf('ann')); assert.equal(p.uid, p.id); assert.equal(p.slug, 'ann'); assert.equal(p.name, 'Ann Example');
  assert.ok(p.groups.includes('admin') && p.groups.includes('role:partner'));
  assert.equal((await (await person('ann', tok)).json()).id, p.id);
  db.prepare("UPDATE members SET slug = 'ann-two' WHERE slug = 'ann'").run();
  assert.equal((await (await person('ann', tok)).json()).slug, 'ann-two', 'retired slug resolves');
  db.prepare("UPDATE members SET is_public = 0 WHERE slug = 'bo'").run();
  const bo = await (await person('bo', tok)).json();
  assert.equal(bo.url, null, 'private members are included without a profile URL');
  assert.equal((await person('nobody', tok)).status, 404);
});

test('app credentials: scopes and clients', async () => {
  assert.equal((await appToken({}, basic())).data.error, 'unauthorized_client', 'a client without app scopes');
  assert.equal((await appToken({ scope: 'openid' })).data.error, 'invalid_scope');
  assert.equal((await appToken({ scope: 'pi:self:read' })).data.error, 'invalid_scope');
  assert.equal((await appToken({}, basic('app', 'wrong'))).status, 401);
  const { challenge } = await pkce();
  const page = await call('GET', authorizeUrl({ client_id: 'app' }, challenge), { member: 'ann' });
  assert.equal(page.location, null, 'an app-only client cannot sign members in');
});

test('app tokens and member tokens do not substitute for each other', async () => {
  const app = (await appToken()).data.access_token;
  assert.equal((await me(app)).status, 401, 'an app token is not a member');
  const c = await getCode();
  const member = (await exchange(c.code, c.verifier)).data.access_token;
  assert.equal((await person('ann', member)).status, 401, 'a member token cannot look people up');
  assert.equal((await person('ann', null)).status, 401);
});

test('app tokens: expiry, revocation and disabling the client', async () => {
  let tok = (await appToken()).data.access_token;
  db.prepare("UPDATE oauth_app_tokens SET expires_at = '2000-01-01T00:00:00Z'").run();
  assert.equal((await person('ann', tok)).status, 401);
  tok = (await appToken()).data.access_token;
  assert.equal((await call('POST', '/oauth/revoke', { form: { token: tok }, headers: basic('app', APP_SECRET) })).status, 200);
  assert.equal((await person('ann', tok)).status, 401);
  tok = (await appToken()).data.access_token;
  db.prepare("UPDATE oauth_clients SET disabled_at = '2026-12-24T00:00:00Z' WHERE client_id = 'app'").run();
  assert.equal((await person('ann', tok)).status, 401);
  assert.equal((await appToken()).status, 401);
});

test('Host API person: id is the permanent id; slug and uid alongside', async () => {
  const row = db.prepare(`SELECT ${PERSON_COLUMNS} FROM members WHERE slug = 'ann'`).get();
  const p = await hostPerson(env, row, SITE);
  assert.equal(p.id, uidOf('ann')); assert.equal(p.uid, p.id); assert.equal(p.slug, 'ann');
});

// ── bdfx-host/1: metadata, group listing, projects and units ─────────────────

const appGet = (fn, url, token, params = {}) => fn({ request: new Request(SITE + url, { headers: token ? { Authorization: `Bearer ${token}` } : {} }), env, params });

test('bdfx-host metadata names the contract, the host and every endpoint', async () => {
  const d = await (await bdfxHostMeta()).json();
  assert.equal(d.contract, 'bdfx-host/1'); assert.equal(d.name, 'Protocol Institute');
  assert.equal(d.issuer, 'https://auth.protocol-institute.org');
  for (const k of ['people_endpoint', 'group_members_endpoint', 'projects_endpoint', 'units_endpoint']) assert.match(d[k], /^https:\/\/protocol-institute\.org\/api\/v1\//);
  assert.equal(d.signing.rp_id, 'auth.protocol-institute.org');
  assert.ok(d.signing.formats.includes('pi-sign/2'));
});

test('group listing: ids only, contributor default included, unknown names 404, scope enforced', async () => {
  db.prepare("INSERT INTO members (email, slug, name, type) VALUES ('ai@example.test', 'bot', 'Bot', 'ai')").run();
  db.prepare("INSERT INTO member_roles VALUES ('bo', 'bdfx-contributor')").run();
  const tok = (await appToken()).data.access_token;
  const get = async g => { const r = await appGet(v1groupMembers, `/api/v1/groups/${g}/members`, tok, { group: g }); return { status: r.status, data: await r.json() }; };
  assert.deepEqual((await get('admin')).data.members, [uidOf('ann')]);
  assert.deepEqual((await get('role:partner')).data.members, [uidOf('ann')]);
  assert.deepEqual((await get('role:bdfx-contributor')).data.members.sort(), [uidOf('ann'), uidOf('bo')].sort(), 'admin by default, bo by row, AI never');
  assert.deepEqual((await get('role:nobody-has-this')).data.members, []);
  assert.equal((await get('everyone')).status, 404);
  const narrow = (await appToken({ scope: 'people:read' })).data.access_token;
  assert.equal((await appGet(v1groupMembers, '/api/v1/groups/admin/members', narrow, { group: 'admin' })).status, 403);
});

test('projects and units: permanent refs, uid owners, only active approved items, active units only', async () => {
  db.exec(`INSERT INTO programs (slug, title, kind, status, sort_order) VALUES ('drg', 'Distributed Robotics', 'sig', 'active', 1),
             ('old', 'Old Group', 'sig', 'past', 2), ('pibowrimo', 'PiBoWriMo', 'workshop', 'active', 3);
           INSERT INTO program_hosts VALUES ('drg', 'bo'), ('drg', 'ann');
           INSERT INTO projects (id, title, lead_slug, status) VALUES (7, 'Stigsim', 'bo', 'approved'), (8, 'Pending thing', 'ann', 'pending');
           INSERT INTO project_programs VALUES (7, 'drg', 'approved'), (7, 'old', 'approved'), (7, 'pibowrimo', 'approved');`);
  const tok = (await appToken()).data.access_token;
  const { projects } = await (await appGet(v1projects, '/api/v1/host/projects', tok)).json();
  assert.deepEqual(projects, [{ ref: 'pi-project:7', title: 'Stigsim', ownerIds: [uidOf('bo')], unitRefs: ['pi-unit:drg'] }]);
  const { units } = await (await appGet(v1units, '/api/v1/host/units', tok)).json();
  assert.deepEqual(units, [{ ref: 'pi-unit:drg', title: 'Distributed Robotics', ownerIds: [uidOf('ann'), uidOf('bo')].sort() }]);
  db.prepare("UPDATE members SET slug = 'bo-renamed' WHERE slug = 'bo'").run();
  assert.deepEqual((await (await appGet(v1projects, '/api/v1/host/projects', tok)).json()).projects[0].ownerIds, [uidOf('bo-renamed')], 'a rename changes nothing');
  assert.equal((await appGet(v1units, '/api/v1/host/units', null)).status, 401);
  const narrow = (await appToken({ scope: 'groups:read' })).data.access_token;
  assert.equal((await appGet(v1projects, '/api/v1/host/projects', narrow)).status, 403);
});
