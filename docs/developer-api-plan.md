# Protocol Institute Developer API Plan

**Status** — Proposed architecture. BDFX is the first client.

Build a versioned HTTP API at `https://protocol-institute.org/api/v1` and an OpenID Connect issuer at the proposed `https://auth.protocol-institute.org`. PI continues to authenticate members with its email PIN flow. OAuth grants registered apps scoped access to PI data on a member's behalf. BDFX can then sign people in and run its member, project, and research-group workflows without a binding to the PI membership database.

## Existing website interfaces

| Interface | Purpose today | Treatment during rollout |
| --- | --- | --- |
| Public website JSON | `/api/projects`, `/api/projects/{slug}`, `/api/members`, `/api/members/profile?slug=…`, `/api/programs`, and other site endpoints | Inventory fields and visibility rules. Reuse queries and business rules for the developer contract where they match. Keep existing consumers working. |
| Website session API | Email PIN, membership, management, and page-editing routes. Some reads vary by the visitor's session. | Keep cookie authentication on website routes. Require OAuth credentials explicitly on protected developer routes. |
| Shared-secret Host API | PR #24 added session, person, and group endpoints at `/api/host/*`. A shared app secret gates access. The session route also takes the visitor's PI cookie. | Inventory consumers, including Blyg, and migrate each before retirement. Record which environments have the secret enabled. |
| BDFX `HOST_DB` | The non-fixture PI adapter uses the Host API for sessions and people. Project and unit lists still query PI project, affiliation and host tables. Local fixture identity uses member rows. | Replace at the adapter boundary and remove the binding after staging parity. |
| Cloudflare | Pages Functions executes the site's custom route handlers. D1 stores the records and R2 stores assets. | Keep website Pages deployment. Give the issuer its own service and storage boundary. |

The existing website API is PI application code under [functions/api](../functions/api). Cloudflare provides hosting and bindings. PI's projects and members are PI resources. [Cloudflare Pages Functions](https://developers.cloudflare.com/pages/functions/) · [Pages Functions bindings](https://developers.cloudflare.com/pages/functions/bindings/)

## What to carry over from Blygger Studio

- **Define operations once.** Studio uses `src/contract/` for method, path, Zod schema, operation ID, and policy. `scripts/openapi.ts` emits OpenAPI 3.1. PI should use the same pattern for `/api/v1` and register the route and its policy from that definition.
- **Make the published contract reproducible.** Studio checks in the spec, generates its SDK from the spec, checks drift in CI, and records matching artifact versions at release. PI should generate the BDFX TypeScript client from the same artifact it serves to developers. Start with a generated client and a consumer smoke test.
- **Use one delegated access model.** Follow Studio's resource-bound grants, explicit per-operation scopes, grant revocation, and tests that enforce privacy on every route. PI needs per-member consent and multiple client identities. Studio's owner-only access rules and manual tokens serve its own use cases.
- **Verify through independent clients.** Studio runs selected OpenID Foundation conformance modules and separates real deployment checks from emulator tests. PI should do the same for its issuer and exercise the BDFX client against a deployed staging environment. PI can use standard host-root discovery because its proposed issuer has a dedicated hostname.

Local Studio references at review time: `src/contract/`, `src/permissions.ts`, `scripts/openapi.ts`, `scripts/generate-sdk.ts`, `.github/workflows/check.yml`, `docs/client-access.md`, `docs/oauth-interop.md`, and `docs/auth-security-oracles.md`. The checked-in Studio artifact declares OpenAPI 3.1.0.

## Developer contract

### Phase 1 field and permission matrix

The first local implementation covers public member, research-project and research-program detail lookups, paginated project and program collections, and machine-readable discovery. Collections return `items` in slug order and a nullable `next_cursor`. Pass that cursor with the same filters for the next page. The default page size is 25 and the maximum is 100. Project filters combine public lead or approved teammate (`member`), approved research-program affiliation (`program`), and numeric edition ID (`edition`). Program filters accept `kind` and `status`. Run `node scripts/api/check-public-member.mjs` with Node 22.13 or later. The remaining rows describe candidate policies for review. The BDFX inventory follows its `src/host/pi.js`, `src/host/pi-auth.js`, and `src/api/actions.js`.

