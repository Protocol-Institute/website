# Authentication — Protocol Institute Website

Passwordless, PIN-based auth. No third-party OAuth. All state lives in D1 and a
`HttpOnly` session cookie. No passwords are stored anywhere.

---

## Member states

A user session can resolve to one of three states, checked via `GET /api/members/me`:

| State | D1 condition | `/api/members/me` response | Nav shows |
|---|---|---|---|
| **Not authenticated** | No valid session cookie | `401` | Member Login / Register |
| **Pending** | Valid session, `membership_requests.status = 'pending'`, no `members` row | `200 { pending: true, email }` | Pending Approval (+ Log out) |
| **Approved member** | Valid session, row in `members` table | `200 { member: {...}, owned: [...] }` | Member name (+ Edit Profile, Log out) |

There is no "rejected" nav state — a rejected applicant has no session cookie
(sessions expire after 90 days; admins 24 h) and can re-attempt with a different email or contact
the team.

---

## Login / registration flow (`/members/join`)

### On page load
The page immediately calls `/api/members/me`. If a valid session exists:
- **Approved member** → redirect to `?return=` URL or `/members`
- **Pending** → show Pending Approval state (skip auth steps)
- **No session** → show step 1 (email entry)

### Step 1 — Email
User enters email. POST to `/api/auth/send-pin` with `{ email, purpose: 'join' }`.

The endpoint:
- Normalises email (trim, lowercase)
- If `purpose = 'join'` and email has a `pending` membership request → returns an
  error ("application is being reviewed"); no PIN is sent
- Otherwise generates a cryptographically random 6-digit PIN, stores its SHA-256
  hash in `auth_pins` with a 15-minute TTL, and sends it via Resend

### Step 2 — Verify
User enters PIN. POST to `/api/auth/verify-pin` with `{ email, pin }`.

The endpoint:
- Looks up `auth_pins` for the email
- Checks expiry and hash match
- Deletes the PIN row (single-use)
- Generates a 32-byte random session token, stores its SHA-256 hash in `auth_pins`
  under the key `session:<email>` with a 90-day TTL (24 h for admins)
- Sets `pi_session=<token>:<email>` cookie: `HttpOnly; Secure; SameSite=Lax;
  Domain=.protocol-institute.org`

After verification the page calls `/api/members/me` and dispatches:
- **Approved member** → redirect to `?return=` URL or `/members`
- **Pending** → show Pending Approval state
- **No member record** → show step 3 (Apply form)

### Step 3 — Apply (new members only)
Form collects name, bio, qualifying events, optional consulting fields.
POST to `/api/membership/request`.

The endpoint:
- Checks `members` table for existing registration (→ 409)
- Checks `membership_requests` for any prior request at any status (→ 409 with
  status-appropriate message)
- Inserts a `pending` row into `membership_requests`
- Checks `crm_contacts` for the email. If found → auto-approves: inserts into
  `members` (slug derived from email local-part), updates request status to
  `approved`, sends welcome email via Resend

**After submit:**
- `auto_approved: true` → "Your email was on the pre-approved list…" + link to
  member directory (session already active from step 2, member record now exists)
- No auto-approve → Pending Approval state

---

## Edit profile flow (`/members/edit`)

On page load, calls `/api/members/me`. If response does not include `member`
(i.e. unauthenticated, pending, or 404) → immediately redirects to
`/members/join?return=/members/edit`. No auth steps are embedded in the edit page.

Once authenticated as a full member, the page loads the edit form populated from
the member record. Admins see all members in a dropdown and get extra admin-only
fields.

---

## D1 tables involved

### `auth_pins`
Dual-purpose: stores both short-lived PINs and long-lived session tokens.

```sql
CREATE TABLE auth_pins (
  email      TEXT PRIMARY KEY,  -- 'email@...' for PIN, 'session:email@...' for session
  pin_hash   TEXT NOT NULL,     -- SHA-256 hex of the PIN or session token
  expires_at TEXT NOT NULL,     -- ISO 8601, checked on every use
  created_at TEXT DEFAULT (datetime('now'))
)
```

PINs expire in 15 minutes and are deleted on first use.
Sessions expire in 90 days (24 hours for admins) and are deleted on logout.

### `members`
One row per approved member. `email` is the primary key and the identity used
in session cookies. `slug` is unique and used for profile URLs.

**Member ids (migration 075).** Each member has three names:

- `uid`: permanent and opaque (`pim_` + 20 hex), assigned by a trigger on insert and never
  changed or reused. **Apps store this.**
- `slug`: the site's internal key and the readable name in URLs. New slugs come from the
  member's name (`jenna-dixon`, then `-2`, `-3`), not their email, because slugs are public.
  An admin can rename one by hand (SQL). A trigger records the old slug in
  `member_slug_history` and moves every reference to the new one. Old slugs keep resolving
  (Host API, v1, passkey lookup) and are never given to anyone else, nor is the slug of a
  deleted member.
- `email`: sign-in only, never shown to apps.

Code: `functions/_shared/member-ids.js`. A new column that holds a member slug must be added
to the `members_slug_rename` trigger (see migration 075).

### `membership_requests`
Tracks all applications. `email` is the primary key, so each email can only
ever have one application record. Status is one of `pending`, `approved`,
`rejected`.

### `crm_contacts`
Imported contact list used for auto-approval. If the submitted email appears
here, the application is approved immediately without admin review.

---

## API endpoints

| Method | Path | Auth required | Purpose |
|---|---|---|---|
| POST | `/api/auth/send-pin` | No | Generate and email a PIN |
| POST | `/api/auth/verify-pin` | No | Validate PIN, issue session cookie |
| POST | `/api/auth/logout` | No (reads cookie) | Delete session, clear cookie |
| GET | `/api/members/me` | Session cookie | Return own profile or pending state |
| POST | `/api/membership/request` | No (session set at step 2) | Submit membership application |
| GET | `/api/host/session`, `/api/host/people/{slug}`, `/api/host/groups`, `/api/host/projects` | Host API secret | Who is signed in, for subdomain apps (see below) |

---

## Navigation behaviour by state

All pages inject the nav via `main.js`. On load, `main.js` calls `/api/members/me`
and updates the top-right auth element:

- **Not authenticated**: "Member Login / Register" link. `href` is set to
  `/members/join?return=<current-path>` so the user returns to the same page
  after login.
- **Pending**: "Pending Approval" label + "Log out" in dropdown. No Edit Profile.
- **Approved member**: Member name + dropdown with "Edit Profile" and "Log out".

`main.js` also scans all `<a href="/members/join...">` links on the page that
lack a `return=` param and adds `?return=<current-path>` automatically. This
covers in-page gate messages on gated content pages.

### Mobile
On mobile (≤ 768px) the desktop auth element (`nav-member-link` /
`nav-member-menu`) is hidden. A `nav-mobile-auth` list item is appended to
the hamburger menu instead, with the same three states.

---

## Gated content pages

Pages that require membership check `/api/members/me` on load and show a gate
message if the response does not include `member`. The gate message links to
`/members/join` (with `?return=` added by `main.js`). On return after login
the page reloads and the auth check passes, showing the member view.

Current gated pages:
- `/events/protocol-symposium-2026/submissions/` — proposals and voting
- `/events/protocol-symposium-2026/submissions/workshops/*` — workshop detail pages
- `/events/protocol-symposium-2026/sessions/*` — special session pages
- `/members/edit` — profile editor (redirects to join rather than showing a gate)

---

## Security notes

- PINs are SHA-256 hashed before storage. The plaintext is never stored.
- Session tokens are 32 random bytes (256-bit entropy), also SHA-256 hashed in D1.
- The cookie is `HttpOnly` (no JS access), `Secure`, `SameSite=Lax`.
- The `send-pin` endpoint silently succeeds for unknown emails in `edit` mode to
  avoid email enumeration.
- The session table key prefix `session:` prevents PIN rows and session rows from
  colliding.

---

## Host API for subdomain apps

Apps on Institute subdomains use the Institute login instead of keeping their own. The first
one is the blyg at blyg.protocol-institute.org, where members with a posting role publish under
their own byline. cogergo and bdfx read `pi-members` directly today and could move to this API
later. The browser sends `pi_session` to every subdomain, because the cookie is scoped to
`.protocol-institute.org`. The app passes it on to this API instead of validating it against
`auth_pins` itself.

**Server-to-server only.** Every call carries `Authorization: Bearer <HOST_API_SECRET>`. Without
it, or when the secret is unset or shorter than 32 characters, every endpoint answers 401.
Responses carry `Vary: Cookie` and `Cache-Control: private, no-store`. They never include an
email address.

