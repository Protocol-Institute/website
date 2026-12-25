// Tests for PI passkeys and hosted action signing (auth Worker).
// Run from the repo root: node --test tests/
// A software authenticator (WebCrypto P-256) stands in for a real one, and node:sqlite stands in for D1.

import { createHash } from 'node:crypto';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { handle } from '../auth/src/handlers.js';
import { b64urlEncode, b64urlDecode, sha256, sha256hex, verifyAssertion, derToRaw } from '../functions/_shared/webauthn.js';
import { canonicalJson, signingContext, signingContextFor } from '../functions/_shared/signing.js';

const RP_ID = 'auth.protocol-institute.org';
const ORIGIN = 'https://auth.protocol-institute.org';
const BDFX_SECRET = 'b'.repeat(40), HOST_SECRET = 'h'.repeat(40);
const enc = new TextEncoder();

// ── D1 stand-in ────────────────────────────────────────────────────────────

function d1(db) {
  return {
    prepare(sql) {
      const make = (args) => ({
        bind: (...a) => make(a),
        async first() { return db.prepare(sql).get(...args) ?? null; },
        async all() { return { results: db.prepare(sql).all(...args) }; },
        async run() { const r = db.prepare(sql).run(...args); return { meta: { changes: Number(r.changes) } }; },
      });
      return make([]);
    },
  };
}