| Consumer operation | Minimum data | Access and open decision |
| --- | --- | --- |
| Any app reads a published profile | Slug, display name, bio, website, GitHub username | Anonymous. Require a public profile. Hidden and unknown slugs both return 404. This initial projection omits photo pending a public asset URL policy. |
| Any app lists projects or programs | Public identifiers, titles, approved public relationships | Anonymous research catalog. Public relationship fields expose only members with public profiles. Return null for an unavailable lead and omit hidden teammates and hosts. Apply this rule before filtering, counting or paginating lists. Private authority verification requires an authorized scoped lookup. |
| BDFX identifies its viewer (`session`) | Stable subject and current membership | OIDC sign-in and delegated self read. Define session expiry and revocation across both apps. |
| BDFX resolves `person(id)` | Subject reference, slug and display name | Self or a permitted relationship. Decide how to resolve historical slugs and which hidden members an app may see. |
| BDFX checks `isAdmin(id)` | Permission for a specific action | Current uses include proxy actions and standing in for a partner vote. Define each delegated capability before granting access. |
| BDFX lists `projects()` and `units()` | Project or active group ref, title, lead or host refs, approved group affiliations | Use public reads for public fields. Specify protected access for any non-public owner references or Operations projects. |
| BDFX backend reads enrollments without a viewer | Stable project ref, enrollment status and fund ref | Proposed BDFX-specific app grant. The contributor picker uses active projects and a separate General Fund choice. Define historical fund resolution after withdrawal. |
| BDFX fixture picker calls `testPeople(prefix)` | Fixture identities | Local and demo workflow. No v1 directory permission proposed. |

### First release

The following are proposed routes relative to `/api/v1`. Catalog reads use public visibility rules and the same response shape for every caller. Protected reads require a validated PI access token with the named scope.

| Operation | Access | Response and filters |
| --- | --- | --- |
| `GET /projects` | Public | Cursor-paginated approved research projects. Filter by member, program, or edition. Member matches lead or approved teammate. Include slug, title, state, short abstract, lead slug, and approved affiliations. |
| `GET /projects/{slug}` | Public | The published project plus description, artifact URL, image URL, approved team, approved affiliations, and linked public challenges. |
| `GET /programs`, `GET /programs/{slug}` | Public | Public programs and editions. Support `kind=sig&status=active` for the BDFX unit list. Include slug, title, kind, status and public URLs. |
| `GET /members/{slug}` | Public | Explicit public-profile field allowlist, including name, bio, website, photo URL and public handles. A hidden profile returns 404. |
| `GET /me` | `pi:self:read` | The acting member's stable ID, slug, name, and current app-relevant capabilities. Return only the groups or flags mapped for that client. |
| `GET /member-references/{slug}` | `pi:member-references:read` | Minimal member reference for approved BDFX workflows. Include stable ID, slug and display name. Restrict lookup to an allowed relationship or explicitly authorized BDFX directory policy. Apply the same visibility rule to errors. |
| `GET /project-authority/{slug}`, `GET /program-authority/{slug}` | `pi:authority:read` | Ref, current owner IDs, applicable affiliations, and the acting member's authority under an approved client policy. An inactive program or ineligible project cannot confer authority. |
| `GET /openapi.json` | Public | Generated description for this deployed API version. |

Confirm the BDFX policy against its actual workflows before freezing the spec. The adapter currently includes every approved project, including Operations if present, uses the project lead as owner, and treats active SIGs and their hosts as units and owners. Public research catalog defaults intentionally differ on Operations. Decide explicitly whether BDFX needs Operations, then cover any required non-public records through an explicit client policy and protected endpoint. Check BDFX references to members with hidden profiles and removed or renamed slugs. Define who can resolve those references before enabling that scope.

Exercise BDFX's full list views against staging before freezing the routes. Return any approved public owner references with their catalog rows. If a protected list needs multiple authority checks, add a bounded batch read with the same per-record checks and response schemas as the single-record operations. Keep the individual authority check on the sensitive action path.

