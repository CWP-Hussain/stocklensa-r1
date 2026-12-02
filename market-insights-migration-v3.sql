-- StockLensa Market Insights v3 migration
-- Run ONCE against the EXISTING remote D1 database before deploying
-- the matching Worker. Adds category metadata, explicit AI-flag confidence,
-- and daily download snapshots.
-- Do not rerun ALTER TABLE statements after they succeed.

ALTER TABLE files ADD COLUMN category TEXT;
ALTER TABLE files ADD COLUMN ai_flag_known INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_files_category ON files (category, downloads DESC);

CREATE TABLE IF NOT EXISTS download_snapshots (
  asset_id TEXT NOT NULL,
  snapshot_date TEXT NOT NULL,
  downloads INTEGER NOT NULL CHECK (downloads >= 0),
  collected_at TEXT NOT NULL,
  PRIMARY KEY (asset_id, snapshot_date)
);
CREATE INDEX IF NOT EXISTS idx_snapshots_date_asset
  ON download_snapshots (snapshot_date, asset_id);

-- Seed a first observation from current Community Library values.
-- This is a baseline from migration date, not historical Adobe data.
INSERT OR IGNORE INTO download_snapshots (asset_id, snapshot_date, downloads, collected_at)
SELECT asset_id, date('now'), downloads, datetime('now') FROM files;

-- Existing historical AI flags are marked unknown because earlier clients
-- could coerce missing flags to false. New explicit flags are stored as known.
-- Existing file records remain available; only their AI classification is
-- excluded until a verified explicit flag is received on a later contribution.