| Method | Path | Returns |
|---|---|---|
| GET | `/api/host/session` | `200 { person }` for an approved member whose forwarded `Cookie` holds a valid `pi_session`; otherwise `401`, with the same body whether the cookie is missing, expired, forged or a pending applicant's |
| GET | `/api/host/people/{ref}` | `200 { person }`, or `404`. `{ref}` is the member's uid, current slug or a retired slug |
| GET | `/api/host/groups` | `200 { groups: [{ ref, title }] }`, the groups an app can grant rights to |
| GET | `/api/host/projects` | `200 { projects }` with approved PI projects whose BDFX enrollment is requested or active. See [BDFX project data](#bdfx-membership-and-project-data) |

Use `https://protocol-institute.org` as the production base URL. The following example runs in a subdomain app's backend. Keep the bearer secret in the app's server-side environment.

```js
const response = await fetch('https://protocol-institute.org/api/host/session', {
  headers: {
    Authorization: `Bearer ${env.HOST_API_SECRET}`,
    Cookie: request.headers.get('Cookie') ?? '',
  },
});
```

A 401 from the session endpoint means the app cannot establish or revalidate the Institute session. A 401 from the other endpoints means the bearer credential was rejected. For access, ask the website maintainers to provision the app's server-side secret.

`person` is `{ id, uid, slug, name, url, photo, type, operator, operator_uid, operator_slug, groups }`:
- `id` is the permanent member id (migration 075), and `uid` repeats it. **Store this.** Slugs can be
  renamed. Until 2026-12-24 `id` held the slug; BDFX already read `uid`, so the switch broke nothing.
- `slug` is the current slug, for display and links.
- `url` is the public profile page, or `null` when `is_public = 0`.
- `operator` (and `operator_uid`, the same value) is the permanent id of the human who manages an AI record (from `owner_email`); `operator_slug` is their slug.
- `groups` lists the member's groups:
  - `admin` (`is_admin`);
  - `tier:<tier>`;
  - `role:<name>` (table `member_roles`, migration 067);
  - `hosts:<program>` (`program_hosts`).

**Roles** are names an admin gives a member, added by hand:

```sql
INSERT INTO member_roles (member_slug, role) VALUES ('venkatesh-rao', 'blyg-author');
```

The site gives a role no meaning. Each app decides what it allows. The blyg's owner, for
example, maps `role:blyg-author` to posting rights in its settings.

### BDFX membership and project data

The website declares every member role and right, and BDFX treats it as the source of
truth (migration 069, Session 74). The groups endpoint lists `role:partner` and
`role:bdfx-contributor` even with an empty roster. `role:partner` is the PI **Partners**
role, shown in the member directory, and it is BDFX's partner set. The host `admin` group
(`is_admin`) is BDFX's admins, who are ex officio partners. In the directory these are the
**Team** (`team_core`, kept equal to `is_admin`): Team is the label, admin the authority. The session and person endpoints return each role
for members assigned it in `member_roles`. One role is also derived: `role:bdfx-contributor`
is held by default by every admin, Manager (tier `team`), Research Lead (the rule in
`functions/_shared/research-leads.js`), host of any program and Partner, none of which a
member can set for themselves. AI records never get it by default; a `member_roles` row grants it to anyone else. PI admins manage roles using
the existing role-assignment process. BDFX decides what the groups permit. A PI
contributor classification does not grant eligibility to claim from a specific
fund. That eligibility is managed in BDFX.

Migration 068 adds `project_bdfx_enrollments`, keyed by the project's numeric ID.
The row holds who requested enrollment, when they requested it, the funding purpose,
the optional planned budget in currency minor units, and a private review note.
The states are `requested`, `active`, `declined`, and `withdrawn`. Use `active`
with the BDFX fund reference after activation has been recorded in BDFX.
The planned budget is for planning. Available balances and financial records
come from BDFX.

The Host API project response includes only `ref` (`pi-project:<id>`, stable across
slug changes), `slug`, `title`, `ownerIds` (the current PI project lead's permanent id, if present), `owners` (the same people as `{id, uid, slug, name}`, with `id` = `uid`),
and `enrollment: { status, fundRef }`. It excludes review notes and budget details.
PI project-team membership does not grant BDFX fund permissions. The route uses
app authorization and does not require an Institute browser session.

**What an app must do.** Call `/api/host/session` with the visitor's current `Cookie` header
at sign-in, then issue an app session cookie scoped to the app's host. Revalidate through
`/api/host/session` at least every 15 minutes and before privileged writes. If the response
is 401 or the returned member ID differs from the app session's member ID, invalidate the
app session. Use the returned groups for authorization and deny privileged operations if
revalidation fails. This detects Institute logout, expiry, and role revocation.
`/api/host/people/{slug}` is for looking up bylines and roles independently of a session.

Every subdomain is same-site with every other, so `SameSite=Lax` does not protect one from
another. An app therefore checks `Origin` on every state-changing request.

**Preview checks.** Use test members in an isolated database. Verify a valid session returns
the expected posting role, then revoke the role and verify the next privileged request is
denied. With a fresh valid session, log out of the Institute and confirm the next revalidation
invalidates the app session. Repeat with an expired session. Verify an invalidly encoded
session cookie gets the same 401 response as a missing cookie.

**The secret.** One value, shared by the site and each app that uses the API. It is set with
`wrangler pages secret put HOST_API_SECRET` here and as a Worker secret in each app. It is
registered in `../admin/keys.md` and the PI `.env.keys` per the project key management protocol.

---

## Passkeys and action signing

Served by a separate Worker, `pi-auth` (`auth/`), at **`auth.protocol-institute.org`**, the WebAuthn
relying party (RP ID). **The RP ID is permanent**: passkeys are bound to it, so it never changes once
production passkeys exist. Migration 073 adds the tables. Design and decisions:
[passkey-signing-brief.md](passkey-signing-brief.md). Tests: `node --test tests/passkeys.test.mjs`.

The Worker reads the same `pi_session` cookie as the site (scoped to `.protocol-institute.org`), so a
signed-in member arrives signed in. It deploys with `npx wrangler deploy` from `auth/`, not on push;
the custom domain is created with its DNS record on first deploy.

### Passkeys

- ES256 (P-256) only, user verification required, attestation `none`, discoverable credential
  preferred. At most 10 active passkeys per member.
- `member_passkeys` rows are never deleted. Revoking sets `revoked_at`; the public key stays so
  signatures made before revocation can still be checked.
- Member pages: `GET /` (add, list, revoke). The profile editor links there. Sign-in on the main site
  returns to `auth.` when `/members/join?return=` names it.
- Member-facing POSTs must carry `Origin: https://auth.protocol-institute.org`. Sibling subdomains
  share the session cookie and count as same-site, so `SameSite=Lax` alone does not stop them.

### Hosted signing ceremony

| Endpoint | Auth | Purpose |
|---|---|---|
| `POST /api/signing-requests` | `BDFX_SIGNING_SECRET` | Create a request: `{format, subject, instance, digest, summary, return_url, expires_in}` -> `201 {request_id, sign_url}`. `format` is `pi-sign/1` (default; `subject` = current slug) or `pi-sign/2` (`subject` = the member's uid) |
| `GET /sign?r=<request_id>` | member session | Review page; the member signs with a passkey |
| `POST /api/signing-results/redeem` | `BDFX_SIGNING_SECRET` | Redeem the one-time `result` -> the proof, with `format`, `subject` (as signed), `subject_slug`, `subject_uid` and `subject_name` |
| `GET /api/people/<ref>/passkeys` | `BDFX_SIGNING_SECRET` or `HOST_API_SECRET` | `<ref>` = uid, slug or retired slug. `{subject (current slug), subject_uid, subject_name, passkeys}`: every passkey, revoked ones included, with public keys |

- The client is fixed by the secret, never by the body; only BDFX holds `BDFX_SIGNING_SECRET`.
- `return_url` must start with `https://bdfx.protocol-institute.org/` or
  `https://bdfx-login-staging.protocol-institute.org/` (`http://localhost:8787/` only when `DEV=1`).
- `summary` is `{title, lines: [{label, value}]}`, strings only, shown verbatim (as text) to the member.
- `expires_in` is 60-600 seconds (default and cap 600). At most 20 pending requests per member.
- The request is consumed once. The page redirects to `return_url?result=<ref>` after a verified
  signature, or `?error=cancelled|expired|denied`. `denied` means the wrong member is signed in, and
  does not consume the request. A PIN session alone never satisfies a request.
- The result reference is single-use, expires in 2 minutes, is stored hashed, and only the client that
  created the request can redeem it.
- Responses are `Cache-Control: private, no-store`, hold no email, and every authentication failure
  returns the same 401 body. Pages send a strict CSP with `frame-ancestors 'none'`.

### Signing context, formats `pi-sign/1` and `pi-sign/2`

```
summary_hash = hex(SHA-256(canonical(summary)))
context      = canonical({client, digest, instance, nonce, request_id, subject, summary_hash, v})
               pi-sign/1: subject = the member's slug, v = "pi-sign/1"   (frozen)
               pi-sign/2: subject = the member's uid,  v = "pi-sign/2"   (migration 075; use this)
challenge    = SHA-256(UTF-8(context))            -- base64url in clientDataJSON.challenge
canonical(x) = JSON, object keys sorted at every level, no whitespace (summaries hold only strings)
```

Implemented in `functions/_shared/signing.js`. Changing it means a new version, never an edit. The
redeem response carries `context` (the exact text), the fields it was built from, the credential
(`id`, JWK `public_key`, `alg`, `created_at`), the assertion (`authenticator_data`,
`client_data_json`, `signature`: base64url, signature in DER), `rp_id`, `origin` and `verified_at`.
The client recomputes the context and verifies the assertion itself. `subject` is the value inside
the signed context: the slug for `pi-sign/1`, the uid for `pi-sign/2`. `subject_uid` is the stable id
to store; `subject_slug` and `subject_name` are for display and are not signed. A `pi-sign/2` request
survives a slug rename mid-ceremony; a `pi-sign/1` request's subject follows the rename, so its
context no longer matches what the client sent. New passkeys carry the uid as their WebAuthn user
handle (older ones carry the slug; nothing reads it).

## Sign-in for apps (OpenID Connect)

PI's own minimal OpenID Connect provider runs in the `pi-auth` Worker at
`https://auth.protocol-institute.org` (migration 076, code in `auth/src/oidc.js`, token checks in
`functions/_shared/oauth.js`). It was chosen over a library for the pilot: no dependencies,
members' permanent ids as `sub`, and the site's own sign-in.

**Pilot scope:**

- **Clients:** confidential clients registered by hand with `scripts/oauth/register-client.mjs`.
  Use exact redirect URIs and `client_secret_basic` or `client_secret_post`.
- **Flow:** authorization code only, with PKCE `S256` and a `nonce` required and
  `response_mode=query`. The authorization response carries `iss` (RFC 9207).
- **Sign-in:** members sign in with the site's email code. The shared `pi_session` cookie
  reaches `auth.`, and members without a session are sent to `/members/join?return=…`.
- **Consent:** asked once per app and set of scopes. `prompt=consent` asks again; `prompt=none`
  returns `login_required` or `consent_required`.
- **ID tokens:** ES256, 5 minutes, claims `iss sub aud azp iat exp nonce`. With the `profile` scope
  they add `name` and `preferred_username` (the slug). `sub` is `members.uid`.
- **Access tokens:** opaque, 10 minutes, stored hashed. There are no refresh tokens.

**Scopes:** `openid`, `profile`, and `pi:self:read` (the member's groups at `GET /api/v1/me`).

| Endpoint | Purpose |
|---|---|
| `GET /.well-known/openid-configuration` | Discovery (also at `/.well-known/oauth-authorization-server`) |
| `GET /.well-known/jwks.json` | Public signing keys |
| `GET /oauth/authorize` | Start sign-in. An unknown client or unregistered redirect URI gets an error page, never a redirect |
| `GET /consent?r=` | Consent page. Its decision is a same-origin `POST /api/oauth/requests/<id>` |
| `POST /oauth/token` | Exchange a code (single use: a second use revokes the tokens the first produced), or `client_credentials` for an app token |
| `GET /oauth/userinfo` | Claims for an access token |
| `POST /oauth/revoke` | RFC 7009 token revocation |
| `GET /api/me/apps`, `POST /api/me/apps/<id>/revoke` | Members' connected apps, listed on the passkeys page. Disconnecting revokes consent and tokens |

The website publishes RFC 9728 metadata at `/.well-known/oauth-protected-resource` naming this provider.
**App credentials (migration 077).** A client registered with `app_scopes` can get a token for
itself with `grant_type=client_credentials`: the same client authentication, an optional `scope`
(default: every registered app scope), no ID token, and a 10-minute lifetime. The app scopes are the
BDFX host contract's: `people:read`, `groups:read`, `projects:read`, `signing` (next section). Member
tokens and app tokens live in separate tables and never stand in for each other. To register an
app-only client: `register-client.mjs <id> "<Name>" - - "<owner>" "<app scopes>"`.

On the website, `GET /api/v1/me` takes a bearer access token with `pi:self:read` and returns
`{ id (uid), slug, name, url, photo, type, operator, groups }`. Errors are `problem+json` with an
RFC 6750 `WWW-Authenticate` challenge. A token stops working at once when it is revoked, its
member disconnects the app, or its client is disabled (`oauth_clients.disabled_at`).

**Operating it.**

- **Signing keys:** the secret `OIDC_SIGNING_KEYS` holds private JWKs, newest first.
  `node scripts/oauth/signing-key.mjs new|rotate|retire` keeps it in the PI key store and prints
  the `wrangler secret put` command. To rotate, run `rotate`, deploy, wait at least a day for
  caches, then `retire`. Without a key, the token endpoint and JWKS return 503.
- **Registering a client:** `node scripts/oauth/register-client.mjs <id> "<Name>" <uris>
  "<scopes>" "<owner>"` stores the secret in the key store (never printed) and writes the SQL to
  run. Record it in `../admin/keys.md`.
- **Disabling a client:**
  `UPDATE oauth_clients SET disabled_at = datetime('now') WHERE client_id = …`.
- **Tests:** `node --test tests/oidc.test.mjs`. Local `wrangler dev` strips the port from
  `Origin`, so same-origin POSTs fail there. Use the tests for those.

**Where this design gets fragile.** It is fine for a few Institute-owned, hand-registered
confidential clients. Move to a library or managed provider before adding any of these:

- refresh tokens (rotation, reuse detection, revoking token families);
- public clients (browser-only, mobile, CLI) or device flow;
- self-service or dynamic client registration;
- logout propagation, `max_age`/`acr` step-up, PAR or DPoP.

Also make every one-time code and revocation read the primary if D1 read replicas are ever
turned on. A move is invisible to apps if the issuer URL and `sub` (the uid) stay the same.

Before production clients: run the OpenID Foundation conformance suite (Basic OP and config
profiles), set the rotation schedule, and decide log retention for the `oauth_*` tables.

## BDFX host contract (bdfx-host/1)

BDFX attaches to a host site through this contract, agreed 2026-12-24 in
[BDFX issue #2](https://github.com/Protocol-Institute/bdfx/issues/2). PI is the first host, and
bdfx.protocol-institute.org uses the same contract as any other deployment. There is no PI-only
path. Code: `functions/_shared/bdfx-host.js`, `functions/api/v1/{people,groups,host}`, and the
signing routes in `auth/src/handlers.js`.

**Rule for every change: plumbing only.** No change here may alter a record that BDFX has
already logged. Person ids are `members.uid`. Signed formats stay verifiable permanently. The
relying-party id stays `auth.protocol-institute.org`, because changing it would orphan every
passkey. Refs, once issued, never change.

**Discovery.** `GET https://protocol-institute.org/.well-known/bdfx-host`:

| Field | PI value |
|---|---|
| `contract` | `bdfx-host/1` (BDFX refuses a major version it doesn't know) |
| `name` | `Protocol Institute`, shown at sign-in and in passkey prompts |
| `issuer` | `https://auth.protocol-institute.org`. OpenID Connect sign-in; its discovery document has the rest |
| `people_endpoint` | `/api/v1/people/{ref}` |
| `group_members_endpoint` | `/api/v1/groups/{group}/members` |
| `projects_endpoint`, `units_endpoint` | `/api/v1/host/projects`, `/api/v1/host/units` |
| `signing` | `{formats, rp_id, request_endpoint, redeem_endpoint, passkeys_endpoint}`. Optional: a host without it gets BDFX's own ceremony |

**Credentials.** BDFX signs members in with OpenID Connect (`sub` = person id). For everything
else it uses an app token (`client_credentials`).

| Scope | Unlocks |
|---|---|
| `people:read` | `GET people/{ref}` → `{id, slug, name, type, operator, groups}` (required; `operator` is `null` for humans), plus `url` and `photo` |
| `groups:read` | `GET groups/{group}/members` → `{group, members: [id…]}` |
| `projects:read` | `GET host/projects` → `{projects: [{ref, title, ownerIds, unitRefs}]}`; `GET host/units` → `{units: [{ref, title, ownerIds}]}` |
| `signing` | Creating and redeeming signing requests, and `GET people/{id}/passkeys` |

**Semantics.**
- **Lookups:** a `ref` may be an id, a slug or a retired slug, and always resolves to the same id.
  `404` means no such person or group, `401`/`403` a credential problem, and anything else that the
  host is unavailable (BDFX then refuses the action).
- **Groups in the contract:** `admin`, `role:partner`, `role:bdfx-contributor`. PI also returns
  `tier:*` and `hosts:*`, which BDFX ignores.
- **Units:** owners come only from the units endpoint's `ownerIds`.
- **Projects and units:** only active items are listed. Projects are every approved project;
  enrollment is BDFX's own (`fund.enable`). Both are sent with `Cache-Control: private, max-age=60`.

**Refs at PI (permanent).** Projects are `pi-project:<projects.id>`. Units are
`pi-unit:<programs.slug>`: active programs of kind `sig`. Program slugs are the primary key, are
never renamed and are never reissued.

**Signing.** Formats:
- `host-sign/1` is `pi-sign/2` under the contract's name: context
  `{client, digest, instance, nonce, request_id, subject, summary_hash, v: "host-sign/1"}`,
  subject = person id.
- `pi-sign/2` stays accepted, and BDFX keeps verifying it permanently for entries already in its log.
- With an app token, the signed `client` is the OAuth client id, and return URLs must sit on the
  origins of that client's registered redirect URIs.
- `instance` is chosen by BDFX per deployment. PI shows it in the prompt and keeps it bound to the client.
- The redeemed result carries the expiry, which is not signed. BDFX refuses results that arrive after it.

The passkey list includes revoked keys (`revoked_at`) and `alg`.

**State at PI.** The endpoints are built.
- **Migration 078** (the `host-sign/1` CHECK) is **held until BDFX's first voucher is recorded**.
  It rebuilds `signing_requests`, so it must not run under live signing traffic.
- Until 078 is applied, metadata advertises only `pi-sign/2`.
- **The `bdfx` client** (callback `https://bdfx.protocol-institute.org/api/auth/callback`, app
  scopes all four) is registered once BDFX's text and this one agree.
- The fixed-secret paths (`HOST_API_SECRET`, `BDFX_SIGNING_SECRET`) stay until BDFX has switched.

## Known limitations and future improvements

**Rate limiting** — `send-pin` has no rate limit. A malicious actor could spam
PIN requests to any email. Add Cloudflare rate limiting (CF dashboard → Security
→ WAF → Rate Limiting) on `POST /api/auth/send-pin`, e.g. 5 requests per email
per 10 minutes.

**Session revocation on email change** — If an admin changes a member's email
via the admin editor, their old session (keyed to the old email) remains valid
until it expires. Should invalidate the old session on email update.

**No session list / active device view** — Members cannot see or revoke active
sessions. The `auth_pins` table could support multiple sessions per user (change
the key from `session:<email>` to `session:<email>:<token-id>`) to enable a
"log out of all devices" feature.

**Session TTL (changed Session 60)** — Ordinary members get a 90-day session;
admins (`members.is_admin`) keep 24 hours, since an admin session unlocks admin
APIs (`verify-pin.js`). The change applies to logins made after it deploys;
existing 24-hour sessions run out as before. No rolling renewal yet — a rolling
renewal on each `/api/members/me` call would extend active users indefinitely.

**Pending state is invisible after session expires** — If a pending applicant's
session expires before they are approved, they must re-authenticate (enter
email + PIN again) to see the Pending Approval screen. This is correct but could
be confusing; the welcome email sent on approval includes a login link which
naturally handles the re-auth.

**No CSRF protection on state-mutating endpoints** — All API endpoints use JSON
bodies (not form submissions), and browsers do not send `Content-Type:
application/json` cross-origin without a preflight, so the risk is low. A
formally correct implementation would add a CSRF token or validate the `Origin`
header on POST requests.

**Bot members and owner accounts** — The `members` table has an `owner_email`
field to associate bot/AI profiles (e.g. Humboldt) with a human owner. Currently
only the direct `email` match is used for session identity; owned profiles are
fetched separately in `/api/members/me`. If the owner email and the bot member
email become the same (as with Humboldt/vgururao@gmail.com), `owner_email` is
redundant and should be set to NULL to avoid the profile appearing twice in
any future query that joins on `owner_email`.