BDFX's project owner and program host rules must stay distinct from general project participation. Confirm each use of `isAdmin` and map only the capability required by that operation. Keep BDFX's own authority and transaction checks in BDFX. PI supplies the current Institute facts those checks depend on.

### Protocol and maintenance

- Use OpenAPI 3.1.2, subject to generator compatibility verified in the first implementation step. Use stable `operationId` values, reusable schemas, response examples, and explicit required and nullable fields. Publish OAuth authorization-code security and scopes per protected operation. Link OIDC discovery from the guide.
- Keep representations independent of D1 columns. Build explicit output projections, absolute HTTPS links, consistent date formats, and deterministic list ordering. Treat IDs as opaque and slugs as human-readable references. Test that private records and fields stay out of details, lists, relationship arrays, counts, and caches.
- Use opaque cursors bound to the filters and sort order, with a proposed default limit of 25 and cap of 100. Document error cases and cursor restart behavior. Additive optional fields are compatible. Breaking changes use a new API major version with an announced migration window.
- Use `application/problem+json` for API errors, a bearer challenge for missing or invalid credentials, and a distinct insufficient-scope response. Hidden objects return the same 404 as unknown objects. Return 429 with `Retry-After` when throttled. OAuth endpoints use their protocol-defined errors.
- Set bounded cache lifetimes and ETags for public catalog responses. Use `Cache-Control: private, no-store` for protected responses, including denials. Begin with BDFX's same-origin frontend calling its backend. Document any future direct browser CORS policy with the client model that needs it.
- Link public developer docs from the PI website and repo README. Include discovery URLs, a five-minute backend integration example, client registration instructions, spec download, pagination, errors, and a changelog. Publish those URLs only after staging validates the contract.

