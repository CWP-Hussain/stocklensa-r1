/**
 * StockLensa — Market Insights Worker (Phase 3 — Worker v3)
 * ============================================================
 * Purpose: Public, login-free read API for the shared Market
 * Library pool + anonymous-token contribute endpoint that feeds
 * the pool from contributors' own live searches (opt-in only).
 *
 * Current API includes library, statistics, contributor, deep-analysis, Category Pulse, trending and snapshot endpoints (all under /v1):
 *   GET  /v1/library    — public pool browse (100 per page)
 *   GET  /v1/stats      — public pool counters
 *   GET  /v1/contributors — public contributors list (24 per page)
 *   GET  /v1/contributor/:id — one contributor + files + Estimated Earnings
 *   GET  /v1/selling-now — curated lists metadata (10 lists)
 *   GET  /v1/selling-now/:slug — one list's files (max 100)
 *   POST /v1/contribute — anonymous-token top-20 file upload
 *   GET  /v1/health     — Worker + D1 liveness check
 *   GET  /v1/thumb?url= — thumbnail proxy, *.ftcdn.net only, 1.5 MB cap
 *                          (Studio fallback when the direct browser fetch fails)
 *
 * Phase 1 endpoints (1, 2, 7, 8) are unchanged in behaviour, except
 * /v1/library gains a `demand=` filter (see handleLibrary).
 * Phase 2 additions: demand bands, contributors (computed live
 * from the files table — the contributors table is NOT read),
 * contributor detail with Estimated Earnings (range + method note,
 * never a single number), and What's Selling Now lists from the
 * LISTS constant below (D1 selling_lists only supplies updated_at).
 * Demand bands are StockLensa's own: High Demand / Steady /
 * Low Demand / New in Library. Never use other badge words here.
 * All analytical endpoints are explicitly scoped to the opt-in Community Library sample, never the complete Adobe Stock marketplace.
 *
 * Deploy notes: see MARKET_INSIGHTS_DEPLOY_GUIDE_ROMAN_URDU.md
 * in the same package. D1 binding name must be `DB`.
 * Env vars: CONTRIBUTE_ENABLED ("true"/"false"),
 * POOL_CAP (default 10000), DAILY_WRITE_CAP (default 5000).
 *
 * Abuse layers (per architecture doc sections 2.2 / 3.7):
 * server-side validation, per-token daily quota (100/day),
 * WAF rate-limit rule (Cloudflare dashboard, free plan 1 rule),
 * daily hard cap on writes, CONTRIBUTE_ENABLED kill switch.
 * Never stored here: API keys, emails, IPs, search queries.
 * Only the SHA-256 hash of the anonymous token is stored,
 * for quota counting — never the raw token.
 *
 * D1 query budget: Workers free limit is 50 D1 queries per
 * invocation. Worst case for one /v1/contribute call is about
 * 34 statements (quota + cap + existing-check + pool-cap
 * checks + 1 DELETE + 20 upserts + snapshot insert +
 * quota/daily updates + pool_stats recompute), so the Worker
 * stays inside the limit.
 */

// ------------------------------------------------------------------
// Config
// ------------------------------------------------------------------

const ALLOWED_ORIGINS = new Set([
  "https://stocklensa.com",
  "https://stocklensa.pages.dev",
  "https://stocklensa-r1.pages.dev", // R1 rebuild (2026-12-02) — new Pages site
]);

const FILE_TYPES = ["Photo", "Illustration", "Vector", "Video", "Template", "3D"];

const PER_PAGE = 100;
const MAX_PAGE = 10000;
const MAX_FILES_PER_REQUEST = 20;
const MAX_BODY_BYTES = 64 * 1024; // 64 KB (architecture doc section 2.2)
/* Share-pool rule (2026-12-02): a 100-asset search contributes in 5
   requests of 20 files, so the per-token quota counts REQUESTS and must
   allow a full day of normal searching: 100 requests/day = 20 full
   100-asset searches/day = at most 2,000 files/day per token. The
   global DAILY_WRITE_CAP (5000 files/day, all tokens) stays the abuse
   backstop; POOL_CAP (10000 files) stays the pool ceiling. */
const TOKEN_QUOTA_PER_DAY = 100; // requests/day per anonymous token
const TOKEN_MAX_LENGTH = 80;
const MAX_QUERY_LENGTH = 200;
const CONTRIBUTORS_PER_PAGE = 100; // R1 FR-NAV-1: 100 per page everywhere
const CONTRIBUTOR_FILES_PER_PAGE = 100;
const SELLING_NOW_LIMIT = 100;
const SELLING_NOW_CACHE_SECONDS = 900; // 15 min

// Thumbnail proxy (Studio fix pass, 2026-12-02): the Studio must see the
// reference image to build a concept, and a direct browser fetch of an
// Adobe thumbnail can fail (slow/blocked network, non-CORS host). The
// frontend tries the direct fetch first and only falls back to this
// endpoint. Allowlist is *.ftcdn.net ONLY; nothing is stored or logged
// (the requested URL is never written anywhere), no API keys pass
// through it, and the 1.5 MB cap matches the frontend cap.
const THUMB_MAX_BYTES = 1500000;
const THUMB_TIMEOUT_MS = 10000;

// Estimated Earnings — Adobe's PUBLISHED standard royalty rates, verified
// 2026-11-29 from contributor.stock.adobe.com/royalties (Adobe's own table).
// Non-video (Photos, Vectors, Illustrations): 33% — low $0.33 (large
// subscription minimum, 0-999 lifetime licences) to high $3.30 (3-credit
// monthly plan). Extended licence goes to $26.40 — shown in the royalty
// summary, NOT in the estimate range (rare, would skew it).
// Video: 35% — low $2.80 (750-credit annual plan) to high $28.00 (HD,
// 16-500 credit pack or on-demand). 4K ($56.00-$70.00) shown in the
// summary only. Always a range + method note.
const EARNINGS_NON_VIDEO_LOW = 0.33;
const EARNINGS_NON_VIDEO_HIGH = 3.3;
const EARNINGS_VIDEO_LOW = 2.8;
const EARNINGS_VIDEO_HIGH = 28.0;
const EARNINGS_NOTE =
  "Estimate based on public download counts and Adobe's published standard royalty rates — not a promise of payment; actual earnings depend on the buyer's plan.";
const ROYALTY = {
  source: "https://contributor.stock.adobe.com/royalties",
  non_video: { kind: "non_video", pct: 33, low: 0.33, high: 3.3, extended: 26.4 },
  video: { kind: "video", pct: 35, low: 2.8, high: 28, four_k_low: 56, four_k_high: 70 },
};

// What's Selling Now — curated lists (Phase 2). The lists live ONLY
// here in the Worker code, never in user input. To change a list,
// edit this constant and redeploy. D1 selling_lists only supplies
// updated_at per slug (null when no row exists yet).
// No religious-event themes or keywords anywhere in this list.
const LISTS = [
  { slug: "backgrounds", title: "Backgrounds", theme_keywords: ["background", "gradient", "pattern", "wallpaper"], file_type: "All" },
  { slug: "business", title: "Business", theme_keywords: ["business", "office", "corporate", "teamwork", "meeting"], file_type: "All" },
  { slug: "nature", title: "Nature", theme_keywords: ["nature", "landscape", "forest", "mountain", "ocean"], file_type: "All" },
  { slug: "technology", title: "Technology", theme_keywords: ["technology", "computer", "digital", "software", "network"], file_type: "All" },
  { slug: "food", title: "Food", theme_keywords: ["food", "fruit", "vegetables", "cooking", "restaurant"], file_type: "All" },
  { slug: "icons", title: "Icons", theme_keywords: ["icon", "symbol", "pictogram", "sign"], file_type: "All" },
  { slug: "textures", title: "Textures", theme_keywords: ["texture", "marble", "wood", "fabric", "grunge"], file_type: "All" },
  { slug: "abstract", title: "Abstract", theme_keywords: ["abstract", "geometric", "minimal", "shapes"], file_type: "All" },
  { slug: "travel", title: "Travel", theme_keywords: ["travel", "tourism", "city", "beach", "adventure"], file_type: "All" },
  { slug: "workspace", title: "Workspace", theme_keywords: ["workspace", "desk", "workplace", "home office", "laptop"], file_type: "All" },
];

// ------------------------------------------------------------------
// Small helpers
// ------------------------------------------------------------------

