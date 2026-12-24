// Register an app with PI's OpenID Connect provider (Node 22+). Never prints the secret.
//
//   node scripts/oauth/register-client.mjs <client_id> "<Name>" <redirect_uri>[,<redirect_uri>…] "<scopes>" "<owner>"
//   e.g. node scripts/oauth/register-client.mjs bdfx-staging "BDFX (staging)" \
//          https://bdfx-login-staging.protocol-institute.org/auth/callback "openid profile pi:self:read" "BDFX maintainers"
//
// Appends OIDC_CLIENT_SECRET_<CLIENT_ID> to the PI key store (../.env.keys) and writes the INSERT
// to a SQL file to run with wrangler. Give the secret to the app's maintainers through their own
// secret store, never in chat. Register in ../admin/keys.md too.
import { readFileSync, writeFileSync, appendFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [clientId, name, uris, scopes, owner] = process.argv.slice(2);
const KNOWN = ['openid', 'profile', 'pi:self:read'];
const fail = m => { console.error(m); process.exit(2); };
if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(clientId || '')) fail('client_id: 2-40 of a-z, 0-9, -');
if (!name) fail('name required');
const redirectUris = (uris || '').split(',').filter(Boolean);
if (!redirectUris.length || !redirectUris.every(u => { try { const x = new URL(u); return (x.protocol === 'https:' || x.hostname === 'localhost') && !x.hash; } catch { return false; } })) {
  fail('redirect_uri: https (or http://localhost), no fragment');
}
const scopeList = (scopes || '').split(' ').filter(Boolean);
if (!scopeList.includes('openid') || !scopeList.every(s => KNOWN.includes(s))) fail(`scopes: include openid; known: ${KNOWN.join(' ')}`);

const store = fileURLToPath(new URL('../../../.env.keys', import.meta.url));
const varName = 'OIDC_CLIENT_SECRET_' + clientId.toUpperCase().replace(/-/g, '_');
if (readFileSync(store, 'utf8').split('\n').some(l => l.startsWith(varName + '='))) fail(`${varName} already in the key store`);
const secret = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
const hash = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret))).toString('hex');
appendFileSync(store, `${varName}=${secret}\n`);

const q = s => `'${String(s).replace(/'/g, "''")}'`;
const sql = `INSERT INTO oauth_clients (client_id, name, secret_hash, redirect_uris, scopes, owner) VALUES (${q(clientId)}, ${q(name)}, ${q(hash)}, ${q(JSON.stringify(redirectUris))}, ${q(scopeList.join(' '))}, ${q(owner || '')});\n`;
const file = join(mkdtempSync(join(tmpdir(), 'oauth-client-')), `${clientId}.sql`);
writeFileSync(file, sql);
console.log(`Secret stored as ${varName} in the PI key store.`);
console.log(`Register the client:  npx wrangler d1 execute pi-members --remote --file ${file}`);