[OpenAPI 3.1.2](https://spec.openapis.org/oas/v3.1.2.html) · [HTTP Problem Details](https://www.rfc-editor.org/rfc/rfc9457.html)

## OAuth and OpenID Connect

### Provider and trust boundaries

**BDFX's answers (2026-12-24, BDFX PR #1):** BDFX keys every person by `members.uid` and accepts only `pi-sign/2`, checking `subject` against the uid of whoever is signed in. Launch stays on the Host API (shared cookie plus server secret) and needs no OIDC. When BDFX moves to OIDC, it will use OIDC for sign-in and the Host API secret for lookups as a bridge. For the long run it wants an **app credential (client credentials)** that reads a member's current authority by uid and returns the Host API person fields (`uid`, `slug`, `name`, `groups`). It wants **no refresh tokens**. It will ask for a `bdfx-staging` client when it starts the portable bdfx.org version, after the first real voucher and the sandbox.

**Decided 2026-12-24: option C, PI's own minimal provider in the `pi-auth` Worker** (see docs/authentication.md, "Sign-in for apps", for the scope and the points at which to move to a library). Original text follows. Prototype Better Auth with its OAuth Provider plugin first. Studio already uses that combination and has D1, interoperability, and revocation tests worth reviewing. Compare it with a managed OIDC provider if the existing PIN bridge, storage consistency, or signing-key operations prove expensive to own. Verify actual Worker behavior, the advertised profile, and whether the provider can share the PI credential registry with a transaction-specific WebAuthn ceremony before committing to either. Cloudflare's Workers OAuth library remains an OAuth candidate if the chosen architecture supplies OIDC separately.

The issuer owns client registration, consent, grants, tokens, and signing keys. Store grant and credential state in the selected provider's isolated data store. Verify single-use transitions across Worker isolates, and keep issuer signing keys and service credentials out of the website's static assets, repository, fixtures, and logs. PI owns membership and record-level rules. Design an explicitly authenticated, minimal issuer-to-PI bridge for login and membership checks. If the issuer is separate from the website, prototype the PI login continuation using a short-lived, one-time assertion bound to the authorization transaction, with authenticated server-to-server redemption. Keep PINs and PI cookies on the PI login side. Verify origin checks, return-URL allowlisting, and production cookie scope as part of the bridge. Decide whether to narrow PI cookie scope after auditing remaining shared-cookie consumers.

[Better Auth OAuth Provider](https://better-auth.com/docs/plugins/oauth-provider) · [Cloudflare Workers OAuth provider](https://github.com/cloudflare/workers-oauth-provider)

### Initial flow and token policy

1. Register one confidential BDFX client per environment with exact callback URI, display name, allowed scopes, credential, and owner. Use `https://bdfx.protocol-institute.org` for the PI instance and an isolated staging callback. Keep dynamic registration disabled for the pilot.
2. BDFX's backend starts authorization code flow with `S256` PKCE, `state`, and OIDC `nonce`. The issuer authenticates the member through PI and shows the app, audience, and requested data at consent. The PI API resource identifier is proposed as `https://protocol-institute.org/api/v1`.
3. BDFX exchanges the one-time code on its backend and validates issuer, signature, audience, expiry, and nonce on the ID token. An immutable, non-recycled OIDC subject maps to the PI member record. **Built (migration 075, 2026-12-24):** `members.uid` (`pim_…`) is that subject; it is already served by the Host API, v1 (`id`), the passkey lookup and `pi-sign/2`. Retired slugs resolve through `member_slug_history` and are never reissued, as are deleted members' slugs. Existing BDFX log references retain their slugs.
4. BDFX stores tokens server-side and issues a Secure, HttpOnly, host-only app cookie. Use origin and CSRF checks for changes. For each protected read, PI validates token purpose, issuer, expiry, resource audience, client, active grant, scope, and record-specific permissions. The ID token is for BDFX's sign-in, and PI's access token is for PI resources.
5. Start with short-lived access tokens, proposed at ten minutes, and omit refresh in the pilot unless workflow testing shows reauthorization interrupts real work. For prompt revocation, prefer opaque tokens with authenticated introspection if the provider proves resource binding and acceptable latency. A JWT implementation needs an online grant-status check where immediate revocation is promised. If refresh is needed, use bounded grants with rotation, atomic reuse detection, and family revocation. Define separate actions for BDFX sign-out, PI sign-out, disconnecting an app, and disabling a client. Check current PI authority before each sensitive BDFX action and fail closed on unavailable authorization data.

Publish issuer metadata at `/.well-known/openid-configuration` and OAuth metadata at `/.well-known/oauth-authorization-server` on the issuer host. Publish authorization, token, UserInfo, JWKS, and revocation locations through discovery as applicable. Publish protected-resource metadata at the standard location derived from the API resource URL. Set signing-key overlap and rotation procedures, grant expiry and retention, revocation semantics, PIN abuse limits, and redaction for tokens, cookies, codes, and PIN data before admitting production clients.

[OAuth Security BCP](https://www.rfc-editor.org/rfc/rfc9700.html) · [OIDC Core](https://openid.net/specs/openid-connect-core-1_0.html) · [OIDC Discovery](https://openid.net/specs/openid-connect-discovery-1_0.html) · [OAuth server metadata](https://www.rfc-editor.org/rfc/rfc8414.html) · [Resource indicators](https://www.rfc-editor.org/rfc/rfc8707.html) · [Protected-resource metadata](https://www.rfc-editor.org/rfc/rfc9728.html) · [Token revocation](https://www.rfc-editor.org/info/rfc7009/)

## PI-managed passkeys and BDFX action signing

> **2026-12-24: build first.** Venkat moved passkeys and the hosted signing ceremony ahead of OIDC. The first increment, with its endpoints, challenge format and acceptance tests, is in [passkey-signing-brief.md](passkey-signing-brief.md).

PI can manage member passkey enrollment and revocation at `auth.protocol-institute.org` with the issuer hostname as the proposed WebAuthn relying-party ID. PI stores credential IDs, public keys, and lifecycle state. The authenticator holds the private key. Choose the RP ID before enrolling production keys, since credentials are scoped to it.

Leveraging a PI passkey has two distinct uses. OIDC can report a recent passkey login or step-up using an agreed assurance policy and `auth_time`. That assertion describes authentication. The BDFX signing design also requires a fresh user-held signature bound to a particular action, including settlements, payment confirmations, and proxy actions. Preserve its silent device-key path for routine actions and its signed device-key enrollment. [WebAuthn Level 3](https://www.w3.org/TR/webauthn-3/) · [OIDC Core](https://openid.net/specs/openid-connect-core-1_0.html)

### Hosted signing ceremony

1. **Prepare the action in BDFX.** Freeze the canonical action bytes including actor, represented party, mode, reason where required, payload, and record context. BDFX checks current authority and creates a pending request with its action digest. Through a client-authorized backend call, register a short-lived signing request bound to the BDFX client, instance, stable PI subject, and callback. PI assigns a fresh nonce and derives the WebAuthn challenge from a versioned signing context containing the digest and nonce. This changes BDFX's proposed raw body-hash challenge. Version the proof format and retain a reproducible derivation for independent verification.
2. **Show the action at PI and prompt.** Redirect the member to the issuer with an opaque request reference. PI verifies the member matches the request and displays the material terms from the authenticated request, such as amount, currency, recipient, and whether the member is acting as a proxy. Bind the displayed terms to the payload being signed. Ask for WebAuthn user verification on the issuer origin. A completed PIN login alone cannot satisfy the signing request.
3. **Return verifiable evidence.** PI validates the assertion and credential status, atomically consumes the request and issues a one-time result reference bound to the BDFX client. BDFX redeems it server-to-server. The result includes the WebAuthn assertion bytes, the credential public key or a stable reference to a retained key record, and PI-attested evidence binding the key to the member and recording its eligibility at signing. Bind that evidence to the request, action digest, and returned proof. Publish the result schema and required app permissions in OpenAPI. Keep the authorization protocol and the action-signing operation distinct.
4. **Commit in BDFX.** Recheck current action authority and record state. Verify the signature, challenge, issuer origin, RP ID hash, user verification, subject and key binding, and exact action digest. Consume the pending request and append the signed action atomically, including replay protection on retries. Record enough versioned evidence for independent historical verification. Determine which proof fields and key references are safe to publish in the log. Keep email, session credentials, and unnecessary authenticator identifiers out of the public record.

The issuer-hosted flow works with registered clients on other domains through an ordinary browser navigation. A passkey scoped to `auth.protocol-institute.org` cannot ordinarily be invoked directly from its sibling `bdfx.protocol-institute.org`. Direct prompts would require a consciously shared parent RP ID or WebAuthn related-origin support with explicit origin policy and browser testing. The hosted flow keeps PI's credential scope narrow and makes the action review screen available to future registered apps. [WebAuthn RP ID and related origins](https://www.w3.org/TR/webauthn-3/#sctn-related-origins)

### Enrollment, recovery, and release gates

- Keep PI account recovery and BDFX signing authority as separate lifecycle decisions. Recovered PI login may initiate enrollment, and a newly registered credential only gains BDFX signing authority after BDFX applies its own bootstrap, existing-key approval, or logged admin proxy recovery policy. A revoked PI credential cannot sign a new action. Keep historical public keys and eligibility evidence independently verifiable after revocation or issuer key rotation.
- Define how device-key enrollment records reference the PI passkey proof, and how BDFX handles device loss, synced passkeys, simultaneous enrollments, and keys with no usable signature counter. Test supported algorithms and authenticator behavior. Enforce freshness, one-time use, and action binding independently of signature counters.
- Prototype one BDFX high-stakes action in staging before freezing the provider or proof format. Exercise changed amounts and recipients, cross-client and cross-instance use, expired or reused requests, interrupted callbacks, recovery, and historical verification. Test that an action cannot be appended after a membership or authority change during the ceremony. Update BDFX's signing design and verifier before enabling real financial workflows. A portable BDFX host must implement the same evidence contract or use a separately configured WebAuthn relying party.

## Implementation sequence and release gates

| Phase | Work | Exit criteria |
| --- | --- | --- |
| 1. Inventory and contract | Map every BDFX host call to API operations. Confirm member visibility, Operations inclusion, and admin capability semantics. Record existing API consumers and baseline their behavior. Create the route registry, OpenAPI generator, and BDFX fixture. | Approved field and permission matrix. A pinned generator produces reproducible OpenAPI and a client that compiles in BDFX. |
| 2. Catalog reads | Register public routes on Pages and reuse PI's domain queries with explicit v1 projections. Add cursor handling, discovery docs, and API errors. | Fixtures prove public and hidden visibility in responses and related data. The published spec and actual worker agree. Existing website routes pass their checks. |
| 3. Identity and grants | Prove the provider and PIN bridge on staging with fixture accounts, isolated databases, signing keys, and manually registered clients. Add scope enforcement, consent management, revoke-one, revoke-all, and client disablement. | An independent OIDC client completes discovery, sign-in, consent and a protected read. Selected official conformance modules pass and their coverage is recorded. Deployed staging verifies audience binding, logout, revocation, and signing-key rollover. |
| 4. BDFX pilot | Implement an HTTP-backed PI host adapter. Compare old and new adapter results against matching fixtures, then run representative project and research-group workflows in staging. Keep BDFX app sessions and transaction rules in BDFX. | BDFX resolves identities and current owners across all required workflows without `HOST_DB`. Owner transfers, host removal, role revocation, PI outages, and app logout produce the documented outcomes. |
| 5. Production rollout | Back up D1, apply additive migrations, deploy API and issuer with client registration closed, smoke-test, then enable the production BDFX client. Document rollback and keep a reversible adapter switch during the pilot where operationally safe. | Verify discovery and public data on live hosts, complete consent through BDFX with a designated member, verify a real revocation, and confirm fresh logs contain no credentials. Remove `HOST_DB` once pilot parity is established. |
| 6. Additional apps | Add a registration runbook, credential rotation, support and deprecation procedures, and a second client with a distinct scope set. Migrate shared-secret consumers before retiring Host API routes. | A separate client can integrate from published docs and generated artifacts. Disabling it leaves other clients working. |

CI should regenerate OpenAPI and the SDK and fail on drift. Add a breaking-change check, fixture contract tests, and an operation-to-policy coverage check. Exercise invalid and expired credentials, replay denial, concurrent one-time code redemption, scope and audience isolation, session and grant revocation, and projections for both public and protected routes. Run real Worker tests for distributed storage behavior before relying on it. Log operation ID, client ID where applicable, status, and request ID. Track latency, denial rates, and provider health without recording personal data or credentials in routine logs. Separate security audit events and document access and retention.

For rollback, disable BDFX's client and revoke its grants independently of other apps. Keep public reads operational during issuer outages. Roll back the BDFX adapter to the previously verified mode only where its database binding and session assumptions still hold. Leave additive migrations in place through rollback. Fail closed for privileged actions when PI authority cannot be verified.

## Decisions to close before production

- Confirm BDFX's Operations access and member reference visibility. (Capabilities: the site now declares `admin`, `role:partner` and `role:bdfx-contributor`, and BDFX decides what they permit. Stable subject: `members.uid`, migration 075.)
- Select the provider, issuer storage, and PIN bridge after the staging prototype proves session isolation, stable subject mapping, code redemption, and revocation.
- Agree on precisely when PI logout ends app sessions, how soon clients observe changes, and whether the pilot needs refresh tokens.
- Confirm the production BDFX callback, grant owners, rotation and incident responsibilities, and the migration path for Blyg or other existing Host API consumers.
- **Second client: the Blygger studio at blyg.protocol-institute.org** (Venkat, 2026-12-24). It will use PI sign-in so that permitted members can post to the PI blyg under their own byline. Its plan of record is `blygger-spec/docs/multi-author-plan.md` (repo `blygger/blygger-spec`). Section 3 now points to this site's `docs/authentication.md` and to the standard path: OIDC, uids as person ids, and app-credential lookups (blygger-spec#61). It hasn't built anything against PI yet. Before it does, PI needs three things:
  1. a `blyg-author` role in `ASSIGNABLE_ROLES` (`functions/_shared/member-roles.js`);
  2. a v1 list of grantable groups, replacing `GET /api/host/groups`;
  3. a registered client, with a callback on blyg.protocol-institute.org and scopes `openid profile` plus `people:read groups:read`.

The first deliverable is a staging BDFX instance that signs in through PI and uses the published versioned API for its identity, projects, and research groups, with its PI database binding removed.