function corsHeaders(origin) {
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    return { "Access-Control-Allow-Origin": origin, Vary: "Origin" };
  }
  return {};
}

function jsonResponse(request, status, data, extraHeaders = {}) {
  const headers = new Headers({
    "Content-Type": "application/json",
    ...corsHeaders(request.headers.get("Origin")),
    ...extraHeaders,
  });
  return new Response(JSON.stringify(data), { status, headers });
}

function todayUTC() {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD
}

function secondsUntilMidnightUTC() {
  const now = new Date();
  const midnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0, 0, 0
  );
  return Math.max(1, Math.floor((midnight - now.getTime()) / 1000));
}

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text)
  );
  return [...new Uint8Array(buf)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// Escape LIKE wildcards so `q` is treated as literal text.
function escapeLike(s) {
  return s.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
}

function safeParseKeywords(raw) {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

// Cache key that includes the Origin, so a cached response never
// serves one site's Access-Control-Allow-Origin header to the other.
// The key is only used for cache lookup — it is never fetched.
function cacheKeyFor(request) {
  const origin = request.headers.get("Origin") || "none";
  const url = new URL(request.url);
  url.searchParams.set("__mi_origin", origin);
  return new Request(url.toString(), { method: "GET" });
}

async function readCached(request) {
  try {
    return await caches.default.match(cacheKeyFor(request));
  } catch {
    // Cache API is not available on workers.dev — only on the custom
    // domain (see deploy guide step 4). Fall through to D1.
    return null;
  }
}

async function writeCached(request, response) {
  try {
    await caches.default.put(cacheKeyFor(request), response.clone());
  } catch {
    // Cache unavailable — response is still returned normally.
  }
}

// ------------------------------------------------------------------
// GET /v1/library?type=&demand=&q=&country=&page=
// Public. Sort: downloads DESC. 100 rows per page.
// demand bands (StockLensa's own): high = downloads >= 1000,
// steady = 100..999, low = 1..99, new = downloads = 0.
// ------------------------------------------------------------------

async function handleLibrary(request, env) {
  const url = new URL(request.url);
  const type = url.searchParams.get("type") || "";
  const demand = url.searchParams.get("demand") || "";
  const category = (url.searchParams.get("category") || "").trim();
  const contributor = (url.searchParams.get("contributor") || "").trim();
  const country = (url.searchParams.get("country") || "").trim();
  const from = url.searchParams.get("from") || "";
  const to = url.searchParams.get("to") || "";
  const sort = url.searchParams.get("sort") || "downloads";
  const q = (url.searchParams.get("q") || "").trim();
  let page = parseInt(url.searchParams.get("page") || "1", 10);
  if (Number.isNaN(page)) page = 1;
  page = Math.min(Math.max(page, 1), MAX_PAGE);

  const orderBy = {
    downloads: "downloads DESC, last_seen DESC",
    latest: "upload_date DESC, downloads DESC",
    oldest: "upload_date ASC, downloads DESC",
    freshness: "last_seen DESC, downloads DESC",
    title: "title COLLATE NOCASE ASC",
  };
  if (type && !FILE_TYPES.includes(type)) return jsonResponse(request, 400, { error: "invalid_type" });
  if (demand && !["high", "steady", "low", "new"].includes(demand)) return jsonResponse(request, 400, { error: "invalid_demand" });
  if (q.length > MAX_QUERY_LENGTH || category.length > 100) return jsonResponse(request, 400, { error: "query_too_long" });
  if (contributor && !/^\d+$/.test(contributor)) return jsonResponse(request, 400, { error: "invalid_contributor" });
  if (country.length > 100) return jsonResponse(request, 400, { error: "invalid_country" });
  if (!orderBy[sort]) return jsonResponse(request, 400, { error: "invalid_sort" });
  const validDate = (v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v);
  if (!validDate(from) || !validDate(to) || (from && to && from > to)) return jsonResponse(request, 400, { error: "invalid_date_range" });

  const cached = await readCached(request);
  if (cached) return cached;
  const where = [];
  const params = [];
  if (type) { where.push("file_type = ?"); params.push(type); }
  if (category) { where.push("category = ?"); params.push(category); }
  if (contributor) { where.push("contributor_id = ?"); params.push(contributor); }
  if (country) { where.push("contributor_country = ?"); params.push(country); }
  if (from) { where.push("upload_date >= ?"); params.push(from); }
  if (to) { where.push("upload_date <= ?"); params.push(to); }
  if (demand === "high") where.push("downloads >= 1000");
  else if (demand === "steady") where.push("downloads >= 100 AND downloads <= 999");
  else if (demand === "low") where.push("downloads >= 1 AND downloads <= 99");
  else if (demand === "new") where.push("downloads = 0");
  if (q) {
    const like = `%${escapeLike(q)}%`;
    where.push("(title LIKE ? ESCAPE '\\' OR keywords LIKE ? ESCAPE '\\' OR asset_id LIKE ? ESCAPE '\\' OR contributor_name LIKE ? ESCAPE '\\')");
    params.push(like, like, like, like);
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const totalRow = await env.DB.prepare(`SELECT COUNT(*) AS total FROM files ${whereSql}`).bind(...params).first();
  const total = totalRow ? totalRow.total : 0;
  const offset = (page - 1) * PER_PAGE;
  const { results } = await env.DB.prepare(
    `SELECT asset_id, title, keywords, downloads, file_type, category, contributor_id, contributor_name, contributor_country, upload_date, thumbnail_url, ai_flag, first_seen, last_seen FROM files ${whereSql} ORDER BY ${orderBy[sort]} LIMIT ? OFFSET ?`
  ).bind(...params, PER_PAGE, offset).all();
  const statsRow = await env.DB.prepare("SELECT value FROM pool_stats WHERE key = 'last_updated'").first();
  const lastUpdated = statsRow ? statsRow.value : "";
  const files = (results || []).map((r) => ({
    asset_id: r.asset_id, title: r.title, keywords: safeParseKeywords(r.keywords), downloads: r.downloads,
    file_type: r.file_type, category: r.category || "", contributor_id: r.contributor_id,
    contributor_name: r.contributor_name, contributor_country: r.contributor_country || "", upload_date: r.upload_date, thumbnail_url: r.thumbnail_url,
    ai_flag: r.ai_flag, first_seen: r.first_seen, last_seen: r.last_seen,
  }));
  const response = jsonResponse(request, 200, { files, page, per_page: PER_PAGE, total, filters: { type, demand, category, contributor, country, from, to, sort } }, { "Cache-Control": "public, max-age=180", "X-MI-Updated": lastUpdated });
  await writeCached(request, response);
  return response;
}

// ------------------------------------------------------------------
// GET /v1/stats — public pool counters.
// ------------------------------------------------------------------

async function handleStats(request, env) {
  const cached = await readCached(request);
  if (cached) return cached;
  const [poolRes, typeRes, aiRes, categoryRes, snapRes] = await env.DB.batch([
    env.DB.prepare("SELECT key, value FROM pool_stats WHERE key IN ('total_files', 'total_contributors', 'last_updated')"),
    env.DB.prepare("SELECT file_type, COUNT(*) AS files, COALESCE(SUM(downloads),0) AS downloads, ROUND(AVG(downloads),2) AS avg_downloads FROM files GROUP BY file_type ORDER BY downloads DESC"),
    env.DB.prepare("SELECT SUM(CASE WHEN ai_flag_known = 1 AND ai_flag = 1 THEN 1 ELSE 0 END) AS ai_files, SUM(CASE WHEN ai_flag_known = 1 AND ai_flag = 0 THEN 1 ELSE 0 END) AS traditional_files, SUM(CASE WHEN ai_flag_known = 0 THEN 1 ELSE 0 END) AS unknown_files, COUNT(*) AS total FROM files"),
    env.DB.prepare("SELECT COUNT(*) AS categorized FROM files WHERE category IS NOT NULL AND category <> ''"),
    env.DB.prepare("SELECT COUNT(DISTINCT asset_id) AS assets_with_snapshots, COUNT(*) AS snapshot_rows FROM download_snapshots"),
  ]);
  const map = {};
  for (const r of poolRes.results || []) map[r.key] = r.value;
  const ai = (aiRes.results || [])[0] || {};
  const cats = (categoryRes.results || [])[0] || {};
  const snaps = (snapRes.results || [])[0] || {};
  const data = {
    total_files: parseInt(map.total_files || "0", 10) || 0,
    total_contributors: parseInt(map.total_contributors || "0", 10) || 0,
    last_updated: map.last_updated || "",
    downloads_by_type: (typeRes.results || []).map(r => ({ file_type: r.file_type, files: r.files, downloads: r.downloads, avg_downloads: r.avg_downloads })),
    ai_split: { ai_files: ai.ai_files || 0, traditional_files: ai.traditional_files || 0, unknown_files: ai.unknown_files || 0, total: ai.total || 0 },
    category_coverage: { categorized_files: cats.categorized || 0, total_files: parseInt(map.total_files || "0",10) || 0 },
    snapshot_coverage: { assets: snaps.assets_with_snapshots || 0, rows: snaps.snapshot_rows || 0 },
  };
  const response = jsonResponse(request, 200, data, { "Cache-Control": "public, max-age=90", "X-MI-Updated": data.last_updated });
  await writeCached(request, response);
  return response;
}

// ------------------------------------------------------------------
// GET /v1/contributors?sort=top&page=
// Public. Computed LIVE from the files table (GROUP BY) — the
// contributors table is NOT read here; it is kept for future
// caching only. Sort: total_downloads DESC. 24 rows per page.
// ------------------------------------------------------------------

async function handleContributors(request, env) {
  const url = new URL(request.url);
  const sort = url.searchParams.get("sort") || "downloads";
  const type = url.searchParams.get("type") || "";
  const category = (url.searchParams.get("category") || "").trim();
  const country = (url.searchParams.get("country") || "").trim();
  let page = parseInt(url.searchParams.get("page") || "1", 10);
  if (Number.isNaN(page)) page = 1;
  page = Math.min(Math.max(page, 1), MAX_PAGE);
  const orderBy = { downloads: "total_downloads DESC", files: "files_in_library DESC", latest: "latest_upload DESC" };
  if (!orderBy[sort]) return jsonResponse(request, 400, { error: "invalid_sort" });
  if (type && !FILE_TYPES.includes(type)) return jsonResponse(request, 400, { error: "invalid_type" });
  if (category.length > 100) return jsonResponse(request, 400, { error: "invalid_category" });
  if (country.length > 100) return jsonResponse(request, 400, { error: "invalid_country" });
  const cached = await readCached(request);
  if (cached) return cached;
  const where = [];
  const params = [];
  if (type) { where.push("file_type = ?"); params.push(type); }
  if (category) { where.push("category = ?"); params.push(category); }
  if (country) { where.push("contributor_country = ?"); params.push(country); }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const totalRow = await env.DB.prepare(`SELECT COUNT(DISTINCT contributor_id) AS total FROM files ${whereSql}`).bind(...params).first();
  const total = totalRow ? totalRow.total : 0;
  const offset = (page - 1) * CONTRIBUTORS_PER_PAGE;
  const { results } = await env.DB.prepare(
    `SELECT contributor_id, MAX(contributor_name) AS name, MAX(contributor_country) AS country, COUNT(*) AS files_in_library, COALESCE(SUM(downloads),0) AS total_downloads, MAX(upload_date) AS latest_upload FROM files ${whereSql} GROUP BY contributor_id ORDER BY ${orderBy[sort]} LIMIT ? OFFSET ?`
  ).bind(...params, CONTRIBUTORS_PER_PAGE, offset).all();
  const statsRow = await env.DB.prepare("SELECT value FROM pool_stats WHERE key = 'last_updated'").first();
  const lastUpdated = statsRow ? statsRow.value : "";
  const contributors = (results || []).map(r => ({ contributor_id: r.contributor_id, name: r.name, country: r.country || "", files_in_library: r.files_in_library, total_downloads: r.total_downloads, latest_upload: r.latest_upload || "" }));
  const response = jsonResponse(request, 200, { contributors, page, per_page: CONTRIBUTORS_PER_PAGE, total, filters: { sort, type, category, country } }, { "Cache-Control": "public, max-age=180", "X-MI-Updated": lastUpdated });
  await writeCached(request, response);
  return response;
}

// ------------------------------------------------------------------
// GET /v1/contributor/:id — public.
// id must be numeric only, else 400 { error: "invalid_id" }.
// Aggregates + that contributor's files (top 100 by downloads,
// page param, 100/page, same 11 public fields as /v1/library) +
// Estimated Earnings range from per-type download sums.
// ------------------------------------------------------------------

async function handleContributor(request, env, id) {
  const url = new URL(request.url);
  let page = parseInt(url.searchParams.get("page") || "1", 10);
  if (Number.isNaN(page)) page = 1;
  page = Math.min(Math.max(page, 1), MAX_PAGE);

  if (!/^\d+$/.test(id)) {
    return jsonResponse(request, 400, { error: "invalid_id" });
  }

  const cached = await readCached(request);
  if (cached) return cached;

  const agg = await env.DB.prepare(
    "SELECT contributor_id, MAX(contributor_name) AS name, " +
      "COUNT(*) AS files_in_library, SUM(downloads) AS total_downloads " +
      "FROM files WHERE contributor_id = ? GROUP BY contributor_id"
  )
    .bind(id)
    .first();
  if (!agg) {
    return jsonResponse(request, 404, { error: "contributor_not_found" });
  }

  // Estimated Earnings: per-type download sums x per-type rates.
  const { results: typeRows } = await env.DB.prepare(
    "SELECT file_type, SUM(downloads) AS dl FROM files " +
      "WHERE contributor_id = ? GROUP BY file_type"
  )
    .bind(id)
    .all();
  let low = 0;
  let high = 0;
  let videoDl = 0;
  let nonVideoDl = 0;
  for (const r of typeRows || []) {
    const d = r.dl || 0;
    if (r.file_type === "Video") {
      videoDl += d;
      low += d * EARNINGS_VIDEO_LOW;
      high += d * EARNINGS_VIDEO_HIGH;
    } else {
      nonVideoDl += d;
      low += d * EARNINGS_NON_VIDEO_LOW;
      high += d * EARNINGS_NON_VIDEO_HIGH;
    }
  }
  // Per-type royalty breakdown for the detail view's royalty summary.
  // Grouped Video vs non-video, matching the estimate math exactly.
  const earningsBreakdown = [];
  if (nonVideoDl > 0) {
    earningsBreakdown.push({
      kind: "non_video",
      downloads: nonVideoDl,
      low: Math.round(nonVideoDl * EARNINGS_NON_VIDEO_LOW * 100) / 100,
      high: Math.round(nonVideoDl * EARNINGS_NON_VIDEO_HIGH * 100) / 100,
    });
  }
  if (videoDl > 0) {
    earningsBreakdown.push({
      kind: "video",
      downloads: videoDl,
      low: Math.round(videoDl * EARNINGS_VIDEO_LOW * 100) / 100,
      high: Math.round(videoDl * EARNINGS_VIDEO_HIGH * 100) / 100,
    });
  }
  const estLow = Math.round(low * 100) / 100;
  const estHigh = Math.round(high * 100) / 100;
  const avgDownloads =
    agg.files_in_library > 0
      ? Math.round((agg.total_downloads / agg.files_in_library) * 100) / 100
      : 0;

  const offset = (page - 1) * CONTRIBUTOR_FILES_PER_PAGE;
  const { results } = await env.DB.prepare(
    `SELECT asset_id, title, keywords, downloads, file_type, ` +
      `contributor_id, contributor_name, contributor_country, upload_date, thumbnail_url, ` +
      `ai_flag, category, first_seen, last_seen FROM files WHERE contributor_id = ? ` +
      `ORDER BY downloads DESC LIMIT ? OFFSET ?`
  )
    .bind(id, CONTRIBUTOR_FILES_PER_PAGE, offset)
    .all();

  const statsRow = await env.DB.prepare(
    "SELECT value FROM pool_stats WHERE key = 'last_updated'"
  ).first();
  const lastUpdated = statsRow ? statsRow.value : "";

  const files = (results || []).map((r) => ({
    asset_id: r.asset_id,
    title: r.title,
    keywords: safeParseKeywords(r.keywords),
    downloads: r.downloads,
    file_type: r.file_type,
    contributor_id: r.contributor_id,
    contributor_name: r.contributor_name,
    contributor_country: r.contributor_country || "",
    upload_date: r.upload_date,
    thumbnail_url: r.thumbnail_url,
    ai_flag: r.ai_flag,
    category: r.category || "",
    first_seen: r.first_seen,
    last_seen: r.last_seen,
  }));

  const countryRow = await env.DB.prepare(
    "SELECT contributor_country FROM files WHERE contributor_id = ? AND contributor_country IS NOT NULL AND contributor_country <> '' ORDER BY last_seen DESC LIMIT 1"
  ).bind(id).first();

  const response = jsonResponse(
    request,
    200,
    {
      contributor_id: agg.contributor_id,
      name: agg.name,
      country: countryRow ? countryRow.contributor_country : "",
      files_in_library: agg.files_in_library,
      total_downloads: agg.total_downloads,
      avg_downloads: avgDownloads,
      est_earnings_low: estLow,
      est_earnings_high: estHigh,
      earnings_method: "estimate",
      earnings_note: EARNINGS_NOTE,
      earnings_breakdown: earningsBreakdown,
      royalty_rates: ROYALTY,
      files,
      page,
      per_page: CONTRIBUTOR_FILES_PER_PAGE,
    },
    { "Cache-Control": "public, max-age=300", "X-MI-Updated": lastUpdated }
  );
  await writeCached(request, response);
  return response;
}

// ------------------------------------------------------------------
// GET /v1/selling-now — public.
// Returns the 10 curated lists metadata from the LISTS constant.
// updated_at comes from D1 selling_lists when a row exists,
// else null (frontend shows "Not updated yet"). Cache 15 min.
// ------------------------------------------------------------------

async function handleSellingNow(request, env) {
  const cached = await readCached(request);
  if (cached) return cached;

  const { results } = await env.DB.prepare(
    "SELECT slug, updated_at FROM selling_lists"
  ).all();
  const updatedBySlug = {};
  for (const r of results || []) updatedBySlug[r.slug] = r.updated_at;

  const lists = LISTS.map((l) => ({
    slug: l.slug,
    title: l.title,
    theme_keywords: [...l.theme_keywords],
    file_type: l.file_type,
    updated_at: updatedBySlug[l.slug] || null,
  }));

  const latestUpdated = lists
    .map((l) => l.updated_at)
    .filter(Boolean)
    .sort()
    .pop() || "";

  const response = jsonResponse(
    request,
    200,
    { lists },
    {
      "Cache-Control": `public, max-age=${SELLING_NOW_CACHE_SECONDS}`,
      "X-MI-Updated": latestUpdated,
    }
  );
  await writeCached(request, response);
  return response;
}

// ------------------------------------------------------------------
// GET /v1/selling-now/:slug — public.
// slug must be one of the 10 LISTS slugs, else 404.
// Files: file_type filter when the list sets one, and
// (title LIKE %kw% OR keywords LIKE %kw%) for any theme keyword
// (LIKE wildcards escaped), ORDER BY downloads DESC, LIMIT 100.
// Cache 15 min.
// ------------------------------------------------------------------

async function handleSellingNowSlug(request, env, slug) {
  const list = LISTS.find((l) => l.slug === slug);
  if (!list) {
    return jsonResponse(request, 404, { error: "list_not_found" });
  }

  const cached = await readCached(request);
  if (cached) return cached;

  const updatedRow = await env.DB.prepare(
    "SELECT updated_at FROM selling_lists WHERE slug = ?"
  )
    .bind(slug)
    .first();
  const updatedAt = updatedRow ? updatedRow.updated_at : null;

  const where = [];
  const params = [];
  if (list.file_type && list.file_type !== "All") {
    where.push("file_type = ?");
    params.push(list.file_type);
  }
  const kwClauses = [];
  for (const kw of list.theme_keywords) {
    const like = `%${escapeLike(kw)}%`;
    kwClauses.push("(title LIKE ? ESCAPE '\\' OR keywords LIKE ? ESCAPE '\\')");
    params.push(like, like);
  }
  if (kwClauses.length > 0) {
    where.push(`(${kwClauses.join(" OR ")})`);
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const { results } = await env.DB.prepare(
    `SELECT asset_id, title, keywords, downloads, file_type, ` +
      `contributor_id, contributor_name, contributor_country, upload_date, thumbnail_url, ` +
      `ai_flag, last_seen FROM files ${whereSql} ` +
      `ORDER BY downloads DESC LIMIT ?`
  )
    .bind(...params, SELLING_NOW_LIMIT)
    .all();

  const files = (results || []).map((r) => ({
    asset_id: r.asset_id,
    title: r.title,
    keywords: safeParseKeywords(r.keywords),
    downloads: r.downloads,
    file_type: r.file_type,
    contributor_id: r.contributor_id,
    contributor_name: r.contributor_name,
    contributor_country: r.contributor_country || "",
    upload_date: r.upload_date,
    thumbnail_url: r.thumbnail_url,
    ai_flag: r.ai_flag,
    last_seen: r.last_seen,
  }));

  const response = jsonResponse(
    request,
    200,
    {
      slug: list.slug,
      title: list.title,
      updated_at: updatedAt,
      files,
      count: files.length,
    },
    {
      "Cache-Control": `public, max-age=${SELLING_NOW_CACHE_SECONDS}`,
      "X-MI-Updated": updatedAt || "",
    }
  );
  await writeCached(request, response);
  return response;
}

// ------------------------------------------------------------------
// Deep analysis, Category Pulse and historical performance endpoints.
// All calculations are based only on the opt-in Community Library.
// They are not Adobe-wide market statistics.
// ------------------------------------------------------------------

async function handleDeepAnalysis(request, env) {
  const cached = await readCached(request);
  if (cached) return cached;
  const [poolCount, sampleRows] = await env.DB.batch([
    env.DB.prepare("SELECT COUNT(*) AS total FROM files"),
    env.DB.prepare("SELECT asset_id,title,keywords,downloads,file_type,category,contributor_id,contributor_name,contributor_country,upload_date,ai_flag,ai_flag_known FROM files ORDER BY last_seen DESC LIMIT 3000"),
  ]);
  const rows = sampleRows.results || [];
  const totalPoolAssets = (poolCount.results[0] || {}).total || 0;
  const typeMap = new Map(), categoryMap = new Map(), keywordMap = new Map(), yearMap = new Map(), monthMap = new Map(), creatorMap = new Map();
  let totalDownloads = 0, categorized = 0;
  const ai = { ai_files: 0, traditional_files: 0, unknown_files: 0, ai_downloads: 0, traditional_downloads: 0, unknown_downloads: 0 };
  const add = (map, key, init) => { if (!map.has(key)) map.set(key, init()); return map.get(key); };
  for (const r of rows) {
    const dl = Number(r.downloads) || 0; totalDownloads += dl;
    const typ = add(typeMap, r.file_type || "Unknown", () => ({ file_type: r.file_type || "Unknown", files: 0, downloads: 0 })); typ.files++; typ.downloads += dl;
    const catName = (r.category || "").trim();
    if (catName) { categorized++; const c = add(categoryMap, catName, () => ({ category: catName, files: 0, downloads: 0, ai_files: 0, traditional_files: 0, unknown_ai_files: 0 })); c.files++; c.downloads += dl; if (r.ai_flag_known === 1 && r.ai_flag === 1) c.ai_files++; else if (r.ai_flag_known === 1 && r.ai_flag === 0) c.traditional_files++; else c.unknown_ai_files++; }
    if (r.ai_flag_known === 1 && r.ai_flag === 1) { ai.ai_files++; ai.ai_downloads += dl; } else if (r.ai_flag_known === 1 && r.ai_flag === 0) { ai.traditional_files++; ai.traditional_downloads += dl; } else { ai.unknown_files++; ai.unknown_downloads += dl; }
    const year = (r.upload_date || "").slice(0,4); if (/^\d{4}$/.test(year)) yearMap.set(year, (yearMap.get(year)||0)+1);
    const month = (r.upload_date || "").slice(0,7); if (/^\d{4}-\d{2}$/.test(month)) monthMap.set(month, (monthMap.get(month)||0)+1);
    const creatorId = r.contributor_id || "";
    if (creatorId) { const c = add(creatorMap, creatorId, () => ({ contributor_id: creatorId, name: r.contributor_name || "", country: r.contributor_country || "", files: 0, downloads: 0, first_upload: r.upload_date || "9999-99-99", latest_upload: r.upload_date || "", months: new Set() })); c.files++; c.downloads += dl; if (!c.country && r.contributor_country) c.country = r.contributor_country; if (r.upload_date && (!c.first_upload || r.upload_date < c.first_upload)) c.first_upload = r.upload_date; if (r.upload_date > c.latest_upload) c.latest_upload = r.upload_date; if(/^\d{4}-\d{2}$/.test(month))c.months.add(month); }
    const kws = safeParseKeywords(r.keywords).slice(0,49);
    for (const raw of kws) { const kw = String(raw || "").trim().toLowerCase(); if (!kw || kw.length > 80) continue; const k = add(keywordMap, kw, () => ({ keyword: String(raw).trim(), normalized: kw, files: 0, downloads: 0 })); k.files++; k.downloads += dl; }
  }
  const topKeywords = [...keywordMap.values()].map(k => ({ ...k, avg_downloads: k.files ? Math.round(k.downloads/k.files*100)/100 : 0 })).sort((a,b)=>b.files-a.files || b.avg_downloads-a.avg_downloads).slice(0,30);
  const categories = [...categoryMap.values()].map(c => ({ ...c, avg_downloads: c.files ? Math.round(c.downloads/c.files*100)/100 : 0 })).sort((a,b)=>b.downloads-a.downloads);
  const contributors = [...creatorMap.values()].map(c => ({contributor_id:c.contributor_id,name:c.name,country:c.country||"",files:c.files,downloads:c.downloads,avg_downloads:c.files?Math.round(c.downloads/c.files*100)/100:0,first_upload:c.first_upload==='9999-99-99'?'':c.first_upload,latest_upload:c.latest_upload,active_upload_months:c.months.size,avg_uploads_per_active_month:c.months.size?Math.round(c.files/c.months.size*100)/100:0})).sort((a,b)=>b.files-a.files).slice(0,20);
  const typeBreakdown = [...typeMap.values()].map(t => ({...t, avg_downloads:t.files?Math.round(t.downloads/t.files*100)/100:0})).sort((a,b)=>b.downloads-a.downloads);
  const uploadsByYear = [...yearMap.entries()].sort((a,b)=>b[0].localeCompare(a[0])).map(([year,files])=>({year,files}));
  const uploadsByMonth = [...monthMap.entries()].sort((a,b)=>a[0].localeCompare(b[0])).slice(-24).map(([month,files])=>({month,files}));
  const response = jsonResponse(request, 200, {
    sample: { assets: rows.length, total_pool_assets: totalPoolAssets, sampled: totalPoolAssets > rows.length, sample_limit: 3000, pool_cap: 10000, scope: "opt_in_community_library", category_coverage_pct: rows.length ? Math.round(categorized/rows.length*1000)/10 : 0, generated_at: new Date().toISOString() },
    overview: { assets: rows.length, total_pool_assets: totalPoolAssets, downloads: totalDownloads, categories: categories.length, contributors: creatorMap.size },
    file_types: typeBreakdown, categories,
    ai_vs_traditional: { ...ai, total_files: ai.ai_files + ai.traditional_files + ai.unknown_files },
    top_keywords: topKeywords, upload_years: uploadsByYear, upload_months: uploadsByMonth, contributor_patterns: contributors,
    notes: ["Community Library sample only; not the complete Adobe Stock marketplace.", "Keyword frequency represents occurrence in indexed asset metadata, not buyer search volume.", "Download counts are third-party observed figures, not Adobe audited sales.", "Analytics may use a capped recent sample when the Community Library exceeds the analysis limit."]
  }, { "Cache-Control": "public, max-age=180" });
  await writeCached(request, response);
  return response;
}

async function handleCategoryPulse(request, env) {
  const cached = await readCached(request);
  if (cached) return cached;
  const [poolRow, coverageRow, categoryRows, contributorRow] = await env.DB.batch([
    env.DB.prepare("SELECT COUNT(*) AS total FROM files"),
    env.DB.prepare("SELECT COUNT(*) AS categorized FROM files WHERE category IS NOT NULL AND category <> ''"),
    env.DB.prepare("SELECT category,COUNT(*) AS files,COALESCE(SUM(downloads),0) AS downloads,ROUND(AVG(downloads),2) AS avg_downloads,SUM(CASE WHEN ai_flag_known=1 AND ai_flag=1 THEN 1 ELSE 0 END) AS ai_files,SUM(CASE WHEN ai_flag_known=1 AND ai_flag=0 THEN 1 ELSE 0 END) AS traditional_files FROM files WHERE category IS NOT NULL AND category <> '' GROUP BY category ORDER BY downloads DESC"),
    env.DB.prepare("SELECT COUNT(DISTINCT contributor_id) AS contributors FROM files"),
  ]);
  const total = (poolRow.results[0] || {}).total || 0;
  const categorized = (coverageRow.results[0] || {}).categorized || 0;
  const contributors = (contributorRow.results[0] || {}).contributors || 0;
  const rows = categoryRows.results || [];
  const eligible = rows.filter(r => Number(r.files) >= 10);
  const ready = total >= 100 && categorized >= 50 && eligible.length >= 3;
  let categories = rows.map(r => { const known = Number(r.ai_files || 0) + Number(r.traditional_files || 0); return { category:r.category, files:r.files, downloads:r.downloads, avg_downloads:r.avg_downloads, ai_files:r.ai_files, traditional_files:r.traditional_files, unknown_ai_files:r.files-known, ai_share:known?Math.round(r.ai_files/known*1000)/10:null, eligible_for_signal:Number(r.files)>=10, opportunity_signal:null }; });
  if (ready) {
    const eligibleCategories = categories.filter(x=>x.eligible_for_signal);
    const avgVals = eligibleCategories.map(x=>x.avg_downloads).sort((a,b)=>a-b);
    const supplyVals = eligibleCategories.map(x=>x.files).sort((a,b)=>a-b);
    const percentile = (arr,v) => arr.length < 2 ? 50 : Math.round(arr.filter(x=>x<=v).length/(arr.length-1)*100);
    categories = categories.map(c=>c.eligible_for_signal?({ ...c, opportunity_signal: Math.round(percentile(avgVals,c.avg_downloads)*0.6 + (100-percentile(supplyVals,c.files))*0.4), signal_label:"Community Library opportunity signal" }):c).sort((a,b)=>(b.opportunity_signal??-1)-(a.opportunity_signal??-1));
  }
  const data = { status: ready ? "ready" : "collecting", sample: { total_assets: total, categorized_assets: categorized, categories: rows.length, contributors, coverage_pct: total?Math.round(categorized/total*1000)/10:0 }, minimums: { total_assets:100, categorized_assets:50, categories_with_10_assets:3 }, categories, method: "Relative comparison within the categorized Community Library sample. Downloads are a demand proxy; asset count is an indexed-supply proxy. Not marketplace-wide Adobe data." };
  const response = jsonResponse(request,200,data,{"Cache-Control":"public, max-age=300"});
  await writeCached(request,response);
  return response;
}

async function handleSnapshot(request, env, id) {
  if (!/^\d+$/.test(id)) return jsonResponse(request,400,{error:"invalid_id"});
  const cached = await readCached(request); if (cached) return cached;
  const current = await env.DB.prepare("SELECT downloads,last_seen FROM files WHERE asset_id=?").bind(id).first();
  if (!current) return jsonResponse(request,404,{error:"asset_not_in_library"});
  const [today, week, month] = await env.DB.batch([
    env.DB.prepare("SELECT downloads,snapshot_date FROM download_snapshots WHERE asset_id=? AND snapshot_date=date('now') ORDER BY snapshot_date DESC LIMIT 1").bind(id),
    env.DB.prepare("SELECT downloads,snapshot_date FROM download_snapshots WHERE asset_id=? AND snapshot_date BETWEEN date('now','-8 days') AND date('now','-7 days') ORDER BY snapshot_date DESC LIMIT 1").bind(id),
    env.DB.prepare("SELECT downloads,snapshot_date FROM download_snapshots WHERE asset_id=? AND snapshot_date BETWEEN date('now','-31 days') AND date('now','-30 days') ORDER BY snapshot_date DESC LIMIT 1").bind(id),
  ]);
  const t = (today.results||[])[0] || null, w=(week.results||[])[0]||null, m=(month.results||[])[0]||null;
  const fresh = !!current.last_seen && current.last_seen >= new Date(Date.now()-3*86400000).toISOString().slice(0,10);
  const data={asset_id:id,current_downloads:current.downloads,last_seen:current.last_seen,is_fresh:fresh,today_snapshot:t,seven_day_baseline:w,thirty_day_baseline:m,delta_7d:fresh&&w?current.downloads-w.downloads:null,delta_30d:fresh&&m?current.downloads-m.downloads:null,has_7d:fresh&&!!w,has_30d:fresh&&!!m};
  const response=jsonResponse(request,200,data,{"Cache-Control":"public, max-age=120"}); await writeCached(request,response); return response;
}

async function handleTrending(request, env) {
  const cached = await readCached(request); if (cached) return cached;
  const {results:currentRows}=await env.DB.prepare("SELECT asset_id,title,keywords,downloads,file_type,category,contributor_id,contributor_name,contributor_country,upload_date,thumbnail_url,ai_flag,last_seen FROM files WHERE last_seen >= date('now','-3 days') ORDER BY downloads DESC LIMIT 10000").all();
  const [weekRows, monthRows, countRow]=await env.DB.batch([
    env.DB.prepare("SELECT s.asset_id,s.downloads,s.snapshot_date FROM download_snapshots s INNER JOIN (SELECT asset_id,MAX(snapshot_date) AS d FROM download_snapshots WHERE snapshot_date BETWEEN date('now','-8 days') AND date('now','-7 days') GROUP BY asset_id) x ON x.asset_id=s.asset_id AND x.d=s.snapshot_date"),
    env.DB.prepare("SELECT s.asset_id,s.downloads,s.snapshot_date FROM download_snapshots s INNER JOIN (SELECT asset_id,MAX(snapshot_date) AS d FROM download_snapshots WHERE snapshot_date BETWEEN date('now','-31 days') AND date('now','-30 days') GROUP BY asset_id) x ON x.asset_id=s.asset_id AND x.d=s.snapshot_date"),
    env.DB.prepare("SELECT COUNT(*) AS total FROM files"),
  ]);
  const wmap=new Map((weekRows.results||[]).map(r=>[r.asset_id,r]));
  const mmap=new Map((monthRows.results||[]).map(r=>[r.asset_id,r]));
  const assets=(currentRows||[]).map(f=>{const w=wmap.get(f.asset_id),m=mmap.get(f.asset_id);return {...f,delta_7d:w?f.downloads-w.downloads:null,delta_30d:m?f.downloads-m.downloads:null,snapshot_7d_date:w?w.snapshot_date:null,snapshot_30d_date:m?m.snapshot_date:null};});
  const with7=assets.filter(a=>a.delta_7d!==null).length, with30=assets.filter(a=>a.delta_30d!==null).length;
  const total=(countRow.results[0]||{}).total||0;
  const active=total>=100 && with7>=50;
  const trending=active?assets.filter(a=>(a.delta_7d||0)>0).sort((a,b)=>b.delta_7d-a.delta_7d).slice(0,100):[];
  const response=jsonResponse(request,200,{status:active?"ready":"collecting",active,assets:trending,total_assets:total,assets_with_7d_baseline:with7,assets_with_30d_baseline:with30,fresh_assets:assets.length,minimums:{total_assets:100,seven_day_baselines:50},message:active?"Based on observed download changes in the Community Library.":"Historical snapshots are still collecting. A real trend needs at least 100 indexed assets and 50 recently observed assets with a comparable 7-day baseline."},{"Cache-Control":"public, max-age=180"});
  await writeCached(request,response); return response;
}

// ------------------------------------------------------------------
// GET /v1/health — public liveness check. No cache.
// ------------------------------------------------------------------

async function handleHealth(request, env) {
  try {
    await env.DB.prepare("SELECT 1 AS ok").first();
    return jsonResponse(
      request,
      200,
      { ok: true, db: "up" },
      { "Cache-Control": "no-store" }
    );
  } catch {
    return jsonResponse(
      request,
      503,
      { ok: false, db: "down" },
      { "Cache-Control": "no-store" }
    );
  }
}

// ------------------------------------------------------------------
// POST /v1/contribute — validation + quota + cap + upsert.
// ------------------------------------------------------------------

// Validate ONE file object. Returns null when valid, otherwise
// { error, field, index, detail } naming the bad field.
function validateFile(f, index) {
  const fail = (field, detail) => ({
    error: `invalid_${field}`,
    field,
    index,
    detail,
  });
  if (!f || typeof f !== "object" || Array.isArray(f)) {
    return fail("file", "file must be an object");
  }
  if (typeof f.asset_id !== "string" || !/^\d+$/.test(f.asset_id)) {
    return fail("asset_id", "asset_id must be a numeric string");
  }
  if (
    typeof f.title !== "string" ||
    f.title.length === 0 ||
    f.title.length > 200
  ) {
    return fail("title", "title must be a string of 1-200 characters");
  }
  if (
    f.keywords !== undefined &&
    (!Array.isArray(f.keywords) ||
      f.keywords.length > 49 ||
      f.keywords.some((k) => typeof k !== "string"))
  ) {
    return fail(
      "keywords",
      "keywords must be an array of max 49 strings"
    );
  }
  if (
    !Number.isInteger(f.downloads) ||
    f.downloads < 1 ||
    f.downloads > 500000
  ) {
    return fail(
      "downloads",
      "downloads must be an integer between 1 and 500000"
    );
  }
  if (!FILE_TYPES.includes(f.file_type)) {
    return fail(
      "file_type",
      "file_type must be one of " + FILE_TYPES.join(", ")
    );
  }
  if (
    typeof f.contributor_id !== "string" ||
    !/^\d+$/.test(f.contributor_id)
  ) {
    return fail(
      "contributor_id",
      "contributor_id must be a numeric string"
    );
  }
  if (
    f.contributor_name !== undefined &&
    (typeof f.contributor_name !== "string" ||
      f.contributor_name.length > 100)
  ) {
    return fail(
      "contributor_name",
      "contributor_name must be a string of max 100 characters"
    );
  }
  if (
    f.contributor_country !== undefined &&
    (typeof f.contributor_country !== "string" ||
      f.contributor_country.length > 100)
  ) {
    return fail(
      "contributor_country",
      "contributor_country must be a string of max 100 characters"
    );
  }
  if (
    f.upload_date !== undefined &&
    f.upload_date !== "" &&
    (typeof f.upload_date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(f.upload_date) ||
      Number.isNaN(Date.parse(f.upload_date)))
  ) {
    return fail("upload_date", "upload_date must be YYYY-MM-DD or empty");
  }
  if (
    f.thumbnail_url !== undefined &&
    (typeof f.thumbnail_url !== "string" ||
      (f.thumbnail_url !== "" && !f.thumbnail_url.startsWith("https://")) ||
      f.thumbnail_url.length > 500)
  ) {
    return fail(
      "thumbnail_url",
      "thumbnail_url must be empty or an HTTPS URL (max 500 characters)"
    );
  }
  if (f.ai_flag !== 0 && f.ai_flag !== 1 && f.ai_flag !== null) {
    return fail("ai_flag", "ai_flag must be 0, 1 or null when unknown");
  }
  if (f.ai_flag_known !== undefined && f.ai_flag_known !== 0 && f.ai_flag_known !== 1) {
    return fail("ai_flag_known", "ai_flag_known must be 0 or 1");
  }
  if (f.category !== undefined && (typeof f.category !== "string" || f.category.length > 100)) {
    return fail("category", "category must be a string of max 100 characters");
  }
  return null;
}

// Best-effort counter for requests blocked by quota / daily cap.
async function bumpWritesBlocked(env, today) {
  try {
    await env.DB.prepare(
      "INSERT INTO daily_stats (date, writes_blocked) VALUES (?, 1) " +
        "ON CONFLICT(date) DO UPDATE SET " +
        "writes_blocked = daily_stats.writes_blocked + 1"
    )
      .bind(today)
      .run();
  } catch {
    // Monitoring counter only — never fail the request over it.
  }
}

async function handleContribute(request, env) {
  const noStore = { "Cache-Control": "no-store" };

  // 1. Kill switch — one env flag turns contribute off entirely.
  if (env.CONTRIBUTE_ENABLED === "false") {
    return jsonResponse(request, 503, { error: "contribute_disabled" }, noStore);
  }

  // 2. Anonymous token header (any non-empty string, max 80 chars).
  const token = request.headers.get("X-MI-Token");
  if (!token || token.trim() === "" || token.length > TOKEN_MAX_LENGTH) {
    return jsonResponse(request, 401, { error: "missing_token" }, noStore);
  }

  // 3. Body: size limit, valid JSON, files array of 1..20.
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) {
    return jsonResponse(request, 413, { error: "body_too_large" }, noStore);
  }
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return jsonResponse(request, 400, { error: "invalid_json" }, noStore);
  }
  if (!body || !Array.isArray(body.files)) {
    return jsonResponse(request, 400, { error: "invalid_body" }, noStore);
  }
  if (body.files.length === 0) {
    return jsonResponse(request, 400, { error: "empty_files" }, noStore);
  }
  if (body.files.length > MAX_FILES_PER_REQUEST) {
    return jsonResponse(request, 400, { error: "too_many_files" }, noStore);
  }

  // 4. Validate EVERY file — one bad file rejects the whole request.
  for (let i = 0; i < body.files.length; i++) {
    const err = validateFile(body.files[i], i);
    if (err) {
      return jsonResponse(request, 400, err, noStore);
    }
  }

  const today = todayUTC();
  const tokenHash = await sha256Hex(token);

  // 5. Per-token daily quota: 100 contribute requests/day.
  const tokenRow = await env.DB.prepare(
    "SELECT day, contributes_today, blocked FROM anon_tokens WHERE token_hash = ?"
  )
    .bind(tokenHash)
    .first();
  let contributesToday = 0;
  if (tokenRow) {
    if (tokenRow.blocked === 1) {
      await bumpWritesBlocked(env, today);
      return jsonResponse(request, 429, { error: "token_blocked" }, {
        ...noStore,
        "Retry-After": String(secondsUntilMidnightUTC()),
      });
    }
    contributesToday = tokenRow.day === today ? tokenRow.contributes_today : 0;
  }
  if (contributesToday >= TOKEN_QUOTA_PER_DAY) {
    await bumpWritesBlocked(env, today);
    return jsonResponse(request, 429, { error: "quota_exceeded" }, {
      ...noStore,
      "Retry-After": String(secondsUntilMidnightUTC()),
    });
  }

  // 6. Daily hard cap on writes (files added + updated today).
  const dailyCap = parseInt(env.DAILY_WRITE_CAP || "5000", 10) || 5000;
  const dailyRow = await env.DB.prepare(
    "SELECT files_added, files_updated FROM daily_stats WHERE date = ?"
  )
    .bind(today)
    .first();
  const writesToday = dailyRow
    ? dailyRow.files_added + dailyRow.files_updated
    : 0;
  if (writesToday >= dailyCap) {
    await bumpWritesBlocked(env, today);
    return jsonResponse(request, 503, { error: "daily_cap_reached" }, noStore);
  }

  // 7. Which files already exist in the pool?
  const ids = body.files.map((f) => f.asset_id);
  const placeholders = ids.map(() => "?").join(",");
  const { results: existingRows } = await env.DB.prepare(
    `SELECT asset_id FROM files WHERE asset_id IN (${placeholders})`
  )
    .bind(...ids)
    .all();
  const existingIds = new Set((existingRows || []).map((r) => r.asset_id));
  const newFiles = body.files.filter((f) => !existingIds.has(f.asset_id));
  const updatedCount = body.files.length - newFiles.length;

  // 8. Pool cap: new files only get in when there is free space,
  //    or when their downloads beat the current lowest file(s).
  //    Weakest new files are checked against the weakest pool files
  //    first, so the pool keeps its highest-download files.
  const poolCap = parseInt(env.POOL_CAP || "10000", 10) || 10000;
  let acceptedNew = [...newFiles];
  let skipped = 0;
  const toDelete = [];
  if (newFiles.length > 0) {
    const countRow = await env.DB.prepare(
      "SELECT COUNT(*) AS total FROM files"
    ).first();
    const totalFiles = countRow ? countRow.total : 0;
    const freeSlots = Math.max(0, poolCap - totalFiles);
    if (newFiles.length > freeSlots) {
      const needReplace = newFiles.length - freeSlots;
      const { results: lowest } = await env.DB.prepare(
        "SELECT asset_id, downloads FROM files " +
          "ORDER BY downloads ASC, asset_id ASC LIMIT ?"
      )
        .bind(needReplace)
        .all();
      const victims = (lowest || []).sort((a, b) => a.downloads - b.downloads);
      const rankedNew = [...newFiles].sort((a, b) => b.downloads - a.downloads);
      acceptedNew = [];
      let v = 0;
      for (let i = 0; i < rankedNew.length; i++) {
        const f = rankedNew[i];
        if (i < freeSlots) {
          acceptedNew.push(f);
          continue;
        }
        if (v < victims.length && f.downloads > victims[v].downloads) {
          acceptedNew.push(f);
          toDelete.push(victims[v].asset_id);
          v++;
        }
        // else: skipped — downloads do not beat the lowest pool file.
      }
      skipped = newFiles.length - acceptedNew.length;
    }
  }
  const acceptedNewIds = new Set(acceptedNew.map((f) => f.asset_id));
  const upsertFiles = body.files.filter(
    (f) => existingIds.has(f.asset_id) || acceptedNewIds.has(f.asset_id)
  );

  // 9. Upserts (one batch): delete replaced lowest files first,
  //    then INSERT ... ON CONFLICT. first_seen is never overwritten;
  //    downloads only changes when the new value differs.
  const stmts = [];
  const snapshotRows = [];
  if (toDelete.length > 0) {
    const delPlaceholders = toDelete.map(() => "?").join(",");
    stmts.push(
      env.DB.prepare(
        `DELETE FROM files WHERE asset_id IN (${delPlaceholders})`
      ).bind(...toDelete)
    );
  }
  for (const f of upsertFiles) {
    stmts.push(
      env.DB.prepare(
        "INSERT INTO files (asset_id, title, keywords, downloads, " +
          "file_type, category, contributor_id, contributor_name, contributor_country, upload_date, " +
          "thumbnail_url, ai_flag, ai_flag_known, first_seen, last_seen) " +
          "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) " +
          "ON CONFLICT(asset_id) DO UPDATE SET " +
          "title = excluded.title, " +
          "keywords = excluded.keywords, " +
          "downloads = CASE WHEN files.downloads <> excluded.downloads " +
          "THEN excluded.downloads ELSE files.downloads END, " +
          "category = COALESCE(NULLIF(excluded.category, ''), files.category), " +
          "contributor_id = excluded.contributor_id, " +
          "contributor_name = excluded.contributor_name, " +
          "contributor_country = COALESCE(NULLIF(excluded.contributor_country, ''), files.contributor_country), " +
          "upload_date = excluded.upload_date, " +
          "thumbnail_url = excluded.thumbnail_url, " +
          "ai_flag = CASE WHEN excluded.ai_flag_known = 1 THEN excluded.ai_flag ELSE files.ai_flag END, " +
          "ai_flag_known = CASE WHEN excluded.ai_flag_known = 1 THEN 1 ELSE files.ai_flag_known END, " +
          "last_seen = excluded.last_seen"
      ).bind(
        f.asset_id,
        f.title,
        JSON.stringify(f.keywords || []),
        f.downloads,
        f.file_type,
        f.category || "",
        f.contributor_id,
        f.contributor_name || "",
        f.contributor_country || "",
        f.upload_date || "",
        f.thumbnail_url || "",
        f.ai_flag,
        f.ai_flag_known === 1 ? 1 : 0,
        today,
        today
      )
    );
    snapshotRows.push(f.asset_id, today, f.downloads, today);
  }
  if (snapshotRows.length) {
    const rowCount = snapshotRows.length / 4;
    const valueSql = Array.from({ length: rowCount }, () => "(?, ?, ?, ?)").join(",");
    stmts.push(env.DB.prepare(
      "INSERT INTO download_snapshots (asset_id, snapshot_date, downloads, collected_at) VALUES " + valueSql +
      " ON CONFLICT(asset_id, snapshot_date) DO UPDATE SET downloads = excluded.downloads, collected_at = excluded.collected_at"
    ).bind(...snapshotRows));
  }

  // 10. Token quota + daily stats (same batch as the upserts).
  stmts.push(
    env.DB.prepare(
      "INSERT INTO anon_tokens (token_hash, day, contributes_today) " +
        "VALUES (?, ?, 1) ON CONFLICT(token_hash) DO UPDATE SET " +
        "day = excluded.day, " +
        "contributes_today = CASE WHEN anon_tokens.day = excluded.day " +
        "THEN anon_tokens.contributes_today + 1 ELSE 1 END"
    ).bind(tokenHash, today)
  );
  stmts.push(
    env.DB.prepare(
      "INSERT INTO daily_stats (date, searches_contributed, files_added, files_updated) " +
        "VALUES (?, 1, ?, ?) ON CONFLICT(date) DO UPDATE SET " +
        "searches_contributed = daily_stats.searches_contributed + 1, " +
        "files_added = daily_stats.files_added + excluded.files_added, " +
        "files_updated = daily_stats.files_updated + excluded.files_updated"
    ).bind(today, acceptedNew.length, updatedCount)
  );
  await env.DB.batch(stmts);

  // 11. Pool counters and last_updated — refresh after additions or updates.
  if (acceptedNew.length > 0 || updatedCount > 0) {
    const [countRes, distinctRes] = await env.DB.batch([
      env.DB.prepare("SELECT COUNT(*) AS total FROM files"),
      env.DB.prepare(
        "SELECT COUNT(DISTINCT contributor_id) AS total FROM files"
      ),
    ]);
    const totalFiles = countRes.results[0].total;
    const totalContributors = distinctRes.results[0].total;
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO pool_stats (key, value) VALUES ('total_files', ?) " +
          "ON CONFLICT(key) DO UPDATE SET value = excluded.value"
      ).bind(String(totalFiles)),
      env.DB.prepare(
        "INSERT INTO pool_stats (key, value) VALUES ('total_contributors', ?) " +
          "ON CONFLICT(key) DO UPDATE SET value = excluded.value"
      ).bind(String(totalContributors)),
      env.DB.prepare(
        "INSERT INTO pool_stats (key, value) VALUES ('last_updated', ?) " +
          "ON CONFLICT(key) DO UPDATE SET value = excluded.value"
      ).bind(today),
    ]);
  }

  return jsonResponse(
    request,
    200,
    {
      ok: true,
      added: acceptedNew.length,
      updated: updatedCount,
      skipped,
    },
    noStore
  );
}

