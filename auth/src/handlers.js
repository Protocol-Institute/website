// auth.protocol-institute.org: PI passkeys and the hosted action-signing ceremony.
// The WebAuthn relying party is this hostname (RP_ID); credentials are scoped to it for good.
// Spec: docs/passkey-signing-brief.md. Reference: docs/authentication.md, "Passkeys and action signing".
//
// Member-facing (pi_session cookie, shared with protocol-institute.org):
//   GET  /                              passkey management page
//   GET  /sign?r=<request_id>           review-and-sign page
//   GET  /api/me/passkeys               list own passkeys
//   POST /api/me/passkeys/options       registration options + one-time challenge
//   POST /api/me/passkeys               finish registration
//   POST /api/me/passkeys/<id>/revoke   revoke one
//   GET  /api/sign/<request_id>         what the sign page shows, and the challenge
//   POST /api/sign/<request_id>         submit the assertion -> { redirect }
//   POST /api/sign/<request_id>/cancel  -> { redirect }
// Server-to-server (Authorization: Bearer):
//   POST /api/signing-requests          app token with scope `signing` (bdfx-host/1), or BDFX_SIGNING_SECRET
//   POST /api/signing-results/redeem    the same
//   GET  /api/people/<ref>/passkeys     the same, or HOST_API_SECRET
// OpenID Connect provider (sign-in for apps): routes listed in ./oidc.js.

import { getSession } from '../../functions/_shared/session.js';
import {
  verifyRegistration, verifyAssertion, randomB64url, sha256hex, b64urlEncode, WebAuthnError,
} from '../../functions/_shared/webauthn.js';
import { canonicalJson, summaryError, summaryHash, signingContextFor, SIGN_FORMAT, SIGN_FORMATS, UID_FORMATS } from '../../functions/_shared/signing.js';
import { findMember, UID_PATTERN } from '../../functions/_shared/member-ids.js';

// The signed subject: the slug in pi-sign/1, the permanent uid in pi-sign/2 and host-sign/1.
const signedSubject = row => (UID_FORMATS.includes(row.format) ? row.subject_uid : row.subject);
const contextFor = row => signingContextFor(row.format || SIGN_FORMAT, { ...row, request_id: row.id, subject: signedSubject(row) });
import { managePage, signPage, consentPage, errorPage, MANAGE_JS, SIGN_JS, CONSENT_JS, AUTH_CSS } from './pages.js';
import * as oidc from './oidc.js';
import { checkAppToken } from '../../functions/_shared/oauth.js';

const REQUEST_TTL_MAX = 600, REQUEST_TTL_MIN = 60, RESULT_TTL = 120, REG_TTL = 300;
const MAX_ACTIVE_PASSKEYS = 10, MAX_PENDING_REQUESTS = 20;

// Who may create signing requests, by secret. The client name is fixed by the secret, never by the body.
const SIGNING_CLIENTS = [{ client: 'bdfx', secretVar: 'BDFX_SIGNING_SECRET' }];
const RETURN_URL_PREFIXES = {
  bdfx: ['https://bdfx.protocol-institute.org/', 'https://bdfx-login-staging.protocol-institute.org/'],
};
const DEV_RETURN_URL_PREFIXES = ['http://localhost:8787/'];

const now = () => new Date();
const iso = d => d.toISOString();
const plus = (s) => iso(new Date(Date.now() + s * 1000));

// ── responses ──────────────────────────────────────────────────────────────

const NO_STORE = { 'Cache-Control': 'private, no-store', Vary: 'Cookie' };
function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...NO_STORE } });
}
const unauthorized = () => json({ error: 'Unauthorized' }, 401);
const notFound = () => json({ error: 'Not found' }, 404);
const bad = (error) => json({ error }, 400);

