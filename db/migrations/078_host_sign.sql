-- 078: allow signing format host-sign/1 (BDFX host contract bdfx-host/1, BDFX issue #2, agreed
-- 2026-12-24). host-sign/1 is pi-sign/2 with v = "host-sign/1": subject = members.uid.
--
-- SQLite can't change a column CHECK in place, so signing_requests is rebuilt with every row copied
-- unchanged. No table references signing_requests, so the rebuild is safe on D1. The 075 trigger
-- members_slug_rename names signing_requests; some SQLite builds refuse the rename while it points at
-- a missing table, so it is dropped first and recreated verbatim from 075 at the end.
-- HOLD: apply only after BDFX's first real voucher is recorded (target 2026-12-31), so nothing moves
-- under live signing traffic. Until then the code accepts host-sign/1 but /.well-known/bdfx-host
-- doesn't advertise it.

DROP TRIGGER members_slug_rename;

CREATE TABLE signing_requests_078 (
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
  result_redeemed_at TEXT,
  format             TEXT NOT NULL DEFAULT 'pi-sign/1' CHECK (format IN ('pi-sign/1', 'pi-sign/2', 'host-sign/1')),
  subject_uid        TEXT
);

INSERT INTO signing_requests_078 (id, client, instance, subject, digest, summary_json, summary_hash, nonce, return_url,
  created_at, expires_at, consumed_at, outcome, credential_id, authenticator_data, client_data_json, signature, verified_at,
  result_ref_hash, result_expires_at, result_redeemed_at, format, subject_uid)
SELECT id, client, instance, subject, digest, summary_json, summary_hash, nonce, return_url,
  created_at, expires_at, consumed_at, outcome, credential_id, authenticator_data, client_data_json, signature, verified_at,
  result_ref_hash, result_expires_at, result_redeemed_at, format, subject_uid
FROM signing_requests;

DROP TABLE signing_requests;
ALTER TABLE signing_requests_078 RENAME TO signing_requests;
CREATE INDEX signing_requests_subject ON signing_requests (subject, consumed_at);

-- Verbatim from 075.
CREATE TRIGGER members_slug_rename AFTER UPDATE OF slug ON members WHEN OLD.slug <> NEW.slug
BEGIN
  INSERT OR REPLACE INTO member_slug_history (slug, uid) VALUES (OLD.slug, OLD.uid);
  UPDATE projects SET lead_slug = NEW.slug WHERE lead_slug = OLD.slug;
  UPDATE project_team SET member_slug = NEW.slug WHERE member_slug = OLD.slug;
  UPDATE project_team SET approved_by = NEW.slug WHERE approved_by = OLD.slug;
  UPDATE project_challenges SET linked_by = NEW.slug WHERE linked_by = OLD.slug;
  UPDATE program_hosts SET member_slug = NEW.slug WHERE member_slug = OLD.slug;
  UPDATE member_roles SET member_slug = NEW.slug WHERE member_slug = OLD.slug;
  UPDATE challenges SET posed_by_slug = NEW.slug WHERE posed_by_slug = OLD.slug;
  UPDATE challenges SET communicated_by_slug = NEW.slug WHERE communicated_by_slug = OLD.slug;
  UPDATE cogergo_items SET contributed_by_slug = NEW.slug WHERE contributed_by_slug = OLD.slug;
  UPDATE cogergo_comments SET member_slug = NEW.slug WHERE member_slug = OLD.slug;
  UPDATE passkey_challenges SET member_slug = NEW.slug WHERE member_slug = OLD.slug;
  UPDATE member_passkeys SET member_slug = NEW.slug WHERE member_slug = OLD.slug;
  UPDATE signing_requests SET subject = NEW.slug WHERE subject = OLD.slug;
  UPDATE project_bdfx_enrollments SET requested_by = NEW.slug WHERE requested_by = OLD.slug;
END;
