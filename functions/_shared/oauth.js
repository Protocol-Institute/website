// OAuth access tokens for PI's protected developer API (migration 076). The pi-auth Worker issues
// them; this module checks them, in the Worker and in the website's /api/v1 routes, against the
// same D1 database. Tokens are opaque and stored only as SHA-256 hex.

import { sha256hex } from './webauthn.js';

// Scopes the provider knows. A client may request only those registered for it.
export const SCOPES = {
  openid: 'Sign you in with your Protocol Institute account',
  profile: 'See your name and member slug',
  'pi:self:read': 'See your Protocol Institute roles and groups',
};

// Scopes an app gets for itself (client_credentials, migration 077); never shown to members.
// Names fixed by the BDFX host contract (bdfx-host/1, BDFX issue #2), not by PI.
export const APP_SCOPES = {
  'people:read': "Look up any member's name, slug, type and groups by permanent id or slug",
  'groups:read': 'List the members of a group',
  'projects:read': 'List active approved projects and research groups with their owners',
  signing: 'Create and redeem passkey signing requests, and read members\' passkey public keys',
};

export const ACCESS_TOKEN_TTL = 600;   // seconds; no refresh tokens in the pilot

export const scopeList = s => String(s || '').split(' ').filter(Boolean);

/**
 * Check a bearer token. Returns { member, client_id, scope } for a live token whose client and
 * consent are still active, else { error, status } with the RFC 6750 error code.
 * `need` is a scope the operation requires.
 */
export async function checkAccessToken(request, env, need) {
  const m = (request.headers.get('Authorization') || '').match(/^Bearer ([A-Za-z0-9_-]{20,200})$/);
  if (!m) return { error: 'invalid_request', status: 401, bare: !request.headers.get('Authorization') };
  const row = await env.DB.prepare(
    `SELECT t.client_id, t.member_uid, t.scope, t.expires_at, t.revoked_at, c.disabled_at, k.revoked_at AS consent_revoked
       FROM oauth_tokens t JOIN oauth_clients c ON c.client_id = t.client_id
       LEFT JOIN oauth_consents k ON k.member_uid = t.member_uid AND k.client_id = t.client_id
      WHERE t.token_hash = ?`
  ).bind(await sha256hex(m[1])).first();
  if (!row || row.revoked_at || row.disabled_at || row.consent_revoked || row.expires_at <= new Date().toISOString()) {
    return { error: 'invalid_token', status: 401 };
  }
  if (need && !scopeList(row.scope).includes(need)) return { error: 'insufficient_scope', status: 403, scope: need };
  const member = await env.DB.prepare('SELECT uid, slug, name, type, photo_r2_key, is_public, is_admin, tier, owner_email FROM members WHERE uid = ?')
    .bind(row.member_uid).first();
  if (!member) return { error: 'invalid_token', status: 401 };
  return { member, client_id: row.client_id, scope: scopeList(row.scope) };
}

/**
 * Check an app token (client_credentials, migration 077): { client_id, scope } for a live token
 * of an active client, else { error, status } as checkAccessToken. Member tokens don't count here.
 */
export async function checkAppToken(request, env, need) {
  const m = (request.headers.get('Authorization') || '').match(/^Bearer ([A-Za-z0-9_-]{20,200})$/);
  if (!m) return { error: 'invalid_request', status: 401, bare: !request.headers.get('Authorization') };
  const row = await env.DB.prepare(
    `SELECT t.client_id, t.scope, t.expires_at, t.revoked_at, c.disabled_at
       FROM oauth_app_tokens t JOIN oauth_clients c ON c.client_id = t.client_id WHERE t.token_hash = ?`
  ).bind(await sha256hex(m[1])).first();
  if (!row || row.revoked_at || row.disabled_at || row.expires_at <= new Date().toISOString()) return { error: 'invalid_token', status: 401 };
  if (need && !scopeList(row.scope).includes(need)) return { error: 'insufficient_scope', status: 403, scope: need };
  return { client_id: row.client_id, scope: scopeList(row.scope) };
}

/** The RFC 6750 challenge for a failed check, as a problem+json response. */
export function tokenProblem(result, realm = 'protocol-institute') {
  let challenge = `Bearer realm="${realm}"`;
  if (!result.bare) challenge += `, error="${result.error}"`;
  if (result.scope) challenge += `, scope="${result.scope}"`;
  const title = { invalid_request: 'Bearer token required', invalid_token: 'Invalid or expired token',
    insufficient_scope: 'Token lacks the required scope' }[result.error] || 'Unauthorized';
  return new Response(JSON.stringify({ status: result.status, title }), { status: result.status, headers: {
    'Content-Type': 'application/problem+json', 'Cache-Control': 'private, no-store', 'WWW-Authenticate': challenge,
  } });
}