// ------------------------------------------------------------------
// Thumbnail proxy — GET /v1/thumb?url=<https ftcdn URL>
// Fetches one Adobe thumbnail server-side and streams it back so the
// Studio can use it as a reference image when the direct browser fetch
// fails. Allowlist *.ftcdn.net ONLY; 1.5 MB cap; no storage, no logging.
// ------------------------------------------------------------------
async function handleThumb(request) {
  const src = new URL(request.url).searchParams.get("url") || "";
  let target;
  try {
    target = new URL(src);
  } catch (e) {
    return jsonResponse(request, 400, { error: "bad_url" });
  }
  if (
    target.protocol !== "https:" ||
    !(target.hostname === "ftcdn.net" || target.hostname.endsWith(".ftcdn.net"))
  ) {
    return jsonResponse(request, 400, { error: "host_not_allowed" });
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), THUMB_TIMEOUT_MS);
  try {
    const resp = await fetch(target.toString(), {
      signal: ctrl.signal,
      headers: { Accept: "image/*" },
    });
    if (!resp.ok) return jsonResponse(request, 502, { error: "thumb_fetch_failed" });
    const ct = resp.headers.get("Content-Type") || "";
    if (!ct.startsWith("image/")) return jsonResponse(request, 415, { error: "not_an_image" });
    const declared = Number(resp.headers.get("Content-Length") || "0");
    if (declared > THUMB_MAX_BYTES) return jsonResponse(request, 413, { error: "thumb_too_large" });
    // Stream with a running cap so a lying Content-Length cannot overflow.
    const reader = resp.body.getReader();
    const chunks = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > THUMB_MAX_BYTES) {
        try { await reader.cancel(); } catch (e) {}
        return jsonResponse(request, 413, { error: "thumb_too_large" });
      }
      chunks.push(value);
    }
    const buf = new Uint8Array(total);
    let off = 0;
    for (const c of chunks) { buf.set(c, off); off += c.byteLength; }
    return new Response(buf, {
      status: 200,
      headers: {
        "Content-Type": ct,
        "Cache-Control": "public, max-age=86400",
        ...corsHeaders(request.headers.get("Origin")),
      },
    });
  } catch (e) {
    return jsonResponse(request, 502, { error: "thumb_fetch_failed" });
  } finally {
    clearTimeout(timer);
  }
}

