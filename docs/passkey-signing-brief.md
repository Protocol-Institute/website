# Build brief: PI passkeys and hosted action signing for BDFX

*2026-12-24 · Decided by Venkat · Written from the BDFX session for the website session that builds it*

> **Built (2026-12-24, Session 74), with these changes from the brief:**
> - Everything runs on a separate Worker, `pi-auth` (`auth/`), at `auth.protocol-institute.org`, so all
>   endpoints are on that origin: `POST /api/signing-requests`, `POST /api/signing-results/redeem`,
>   `GET /api/people/<slug>/passkeys`, plus `GET /sign?r=`. Its custom domain is attached by `wrangler deploy`.
> - The RP ID `auth.protocol-institute.org` is confirmed by Venkat.
> - Rate limit: at most 20 pending requests per subject. The redeem response also returns `summary`,
>   `client`, `instance`, `format`, `rp_id` and `origin`.
> - The reference is now [authentication.md → Passkeys and action signing](authentication.md#passkeys-and-action-signing).
> - Passkey login stays out of scope.

## Decision

Build PI-managed passkeys and the **hosted signing ceremony** now, ahead of OIDC. The design is the one in
[developer-api-plan.md → PI-managed passkeys and BDFX action signing](developer-api-plan.md#pi-managed-passkeys-and-bdfx-action-signing).
This brief fixes the first increment so BDFX can build against it in parallel. Where the two differ, update the
plan to match what ships.

Two changes from the plan's order:

- **Passkeys come before OIDC.** BDFX wants to test real signed workflows in production with PI identities now.
- **The server-to-server calls use a bearer secret for now, not OAuth client credentials.** They sit behind the
  same replaceable adapter as the Host API on the BDFX side, so they can move to OAuth when the issuer exists.

The shared parent-domain alternative (RP ID `protocol-institute.org`, with BDFX prompting directly) was considered
and rejected. It would let any `*.protocol-institute.org` page call the passkey and works only for apps on PI
subdomains.

## Increment 1: scope

### A. Passkey enrollment on PI

- **RP ID `auth.protocol-institute.org`**, served from that hostname. Add it as a custom domain on the existing
  Pages project, or justify a separate one. `pi_session` is scoped to `.protocol-institute.org`, so the member
  is already signed in there. **Confirm the RP ID before enrolling any production key**, because credentials
  cannot move to another RP ID.
- A signed-in member can add a passkey with a label, list their passkeys and revoke one. Require user
  verification. Accept **ES256 only** for now, because BDFX's verifier is ES256 (`bdfx/design/detail/problems.md`).
  Ask for a discoverable credential, but don't depend on it.
- The member profile editor already has a disabled beta preview for passkeys. Turn it on there, and link to the
  ceremony page on `auth.`
- Storage: a new migration, for example a `member_passkeys` table with id, member_slug, credential_id (base64url, unique),
  public_key (JWK, P-256), alg, sign_count, transports, label, created_at, last_used_at, revoked_at. **Never delete a
  row.** A revoked key must stay readable so old signatures can still be checked.
- Out of scope: passkey **login** to replace PIN sign-in (worth doing later, separately), account recovery
  changes, and OIDC.

### B. Hosted signing ceremony

These are server-to-server endpoints. **They need their own secret, not `HOST_API_SECRET`**: blyg also holds
`HOST_API_SECRET`, and only BDFX should be able to create signing requests. Suggested name: `BDFX_SIGNING_SECRET`.
Store it and register it under the PI key protocol (`../admin/keys.md`). BDFX sets the same value as a Worker secret.

1. **`POST /api/host/signing-requests`** (bearer). BDFX sends:
   ```json
   { "subject": "<member slug>", "client": "bdfx", "instance": "pi",
     "digest": "<sha256 hex of the canonical action body>",
     "summary": { "title": "Issue settlement #12", "lines": [{ "label": "Amount", "value": "Kf 25.00" }] },
     "return_url": "https://bdfx.protocol-institute.org/sign/return",
     "expires_in": 600 }
   ```
   PI checks `return_url` against an allowlist: `https://bdfx.protocol-institute.org/`,
   `https://bdfx-login-staging.protocol-institute.org/`, and `http://localhost:8787/` in local dev only. It caps
   `expires_in` at 600 and stores the request with a fresh random nonce. It answers
   `201 { "request_id", "sign_url" }`.
2. **The challenge** is `SHA-256(context)`, where `context` is the UTF-8 bytes of canonical JSON (sorted keys, no
   whitespace):
   `{"client","digest","instance","nonce","request_id","subject","summary_hash","v":"pi-sign/1"}`.
   `summary_hash` is the SHA-256 hex of the canonical summary, so the signature covers what the member was shown.
   Document this derivation as a versioned format. BDFX recomputes it on its side.
3. **`GET https://auth.protocol-institute.org/sign?r=<request_id>`**: the member's review page.
   - If the pi_session member isn't the subject, it refuses: "This request is for another member."
   - It shows the summary exactly as sent, the requesting app, and the expiry.
   - It calls `navigator.credentials.get` with `rpId: auth.protocol-institute.org`, `allowCredentials` set to the
     member's active passkeys, `userVerification: 'required'`, and the derived challenge.
   - PI verifies the assertion against these:
     - origin `https://auth.protocol-institute.org`
     - the RP ID hash
     - the UV flag
     - that the credential belongs to the subject and isn't revoked
     - the challenge
   - It then consumes the request atomically (one use only) and redirects to `return_url?result=<one-time ref>`.
     If the member cancels or it fails: `return_url?error=cancelled|expired|denied`.
   - A completed PIN login alone never satisfies a request.
4. **`POST /api/host/signing-results/redeem`** (bearer) with `{ "result" }`. The result is single-use, expires in
   2 minutes and is bound to the client. The response:
   ```json
   { "request_id", "subject", "digest", "nonce", "summary_hash", "context": "<the exact JSON text>",
     "credential": { "id", "public_key": { "kty": "EC", "crv": "P-256", "x", "y" }, "alg": "ES256", "created_at" },
     "assertion": { "authenticator_data", "client_data_json", "signature" },
     "verified_at" }
   ```
   The assertion fields are base64url, and the signature is the DER bytes as WebAuthn returns them. BDFX
   re-verifies everything itself and records the proof in its signed log.
5. **`GET /api/host/people/{slug}/passkeys`** (bearer, either secret): every credential the member has, revoked ones
   included, with id, public key, alg, created_at and revoked_at. BDFX uses it to check old signatures and to see
   revocations.

Responses follow the Host API conventions: `Cache-Control: private, no-store`, no email addresses, and the same
401 body for every authentication failure.

### C. Tests and acceptance

- Unit tests, using a software authenticator or recorded fixtures, for: a good assertion; tampered digest, summary or
  nonce; reused, expired or wrong-client request; wrong subject; revoked credential; wrong origin or RP ID; UV off;
  `return_url` not on the allowlist; result redeemed twice.
- Use the hidden `bdfx-test-*` members for all tests on live hosts. Never make one an admin.
- Acceptance: on staging, a test member enrolls a passkey. BDFX creates a request and the member signs it on `auth.`
  BDFX redeems the result and its own verifier accepts it. Then repeat the same flow with a changed amount after
  the request was created, and confirm it fails.

## What BDFX does on its side (for reference)

BDFX builds these in its own repo while this lands:

- the redirect and return handling
- recomputing and checking the challenge
- WebAuthn verification (DER to raw signature, authenticatorData and clientDataJSON checks)
- recording first use of a credential as `key.enroll`, which references the PI proof and is flagged to partners
- revocation checks

Routine actions keep BDFX's own silent device keys, enrolled with a passkey signature. Only high-stakes actions go
through this ceremony.

## Open, for Venkat or the website session

- Confirm the RP ID `auth.protocol-institute.org` and how it's hosted, before the first production enrollment.
- Whether PI also offers passkey **login** in the same release (out of scope here, but the same credentials work for it).
- Rate limits on signing requests per subject.
