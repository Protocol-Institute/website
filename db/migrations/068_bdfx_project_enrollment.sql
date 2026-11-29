-- PI project opt-in and planning metadata for BDFX financial management.
-- Participation is opt-in. Existing projects start without an enrollment row.
CREATE TABLE project_bdfx_enrollments (
  project_id          INTEGER PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
  status              TEXT NOT NULL DEFAULT 'requested'
                      CHECK (status IN ('requested', 'active', 'declined', 'withdrawn')),
  requested_by        TEXT NOT NULL REFERENCES members(slug) ON UPDATE CASCADE,
  requested_at        TEXT NOT NULL DEFAULT (datetime('now')),
  funding_purpose     TEXT NOT NULL CHECK (length(trim(funding_purpose)) BETWEEN 1 AND 2000),
  planned_amount      INTEGER,
  planned_currency    TEXT,
  reviewer_note       TEXT CHECK (length(reviewer_note) <= 4000),
  fund_ref            TEXT UNIQUE,
  updated_at          TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (
    (planned_amount IS NULL AND planned_currency IS NULL) OR
    (planned_amount IS NOT NULL AND planned_currency IS NOT NULL
      AND typeof(planned_amount) = 'integer'
      AND planned_amount BETWEEN 1 AND 9007199254740991
      AND planned_currency GLOB '[A-Z][A-Z][A-Z]')
  ),
  CHECK (
    (status = 'active' AND fund_ref IS NOT NULL AND length(trim(fund_ref)) > 0) OR
    (status <> 'active' AND fund_ref IS NULL)
  )
);

CREATE INDEX project_bdfx_enrollments_status ON project_bdfx_enrollments (status);
