-- 077: app credentials for PI's OAuth provider (Session 74, 2026-12-24). An app authenticates as
-- itself (client_credentials grant) and gets a short-lived token that acts for no member, for
-- server-to-server lookups such as GET /api/v1/people/{ref} (scope pi:people:read). BDFX asked for
-- this to read a member's current groups at write time. Tokens stored only as SHA-256 hex.
-- Code: auth/src/oidc.js (token), functions/_shared/oauth.js (checkAppToken).

-- Scopes a client may get for itself with client_credentials; NULL = none (the default).
ALTER TABLE oauth_clients ADD COLUMN app_scopes TEXT;

CREATE TABLE oauth_app_tokens (
  token_hash  TEXT PRIMARY KEY,
  client_id   TEXT NOT NULL REFERENCES oauth_clients(client_id),
  scope       TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  expires_at  TEXT NOT NULL,
  revoked_at  TEXT
);
CREATE INDEX oauth_app_tokens_client ON oauth_app_tokens (client_id);
