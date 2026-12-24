// Pages for auth.protocol-institute.org. Plain HTML shells; all dynamic text is set with
// textContent by the scripts below (CSP: script-src 'self', no inline script).
// Bump ASSET_V when the scripts or CSS change: they are cached for 5 minutes.
const ASSET_V = '3';

function shell(env, title, main, script) {
  const site = env.SITE_ORIGIN;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>${title} — The Protocol Institute</title>
  <link rel="icon" href="${site}/assets/logo-static.png">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600&family=DM+Sans:wght@400;500&display=swap">
  <link rel="stylesheet" href="/auth.css?v=${ASSET_V}">
</head>
<body data-site="${site}">
  <div class="wrap">
    <header class="top"><a href="${site}/"><img src="${site}/assets/logo-static.png" alt=""> The Protocol Institute</a></header>
    <main>${main}</main>
  </div>
  ${script ? `<script src="${script}?v=${ASSET_V}"></script>` : ''}
</body>
</html>`;
}

export function managePage(env) {
  return shell(env, 'Passkeys', `
      <h1>Passkeys</h1>
      <p class="lede">A passkey lets you sign specific actions in apps that support Protocol Institute signing, such as BDFX.
      It stays on your device or in your password manager; the Institute keeps only its public key.</p>
      <p class="status" id="status" role="status"></p>
      <section id="signed-in" hidden>
        <p class="who">Signed in as <strong id="who"></strong></p>
        <ul class="keys" id="keys"></ul>
        <form id="add-form" class="add">
          <label for="label">Name for a new passkey</label>
          <input id="label" maxlength="80" placeholder="e.g. Laptop, Phone, 1Password">
          <button type="submit" id="add">Add passkey</button>
        </form>
        <section class="apps" id="apps-section" hidden>
          <h2>Connected apps</h2>
          <p class="meta">Apps you have let sign you in with your Protocol Institute account. Disconnecting one ends its access.</p>
          <ul class="keys" id="apps"></ul>
        </section>
        <p class="continue" id="continue" hidden><a class="button" id="continue-link" href="#">Continue →</a></p>
        <p class="back"><a id="profile-link" href="${env.SITE_ORIGIN}/members/edit">Back to your profile</a></p>
      </section>
      <section id="signed-out" hidden>
        <p>Sign in to the Protocol Institute to manage your passkeys.</p>
        <p><a class="button" id="signin-link" href="${env.SITE_ORIGIN}/members/join?return=${encodeURIComponent(env.ORIGIN + '/')}">Sign in</a></p>
      </section>`, '/passkeys.js');
}

export function signPage(env) {
  return shell(env, 'Sign an action', `
      <h1>Sign an action</h1>
      <p class="status" id="status" role="status"></p>
      <section id="request" hidden>
        <p class="lede"><strong id="client"></strong> asks you to sign this action with your passkey.</p>
        <div class="summary">
          <h2 id="title"></h2>
          <dl id="lines"></dl>
        </div>
        <p class="meta">Expires <span id="expires"></span>. Signing confirms exactly what is shown above.</p>
        <div class="actions">
          <button type="button" id="sign">Sign with passkey</button>
          <button type="button" id="cancel" class="secondary">Cancel</button>
        </div>
      </section>
      <section id="no-keys" hidden>
        <p>You have no active passkey. <a id="add-key-link" href="/">Add one</a>; you'll come back to this request afterwards.</p>
      </section>
      <section id="signed-out" hidden>
        <p>Sign in to the Protocol Institute to review this request.</p>
        <p><a class="button" id="signin-link" href="${env.SITE_ORIGIN}/members/join">Sign in</a></p>
      </section>`, '/sign.js');
}

const COMMON_JS = `
const b64u = {
  enc(buf) { const u8 = new Uint8Array(buf); let s = ''; for (const b of u8) s += String.fromCharCode(b);
    return btoa(s).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, ''); },
  dec(str) { const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
    const bin = atob(b64); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; },
};
const $ = id => document.getElementById(id);
function status(msg, isError) { const el = $('status'); el.textContent = msg || ''; el.classList.toggle('error', !!isError); }
async function api(path, opts = {}) {
  const res = await fetch(path, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...opts });
  let data = {}; try { data = await res.json(); } catch {}
  return { ok: res.ok, status: res.status, data };
}
function webauthnSupported() { return !!(window.PublicKeyCredential && navigator.credentials); }
`;

export const MANAGE_JS = COMMON_JS + `
// ?return=<url>: where to go after managing passkeys, e.g. back to a signing request or the profile editor.
// Only Institute origins are honored.
const RETURN_ORIGINS = [location.origin, document.body.dataset.site, 'https://bdfx.protocol-institute.org', 'https://bdfx-login-staging.protocol-institute.org'];
const returnTo = (() => {
  const r = new URLSearchParams(location.search).get('return');
  try { const u = new URL(r); return RETURN_ORIGINS.includes(u.origin) ? u.href : null; } catch { return null; }
})();
function returnLabel(url) {
  const u = new URL(url);
  if (u.origin === location.origin && u.pathname === '/sign') return 'Continue to the signing request →';
  if (u.origin === document.body.dataset.site) return u.pathname.startsWith('/members/dashboard') ? 'Back to your dashboard' : 'Back to the Protocol Institute';
  return 'Back to ' + u.hostname.split('.')[0].toUpperCase();
}
if (returnTo) {
  $('profile-link').href = returnTo; $('profile-link').textContent = returnLabel(returnTo);
  $('signin-link').href = document.body.dataset.site + '/members/join?return=' + encodeURIComponent(location.href);
}
function fmt(d) { return d ? new Date(d.replace(' ', 'T') + (d.endsWith('Z') ? '' : 'Z')).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : ''; }
async function load() {
  const r = await api('/api/me/passkeys');
  if (r.status === 401) { $('signed-out').hidden = false; return; }
  if (!r.ok) { status(r.data.error || 'Could not load your passkeys.', true); return; }
  $('signed-in').hidden = false;
  $('who').textContent = r.data.member.name;
  const ul = $('keys'); ul.textContent = '';
  const keys = r.data.passkeys;
  if (!keys.length) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = 'No passkeys yet.'; ul.append(li); }
  for (const k of keys) {
    const li = document.createElement('li');
    const info = document.createElement('div');
    const name = document.createElement('strong'); name.textContent = k.label || 'Passkey';
    const meta = document.createElement('p');
    meta.textContent = 'Added ' + fmt(k.created_at) + (k.last_used_at ? ' · last used ' + fmt(k.last_used_at) : '') + (k.revoked_at ? ' · revoked ' + fmt(k.revoked_at) : '');
    info.append(name, meta); li.append(info);
    if (k.revoked_at) li.classList.add('revoked');
    else {
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'secondary'; btn.textContent = 'Revoke';
      btn.addEventListener('click', () => revoke(k, btn)); li.append(btn);
    }
    ul.append(li);
  }
}
async function revoke(k, btn) {
  if (!confirm('Revoke "' + (k.label || 'Passkey') + '"? It can no longer sign anything. Signatures it already made stay valid.')) return;
  btn.disabled = true;
  const r = await api('/api/me/passkeys/' + k.id + '/revoke', { method: 'POST', body: '{}' });
  if (!r.ok) { status(r.data.error || 'Could not revoke the passkey.', true); btn.disabled = false; return; }
  status('Passkey revoked.'); load();
}
$('add-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!webauthnSupported()) { status('This browser does not support passkeys.', true); return; }
  const btn = $('add'); btn.disabled = true; status('Follow your browser\\'s prompt…');
  try {
    const o = await api('/api/me/passkeys/options', { method: 'POST', body: '{}' });
    if (!o.ok) throw new Error(o.data.error || 'Could not start.');
    const opt = o.data.options;
    const cred = await navigator.credentials.create({ publicKey: {
      ...opt, challenge: b64u.dec(opt.challenge), user: { ...opt.user, id: b64u.dec(opt.user.id) },
      excludeCredentials: opt.excludeCredentials.map(c => ({ ...c, id: b64u.dec(c.id) })),
    } });
    const body = { challenge_id: o.data.challenge_id, label: $('label').value, credential: { id: cred.id, type: cred.type, response: {
      clientDataJSON: b64u.enc(cred.response.clientDataJSON), attestationObject: b64u.enc(cred.response.attestationObject),
      transports: cred.response.getTransports ? cred.response.getTransports() : [],
    } } };
    const r = await api('/api/me/passkeys', { method: 'POST', body: JSON.stringify(body) });
    if (!r.ok) throw new Error(r.data.error || 'The passkey was not saved.');
    $('label').value = ''; status('Passkey added.'); load();
    if (returnTo) { $('continue-link').href = returnTo; $('continue-link').textContent = returnLabel(returnTo); $('continue').hidden = false; }
  } catch (err) {
    status(err.name === 'NotAllowedError' ? 'Cancelled.' : (err.name === 'InvalidStateError' ? 'This device already has a passkey here.' : err.message), true);
  } finally { btn.disabled = false; }
});
async function loadApps() {
  const r = await api('/api/me/apps');
  if (!r.ok) return;
  const ul = $('apps'); ul.textContent = '';
  for (const app of r.data.apps) {
    const li = document.createElement('li');
    const name = document.createElement('strong'); name.textContent = app.name;
    const what = document.createElement('span'); what.className = 'meta';
    what.textContent = ' ' + app.scopes.map(s => s.description).join('; ') + '. Connected ' + new Date(app.granted_at).toLocaleDateString() + '.';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'secondary'; b.textContent = 'Disconnect';
    b.addEventListener('click', async () => {
      const x = await api('/api/me/apps/' + encodeURIComponent(app.id) + '/revoke', { method: 'POST', body: '{}' });
      status(x.ok ? app.name + ' disconnected.' : (x.data.error || 'Could not disconnect.'), !x.ok); loadApps();
    });
    li.append(name, what, b); ul.append(li);
  }
  $('apps-section').hidden = !r.data.apps.length;
}
loadApps();
load();
`;

export const SIGN_JS = COMMON_JS + `
const rid = new URLSearchParams(location.search).get('r') || '';
let info = null;
function go(url) { location.href = url; }
async function load() {
  if (!/^[A-Za-z0-9_-]+$/.test(rid)) { status('This link is not a valid signing request.', true); return; }
  const r = await api('/api/sign/' + rid);
  if (r.status === 401) {
    $('signin-link').href = document.body.dataset.site + '/members/join?return=' + encodeURIComponent(location.href);
    $('signed-out').hidden = false; return;
  }
  if (!r.ok) {
    status(r.data.error || 'This signing request cannot be used.', true);
    if (r.data.code === 'wrong_member') addReturn('denied');
    if (r.data.redirect) addLink('Return to the app', r.data.redirect);
    return;
  }
  info = r.data;
  $('client').textContent = info.client.toUpperCase();
  $('title').textContent = info.summary.title;
  const dl = $('lines');
  for (const line of info.summary.lines) {
    const dt = document.createElement('dt'); dt.textContent = line.label;
    const dd = document.createElement('dd'); dd.textContent = line.value;
    dl.append(dt, dd);
  }
  $('expires').textContent = new Date(info.expires_at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  $('request').hidden = false;
  if (!info.allow_credentials.length) {
    $('sign').hidden = true; $('no-keys').hidden = false;
    $('add-key-link').href = '/?return=' + encodeURIComponent(location.href);
  }
}
function addLink(text, href) { const p = document.createElement('p'); const a = document.createElement('a'); a.href = href; a.textContent = text; p.append(a); $('status').after(p); }
function addReturn() {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'secondary'; b.textContent = 'Return to the app';
  b.addEventListener('click', async () => { const r = await api('/api/sign/' + rid + '/cancel', { method: 'POST', body: '{}' }); if (r.data.redirect) go(r.data.redirect); });
  $('status').after(b);
}
$('sign').addEventListener('click', async () => {
  if (!webauthnSupported()) { status('This browser does not support passkeys.', true); return; }
  const btn = $('sign'); btn.disabled = true; status('Follow your browser\\'s prompt…');
  try {
    const cred = await navigator.credentials.get({ publicKey: {
      challenge: b64u.dec(info.challenge), rpId: info.rp_id, userVerification: 'required', timeout: 120000,
      allowCredentials: info.allow_credentials.map(c => ({ ...c, id: b64u.dec(c.id) })),
    } });
    const body = { credential: { id: cred.id, type: cred.type, response: {
      authenticatorData: b64u.enc(cred.response.authenticatorData), clientDataJSON: b64u.enc(cred.response.clientDataJSON),
      signature: b64u.enc(cred.response.signature), userHandle: cred.response.userHandle ? b64u.enc(cred.response.userHandle) : null,
    } } };
    const r = await api('/api/sign/' + rid, { method: 'POST', body: JSON.stringify(body) });
    if (!r.ok) throw new Error(r.data.error || 'The signature was not accepted.');
    status('Signed. Returning to the app…'); go(r.data.redirect);
  } catch (err) {
    status(err.name === 'NotAllowedError' ? 'Cancelled or timed out. You can try again.' : err.message, true);
    btn.disabled = false;
  }
});
$('cancel').addEventListener('click', async () => {
  const r = await api('/api/sign/' + rid + '/cancel', { method: 'POST', body: '{}' });
  if (r.data.redirect) go(r.data.redirect); else status(r.data.error || 'Could not cancel.', true);
});
load();
`;

export function consentPage(env) {
  return shell(env, 'Sign in to an app', `
      <h1>Sign in with the Protocol Institute</h1>
      <p class="status" id="status" role="status"></p>
      <section id="request" hidden>
        <p class="lede"><strong id="client"></strong> wants to sign you in with your Protocol Institute account.</p>
        <p class="who">Signed in as <strong id="who"></strong></p>
        <div class="summary">
          <h2>It will be able to</h2>
          <ul id="scopes"></ul>
        </div>
        <p class="meta">You will return to <span id="origin"></span>. You can disconnect the app later from your
          <a href="/">passkeys and apps page</a>.</p>
        <div class="actions">
          <button type="button" id="allow">Allow</button>
          <button type="button" id="deny" class="secondary">Cancel</button>
        </div>
      </section>`, '/consent.js');
}

export function errorPage(env, message) {
  return shell(env, 'Sign-in problem', `
      <h1>This sign-in can't continue</h1>
      <p class="status error">${message.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])}</p>
      <p><a href="${env.SITE_ORIGIN}/">Go to the Protocol Institute</a></p>`, null);
}

export const CONSENT_JS = COMMON_JS + `
const rid = new URLSearchParams(location.search).get('r') || '';
async function load() {
  if (!/^[A-Za-z0-9_-]+$/.test(rid)) { status('This link is not a valid sign-in request.', true); return; }
  const r = await api('/api/oauth/requests/' + rid);
  if (r.status === 401) { location.href = document.body.dataset.site + '/members/join?return=' + encodeURIComponent(location.href); return; }
  if (!r.ok) { status(r.data.error || 'This sign-in request cannot be used.', true); return; }
  $('client').textContent = r.data.client.name;
  $('who').textContent = r.data.member.name;
  $('origin').textContent = r.data.redirect_origin;
  for (const s of r.data.scopes) { const li = document.createElement('li'); li.textContent = s.description; $('scopes').append(li); }
  $('request').hidden = false;
}
async function decide(decision) {
  $('allow').disabled = $('deny').disabled = true;
  const r = await api('/api/oauth/requests/' + rid, { method: 'POST', body: JSON.stringify({ decision }) });
  if (r.ok && r.data.redirect) { status(decision === 'allow' ? 'Signing you in…' : 'Returning to the app…'); location.href = r.data.redirect; return; }
  status(r.data.error || 'Something went wrong.', true);
}
$('allow').addEventListener('click', () => decide('allow'));
$('deny').addEventListener('click', () => decide('deny'));
load();
`;

export const AUTH_CSS = `
*,*::before,*::after{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;background:#FAFAF7;color:#1A1A1A;font:16px/1.6 'DM Sans',system-ui,sans-serif}
.wrap{max-width:640px;margin:0 auto;padding:24px 20px 64px}
.top a{display:inline-flex;align-items:center;gap:10px;color:#1A1A1A;text-decoration:none;font-family:'Cormorant Garamond',serif;font-size:20px}
.top img{width:28px;height:28px}
h1{font-family:'Cormorant Garamond',serif;font-weight:600;font-size:40px;margin:32px 0 12px}
h2{font-family:'Cormorant Garamond',serif;font-weight:600;font-size:26px;margin:0 0 12px}
a{color:#2A6B6B}
.lede{color:#333}
.status{min-height:1.6em;color:#2A6B6B}.status.error{color:#9B2C2C}
.keys{list-style:none;padding:0;margin:16px 0 24px;border-top:1px solid #E2E2DC}
.keys li{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:12px 0;border-bottom:1px solid #E2E2DC}
.keys li p{margin:2px 0 0;font-size:14px;color:#666}.keys li.revoked{opacity:.55}.keys li.empty{color:#666}
.add{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.add label{width:100%;font-size:14px;color:#444}
input{flex:1;min-width:200px;padding:9px 12px;border:1px solid #CFCFC8;border-radius:4px;font:inherit;background:#fff}
button,.button{display:inline-block;padding:9px 18px;border:1px solid #2A6B6B;border-radius:4px;background:#2A6B6B;color:#fff;font:inherit;cursor:pointer;text-decoration:none}
button.secondary{background:transparent;color:#2A6B6B}button:disabled{opacity:.5;cursor:default}
.summary{border:1px solid #E2E2DC;background:#fff;border-radius:6px;padding:20px 24px;margin:16px 0}
.summary dl{display:grid;grid-template-columns:max-content 1fr;gap:6px 20px;margin:0}
.summary dt{color:#666}.summary dd{margin:0;font-weight:500;overflow-wrap:anywhere}
.meta{font-size:14px;color:#666}.actions{display:flex;gap:12px;margin-top:20px}
.back{margin-top:32px;font-size:14px}.continue{margin-top:24px}
`;