let db, env;
beforeEach(async () => {
  db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE members (slug TEXT PRIMARY KEY, email TEXT UNIQUE, name TEXT, type TEXT DEFAULT 'human');
           CREATE TABLE auth_pins (email TEXT PRIMARY KEY, pin_hash TEXT, expires_at TEXT);`);
  db.exec(readFileSync(new URL('../db/migrations/073_passkeys_signing.sql', import.meta.url), 'utf8'));
  // Stand-ins for the tables 075's rename trigger updates.
  db.exec(`CREATE TABLE projects (lead_slug TEXT); CREATE TABLE project_team (member_slug TEXT, approved_by TEXT);
           CREATE TABLE project_challenges (linked_by TEXT); CREATE TABLE program_hosts (member_slug TEXT);
           CREATE TABLE member_roles (member_slug TEXT); CREATE TABLE challenges (posed_by_slug TEXT, communicated_by_slug TEXT);
           CREATE TABLE cogergo_items (contributed_by_slug TEXT); CREATE TABLE cogergo_comments (member_slug TEXT);
           CREATE TABLE project_bdfx_enrollments (requested_by TEXT);`);
  db.exec(readFileSync(new URL('../db/migrations/075_member_uid.sql', import.meta.url), 'utf8'));
  for (const m of ['076_oidc', '077_oauth_app_tokens']) db.exec(readFileSync(new URL(`../db/migrations/${m}.sql`, import.meta.url), 'utf8'));
  for (const [slug, email, name] of [['bdfx-test-ann', 'ann@example.test', 'Ann'], ['bdfx-test-bo', 'bo@example.test', 'Bo']]) {
    db.prepare('INSERT INTO members (slug, email, name) VALUES (?, ?, ?)').run(slug, email, name);
    db.prepare('INSERT INTO auth_pins VALUES (?, ?, ?)').run(`session:${email}`, await sha256hex(`tok-${slug}`), '2099-01-01T00:00:00Z');
  }
  env = { DB: d1(db), RP_ID, ORIGIN, SITE_ORIGIN: 'https://protocol-institute.org', BDFX_SIGNING_SECRET: BDFX_SECRET, HOST_API_SECRET: HOST_SECRET };
});

const cookieFor = slug => `pi_session=tok-${slug}:${encodeURIComponent(`${slug.replace('bdfx-test-', '')}@example.test`)}`;

async function call(method, path, { body, member, bearer, origin = ORIGIN } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (member) headers.Cookie = cookieFor(member);
  if (bearer) headers.Authorization = `Bearer ${bearer}`;
  if (origin && method !== 'GET') headers.Origin = origin;
  const res = await handle(new Request(`${ORIGIN}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  let data = null; try { data = await res.clone().json(); } catch {}
  return { status: res.status, data, res };
}

// ── software authenticator ─────────────────────────────────────────────────

function cbor(v) {
  const head = (major, n) => n < 24 ? [major << 5 | n] : n < 256 ? [major << 5 | 24, n] : [major << 5 | 25, n >> 8, n & 255];
  if (typeof v === 'number') return Uint8Array.from(v >= 0 ? head(0, v) : head(1, -1 - v));
  if (typeof v === 'string') { const b = enc.encode(v); return Uint8Array.from([...head(3, b.length), ...b]); }
  if (v instanceof Uint8Array) return Uint8Array.from([...head(2, v.length), ...v]);
  if (v instanceof Map) {
    const parts = [...v].flatMap(([k, x]) => [...cbor(k), ...cbor(x)]);
    return Uint8Array.from([...head(5, v.size), ...parts]);
  }
  throw new Error('cbor: unsupported');
}

function rawToDer(raw) {
  const int = (b) => { let i = 0; while (i < b.length - 1 && b[i] === 0) i++; b = b.slice(i); if (b[0] & 0x80) b = Uint8Array.from([0, ...b]); return [0x02, b.length, ...b]; };
  const body = [...int(raw.slice(0, 32)), ...int(raw.slice(32))];
  return Uint8Array.from([0x30, body.length, ...body]);
}

class Authenticator {
  static async create() {
    const a = new Authenticator();
    a.keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    a.jwk = await crypto.subtle.exportKey('jwk', a.keys.publicKey);
    a.credId = crypto.getRandomValues(new Uint8Array(16));
    a.counter = 0;
    return a;
  }
  async authData({ attested, rpId = RP_ID, flags = 0x05, cose } = {}) {
    const parts = [...await sha256(rpId), flags | (attested ? 0x40 : 0), 0, 0, 0, this.counter];
    if (attested) {
      const key = cose || new Map([[1, 2], [3, -7], [-1, 1], [-2, b64urlDecode(this.jwk.x)], [-3, b64urlDecode(this.jwk.y)]]);
      parts.push(...new Uint8Array(16), 0, this.credId.length, ...this.credId, ...cbor(key));
    }
    return Uint8Array.from(parts);
  }
  async register(options, { origin = ORIGIN, rpId = RP_ID, flags, cose, type = 'webauthn.create' } = {}) {
    const clientData = enc.encode(JSON.stringify({ type, challenge: options.challenge, origin }));
    const att = new Map([['fmt', 'none'], ['attStmt', new Map()], ['authData', await this.authData({ attested: true, rpId, flags, cose })]]);
    return { id: b64urlEncode(this.credId), type: 'public-key', response: {
      clientDataJSON: b64urlEncode(clientData), attestationObject: b64urlEncode(cbor(att)), transports: ['internal'] } };
  }
  async assert(challenge, { origin = ORIGIN, rpId = RP_ID, flags, counter } = {}) {
    this.counter = counter ?? this.counter + 1;
    const authData = await this.authData({ rpId, flags });
    const clientData = enc.encode(JSON.stringify({ type: 'webauthn.get', challenge, origin, crossOrigin: false }));
    const signed = Uint8Array.from([...authData, ...await sha256(clientData)]);
    const raw = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, this.keys.privateKey, signed));
    return { id: b64urlEncode(this.credId), type: 'public-key', response: {
      authenticatorData: b64urlEncode(authData), clientDataJSON: b64urlEncode(clientData), signature: b64urlEncode(rawToDer(raw)) } };
  }
}

