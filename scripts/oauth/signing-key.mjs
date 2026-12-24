// Make or rotate the OIDC ID-token signing key (Node 22+). Never prints key material.
//
//   node scripts/oauth/signing-key.mjs new      # first key
//   node scripts/oauth/signing-key.mjs rotate   # new key signs; the previous stays published (keep for a day, then `retire`)
//   node scripts/oauth/signing-key.mjs retire   # drop every key but the newest
//
// Writes OIDC_SIGNING_KEYS (a JSON array of private P-256 JWKs, newest first) into the PI key
// store ../../.env.keys (relative to the repo), then prints the command that sets the Worker secret.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const store = fileURLToPath(new URL('../../../.env.keys', import.meta.url));
const NAME = 'OIDC_SIGNING_KEYS';
const mode = process.argv[2];
if (!['new', 'rotate', 'retire'].includes(mode)) { console.error('usage: signing-key.mjs new|rotate|retire'); process.exit(2); }

const text = readFileSync(store, 'utf8');
const line = text.split('\n').find(l => l.startsWith(NAME + '='));
let keys = line ? JSON.parse(line.slice(NAME.length + 1).replace(/^'|'$/g, '')) : [];
if (mode === 'new' && keys.length) { console.error(`${NAME} already exists; use rotate`); process.exit(1); }
if (mode !== 'new' && !keys.length) { console.error(`no ${NAME} yet; use new`); process.exit(1); }

if (mode === 'retire') keys = keys.slice(0, 1);
else {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const { kty, crv, x, y, d } = await crypto.subtle.exportKey('jwk', pair.privateKey);
  const kid = new Date().toISOString().slice(0, 10) + '-' + crypto.randomUUID().slice(0, 8);
  keys = [{ kid, kty, crv, x, y, d }, ...keys];
}
const value = `${NAME}='${JSON.stringify(keys)}'`;
writeFileSync(store, line ? text.replace(line, value) : text.replace(/\n?$/, '\n') + value + '\n');
console.log(`${NAME} updated in the PI key store: ${keys.length} key(s), signing kid ${keys[0].kid}.`);
console.log('Set the Worker secret from it (from auth/):');
console.log(`  grep '^${NAME}=' ../../.env.keys | cut -d= -f2- | sed "s/^'//; s/'$//" | npx wrangler secret put ${NAME}`);
