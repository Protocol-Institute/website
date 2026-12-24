-- 076: PI's OpenID Connect provider (Session 74, 2026-12-24), in the pi-auth Worker at
-- auth.protocol-institute.org. Pilot scope: hand-registered confidential clients, authorization
-- code + PKCE (S256), no refresh tokens. Members are named by members.uid (migration 075), the
-- OIDC `sub`. Secrets, codes and tokens are stored only as SHA-256 hex.
-- Code: auth/src/oidc.js, functions/_shared/oauth.js. Docs: docs/authentication.md, "Sign-in for apps".

CREATE TABLE oauth_clients (
  client_id     TEXT PRIMARY KEY CHECK (client_id GLOB '[a-z0-9]*' AND client_id NOT GLOB '*[^a-z0-9-]*'),
  name          TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 80),
  secret_hash   TEXT NOT NULL,                 -- SHA-256 hex of the client secret
  redirect_uris TEXT NOT NULL,                 -- JSON array; exact match only
  scopes        TEXT NOT NULL,                 -- space-separated scopes the client may request
  owner         TEXT,                          -- who answers for the client (free text)
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  disabled_at   TEXT                           -- a disabled client can't authorize, exchange or use tokens
);

-- One authorization request between /oauth/authorize and the member's decision on the consent page.
CREATE TABLE oauth_requests (
  id             TEXT PRIMARY KEY,
  client_id      TEXT NOT NULL REFERENCES oauth_clients(client_id),
  member_uid     TEXT NOT NULL,
  redirect_uri   TEXT NOT NULL,
  scope          TEXT NOT NULL,
  state          TEXT,
  nonce          TEXT NOT NULL,
  code_challenge TEXT NOT NULL,
  created_at     TEXT NOT NULL,
  expires_at     TEXT NOT NULL,
  decided_at     TEXT
);

CREATE TABLE oauth_codes (
  code_hash      TEXT PRIMARY KEY,
  client_id      TEXT NOT NULL REFERENCES oauth_clients(client_id),
  member_uid     TEXT NOT NULL,
  redirect_uri   TEXT NOT NULL,
  scope          TEXT NOT NULL,
  nonce          TEXT NOT NULL,
  code_challenge TEXT NOT NULL,
  created_at     TEXT NOT NULL,
  expires_at     TEXT NOT NULL,
  used_at        TEXT                          -- single use; a second use revokes what the first issued
);

-- What a member has agreed to share with a client. Revoking it revokes the client's tokens.
CREATE TABLE oauth_consents (
  member_uid  TEXT NOT NULL,
  client_id   TEXT NOT NULL REFERENCES oauth_clients(client_id),
  scope       TEXT NOT NULL,
  granted_at  TEXT NOT NULL,
  revoked_at  TEXT,
  PRIMARY KEY (member_uid, client_id)
);

CREATE TABLE oauth_tokens (
  token_hash  TEXT PRIMARY KEY,
  client_id   TEXT NOT NULL REFERENCES oauth_clients(client_id),
  member_uid  TEXT NOT NULL,
  scope       TEXT NOT NULL,
  code_hash   TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  expires_at  TEXT NOT NULL,
  revoked_at  TEXT
);
CREATE INDEX oauth_tokens_member ON oauth_tokens (member_uid, client_id);
CREATE INDEX oauth_tokens_code ON oauth_tokens (code_hash);