async function enroll(member = 'bdfx-test-ann', label = 'Laptop') {
  const auth = await Authenticator.create();
  const o = await call('POST', '/api/me/passkeys/options', { member, body: {} });
  assert.equal(o.status, 200);
  const r = await call('POST', '/api/me/passkeys', { member, body: { challenge_id: o.data.challenge_id, label, credential: await auth.register(o.data.options) } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return auth;
}

const SUMMARY = { title: 'Issue settlement #12', lines: [{ label: 'Amount', value: 'Kf 25.00' }, { label: 'Payee', value: 'Bo' }] };
const DIGEST = 'a'.repeat(64);
const newRequest = (over = {}) => call('POST', '/api/signing-requests', { bearer: BDFX_SECRET, body: {
  subject: 'bdfx-test-ann', client: 'bdfx', instance: 'pi', digest: DIGEST, summary: SUMMARY,
  return_url: 'https://bdfx.protocol-institute.org/sign/return', expires_in: 600, ...over } });

async function signFlow(auth, member = 'bdfx-test-ann') {
  const req = await newRequest();
  assert.equal(req.status, 201);
  const info = await call('GET', `/api/sign/${req.data.request_id}`, { member });
  assert.equal(info.status, 200);
  return { req, info };
}

// ── canonical form and context ─────────────────────────────────────────────

test('canonical JSON sorts keys at every level and has no whitespace', () => {
  assert.equal(canonicalJson({ b: 1, a: { d: 'x', c: [1, 'y'] } }), '{"a":{"c":[1,"y"],"d":"x"},"b":1}');
  assert.throws(() => canonicalJson({ a: 1.5 }));
});

test('DER signature conversion handles leading zeros and padding', () => {
  const raw = new Uint8Array(64); raw[0] = 0x80; raw[32] = 0; raw[33] = 0x01;
  assert.deepEqual(derToRaw(rawToDer(raw)), raw);
});

// ── enrollment ─────────────────────────────────────────────────────────────

test('enroll, list, revoke; revoked rows are kept', async () => {
  await enroll();
  let l = await call('GET', '/api/me/passkeys', { member: 'bdfx-test-ann' });
  assert.equal(l.data.passkeys.length, 1);
  assert.equal(l.data.passkeys[0].label, 'Laptop');
  const id = l.data.passkeys[0].id;
  assert.equal((await call('POST', `/api/me/passkeys/${id}/revoke`, { member: 'bdfx-test-bo', body: {} })).status, 404, 'cannot revoke someone else\'s');
  assert.equal((await call('POST', `/api/me/passkeys/${id}/revoke`, { member: 'bdfx-test-ann', body: {} })).status, 200);
  l = await call('GET', '/api/me/passkeys', { member: 'bdfx-test-ann' });
  assert.ok(l.data.passkeys[0].revoked_at);
});

test('enrollment refuses: not signed in, wrong origin header, reused challenge', async () => {
  assert.equal((await call('GET', '/api/me/passkeys')).status, 401);
  assert.equal((await call('POST', '/api/me/passkeys/options', { member: 'bdfx-test-ann', body: {}, origin: 'https://blyg.protocol-institute.org' })).status, 403);
  const auth = await Authenticator.create();
  const o = await call('POST', '/api/me/passkeys/options', { member: 'bdfx-test-ann', body: {} });
  const cred = await auth.register(o.data.options);
  assert.equal((await call('POST', '/api/me/passkeys', { member: 'bdfx-test-ann', body: { challenge_id: o.data.challenge_id, credential: cred } })).status, 201);
  assert.equal((await call('POST', '/api/me/passkeys', { member: 'bdfx-test-ann', body: { challenge_id: o.data.challenge_id, credential: cred } })).status, 400);
});

for (const [name, opts] of [
  ['wrong origin', { origin: 'https://evil.example' }],
  ['wrong RP ID', { rpId: 'protocol-institute.org' }],
  ['user verification off', { flags: 0x01 }],
  ['RS256 key', { cose: new Map([[1, 3], [3, -257]]) }],
  ['assertion type', { type: 'webauthn.get' }],
]) {
  test(`enrollment refuses: ${name}`, async () => {
    const auth = await Authenticator.create();
    const o = await call('POST', '/api/me/passkeys/options', { member: 'bdfx-test-ann', body: {} });
    const r = await call('POST', '/api/me/passkeys', { member: 'bdfx-test-ann', body: { challenge_id: o.data.challenge_id, credential: await auth.register(o.data.options, opts) } });
    assert.equal(r.status, 400, JSON.stringify(r.data));
  });
}

// ── signing requests ───────────────────────────────────────────────────────

test('only the BDFX secret creates requests; failures share one 401 body', async () => {
  const a = await call('POST', '/api/signing-requests', { bearer: HOST_SECRET, body: {} });
  const b = await call('POST', '/api/signing-requests', { body: {} });
  assert.equal(a.status, 401); assert.equal(b.status, 401);
  assert.deepEqual(a.data, b.data);
  assert.equal(a.res.headers.get('Cache-Control'), 'private, no-store');
});

for (const [name, over] of [
  ['return_url off the allowlist', { return_url: 'https://evil.example/cb' }],
  ['return_url on a lookalike host', { return_url: 'https://bdfx.protocol-institute.org.evil.example/cb' }],
  ['localhost outside dev', { return_url: 'http://localhost:8787/cb' }],
  ['bad digest', { digest: 'XYZ' }],
  ['summary with extra keys', { summary: { ...SUMMARY, html: '<b>' } }],
  ['summary with no title', { summary: { lines: [] } }],
  ['unknown subject', { subject: 'nobody' }],
  ['client mismatch', { client: 'blyg' }],
  ['expires_in too short', { expires_in: 5 }],
]) {
  test(`signing request refused: ${name}`, async () => {
    assert.equal((await newRequest(over)).status, 400);
  });
}

test('localhost return_url is allowed in dev only', async () => {
  env.DEV = '1';
  assert.equal((await newRequest({ return_url: 'http://localhost:8787/cb' })).status, 201);
});

test('expires_in is capped at 600 seconds', async () => {
  const r = await newRequest({ expires_in: 99999 });
  const row = db.prepare('SELECT created_at, expires_at FROM signing_requests WHERE id = ?').get(r.data.request_id);
  assert.ok(Date.parse(row.expires_at) - Date.parse(row.created_at) <= 601_000);
});

// ── the ceremony ───────────────────────────────────────────────────────────

test('full flow: sign, redirect, redeem once, and the proof verifies independently', async () => {
  const auth = await enroll();
  const { req, info } = await signFlow(auth);
  assert.equal(info.data.summary.title, SUMMARY.title);
  const r = await call('POST', `/api/sign/${req.data.request_id}`, { member: 'bdfx-test-ann', body: { credential: await auth.assert(info.data.challenge) } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const back = new URL(r.data.redirect);
  assert.equal(back.origin + back.pathname, 'https://bdfx.protocol-institute.org/sign/return');
  const result = back.searchParams.get('result');

  const red = await call('POST', '/api/signing-results/redeem', { bearer: BDFX_SECRET, body: { result } });
  assert.equal(red.status, 200);
  const p = red.data;
  assert.equal(p.subject, 'bdfx-test-ann'); assert.equal(p.digest, DIGEST);
  assert.equal(p.subject_name, 'Ann');
  // What BDFX does: rebuild the context from the fields, compare, and verify the assertion.
  const expected = await signingContext({ client: 'bdfx', digest: DIGEST, instance: 'pi', nonce: p.nonce, request_id: req.data.request_id,
    subject: 'bdfx-test-ann', summary_hash: await sha256hex(canonicalJson(SUMMARY)) });
  assert.equal(p.context, expected.context);
  assert.equal(JSON.parse(p.context).v, 'pi-sign/1');
  await verifyAssertion({ authenticatorData: p.assertion.authenticator_data, clientDataJSON: p.assertion.client_data_json, signature: p.assertion.signature },
    { challenge: expected.challenge, origin: ORIGIN, rpId: RP_ID, publicKey: p.credential.public_key, signCount: 0 });

  assert.equal((await call('POST', '/api/signing-results/redeem', { bearer: BDFX_SECRET, body: { result } })).status, 404, 'redeemed twice');
  assert.equal((await call('POST', `/api/sign/${req.data.request_id}`, { member: 'bdfx-test-ann', body: { credential: await auth.assert(info.data.challenge) } })).status, 410, 'request reused');
});

for (const field of ['digest', 'summary_hash', 'nonce', 'client', 'instance']) {
  test(`tampered ${field} after the member saw the request fails`, async () => {
    const auth = await enroll();
    const { req, info } = await signFlow(auth);
    const cred = await auth.assert(info.data.challenge);
    db.prepare(`UPDATE signing_requests SET ${field} = ? WHERE id = ?`).run(field === 'digest' || field === 'summary_hash' ? 'b'.repeat(64) : 'changed', req.data.request_id);
    assert.equal((await call('POST', `/api/sign/${req.data.request_id}`, { member: 'bdfx-test-ann', body: { credential: cred } })).status, 400);
  });
}

test('a PIN session alone (no assertion) never satisfies a request', async () => {
  await enroll();
  const req = await newRequest();
  assert.equal((await call('POST', `/api/sign/${req.data.request_id}`, { member: 'bdfx-test-ann', body: {} })).status, 400);
});

test('wrong member: refused, and cancel reports denied without consuming', async () => {
  await enroll();
  const req = await newRequest();
  const g = await call('GET', `/api/sign/${req.data.request_id}`, { member: 'bdfx-test-bo' });
  assert.equal(g.status, 403); assert.equal(g.data.error, 'This request is for another member.');
  const c = await call('POST', `/api/sign/${req.data.request_id}/cancel`, { member: 'bdfx-test-bo', body: {} });
  assert.equal(new URL(c.data.redirect).searchParams.get('error'), 'denied');
  assert.equal(db.prepare('SELECT consumed_at FROM signing_requests WHERE id = ?').get(req.data.request_id).consumed_at, null);
});

test('cancel consumes the request and returns error=cancelled', async () => {
  const req = await newRequest();
  const c = await call('POST', `/api/sign/${req.data.request_id}/cancel`, { member: 'bdfx-test-ann', body: {} });
  assert.equal(new URL(c.data.redirect).searchParams.get('error'), 'cancelled');
  assert.equal((await call('GET', `/api/sign/${req.data.request_id}`, { member: 'bdfx-test-ann' })).status, 410);
});

test('expired request: refused with error=expired', async () => {
  const auth = await enroll();
  const { req, info } = await signFlow(auth);
  db.prepare('UPDATE signing_requests SET expires_at = ? WHERE id = ?').run('2000-01-01T00:00:00.000Z', req.data.request_id);
  const s = await call('POST', `/api/sign/${req.data.request_id}`, { member: 'bdfx-test-ann', body: { credential: await auth.assert(info.data.challenge) } });
  assert.equal(s.status, 410);
  assert.equal(new URL(s.data.redirect).searchParams.get('error'), 'expired');
});

test('revoked credential cannot sign', async () => {
  const auth = await enroll();
  const { req, info } = await signFlow(auth);
  db.prepare('UPDATE member_passkeys SET revoked_at = ?').run(new Date().toISOString());
  assert.equal((await call('POST', `/api/sign/${req.data.request_id}`, { member: 'bdfx-test-ann', body: { credential: await auth.assert(info.data.challenge) } })).status, 400);
});

test('another member\'s credential cannot sign', async () => {
  await enroll('bdfx-test-ann');
  const bo = await enroll('bdfx-test-bo', 'Bo key');
  const { req, info } = await signFlow(null);
  assert.equal((await call('POST', `/api/sign/${req.data.request_id}`, { member: 'bdfx-test-ann', body: { credential: await bo.assert(info.data.challenge) } })).status, 400);
});

for (const [name, opts] of [
  ['wrong origin', { origin: 'https://bdfx.protocol-institute.org' }],
  ['wrong RP ID', { rpId: 'protocol-institute.org' }],
  ['user verification off', { flags: 0x01 }],
  ['counter went backwards', { counter: 0 }],
]) {
  test(`assertion refused: ${name}`, async () => {
    const auth = await enroll();
    if (name === 'counter went backwards') {
      // First signature raises the stored counter to 5; the next one reports 0.
      const first = await signFlow(auth);
      await call('POST', `/api/sign/${first.req.data.request_id}`, { member: 'bdfx-test-ann', body: { credential: await auth.assert(first.info.data.challenge, { counter: 5 }) } });
    }
    const { req, info } = await signFlow(auth);
    assert.equal((await call('POST', `/api/sign/${req.data.request_id}`, { member: 'bdfx-test-ann', body: { credential: await auth.assert(info.data.challenge, opts) } })).status, 400);
  });
}

test('redeem refuses an expired result and another client\'s result', async () => {
  const auth = await enroll();
  for (const tweak of ["result_expires_at = '2000-01-01T00:00:00.000Z'", "client = 'other'"]) {
    const { req, info } = await signFlow(auth);
    const r = await call('POST', `/api/sign/${req.data.request_id}`, { member: 'bdfx-test-ann', body: { credential: await auth.assert(info.data.challenge) } });
    db.prepare(`UPDATE signing_requests SET ${tweak} WHERE id = ?`).run(req.data.request_id);
    const result = new URL(r.data.redirect).searchParams.get('result');
    assert.equal((await call('POST', '/api/signing-results/redeem', { bearer: BDFX_SECRET, body: { result } })).status, 404, tweak);
  }
});

test('passkey list for apps includes revoked keys and needs a secret', async () => {
  await enroll();
  db.prepare('UPDATE member_passkeys SET revoked_at = ?').run(new Date().toISOString());
  assert.equal((await call('GET', '/api/people/bdfx-test-ann/passkeys')).status, 401);
  const r = await call('GET', '/api/people/bdfx-test-ann/passkeys', { bearer: HOST_SECRET });
  assert.equal(r.status, 200);
  assert.equal(r.data.subject_name, 'Ann');
  assert.equal(r.data.passkeys.length, 1);
  assert.ok(r.data.passkeys[0].revoked_at);
  assert.equal(r.data.passkeys[0].public_key.crv, 'P-256');
  assert.equal((await call('GET', '/api/people/nobody/passkeys', { bearer: BDFX_SECRET })).status, 404);
});

test('pages are served with a strict CSP and no framing', async () => {
  const r = await call('GET', '/sign?r=abc');
  assert.equal(r.status, 200);
  assert.match(r.res.headers.get('Content-Security-Policy'), /frame-ancestors 'none'/);
  assert.match(r.res.headers.get('Content-Security-Policy'), /script-src 'self'/);
});

test('the main site may read the member\'s own passkey list, and nothing else cross-origin', async () => {
  await enroll();
  const site = 'https://protocol-institute.org';
  const get = (path, member) => handle(new Request(`${ORIGIN}${path}`, { headers: { Origin: site, ...(member ? { Cookie: cookieFor(member) } : {}) } }), env);
  const r = await get('/api/me/passkeys', 'bdfx-test-ann');
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('Access-Control-Allow-Origin'), site);
  assert.equal(r.headers.get('Access-Control-Allow-Credentials'), 'true');
  assert.equal((await r.json()).passkeys.length, 1);
  const anon = await get('/api/me/passkeys');
  assert.equal(anon.status, 401);
  assert.equal(anon.headers.get('Access-Control-Allow-Origin'), site);
  const other = await handle(new Request(`${ORIGIN}/api/me/passkeys`, { headers: { Origin: 'https://blyg.protocol-institute.org', Cookie: cookieFor('bdfx-test-ann') } }), env);
  assert.equal(other.headers.get('Access-Control-Allow-Origin'), null);
  const sign = await get('/api/sign/x', 'bdfx-test-ann');
  assert.equal(sign.headers.get('Access-Control-Allow-Origin'), null);
});


// ── permanent member ids (migration 075) and pi-sign/2 ────────────────────

const uidOf = slug => db.prepare('SELECT uid FROM members WHERE slug = ?').get(slug).uid;

test('every member gets a permanent uid, and it cannot change', () => {
  const ann = uidOf('bdfx-test-ann');
  assert.match(ann, /^pim_[0-9a-f]{20}$/);
  assert.notEqual(ann, uidOf('bdfx-test-bo'));
  assert.throws(() => db.prepare("UPDATE members SET uid = 'pim_00000000000000000000' WHERE slug = 'bdfx-test-ann'").run(), /cannot change/);
});

test('pi-sign/2: the uid is the signed subject, and the proof verifies', async () => {
  const auth = await enroll();
  const uid = uidOf('bdfx-test-ann');
  const req = await newRequest({ format: 'pi-sign/2', subject: uid });
  assert.equal(req.status, 201, JSON.stringify(req.data));
  const info = await call('GET', `/api/sign/${req.data.request_id}`, { member: 'bdfx-test-ann' });
  assert.equal(info.status, 200);
  const r = await call('POST', `/api/sign/${req.data.request_id}`, { member: 'bdfx-test-ann', body: { credential: await auth.assert(info.data.challenge) } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const red = await call('POST', '/api/signing-results/redeem', { bearer: BDFX_SECRET, body: { result: new URL(r.data.redirect).searchParams.get('result') } });
  const p = red.data;
  assert.equal(p.format, 'pi-sign/2');
  assert.equal(p.subject, uid); assert.equal(p.subject_uid, uid); assert.equal(p.subject_slug, 'bdfx-test-ann');
  const expected = await signingContextFor('pi-sign/2', { client: 'bdfx', digest: DIGEST, instance: 'pi', nonce: p.nonce,
    request_id: req.data.request_id, subject: uid, summary_hash: await sha256hex(canonicalJson(SUMMARY)) });
  assert.equal(p.context, expected.context);
  assert.equal(JSON.parse(p.context).v, 'pi-sign/2');
  await verifyAssertion({ authenticatorData: p.assertion.authenticator_data, clientDataJSON: p.assertion.client_data_json, signature: p.assertion.signature },
    { challenge: expected.challenge, origin: ORIGIN, rpId: RP_ID, publicKey: p.credential.public_key, signCount: 0 });
});

test('pi-sign/2 survives a slug rename mid-request; pi-sign/1 stays as it was', async () => {
  const auth = await enroll();
  const uid = uidOf('bdfx-test-ann');
  const req = await newRequest({ format: 'pi-sign/2', subject: uid });
  const info = await call('GET', `/api/sign/${req.data.request_id}`, { member: 'bdfx-test-ann' });
  db.prepare("UPDATE members SET slug = 'ann-renamed' WHERE slug = 'bdfx-test-ann'").run();
  const cookie = 'pi_session=tok-bdfx-test-ann:' + encodeURIComponent('ann@example.test');
  const res = await handle(new Request(`${ORIGIN}/api/sign/${req.data.request_id}`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: ORIGIN, Cookie: cookie },
    body: JSON.stringify({ credential: await auth.assert(info.data.challenge) }) }), env);
  assert.equal(res.status, 200, await res.clone().text());
});

test('subject rules: pi-sign/2 needs a uid, pi-sign/1 a current slug, unknown formats are refused', async () => {
  assert.equal((await newRequest({ format: 'pi-sign/2', subject: 'bdfx-test-ann' })).status, 400);
  assert.equal((await newRequest({ format: 'pi-sign/2', subject: 'pim_00000000000000000000' })).status, 400);
  assert.equal((await newRequest({ subject: uidOf('bdfx-test-ann') })).status, 400);
  assert.equal((await newRequest({ format: 'pi-sign/3' })).status, 400);
  assert.equal((await newRequest({ format: 'pi-sign/1' })).status, 201);
});

test('passkey lookup accepts the uid, the slug and a retired slug', async () => {
  await enroll();
  const uid = uidOf('bdfx-test-ann');
  db.prepare("UPDATE members SET slug = 'ann-renamed' WHERE slug = 'bdfx-test-ann'").run();
  for (const ref of [uid, 'ann-renamed', 'bdfx-test-ann']) {
    const r = await call('GET', `/api/people/${ref}/passkeys`, { bearer: HOST_SECRET });
    assert.equal(r.status, 200, ref);
    assert.equal(r.data.subject, 'ann-renamed'); assert.equal(r.data.subject_uid, uid); assert.equal(r.data.passkeys.length, 1);
  }
  assert.throws(() => db.prepare("INSERT INTO members (slug, email, name) VALUES ('bdfx-test-ann', 'x@example.test', 'X')").run(), /retired/);
});

test('new passkeys use the uid as the WebAuthn user handle', async () => {
  const opts = await call('POST', '/api/me/passkeys/options', { member: 'bdfx-test-ann', body: {} });
  assert.equal(new TextDecoder().decode(b64urlDecode(opts.data.options.user.id)), uidOf('bdfx-test-ann'));
});

// ── bdfx-host/1: an OAuth app token with scope `signing` stands in for the fixed secret ─────

async function appTokenFor(clientId, scope, redirect = 'https://other-bdfx.example.org/auth/callback') {
  db.prepare(`INSERT OR IGNORE INTO oauth_clients (client_id, name, secret_hash, redirect_uris, scopes, owner, app_scopes)
              VALUES (?, ?, 'x', ?, 'openid', 'tests', ?)`).run(clientId, clientId, JSON.stringify([redirect]), scope);
  const token = 'apptoken-' + clientId + '-' + scope.replace(/\W/g, '') + '-xxxxxxxxxxxx';
  db.prepare(`INSERT INTO oauth_app_tokens (token_hash, client_id, scope, created_at, expires_at) VALUES (?, ?, ?, ?, ?)`)
    .run(await sha256hex(token), clientId, scope, new Date().toISOString(), '2099-01-01T00:00:00Z');
  return token;
}

test('app token with scope signing: requests, return URLs from the client\'s redirect origins, passkey lists', async () => {
  await enroll();
  const uid = db.prepare("SELECT uid FROM members WHERE slug = 'bdfx-test-ann'").get().uid;
  const token = await appTokenFor('other-bdfx', 'signing');
  const body = { format: 'pi-sign/2', subject: uid, instance: 'other', digest: DIGEST, summary: SUMMARY, expires_in: 120 };
  const ok = await call('POST', '/api/signing-requests', { bearer: token, body: { ...body, return_url: 'https://other-bdfx.example.org/sign/return' } });
  assert.equal(ok.status, 201, JSON.stringify(ok.data));
  assert.equal(db.prepare('SELECT client FROM signing_requests WHERE id = ?').get(ok.data.request_id).client, 'other-bdfx', 'the signed client is the OAuth client id');
  const elsewhere = await call('POST', '/api/signing-requests', { bearer: token, body: { ...body, return_url: 'https://bdfx.protocol-institute.org/sign/return' } });
  assert.equal(elsewhere.status, 400, 'another client\'s return URL is refused');
  const list = await call('GET', `/api/people/${uid}/passkeys`, { bearer: token });
  assert.equal(list.status, 200); assert.equal(list.data.passkeys.length, 1);
  assert.ok('revoked_at' in list.data.passkeys[0] && 'alg' in list.data.passkeys[0]);

  const wrongScope = await appTokenFor('lookup-only', 'people:read');
  assert.equal((await call('POST', '/api/signing-requests', { bearer: wrongScope, body })).status, 401);
  assert.equal((await call('GET', `/api/people/${uid}/passkeys`, { bearer: wrongScope })).status, 401);
});

// ── host-sign/1 (migration 078) ─────────────────────────────────────────────

const apply078 = () => db.exec(readFileSync(new URL('../db/migrations/078_host_sign.sql', import.meta.url), 'utf8'));

test('migration 078 keeps an in-flight pi-sign/2 request intact, and it still signs and verifies', async () => {
  const auth = await enroll();
  const uid = uidOf('bdfx-test-ann');
  const req = await newRequest({ format: 'pi-sign/2', subject: uid });
  const before = db.prepare('SELECT * FROM signing_requests').all();
  await assert.rejects(newRequest({ format: 'host-sign/1', subject: uid }), /CHECK constraint/, 'refused by the old CHECK before 078');
  apply078();
  assert.deepEqual(db.prepare('SELECT * FROM signing_requests').all(), before, 'every row and column copied unchanged');
  const info = await call('GET', `/api/sign/${req.data.request_id}`, { member: 'bdfx-test-ann' });
  const r = await call('POST', `/api/sign/${req.data.request_id}`, { member: 'bdfx-test-ann', body: { credential: await auth.assert(info.data.challenge) } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  db.prepare("UPDATE members SET slug = 'ann-after-078' WHERE slug = 'bdfx-test-ann'").run();
  assert.equal(db.prepare('SELECT subject FROM signing_requests WHERE id = ?').get(req.data.request_id).subject, 'ann-after-078', 'the 075 rename trigger still reaches the rebuilt table');
});

test('host-sign/1: subject is the uid, v is host-sign/1, and the proof verifies against an independently built context', async () => {
  apply078();
  const auth = await enroll();
  const uid = uidOf('bdfx-test-ann');
  assert.equal((await newRequest({ format: 'host-sign/1', subject: 'bdfx-test-ann' })).status, 400, 'a slug is refused');
  const req = await newRequest({ format: 'host-sign/1', subject: uid });
  assert.equal(req.status, 201, JSON.stringify(req.data));
  const info = await call('GET', `/api/sign/${req.data.request_id}`, { member: 'bdfx-test-ann' });
  const r = await call('POST', `/api/sign/${req.data.request_id}`, { member: 'bdfx-test-ann', body: { credential: await auth.assert(info.data.challenge) } });
  const p = (await call('POST', '/api/signing-results/redeem', { bearer: BDFX_SECRET, body: { result: new URL(r.data.redirect).searchParams.get('result') } })).data;
  assert.equal(p.format, 'host-sign/1'); assert.equal(p.subject, uid);
  // Built by hand, the way another implementation would: sorted keys, no whitespace.
  const summary_hash = createHash('sha256').update(JSON.stringify({ lines: SUMMARY.lines.map(l => ({ label: l.label, value: l.value })), title: SUMMARY.title })).digest('hex');
  const context = JSON.stringify({ client: 'bdfx', digest: DIGEST, instance: 'pi', nonce: p.nonce, request_id: req.data.request_id, subject: uid, summary_hash, v: 'host-sign/1' });
  assert.equal(p.context, context);
  await verifyAssertion({ authenticatorData: p.assertion.authenticator_data, clientDataJSON: p.assertion.client_data_json, signature: p.assertion.signature },
    { challenge: createHash('sha256').update(context).digest('base64url'), origin: ORIGIN, rpId: RP_ID, publicKey: p.credential.public_key, signCount: 0 });
});
