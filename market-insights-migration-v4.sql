-- StockLensa — Market Insights migration v4 (contributor country)
-- ==================================================================
-- Adds files.contributor_country (PRD §7.2, FR-COUNTRY-3) so the
-- contributor's country survives the DB round-trip and can be shown
-- and filtered in the Contributors Pro Table and Deep Analysis.
--
-- SAFETY — READ BEFORE RUNNING:
--   1. Take a D1 backup/export FIRST (e.g. `wrangler d1 export`).
--   2. Run this file EXACTLY ONCE, against the existing remote D1
--      database `stocklensa-market` that already has the v3 schema.
--   3. Owner approval is REQUIRED before running it.
--   4. Do NOT rerun after success — ALTER TABLE is NOT idempotent;
--      a second run fails with "duplicate column name:
--      contributor_country". Existing records stay intact
--      (ADD COLUMN only, no data is changed or deleted).
--   5. Do NOT run against a fresh/empty database (no `files` table).
--
-- Apply with: wrangler d1 execute stocklensa-market --remote --file market-insights-migration-v4.sql

ALTER TABLE files ADD COLUMN contributor_country TEXT;

CREATE INDEX IF NOT EXISTS idx_files_contributor_country ON files(contributor_country);
