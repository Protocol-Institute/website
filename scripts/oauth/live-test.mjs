// Live end-to-end test of PI's OpenID Connect provider against production (Node 22+, no packages).
// It plays the app: opens your browser at auth.protocol-institute.org, catches the redirect on
// http://localhost:8765/callback, then checks the code exchange, the ID token (against the
// published keys), userinfo, GET /api/v1/me, and that reusing the code is refused and revokes.
//
//   node scripts/oauth/live-test.mjs            # first run: you'll see the consent page
//   node scripts/oauth/live-test.mjs --silent   # prompt=none: passes only if you're signed in and consented
//
// Uses the registered test client `pi-live-test`; its secret is read from the PI key store
// (../.env.keys) and never printed. Tokens are never printed either.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ISSUER = 'https://auth.protocol-institute.org';
const SITE = 'https://protocol-institute.org';
const CLIENT_ID = 'pi-live-test';
const REDIRECT = 'http://localhost:8765/callback';
const silent = process.argv.includes('--silent');

const store = readFileSync(fileURLToPath(new URL('../../../.env.keys', import.meta.url)), 'utf8');
const SECRET = store.split('\n').find(l => l.startsWith('OIDC_CLIENT_SECRET_PI_LIVE_TEST='))?.split('=').slice(1).join('=');
if (!SECRET) { console.error('OIDC_CLIENT_SECRET_PI_LIVE_TEST is not in the PI key store'); process.exit(2); }

const b64u = buf => Buffer.from(buf).toString('base64url');
const sha256 = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); return ok; };

const disc = await (await fetch(`${ISSUER}/.well-known/openid-configuration`)).json();
check('discovery: issuer', disc.issuer === ISSUER, disc.issuer);
const verifier = b64u(crypto.getRandomValues(new Uint8Array(32)));
const state = b64u(crypto.getRandomValues(new Uint8Array(12)));
const nonce = b64u(crypto.getRandomValues(new Uint8Array(12)));
const params = new URLSearchParams({
  client_id: CLIENT_ID, redirect_uri: REDIRECT, response_type: 'code', scope: 'openid profile pi:self:read',
  state, nonce, code_challenge: b64u(await sha256(verifier)), code_challenge_method: 'S256', ...(silent ? { prompt: 'none' } : {}),
});

const callback = await new Promise((resolve, reject) => {
  const server = createServer((req, res) => {
    const url = new URL(req.url, REDIRECT);
    if (url.pathname !== '/callback') { res.writeHead(404).end(); return; }
    const err = url.searchParams.get('error');
    const msg = err ? `The sign-in server answered with an error: ${err.replace(/[^a-z_]/g, '')}. That is the expected result for a --silent run after disconnecting.`
                    : 'Signed in: the app received a code.';
    res.writeHead(200, { 'Content-Type': 'text/html' }).end(`<p>${msg} You can close this tab and look at the terminal.</p>`);
    server.close();
    resolve(url.searchParams);
  });
  server.listen(8765, '127.0.0.1', () => {
    const url = `${disc.authorization_endpoint}?${params}`;
    console.log('Opening your browser to sign in… (if nothing opens, visit this URL)\n' + url + '\n');
    execFile('open', [url], () => {});
  });
  setTimeout(() => { server.close(); reject(new Error('no callback within 5 minutes')); }, 300_000);
});

if (callback.get('error')) {
  check('authorization', false, `${callback.get('error')}: ${callback.get('error_description')}`);
  process.exit(1);
}
check('callback: state matches', callback.get('state') === state);
check('callback: iss matches (RFC 9207)', callback.get('iss') === ISSUER);
const code = callback.get('code');

const basic = 'Basic ' + Buffer.from(`${CLIENT_ID}:${SECRET}`).toString('base64');
const exchange = () => fetch(disc.token_endpoint, {
  method: 'POST', headers: { Authorization: basic, 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT, code_verifier: verifier }),
});
const tokRes = await exchange();
const tok = await tokRes.json();
if (!check('token exchange', tokRes.status === 200, tokRes.status === 200 ? '' : JSON.stringify(tok))) process.exit(1);

const [h, p, s] = tok.id_token.split('.');
const header = JSON.parse(Buffer.from(h, 'base64url'));
const claims = JSON.parse(Buffer.from(p, 'base64url'));
const { keys } = await (await fetch(disc.jwks_uri)).json();
const jwk = keys.find(k => k.kid === header.kid);
const pub = jwk && await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
check('ID token: ES256 signature verifies against the published key', !!pub && await crypto.subtle.verify(
  { name: 'ECDSA', hash: 'SHA-256' }, pub, Buffer.from(s, 'base64url'), new TextEncoder().encode(`${h}.${p}`)), `kid ${header.kid}`);
const nowS = Date.now() / 1000;
check('ID token: iss, aud, nonce, not expired', claims.iss === ISSUER && claims.aud === CLIENT_ID && claims.nonce === nonce && claims.exp > nowS);
check('ID token: sub is a permanent member id', /^pim_[0-9a-f]{20}$/.test(claims.sub), `${claims.sub} (${claims.name}, ${claims.preferred_username})`);

const bearer = { Authorization: `Bearer ${tok.access_token}` };
const ui = await (await fetch(disc.userinfo_endpoint, { headers: bearer })).json();
check('userinfo: same sub', ui.sub === claims.sub);
const meRes = await fetch(`${SITE}/api/v1/me`, { headers: bearer });
const me = await meRes.json();
check('website /api/v1/me', meRes.status === 200 && me.id === claims.sub, `groups: ${(me.groups || []).join(', ')}`);

const again = await exchange();
check('reusing the code is refused', again.status === 400 && (await again.json()).error === 'invalid_grant');
const after = await fetch(`${SITE}/api/v1/me`, { headers: bearer });
check('…and revokes the token it issued', after.status === 401);

const failed = results.filter(ok => !ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed.`);
console.log('Next: open https://auth.protocol-institute.org/ — "PI sign-in test (local)" should be under Connected apps.');
console.log('Disconnect it there, then run with --silent: it should fail with consent_required.');
process.exit(failed ? 1 : 0);