function csp(env) {
  const site = env.SITE_ORIGIN;
  return [
    "default-src 'none'", "script-src 'self'", `style-src 'self' ${site} https://fonts.googleapis.com`,
    'font-src https://fonts.gstatic.com', `img-src 'self' ${site}`, "connect-src 'self'",
    "frame-ancestors 'none'", "base-uri 'none'", "form-action 'none'",
  ].join('; ');
}
function html(body, env) {
  return new Response(body, { headers: {
    'Content-Type': 'text/html; charset=utf-8', ...NO_STORE, 'Content-Security-Policy': csp(env),
    'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff',
  } });
}
function asset(body, type) {
  return new Response(body, { headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff' } });
}

// ── auth helpers ───────────────────────────────────────────────────────────

async function secretMatches(request, secret) {
  if (typeof secret !== 'string' || secret.length < 32) return false;
  const m = (request.headers.get('Authorization') || '').match(/^Bearer (.+)$/);
  if (!m) return false;
  const [a, b] = await Promise.all([sha256hex(m[1]), sha256hex(secret)]);
  let d = a.length ^ b.length;
  for (let i = 0; i < a.length && i < b.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/**
 * The signing client this request authenticates as, or null: a fixed secret (SIGNING_CLIENTS, the
 * original path) or an OAuth app token with scope `signing` (bdfx-host/1), whose client id becomes
 * the signed `client`. Return URLs: the client's fixed prefixes plus the origins of its
 * registered redirect URIs.
 */
async function signingClient(request, env) {
  for (const c of SIGNING_CLIENTS) {
    if (await secretMatches(request, env[c.secretVar])) return { client: c.client, prefixes: RETURN_URL_PREFIXES[c.client] || [] };
  }
  const t = await checkAppToken(request, env, 'signing');
  if (t.error) return null;
  const row = await env.DB.prepare('SELECT redirect_uris FROM oauth_clients WHERE client_id = ?').bind(t.client_id).first();
  const origins = JSON.parse(row?.redirect_uris || '[]').map(u => new URL(u).origin + '/');
  return { client: t.client_id, prefixes: [...new Set([...(RETURN_URL_PREFIXES[t.client_id] || []), ...origins])] };
}

async function sessionMember(request, env) {
  const email = await getSession(request, env);
  if (!email) return null;
  return env.DB.prepare('SELECT slug, uid, name FROM members WHERE email = ?').bind(email).first();
}

/** Member-facing POSTs must come from this origin: sibling subdomains share the cookie (same-site). */
function sameOrigin(request, env) {
  return request.headers.get('Origin') === env.ORIGIN;
}

async function readJson(request) {
  try { return await request.json(); } catch { return null; }
}

function rp(env) { return { rpId: env.RP_ID, origin: env.ORIGIN }; }

function passkeyView(row) {
  return { id: row.id, label: row.label, created_at: row.created_at, last_used_at: row.last_used_at, revoked_at: row.revoked_at };
}

// ── member: passkeys ───────────────────────────────────────────────────────

async function listOwn(member, env) {
  const { results } = await env.DB.prepare(
    'SELECT id, label, created_at, last_used_at, revoked_at FROM member_passkeys WHERE member_slug = ? ORDER BY id'
  ).bind(member.slug).all();
  return json({ member: { id: member.slug, uid: member.uid, name: member.name }, passkeys: results.map(passkeyView) });
}

async function registrationOptions(member, env) {
  const { results: active } = await env.DB.prepare(
    'SELECT credential_id, transports FROM member_passkeys WHERE member_slug = ? AND revoked_at IS NULL'
  ).bind(member.slug).all();
  if (active.length >= MAX_ACTIVE_PASSKEYS) return bad(`At most ${MAX_ACTIVE_PASSKEYS} active passkeys. Revoke one first.`);
  const id = randomB64url(16), challenge = randomB64url(32);
  await env.DB.prepare('INSERT INTO passkey_challenges (id, member_slug, challenge, expires_at) VALUES (?, ?, ?, ?)')
    .bind(id, member.slug, challenge, plus(REG_TTL)).run();
  return json({
    challenge_id: id,
    options: {
      challenge,
      rp: { id: env.RP_ID, name: 'Protocol Institute' },
      // The user handle is the permanent uid (keys made before migration 075 carry the slug; nothing reads it).
      user: { id: b64urlEncode(new TextEncoder().encode(member.uid || member.slug)), name: member.slug, displayName: member.name },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
      authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
      attestation: 'none',
      timeout: REG_TTL * 1000,
      excludeCredentials: active.map(r => ({ type: 'public-key', id: r.credential_id, ...(r.transports ? { transports: JSON.parse(r.transports) } : {}) })),
    },
  });
}

async function finishRegistration(member, request, env) {
  const body = await readJson(request);
  const cred = body?.credential;
  if (!body || typeof body.challenge_id !== 'string' || !cred?.response) return bad('challenge_id and credential required');
  const label = typeof body.label === 'string' ? body.label.trim().slice(0, 80) : '';
  // Consume the challenge first, atomically, so it can never be used twice.
  const t = iso(now());
  const ch = await env.DB.prepare('SELECT challenge, expires_at, member_slug FROM passkey_challenges WHERE id = ? AND used_at IS NULL').bind(body.challenge_id).first();
  if (!ch || ch.member_slug !== member.slug || ch.expires_at <= t) return bad('Registration expired. Try again.');
  const used = await env.DB.prepare('UPDATE passkey_challenges SET used_at = ? WHERE id = ? AND used_at IS NULL').bind(t, body.challenge_id).run();
  if (used.meta.changes !== 1) return bad('Registration expired. Try again.');
  let reg;
  try {
    reg = await verifyRegistration(
      { clientDataJSON: cred.response.clientDataJSON, attestationObject: cred.response.attestationObject },
      { challenge: ch.challenge, ...rp(env) });
  } catch (e) {
    if (e instanceof WebAuthnError) return bad(`Passkey not accepted: ${e.message}`);
    throw e;
  }
  const transports = Array.isArray(cred.response.transports)
    ? JSON.stringify(cred.response.transports.filter(x => typeof x === 'string').slice(0, 8)) : null;
  try {
    await env.DB.prepare(
      `INSERT INTO member_passkeys (member_slug, credential_id, public_key, alg, sign_count, transports, label, created_at)
       VALUES (?, ?, ?, 'ES256', ?, ?, ?, ?)`
    ).bind(member.slug, reg.credentialId, JSON.stringify(reg.publicKey), reg.signCount, transports, label || null, t).run();
  } catch (e) {
    if (/UNIQUE/i.test(String(e))) return bad('This passkey is already registered.');
    throw e;
  }
  return json({ ok: true }, 201);
}

async function revoke(member, id, env) {
  const r = await env.DB.prepare('UPDATE member_passkeys SET revoked_at = ? WHERE id = ? AND member_slug = ? AND revoked_at IS NULL')
    .bind(iso(now()), id, member.slug).run();
  return r.meta.changes === 1 ? json({ ok: true }) : notFound();
}

// ── server-to-server: signing requests ─────────────────────────────────────

function returnUrlAllowed(signer, url, env) {
  const prefixes = [...signer.prefixes, ...(env.DEV === '1' ? DEV_RETURN_URL_PREFIXES : [])];
  let u;
  try { u = new URL(url); } catch { return false; }
  if (u.username || u.password || u.hash) return false;
  return prefixes.some(p => u.href.startsWith(p));
}

async function createSigningRequest(signer, request, env) {
  const client = signer.client;
  const b = await readJson(request);
  if (!b) return bad('JSON body required');
  if (b.client !== undefined && b.client !== client) return bad('client does not match the credential');
  const format = b.format === undefined ? SIGN_FORMAT : b.format;
  if (!SIGN_FORMATS.includes(format)) return bad(`format must be one of ${SIGN_FORMATS.join(', ')}`);
  if (typeof b.subject !== 'string' || !b.subject) return bad('subject required');
  // pi-sign/1 names the member by current slug; pi-sign/2 and host-sign/1 by permanent uid.
  if (UID_FORMATS.includes(format) && !UID_PATTERN.test(b.subject)) return bad(`${format} subject must be the member uid`);
  if (typeof b.instance !== 'string' || !/^[a-z0-9][a-z0-9-]{0,39}$/.test(b.instance)) return bad('instance must be 1-40 of a-z, 0-9, -');
  if (typeof b.digest !== 'string' || !/^[0-9a-f]{64}$/.test(b.digest)) return bad('digest must be 64 lowercase hex characters');
  const sErr = summaryError(b.summary);
  if (sErr) return bad(sErr);
  if (typeof b.return_url !== 'string' || !returnUrlAllowed(signer, b.return_url, env)) return bad('return_url is not allowed');
  const ttl = b.expires_in === undefined ? REQUEST_TTL_MAX : b.expires_in;
  if (!Number.isInteger(ttl) || ttl < REQUEST_TTL_MIN) return bad(`expires_in must be an integer of at least ${REQUEST_TTL_MIN}`);
  const subject = await env.DB.prepare(`SELECT slug, uid FROM members WHERE ${UID_FORMATS.includes(format) ? 'uid' : 'slug'} = ?`)
    .bind(b.subject).first();
  if (!subject) return bad('unknown subject');
  const t = iso(now());
  const pending = await env.DB.prepare(
    'SELECT COUNT(*) AS n FROM signing_requests WHERE subject = ? AND consumed_at IS NULL AND expires_at > ?'
  ).bind(subject.slug, t).first();
  if (pending.n >= MAX_PENDING_REQUESTS) return json({ error: 'Too many pending signing requests for this member' }, 429);
  const id = randomB64url(16), nonce = randomB64url(32);
  const summary_json = canonicalJson(b.summary);
  await env.DB.prepare(
    `INSERT INTO signing_requests (id, client, instance, subject, subject_uid, format, digest, summary_json, summary_hash, nonce, return_url, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(id, client, b.instance, subject.slug, subject.uid, format, b.digest, summary_json, await summaryHash(b.summary), nonce, b.return_url, t,
    plus(Math.min(ttl, REQUEST_TTL_MAX))).run();
  return json({ request_id: id, sign_url: `${env.ORIGIN}/sign?r=${id}` }, 201);
}

async function redeemResult(client, request, env) {
  const b = await readJson(request);
  if (!b || typeof b.result !== 'string' || !b.result) return bad('result required');
  const hash = await sha256hex(b.result);
  const t = iso(now());
  const row = await env.DB.prepare('SELECT * FROM signing_requests WHERE result_ref_hash = ?').bind(hash).first();
  if (!row || row.client !== client || row.result_redeemed_at || row.result_expires_at <= t) return notFound();
  const r = await env.DB.prepare(
    'UPDATE signing_requests SET result_redeemed_at = ? WHERE id = ? AND result_redeemed_at IS NULL AND result_expires_at > ?'
  ).bind(t, row.id, t).run();
  if (r.meta.changes !== 1) return notFound();
  const key = await env.DB.prepare('SELECT credential_id, public_key, alg, created_at FROM member_passkeys WHERE credential_id = ?').bind(row.credential_id).first();
  const { context } = await contextFor(row);
  const who = await env.DB.prepare('SELECT name, uid FROM members WHERE slug = ?').bind(row.subject).first();
  return json({
    // `subject` is the value inside the signed context: the slug (pi-sign/1) or the uid (pi-sign/2).
    request_id: row.id, subject: signedSubject(row), subject_slug: row.subject, subject_uid: row.subject_uid ?? who?.uid ?? null,
    subject_name: who?.name ?? null, client: row.client, instance: row.instance,
    digest: row.digest, nonce: row.nonce, summary_hash: row.summary_hash, summary: JSON.parse(row.summary_json),
    format: row.format || SIGN_FORMAT, context,
    credential: { id: key.credential_id, public_key: JSON.parse(key.public_key), alg: key.alg, created_at: key.created_at },
    assertion: { authenticator_data: row.authenticator_data, client_data_json: row.client_data_json, signature: row.signature },
    rp_id: env.RP_ID, origin: env.ORIGIN, verified_at: row.verified_at,
  });
}

async function personPasskeys(slug, env) {
  const m = await findMember(env, slug, 'slug, uid, name');   // uid, current slug or retired slug
  if (!m) return notFound();
  const { results } = await env.DB.prepare(
    'SELECT credential_id, public_key, alg, created_at, revoked_at FROM member_passkeys WHERE member_slug = ? ORDER BY id'
  ).bind(m.slug).all();
  return json({ subject: m.slug, subject_uid: m.uid, subject_name: m.name, passkeys: results.map(r => ({
    id: r.credential_id, public_key: JSON.parse(r.public_key), alg: r.alg, created_at: r.created_at, revoked_at: r.revoked_at,
  })) });
}

// ── member: the signing ceremony ───────────────────────────────────────────

function withParam(url, key, value) {
  const u = new URL(url); u.searchParams.set(key, value); return u.href;
}

/** Consume a still-open request with a non-signed outcome; returns the redirect for the app. */
async function closeRequest(row, outcome, env) {
  await env.DB.prepare('UPDATE signing_requests SET consumed_at = ?, outcome = ? WHERE id = ? AND consumed_at IS NULL')
    .bind(iso(now()), outcome, row.id).run();
  return withParam(row.return_url, 'error', outcome);
}

async function loadForMember(id, member, env) {
  const row = await env.DB.prepare('SELECT * FROM signing_requests WHERE id = ?').bind(id).first();
  if (!row) return { error: json({ error: 'This signing request does not exist.' }, 404) };
  if (row.subject !== member.slug) return { error: json({ error: 'This request is for another member.', code: 'wrong_member' }, 403) };
  if (row.consumed_at) return { error: json({ error: 'This signing request has already been used.', code: 'used' }, 410) };
  if (row.expires_at <= iso(now())) {
    return { error: json({ error: 'This signing request has expired.', code: 'expired', redirect: await closeRequest(row, 'expired', env) }, 410) };
  }
  return { row };
}

async function signInfo(id, member, env) {
  const { row, error } = await loadForMember(id, member, env);
  if (error) return error;
  const { results: keys } = await env.DB.prepare(
    'SELECT credential_id, transports FROM member_passkeys WHERE member_slug = ? AND revoked_at IS NULL'
  ).bind(member.slug).all();
  const { challenge } = await contextFor(row);
  return json({
    request_id: row.id, client: row.client, instance: row.instance, summary: JSON.parse(row.summary_json),
    expires_at: row.expires_at, rp_id: env.RP_ID, challenge,
    allow_credentials: keys.map(k => ({ type: 'public-key', id: k.credential_id, ...(k.transports ? { transports: JSON.parse(k.transports) } : {}) })),
  });
}

async function submitSignature(id, member, request, env) {
  const { row, error } = await loadForMember(id, member, env);
  if (error) return error;
  const b = await readJson(request);
  const a = b?.credential;
  if (!a?.id || !a?.response) return bad('credential required');
  const key = await env.DB.prepare(
    'SELECT credential_id, public_key, sign_count FROM member_passkeys WHERE credential_id = ? AND member_slug = ? AND revoked_at IS NULL'
  ).bind(a.id, member.slug).first();
  if (!key) return bad('That passkey is not an active passkey of yours.');
  const { challenge } = await contextFor(row);
  let result;
  try {
    result = await verifyAssertion(
      { authenticatorData: a.response.authenticatorData, clientDataJSON: a.response.clientDataJSON, signature: a.response.signature },
      { challenge, ...rp(env), publicKey: JSON.parse(key.public_key), signCount: key.sign_count });
  } catch (e) {
    if (e instanceof WebAuthnError) return bad(`Signature not accepted: ${e.message}`);
    throw e;
  }
  const t = iso(now());
  const ref = randomB64url(32);
  const r = await env.DB.prepare(
    `UPDATE signing_requests SET consumed_at = ?, outcome = 'signed', credential_id = ?, authenticator_data = ?,
       client_data_json = ?, signature = ?, verified_at = ?, result_ref_hash = ?, result_expires_at = ?
     WHERE id = ? AND consumed_at IS NULL AND expires_at > ?`
  ).bind(t, key.credential_id, a.response.authenticatorData, a.response.clientDataJSON, a.response.signature, t,
    await sha256hex(ref), plus(RESULT_TTL), row.id, t).run();
  if (r.meta.changes !== 1) return json({ error: 'This signing request has already been used or has expired.' }, 410);
  await env.DB.prepare('UPDATE member_passkeys SET sign_count = ?, last_used_at = ? WHERE credential_id = ?')
    .bind(result.signCount, t, key.credential_id).run();
  return json({ redirect: withParam(row.return_url, 'result', ref) });
}

async function cancelSigning(id, member, env) {
  const row = await env.DB.prepare('SELECT * FROM signing_requests WHERE id = ?').bind(id).first();
  if (!row) return notFound();
  if (row.subject !== member.slug) {
    // The wrong member is signed in: tell the app the request was denied, without consuming it.
    return json({ redirect: withParam(row.return_url, 'error', 'denied') });
  }
  if (row.consumed_at) return json({ error: 'This signing request has already been used.' }, 410);
  const outcome = row.expires_at <= iso(now()) ? 'expired' : 'cancelled';
  return json({ redirect: await closeRequest(row, outcome, env) });
}

// ── router ─────────────────────────────────────────────────────────────────

export async function handle(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method;

  if (method === 'GET' && path === '/auth.css') return asset(AUTH_CSS, 'text/css; charset=utf-8');
  if (method === 'GET' && path === '/passkeys.js') return asset(MANAGE_JS, 'text/javascript; charset=utf-8');
  if (method === 'GET' && path === '/sign.js') return asset(SIGN_JS, 'text/javascript; charset=utf-8');
  if (method === 'GET' && path === '/') return html(managePage(env), env);
  if (method === 'GET' && path === '/sign') return html(signPage(env), env);
  if (method === 'GET' && path === '/consent.js') return asset(CONSENT_JS, 'text/javascript; charset=utf-8');
  if (method === 'GET' && path === '/consent') return html(consentPage(env), env);

  // OpenID Connect provider
  if (method === 'GET' && (path === '/.well-known/openid-configuration' || path === '/.well-known/oauth-authorization-server')) return oidc.discovery(env);
  if (method === 'GET' && path === '/.well-known/jwks.json') return oidc.jwks(env);
  if (method === 'GET' && path === '/oauth/authorize') return oidc.authorize(request, env, msg => html(errorPage(env, msg), env));
  if (method === 'POST' && path === '/oauth/token') return oidc.token(request, env);
  if ((method === 'GET' || method === 'POST') && path === '/oauth/userinfo') return oidc.userinfo(request, env);
  if (method === 'POST' && path === '/oauth/revoke') return oidc.revokeToken(request, env);

  if (path === '/api/signing-requests' && method === 'POST') {
    const signer = await signingClient(request, env);
    return signer ? createSigningRequest(signer, request, env) : unauthorized();
  }
  if (path === '/api/signing-results/redeem' && method === 'POST') {
    const signer = await signingClient(request, env);
    return signer ? redeemResult(signer.client, request, env) : unauthorized();
  }
  let m = path.match(/^\/api\/people\/([^/]+)\/passkeys$/);
  if (m && method === 'GET') {
    const ok = (await signingClient(request, env)) || (await secretMatches(request, env.HOST_API_SECRET));
    return ok ? personPasskeys(decodeURIComponent(m[1]), env) : unauthorized();
  }

  // The profile editor on the main site reads the member's own passkey list (read-only, credentialed CORS).
  if (path === '/api/me/passkeys' && method === 'GET' && request.headers.get('Origin') === env.SITE_ORIGIN) {
    const member = await sessionMember(request, env);
    const res = member ? await listOwn(member, env) : json({ error: 'Not signed in', code: 'signin' }, 401);
    const headers = new Headers(res.headers);
    headers.set('Access-Control-Allow-Origin', env.SITE_ORIGIN);
    headers.set('Access-Control-Allow-Credentials', 'true');
    headers.set('Vary', 'Cookie, Origin');
    return new Response(res.body, { status: res.status, headers });
  }

  if (path.startsWith('/api/me/') || path.startsWith('/api/sign/') || path.startsWith('/api/oauth/')) {
    if (method !== 'GET' && !sameOrigin(request, env)) return json({ error: 'Forbidden' }, 403);
    const member = await sessionMember(request, env);
    if (!member) return json({ error: 'Not signed in', code: 'signin' }, 401);
    if (path === '/api/me/passkeys' && method === 'GET') return listOwn(member, env);
    if (path === '/api/me/passkeys/options' && method === 'POST') return registrationOptions(member, env);
    if (path === '/api/me/passkeys' && method === 'POST') return finishRegistration(member, request, env);
    if ((m = path.match(/^\/api\/me\/passkeys\/(\d+)\/revoke$/)) && method === 'POST') return revoke(member, Number(m[1]), env);
    if ((m = path.match(/^\/api\/sign\/([A-Za-z0-9_-]+)$/))) {
      if (method === 'GET') return signInfo(m[1], member, env);
      if (method === 'POST') return submitSignature(m[1], member, request, env);
    }
    if ((m = path.match(/^\/api\/sign\/([A-Za-z0-9_-]+)\/cancel$/)) && method === 'POST') return cancelSigning(m[1], member, env);
    if ((m = path.match(/^\/api\/oauth\/requests\/([A-Za-z0-9_-]+)$/))) {
      if (method === 'GET') return oidc.consentInfo(env, m[1], member);
      if (method === 'POST') return oidc.consentDecision(env, m[1], member, request);
    }
    if (path === '/api/me/apps' && method === 'GET') return oidc.listApps(env, member);
    if ((m = path.match(/^\/api\/me\/apps\/([a-z0-9-]+)\/revoke$/)) && method === 'POST') return oidc.revokeApp(env, member, m[1]);
  }
  return notFound();
}
