-- 075: permanent member ids and slug history (Session 74, 2026-12-24).
--
-- members.uid is the id apps store: random, opaque ('pim_' + 20 hex), assigned once and never
-- changed. Slugs stay the site's internal keys and human-readable names; a slug that is renamed
-- or whose member is deleted is recorded in member_slug_history, keeps resolving to its uid, and
-- is never given to anyone else. Code: functions/_shared/member-ids.js.
-- signing_requests gains the format (pi-sign/1 or pi-sign/2) and the subject's uid.

ALTER TABLE members ADD COLUMN uid TEXT;
UPDATE members SET uid = 'pim_' || lower(hex(randomblob(10))) WHERE uid IS NULL;
CREATE UNIQUE INDEX members_uid ON members (uid);

-- Every new member gets a uid, whichever code path creates the row.
CREATE TRIGGER members_uid_assign AFTER INSERT ON members WHEN NEW.uid IS NULL
BEGIN
  UPDATE members SET uid = 'pim_' || lower(hex(randomblob(10))) WHERE rowid = NEW.rowid;
END;

-- A uid never changes once set.
CREATE TRIGGER members_uid_fixed BEFORE UPDATE OF uid ON members
WHEN OLD.uid IS NOT NULL AND NEW.uid IS NOT OLD.uid
BEGIN
  SELECT RAISE(ABORT, 'member uid cannot change');
END;

CREATE TABLE member_slug_history (
  slug       TEXT PRIMARY KEY,
  uid        TEXT NOT NULL,
  retired_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX member_slug_history_uid ON member_slug_history (uid);

-- Renaming a slug retires the old one and moves every reference to the new one. Only three
-- columns cascade through foreign keys; the rest hold slugs with no constraint, so a rename used
-- to orphan them (projects.lead_slug, program_hosts, roles…). Columns that sometimes hold an
-- email instead are safe to include: slugs never contain '@'. A new column holding a member
-- slug must be added here.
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

-- Deleting a member retires their slug too, so it can't be reissued to someone else.
CREATE TRIGGER members_slug_delete AFTER DELETE ON members
BEGIN
  INSERT OR IGNORE INTO member_slug_history (slug, uid) VALUES (OLD.slug, OLD.uid);
END;

-- A retired slug can't be taken by another member (a member may take back their own).
CREATE TRIGGER members_slug_retired_insert BEFORE INSERT ON members
WHEN EXISTS (SELECT 1 FROM member_slug_history WHERE slug = NEW.slug)
BEGIN
  SELECT RAISE(ABORT, 'slug is retired');
END;

CREATE TRIGGER members_slug_retired_update BEFORE UPDATE OF slug ON members
WHEN EXISTS (SELECT 1 FROM member_slug_history WHERE slug = NEW.slug AND uid <> OLD.uid)
BEGIN
  SELECT RAISE(ABORT, 'slug is retired');
END;

ALTER TABLE signing_requests ADD COLUMN format TEXT NOT NULL DEFAULT 'pi-sign/1'
  CHECK (format IN ('pi-sign/1', 'pi-sign/2'));
ALTER TABLE signing_requests ADD COLUMN subject_uid TEXT;
