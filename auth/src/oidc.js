// PI's OpenID Connect provider (migration 076). Pilot scope, by design:
//   - confidential clients registered by hand (scripts/oauth/register-client.mjs); no dynamic registration
//   - authorization code flow, PKCE S256 and nonce required, response_mode=query; and
//     client_credentials for app-to-app lookups (migration 077: app_scopes, oauth_app_tokens)
//   - opaque access tokens (ACCESS_TOKEN_TTL), ES256 ID tokens, no refresh tokens
//   - members sign in with the site's email code (the shared pi_session cookie); sub = members.uid
// Unsupported on purpose for now: refresh tokens, public clients, request objects, PAR, max_age,
// prompt=login/select_account, logout propagation. See docs/authentication.md, "Sign-in for apps",
// for where this design gets fragile and when to move to a library.
//
//   GET  /.well-known/openid-configuration (and /.well-known/oauth-authorization-server)
//   GET  /.well-known/jwks.json
//   GET  /oauth/authorize                 -> consent page, or a redirect with ?code= / ?error=
//   GET  /consent?r=<id>                  consent page (member)
//   GET  /api/oauth/requests/<id>         what the consent page shows (member)
//   POST /api/oauth/requests/<id>         { decision: allow|deny } -> { redirect } (member)
//   POST /oauth/token                     code -> access_token + id_token; or client_credentials -> app token (client auth)
//   GET|POST /oauth/userinfo              bearer access token -> claims
//   POST /oauth/revoke                    RFC 7009 (client auth)
//   GET  /api/me/apps                     the member's connected apps
//   POST /api/me/apps/<client_id>/revoke  disconnect an app: revokes consent and tokens

import { getSession } from '../../functions/_shared/session.js';
import { randomB64url, sha256, sha256hex, b64urlEncode } from '../../functions/_shared/webauthn.js';
import { SCOPES, APP_SCOPES, ACCESS_TOKEN_TTL, scopeList, checkAccessToken } from '../../functions/_shared/oauth.js';

export const CODE_TTL = 60, REQUEST_TTL = 600, ID_TOKEN_TTL = 300;
const NO_STORE = { 'Cache-Control': 'no-store', Pragma: 'no-cache' };
const iso = d => d.toISOString();
const plus = s => iso(new Date(Date.now() + s * 1000));
const enc = new TextEncoder();

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...NO_STORE, ...extra } });
}
const oauthError = (error, description, status = 400, extra) => json({ error, error_description: description }, status, extra);
const redirect = (location) => new Response(null, { status: 302, headers: { Location: location, ...NO_STORE } });

async function sessionMember(request, env) {
  const email = await getSession(request, env);
  if (!email) return null;
  return env.DB.prepare('SELECT uid, slug, name FROM members WHERE email = ?').bind(email).first();
}

async function loadClient(env, clientId) {
  if (typeof clientId !== 'string' || !clientId) return null;
  const c = await env.DB.prepare('SELECT * FROM oauth_clients WHERE client_id = ? AND disabled_at IS NULL').bind(clientId).first();
  if (!c) return null;
  return { ...c, redirect_uris: JSON.parse(c.redirect_uris), scopes: scopeList(c.scopes), app_scopes: scopeList(c.app_scopes) };
}

function withParams(uri, params) {
  const u = new URL(uri);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') u.searchParams.set(k, v);
  return u.href;
}

// ── keys and ID tokens ─────────────────────────────────────────────────────

/** env.OIDC_SIGNING_KEYS: JSON array of private P-256 JWKs, each with a kid; the first signs. */
function signingKeys(env) {
  try {
    const keys = JSON.parse(env.OIDC_SIGNING_KEYS || '[]');
    return Array.isArray(keys) && keys.length && keys.every(k => k.kty === 'EC' && k.crv === 'P-256' && k.kid && k.d) ? keys : null;
  } catch { return null; }
}

const b64json = obj => b64urlEncode(enc.encode(JSON.stringify(obj)));