// ------------------------------------------------------------------
// Router — Phase 1 (4) + Phase 2 (4) + Phase 3 (4) = 12 endpoints.
// ------------------------------------------------------------------

const KNOWN_PATHS = ["/v1/library", "/v1/stats", "/v1/contributors", "/v1/selling-now", "/v1/contribute", "/v1/health", "/v1/deep-analysis", "/v1/category-pulse", "/v1/trending", "/v1/thumb"];

export default {
  async fetch(request, env, ctx) {
    try {
      const url = new URL(request.url);
      const origin = request.headers.get("Origin");

      // CORS preflight — only the two StockLensa origins.
      if (request.method === "OPTIONS") {
        return new Response(null, {
          status: 204,
          headers: {
            ...corsHeaders(origin),
            "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type, X-MI-Token",
            "Access-Control-Max-Age": "86400",
          },
        });
      }

      const path = url.pathname.replace(/\/+$/, "") || "/";

      if (path === "/v1/library" && request.method === "GET") {
        return handleLibrary(request, env);
      }
      if (path === "/v1/stats" && request.method === "GET") {
        return handleStats(request, env);
      }
      if (path === "/v1/contributors" && request.method === "GET") {
        return handleContributors(request, env);
      }
      if (path === "/v1/deep-analysis" && request.method === "GET") return handleDeepAnalysis(request, env);
      if (path === "/v1/category-pulse" && request.method === "GET") return handleCategoryPulse(request, env);
      if (path === "/v1/trending" && request.method === "GET") return handleTrending(request, env);
      if (path.startsWith("/v1/snapshot/") && request.method === "GET") return handleSnapshot(request, env, path.slice("/v1/snapshot/".length));
      if (path.startsWith("/v1/contributor/") && request.method === "GET") {
        return handleContributor(
          request,
          env,
          path.slice("/v1/contributor/".length)
        );
      }
      if (path === "/v1/selling-now" && request.method === "GET") {
        return handleSellingNow(request, env);
      }
      if (path.startsWith("/v1/selling-now/") && request.method === "GET") {
        return handleSellingNowSlug(
          request,
          env,
          path.slice("/v1/selling-now/".length)
        );
      }
      if (path === "/v1/contribute" && request.method === "POST") {
        return handleContribute(request, env);
      }
      if (path === "/v1/health" && request.method === "GET") {
        return handleHealth(request, env);
      }
      if (path === "/v1/thumb" && request.method === "GET") {
        return handleThumb(request);
      }
      if (
        KNOWN_PATHS.includes(path) ||
        path.startsWith("/v1/contributor/") ||
        path.startsWith("/v1/selling-now/") || path.startsWith("/v1/snapshot/")
      ) {
        return jsonResponse(request, 405, { error: "method_not_allowed" });
      }
      return jsonResponse(request, 404, { error: "not_found" });
    } catch (err) {
      // Never leak a stack trace or HTML error page.
      return jsonResponse(request, 500, { error: "internal_error" });
    }
  },
  async scheduled(event, env, ctx) {
    // One snapshot per asset per UTC day. This baseline starts when
    // the migration is deployed; it cannot reconstruct older history.
    ctx.waitUntil((async () => {
      await env.DB.prepare(
        "INSERT OR IGNORE INTO download_snapshots (asset_id, snapshot_date, downloads, collected_at) " +
        "SELECT asset_id, date('now'), downloads, datetime('now') FROM files " +
        "WHERE last_seen >= date('now','-3 days')"
      ).run();
      // Keep a 90-day rolling history: sufficient for 7/30-day comparisons,
      // while preventing unlimited growth in the free D1 database.
      await env.DB.prepare("DELETE FROM download_snapshots WHERE snapshot_date < date('now','-90 days')").run();
    })());
  },
};
