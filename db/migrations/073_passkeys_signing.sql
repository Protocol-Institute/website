-- 073: PI passkeys and hosted action signing (2026-12-24). Served by the auth Worker
-- (auth/, auth.protocol-institute.org, the WebAuthn relying party). Spec:
-- docs/passkey-signing-brief.md; reference: docs/authentication.md.

-- A member's passkeys. Rows are never deleted: a revoked key stays readable so signatures
-- it made before revocation can still be checked. ES256 (P-256) only.
CREATE TABLE member_passkeys (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  member_slug   TEXT NOT NULL REFERENCES members(slug) ON UPDATE CASCADE,
  credential_id TEXT NOT NULL UNIQUE,              -- base64url
  public_key    TEXT NOT NULL,                     -- JWK JSON {kty:"EC",crv:"P-256",x,y}
  alg           TEXT NOT NULL DEFAULT 'ES256' CHECK (alg = 'ES256'),
  sign_count    INTEGER NOT NULL DEFAULT 0,
  transports    TEXT,                              -- JSON array, as the browser reported
  label         TEXT CHECK (label IS NULL OR length(label) <= 80),
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  last_used_at  TEXT,
  revoked_at    TEXT
);
CREATE INDEX member_passkeys_member ON member_passkeys (member_slug);

-- One-time registration challenges (5 minutes).
CREATE TABLE passkey_challenges (
  id          TEXT PRIMARY KEY,                    -- random, base64url
  member_slug TEXT NOT NULL,
  challenge   TEXT NOT NULL,                       -- base64url
  expires_at  TEXT NOT NULL,
  used_at     TEXT
);

-- Signing requests from a client app (BDFX), and their one-time results. A request is consumed
-- once (outcome signed | cancelled | denied | expired). A signed request carries a result
-- reference (stored hashed) that the client redeems once, within 2 minutes.
CREATE TABLE signing_requests (
  id                 TEXT PRIMARY KEY,             -- random, base64url
  client             TEXT NOT NULL,
  instance           TEXT NOT NULL,
  subject            TEXT NOT NULL REFERENCES members(slug) ON UPDATE CASCADE,
  digest             TEXT NOT NULL,                -- sha256 hex of the client's canonical action body
  summary_json       TEXT NOT NULL,                -- canonical JSON of the summary shown
  summary_hash       TEXT NOT NULL,
  nonce              TEXT NOT NULL,
  return_url         TEXT NOT NULL,
  created_at         TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at         TEXT NOT NULL,
  consumed_at        TEXT,
  outcome            TEXT CHECK (outcome IN ('signed', 'cancelled', 'denied', 'expired')),
  credential_id      TEXT,
  authenticator_data TEXT,
  client_data_json   TEXT,
  signature          TEXT,
  verified_at        TEXT,
  result_ref_hash    TEXT UNIQUE,
  result_expires_at  TEXT,
  result_redeemed_at TEXT
);
CREATE INDEX signing_requests_subject ON signing_requests (subject, consumed_at);