export async function signJwt(env, claims) {
  const keys = signingKeys(env);
  if (!keys) throw new Error('OIDC signing key not configured');
  const { kid, kty, crv, x, y, d } = keys[0];
  const key = await crypto.subtle.importKey('jwk', { kty, crv, x, y, d, ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const input = b64json({ alg: 'ES256', typ: 'JWT', kid }) + '.' + b64json(claims);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(input));
  return input + '.' + b64urlEncode(new Uint8Array(sig));
}

export function jwks(env) {
  const keys = signingKeys(env);
  if (!keys) return oauthError('server_error', 'signing keys not configured', 503);
  return new Response(JSON.stringify({ keys: keys.map(({ kid, kty, crv, x, y }) => ({ kid, kty, crv, x, y, use: 'sig', alg: 'ES256' })) }),
    { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300', 'Access-Control-Allow-Origin': '*' } });
}

export function discovery(env) {
  const iss = env.ORIGIN;
  return new Response(JSON.stringify({
    issuer: iss,
    authorization_endpoint: `${iss}/oauth/authorize`,
    token_endpoint: `${iss}/oauth/token`,
    userinfo_endpoint: `${iss}/oauth/userinfo`,
    jwks_uri: `${iss}/.well-known/jwks.json`,
    revocation_endpoint: `${iss}/oauth/revoke`,
    scopes_supported: [...Object.keys(SCOPES), ...Object.keys(APP_SCOPES)],
    response_types_supported: ['code'],
    response_modes_supported: ['query'],
    grant_types_supported: ['authorization_code', 'client_credentials'],
    subject_types_supported: ['public'],
    id_token_signing_alg_values_supported: ['ES256'],
    token_endpoint_auth_methods_supported: ['client_secret_basic', 'client_secret_post'],
    revocation_endpoint_auth_methods_supported: ['client_secret_basic', 'client_secret_post'],
    code_challenge_methods_supported: ['S256'],
    claims_supported: ['iss', 'sub', 'aud', 'exp', 'iat', 'nonce', 'azp', 'name', 'preferred_username'],
    claims_parameter_supported: false, request_parameter_supported: false, request_uri_parameter_supported: false,
    authorization_response_iss_parameter_supported: true,
  }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300', 'Access-Control-Allow-Origin': '*' } });
}

// ── authorization ──────────────────────────────────────────────────────────

async function issueCode(env, { client_id, member_uid, redirect_uri, scope, nonce, code_challenge, state }) {
  const code = randomB64url(32);
  await env.DB.prepare(
    `INSERT INTO oauth_codes (code_hash, client_id, member_uid, redirect_uri, scope, nonce, code_challenge, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(await sha256hex(code), client_id, member_uid, redirect_uri, scope, nonce, code_challenge, iso(new Date()), plus(CODE_TTL)).run();
  return withParams(redirect_uri, { code, state, iss: env.ORIGIN });
}

async function consentCovers(env, member_uid, client_id, scopes) {
  const c = await env.DB.prepare('SELECT scope FROM oauth_consents WHERE member_uid = ? AND client_id = ? AND revoked_at IS NULL')
    .bind(member_uid, client_id).first();
  if (!c) return false;
  const granted = new Set(scopeList(c.scope));
  return scopes.every(s => granted.has(s));
}

/** GET /oauth/authorize. `errorPage(message)` renders a page for errors that must not redirect. */
export async function authorize(request, env, errorPage) {
  const url = new URL(request.url);
  const p = url.searchParams;
  const client = await loadClient(env, p.get('client_id'));
  if (!client) return errorPage('This app is not registered with the Protocol Institute, or has been disabled.');
  const redirect_uri = p.get('redirect_uri');
  if (!redirect_uri || !client.redirect_uris.includes(redirect_uri)) return errorPage('This app sent a return address it has not registered.');
  const state = p.get('state') ?? undefined;
  if (state && state.length > 500) return errorPage('The request is malformed.');
  const fail = (error, description) => redirect(withParams(redirect_uri, { error, error_description: description, state, iss: env.ORIGIN }));

  if (p.has('request') || p.has('request_uri')) return fail('request_not_supported', 'request objects are not supported');
  if (p.get('response_type') !== 'code') return fail('unsupported_response_type', 'only response_type=code is supported');
  if (p.has('response_mode') && p.get('response_mode') !== 'query') return fail('invalid_request', 'only response_mode=query is supported');
  const scopes = [...new Set(scopeList(p.get('scope')))];
  if (!scopes.includes('openid')) return fail('invalid_scope', 'the openid scope is required');
  const unknown = scopes.filter(s => !(s in SCOPES) || !client.scopes.includes(s));
  if (unknown.length) return fail('invalid_scope', `not allowed for this app: ${unknown.join(' ')}`);
  const code_challenge = p.get('code_challenge') || '';
  if (p.get('code_challenge_method') !== 'S256' || !/^[A-Za-z0-9_-]{43}$/.test(code_challenge)) {
    return fail('invalid_request', 'PKCE with code_challenge_method=S256 is required');
  }
  const nonce = p.get('nonce') || '';
  if (!nonce || nonce.length > 200) return fail('invalid_request', 'a nonce of up to 200 characters is required');
  const prompt = scopeList(p.get('prompt'));
  if (prompt.includes('none') && prompt.length > 1) return fail('invalid_request', 'prompt=none cannot be combined');
  const unsupportedPrompt = prompt.filter(x => !['none', 'consent'].includes(x));
  if (unsupportedPrompt.length) return fail('invalid_request', `prompt=${unsupportedPrompt.join(' ')} is not supported`);

  const member = await sessionMember(request, env);
  if (!member) {
    if (prompt.includes('none')) return fail('login_required', 'the member is not signed in');
    return redirect(`${env.SITE_ORIGIN}/members/join?return=${encodeURIComponent(url.href)}`);
  }
  const scope = scopes.join(' ');
  const params = { client_id: client.client_id, member_uid: member.uid, redirect_uri, scope, nonce, code_challenge, state };
  if (!prompt.includes('consent') && await consentCovers(env, member.uid, client.client_id, scopes)) {
    return redirect(await issueCode(env, params));
  }
  if (prompt.includes('none')) return fail('consent_required', 'the member has not approved this app');

  const id = randomB64url(16);
  const t = iso(new Date());
  await env.DB.batch([
    env.DB.prepare('DELETE FROM oauth_requests WHERE expires_at < ?').bind(t),
    env.DB.prepare('DELETE FROM oauth_codes WHERE expires_at < ?').bind(iso(new Date(Date.now() - 86400_000))),
    env.DB.prepare(
      `INSERT INTO oauth_requests (id, client_id, member_uid, redirect_uri, scope, state, nonce, code_challenge, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(id, client.client_id, member.uid, redirect_uri, scope, state ?? null, nonce, code_challenge, t, plus(REQUEST_TTL)),
  ]);
  return redirect(`${env.ORIGIN}/consent?r=${id}`);
}

async function openRequest(env, id, member) {
  const row = await env.DB.prepare('SELECT * FROM oauth_requests WHERE id = ?').bind(id).first();
  if (!row || row.decided_at || row.expires_at <= iso(new Date())) return { error: json({ error: 'This sign-in request has expired. Start again from the app.' }, 410) };
  if (row.member_uid !== member.uid) return { error: json({ error: 'This sign-in request is for another member.', code: 'wrong_member' }, 403) };
  const client = await loadClient(env, row.client_id);
  if (!client) return { error: json({ error: 'This app has been disabled.' }, 410) };
  return { row, client };
}

export async function consentInfo(env, id, member) {
  const { row, client, error } = await openRequest(env, id, member);
  if (error) return error;
  return json({
    client: { id: client.client_id, name: client.name },
    member: { name: member.name, slug: member.slug },
    scopes: scopeList(row.scope).map(scope => ({ scope, description: SCOPES[scope] })),
    redirect_origin: new URL(row.redirect_uri).origin,
  });
}

export async function consentDecision(env, id, member, request) {
  const body = await request.json().catch(() => null);
  if (!body || !['allow', 'deny'].includes(body.decision)) return json({ error: 'decision must be allow or deny' }, 400);
  const { row, error } = await openRequest(env, id, member);
  if (error) return error;
  const t = iso(new Date());
  const claimed = await env.DB.prepare('UPDATE oauth_requests SET decided_at = ? WHERE id = ? AND decided_at IS NULL').bind(t, id).run();
  if (claimed.meta.changes !== 1) return json({ error: 'This sign-in request was already answered.' }, 410);
  if (body.decision === 'deny') {
    return json({ redirect: withParams(row.redirect_uri, { error: 'access_denied', error_description: 'the member declined', state: row.state, iss: env.ORIGIN }) });
  }
  const existing = await env.DB.prepare('SELECT scope FROM oauth_consents WHERE member_uid = ? AND client_id = ? AND revoked_at IS NULL')
    .bind(row.member_uid, row.client_id).first();
  const scope = [...new Set([...scopeList(existing?.scope), ...scopeList(row.scope)])].join(' ');
  await env.DB.prepare(
    `INSERT INTO oauth_consents (member_uid, client_id, scope, granted_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (member_uid, client_id) DO UPDATE SET scope = excluded.scope, granted_at = excluded.granted_at, revoked_at = NULL`
  ).bind(row.member_uid, row.client_id, scope, t).run();
  return json({ redirect: await issueCode(env, { ...row, state: row.state ?? undefined }) });
}

// ── client authentication and the token endpoint ──────────────────────────

const sameHex = (a, b) => {
  let d = a.length ^ b.length;
  for (let i = 0; i < a.length && i < b.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};

/** Client authentication: client_secret_basic or client_secret_post, never both. */
async function authenticateClient(request, form) {
  const header = request.headers.get('Authorization') || '';
  const basic = header.match(/^Basic ([A-Za-z0-9+/=]+)$/);
  let id, secret;
  if (basic) {
    if (form.has('client_secret')) return { error: 'invalid_request' };
    const decoded = atob(basic[1]);
    const i = decoded.indexOf(':');
    if (i < 0) return { error: 'invalid_client', basic: true };
    try { id = decodeURIComponent(decoded.slice(0, i)); secret = decodeURIComponent(decoded.slice(i + 1)); }
    catch { return { error: 'invalid_client', basic: true }; }
  } else if (header) {
    return { error: 'invalid_client' };
  } else {
    id = form.get('client_id'); secret = form.get('client_secret');
  }
  return { id, secret, basic: !!basic };
}

async function clientFromRequest(request, env, form) {
  const a = await authenticateClient(request, form);
  const deny = (basic) => oauthError('invalid_client', 'client authentication failed', 401,
    basic ? { 'WWW-Authenticate': 'Basic realm="auth.protocol-institute.org"' } : {});
  if (a.error === 'invalid_request') return { error: oauthError('invalid_request', 'use one client authentication method') };
  if (a.error) return { error: deny(a.basic) };
  const client = await loadClient(env, a.id);
  if (!client || typeof a.secret !== 'string' || !sameHex(await sha256hex(a.secret), client.secret_hash)) return { error: deny(a.basic) };
  return { client };
}

async function readForm(request) {
  if (!(request.headers.get('Content-Type') || '').startsWith('application/x-www-form-urlencoded')) return null;
  return new URLSearchParams(await request.text());
}

export async function token(request, env) {
  const form = await readForm(request);
  if (!form) return oauthError('invalid_request', 'use application/x-www-form-urlencoded');
  const { client, error } = await clientFromRequest(request, env, form);
  if (error) return error;
  if (form.get('grant_type') === 'client_credentials') return appToken(env, client, form);
  if (form.get('grant_type') !== 'authorization_code') return oauthError('unsupported_grant_type', 'use authorization_code or client_credentials');
  const code = form.get('code') || '';
  const codeHash = await sha256hex(code);
  const row = code && await env.DB.prepare('SELECT * FROM oauth_codes WHERE code_hash = ?').bind(codeHash).first();
  const t = iso(new Date());
  const revokeIssued = () => env.DB.prepare('UPDATE oauth_tokens SET revoked_at = ? WHERE code_hash = ? AND revoked_at IS NULL').bind(t, codeHash).run();
  if (!row || row.expires_at <= t) return oauthError('invalid_grant', 'the code is invalid or expired');
  if (row.used_at) { await revokeIssued(); return oauthError('invalid_grant', 'the code was already used'); }
  if (row.client_id !== client.client_id) return oauthError('invalid_grant', 'the code was issued to another client');
  if (form.get('redirect_uri') !== row.redirect_uri) return oauthError('invalid_grant', 'redirect_uri does not match');
  const verifier = form.get('code_verifier') || '';
  if (!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier) || b64urlEncode(await sha256(verifier)) !== row.code_challenge) {
    return oauthError('invalid_grant', 'PKCE verification failed');
  }
  const claimed = await env.DB.prepare('UPDATE oauth_codes SET used_at = ? WHERE code_hash = ? AND used_at IS NULL').bind(t, codeHash).run();
  if (claimed.meta.changes !== 1) { await revokeIssued(); return oauthError('invalid_grant', 'the code was already used'); }
  const member = await env.DB.prepare('SELECT uid, slug, name FROM members WHERE uid = ?').bind(row.member_uid).first();
  if (!member || !await consentCovers(env, row.member_uid, client.client_id, scopeList(row.scope))) {
    return oauthError('invalid_grant', 'the member or their consent is no longer active');
  }

  const accessToken = randomB64url(32);
  await env.DB.prepare(
    `INSERT INTO oauth_tokens (token_hash, client_id, member_uid, scope, code_hash, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).bind(await sha256hex(accessToken), client.client_id, member.uid, row.scope, codeHash, t, plus(ACCESS_TOKEN_TTL)).run();
  const nowS = Math.floor(Date.now() / 1000);
  let idToken;
  try {
    idToken = await signJwt(env, {
      iss: env.ORIGIN, sub: member.uid, aud: client.client_id, azp: client.client_id,
      iat: nowS, exp: nowS + ID_TOKEN_TTL, nonce: row.nonce, ...profileClaims(member, scopeList(row.scope)),
    });
  } catch {
    await revokeIssued();
    return oauthError('server_error', 'the provider cannot sign tokens right now', 503);
  }
  return json({ access_token: accessToken, token_type: 'Bearer', expires_in: ACCESS_TOKEN_TTL, scope: row.scope, id_token: idToken });
}

// client_credentials: the app acts as itself. Only scopes registered in app_scopes; no ID token.
async function appToken(env, client, form) {
  if (!client.app_scopes.length) return oauthError('unauthorized_client', 'this client has no app scopes');
  const asked = form.has('scope') ? scopeList(form.get('scope')) : client.app_scopes;
  if (!asked.length || asked.some(s => !(s in APP_SCOPES) || !client.app_scopes.includes(s))) {
    return oauthError('invalid_scope', 'request only the app scopes registered for this client');
  }
  const scope = [...new Set(asked)].join(' ');
  const accessToken = randomB64url(32);
  const t = iso(new Date());
  await env.DB.prepare('INSERT INTO oauth_app_tokens (token_hash, client_id, scope, created_at, expires_at) VALUES (?, ?, ?, ?, ?)')
    .bind(await sha256hex(accessToken), client.client_id, scope, t, plus(ACCESS_TOKEN_TTL)).run();
  return json({ access_token: accessToken, token_type: 'Bearer', expires_in: ACCESS_TOKEN_TTL, scope });
}

function profileClaims(member, scopes) {
  return scopes.includes('profile') ? { name: member.name, preferred_username: member.slug } : {};
}

export async function userinfo(request, env) {
  const r = await checkAccessToken(request, env, 'openid');
  if (r.error) {
    let challenge = 'Bearer realm="auth.protocol-institute.org"';
    if (!r.bare) challenge += `, error="${r.error}"`;
    return json({ error: r.error }, r.status, { 'WWW-Authenticate': challenge });
  }
  return json({ sub: r.member.uid, ...profileClaims(r.member, r.scope) });
}

export async function revokeToken(request, env) {
  const form = await readForm(request);
  if (!form) return oauthError('invalid_request', 'use application/x-www-form-urlencoded');
  const { client, error } = await clientFromRequest(request, env, form);
  if (error) return error;
  const value = form.get('token');
  if (!value) return oauthError('invalid_request', 'token is required');
  const t = iso(new Date()), hash = await sha256hex(value);
  for (const table of ['oauth_tokens', 'oauth_app_tokens']) {
    await env.DB.prepare(`UPDATE ${table} SET revoked_at = ? WHERE token_hash = ? AND client_id = ? AND revoked_at IS NULL`)
      .bind(t, hash, client.client_id).run();
  }
  return new Response(null, { status: 200, headers: NO_STORE });
}

// ── the member's connected apps ────────────────────────────────────────────

export async function listApps(env, member) {
  const { results } = await env.DB.prepare(
    `SELECT k.client_id, c.name, k.scope, k.granted_at FROM oauth_consents k JOIN oauth_clients c ON c.client_id = k.client_id
      WHERE k.member_uid = ? AND k.revoked_at IS NULL ORDER BY c.name`
  ).bind(member.uid).all();
  return json({ apps: results.map(a => ({ id: a.client_id, name: a.name, granted_at: a.granted_at,
    scopes: scopeList(a.scope).map(scope => ({ scope, description: SCOPES[scope] })) })) });
}

export async function revokeApp(env, member, clientId) {
  const t = iso(new Date());
  const r = await env.DB.prepare('UPDATE oauth_consents SET revoked_at = ? WHERE member_uid = ? AND client_id = ? AND revoked_at IS NULL')
    .bind(t, member.uid, clientId).run();
  await env.DB.prepare('UPDATE oauth_tokens SET revoked_at = ? WHERE member_uid = ? AND client_id = ? AND revoked_at IS NULL')
    .bind(t, member.uid, clientId).run();
  return r.meta.changes ? json({ ok: true }) : json({ error: 'Not connected' }, 404);
}
