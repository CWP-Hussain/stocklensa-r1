-- ==================================================================
-- StockLensa — Market Insights: D1 schema (Phase 1)
-- Database: stocklensa-market
-- ==================================================================
-- D1 FREE TIER NOTE: Cloudflare D1 free tier allows 500 MB storage
-- PER DATABASE (5 GB total across max 10 databases).
-- Phase 1 (~10,000 files x ~700 bytes) is about 7 MB — fits easily.
-- Phase 3 (1,000,000 files, ~700 MB) will NOT fit in one free
-- database — a paid tier (10 GB per database) or sharding across
-- several databases will be needed then. Do not grow this database
-- past the free limit without Muhammad's decision.
--
-- Apply with:
--   npx wrangler d1 execute stocklensa-market --remote \
--     --file=market-insights-schema.sql
-- (Use --remote so the schema lands on the live database, not the
-- local dev copy. Run it once; every statement is IF NOT EXISTS /
-- OR IGNORE, so re-running it is safe.)
--
-- NEVER store in this database: API keys or any secret, emails,
-- names tied to a person, IP addresses, search queries, or the
-- asset file itself (image/video). Only public Adobe file info,
-- the SHA-256 hash of the anonymous token (quota only), and
-- daily aggregate counters.
-- ==================================================================

-- ------------------------------------------------------------------
-- Table: files — one row = one Adobe asset, asset_id is the key.
-- Dedupe happens on asset_id (INSERT ... ON CONFLICT in the Worker).
-- ------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS files (
  asset_id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  keywords TEXT,
  downloads INTEGER NOT NULL DEFAULT 0
    CHECK (downloads >= 0 AND downloads <= 500000),
  file_type TEXT NOT NULL
    CHECK (file_type IN ('Photo', 'Illustration', 'Vector', 'Video', 'Template', '3D')),
  category TEXT,
  contributor_id TEXT NOT NULL,
  contributor_name TEXT,
  contributor_country TEXT,
  upload_date TEXT,
  thumbnail_url TEXT,
  ai_flag INTEGER DEFAULT 0,
  ai_flag_known INTEGER NOT NULL DEFAULT 0,
  first_seen TEXT NOT NULL,
  last_seen TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_files_downloads
  ON files (downloads DESC);
CREATE INDEX IF NOT EXISTS idx_files_contributor
  ON files (contributor_id, downloads DESC);
CREATE INDEX IF NOT EXISTS idx_files_type
  ON files (file_type, downloads DESC);
CREATE INDEX IF NOT EXISTS idx_files_country
  ON files (contributor_country, downloads DESC);

-- ------------------------------------------------------------------
-- Table: contributors — Phase 2 only.
-- NOTE: This table is created now so the schema is complete, but
-- Phase 1 does NOT populate it. No Worker code in Phase 1 reads or
-- writes this table. It is filled by the Phase 2 Contributors
-- endpoint work (totals + estimated earnings range).
-- PHASE 2 NOTE: Phase 2 reads are computed LIVE from the files
-- table (GROUP BY contributor_id) — the Worker never reads this
-- table in Phase 2. It is kept only for future caching (if the
-- live GROUP BY ever gets slow, a job can fill this table
-- instead). Do NOT fill it by hand; the live query is the
-- source of truth.
-- ------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS contributors (
  contributor_id TEXT PRIMARY KEY,
  name TEXT,
  files_in_library INTEGER DEFAULT 0,
  total_downloads INTEGER DEFAULT 0,
  est_earnings_low REAL,
  est_earnings_high REAL,
  last_seen TEXT
);

CREATE INDEX IF NOT EXISTS idx_contrib_downloads
  ON contributors (total_downloads DESC);

-- ------------------------------------------------------------------
-- Table: selling_lists — Phase 2 only.
-- NOTE: Created now for schema completeness. Phase 1 does not use
-- it. Phase 2 (What's Selling Now) will store curated lists here
-- (slug, title, theme keywords, up to 100 asset IDs per list).
-- ------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS selling_lists (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  theme_keywords TEXT,
  file_type TEXT DEFAULT 'All',
  item_ids TEXT,
  updated_at TEXT NOT NULL
);

-- ------------------------------------------------------------------
-- Table: pool_stats — single-row counters, key/value style.
-- Keys: total_files, total_contributors, last_updated.
-- ------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pool_stats (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT OR IGNORE INTO pool_stats (key, value) VALUES ('total_files', '0');
INSERT OR IGNORE INTO pool_stats (key, value) VALUES ('total_contributors', '0');
INSERT OR IGNORE INTO pool_stats (key, value) VALUES ('last_updated', '');

-- ------------------------------------------------------------------
-- Table: daily_stats — one row per day (YYYY-MM-DD), Phase 1 test
-- numbers: how many contribute requests arrived, how many files
-- were added/updated, how many library reads, how many requests
-- were blocked by quota or the daily cap.
-- ------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS daily_stats (
  date TEXT PRIMARY KEY,
  searches_contributed INTEGER DEFAULT 0,
  files_added INTEGER DEFAULT 0,
  files_updated INTEGER DEFAULT 0,
  library_reads INTEGER DEFAULT 0,
  writes_blocked INTEGER DEFAULT 0
);

-- ------------------------------------------------------------------
-- Table: anon_tokens — anonymous contribute quota.
-- token_hash is the SHA-256 hash of the browser's random token.
-- The raw token is NEVER stored. One row per token; `day` is the
-- YYYY-MM-DD the counter belongs to (a new day resets the count).
-- blocked: 0 = allowed, 1 = blocked (manual/abuse flag only —
-- the Worker never sets it automatically).
-- ------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS anon_tokens (
  token_hash TEXT PRIMARY KEY,
  day TEXT NOT NULL,
  contributes_today INTEGER DEFAULT 0,
  blocked INTEGER DEFAULT 0
);

-- ------------------------------------------------------------------
-- PHASE 3 SCALE NOTES (code-notes only — NOT built, NOT deployed)
-- ------------------------------------------------------------------
-- D1 free tier: 500 MB storage PER DATABASE. Phase 3 target
-- (1,000,000 files x ~700 bytes) is about 700 MB — it will NOT
-- fit in one free database. Phase 3 needs ONE of these, and only
-- after Muhammad's decision:
--   (1) Paid tier: 10 GB per database — one database stays enough.
--   (2) Sharding across several free databases. Suggested shard
--       keys: file_type (e.g. one database per type group), or
--       asset_id ranges (e.g. 0–999999, 1000000–1999999, ...).
-- Sharding is a note here only. No shard routing, no second
-- database, and no paid-tier change is built in this package.
-- Phase 3 is NOT deployed with Phase 2.


-- ------------------------------------------------------------------
-- Table: download_snapshots — one daily observation per asset.
-- Historical comparisons only start after this table is deployed;
-- older download history cannot be reconstructed retroactively.
-- ------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS download_snapshots (
  asset_id TEXT NOT NULL,
  snapshot_date TEXT NOT NULL,
  downloads INTEGER NOT NULL CHECK (downloads >= 0),
  collected_at TEXT NOT NULL,
  PRIMARY KEY (asset_id, snapshot_date)
);
CREATE INDEX IF NOT EXISTS idx_snapshots_date_asset
  ON download_snapshots (snapshot_date, asset_id);
CREATE INDEX IF NOT EXISTS idx_files_category
  ON files (category, downloads DESC);
