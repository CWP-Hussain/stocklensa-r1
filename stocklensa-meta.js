/* ============================================================================
 * StockLensa R1 — Metadata Insight + AI Handoff Prompt + output polish
 * File: stocklensa-meta.js  (NEW module — does not edit any existing file)
 *
 * PRD: STOCKLENSA_PRD_R1.md §7.6 (FR-META-1/2/3), §7.7 (FR-POLISH-1/2/3/4),
 *      §7.3 (FR-MI-1 G1 graph, FR-MI-2 Snapshots UI).
 * Audit gaps closed: G1 (type graph), G4 (copy title/keywords per asset),
 *      F2 (modal sticky action bar), F3 (preview-modal scroll restore).
 *
 * NAMESPACE: window.SLMeta and window.SL_META_TEXTS only. Vanilla JS, no
 * dependencies, no framework. Midnight Tech brand; custom SVG icons only,
 * never emoji as UI icons. No keys, secrets, contact values or engine
 * (actor) names anywhere in this file.
 *
 * ---------------------------------------------------------------------------
 * HOOKS IN THE WORKING COPY (verified in index.html, 4683 lines):
 *   index.html:4134  var MI_API = 'https://stocklensa-market-insights…'
 *   index.html:4135  var miCache = {}            (library / contribDetail /
 *                                                  sellDetail file arrays)
 *   index.html:4141  function miApi(path, opts)  (Worker fetch, 9 s timeout)
 *   index.html:4147  function miToAsset(f)       (MI file -> search asset)
 *   index.html:4149  function miFindAsset(id)    (asset lookup in MI pools)
 *   index.html:4151  function openPreview(id)    (thumbnail preview modal)
 *   index.html:4152  function closePreview()     (no scroll restore, no
 *                                                  Escape handling — fixed
 *                                                  by the wrapper below)
 *   index.html:4153  function miCardHtml(f)      (Market Library card)
 *   index.html:4157  function miLoadLibrary(page) -> #miLibList (line 1135),
 *                                                  #miLibMeta, #miLibPager
 *   index.html:4160  function miOpenContributor(id) -> renders
 *                                                  #miContribDetail (line 1150)
 *   index.html:4358  function cardHtmlFor(r, ix) (search result card)
 *   index.html:4383  function findAssetById(id)  (search + demo + MI pools)
 *   index.html:1897  function render()           (search results grid)
 *   index.html:1609  global Escape handler closes key/prompt/concept/image/
 *                     ad modals — it does NOT close the preview modal.
 *   index.html:1251-1265  #pvOverlay / #pvModal (preview modal markup)
 *   index.html:1267-…     #conceptOverlay / #conceptModal (Concept modal)
 *   enhancements.js:180   barChart(items, keyLabel, keyValue) — inside its
 *                         IIFE, NOT on window, so renderTypeChart() checks
 *                         window.barChart and otherwise uses its own SVG
 *                         renderer (no dependency on the IIFE internals).
 *   enhancements.js:276-277  miCardHtml wrapper already adds
 *                         data-sl-copy title/keywords/both buttons to MI
 *                         cards; SLMeta copy helpers use different
 *                         data attributes (data-slmeta-copy) and skip cards
 *                         that already carry the enhancements.js buttons.
 *   enhancements.js:~300-303  openConceptPicker/closeConceptModal are
 *                         ALREADY wrapped there for scroll restore — this
 *                         module does NOT re-wrap them; it only adds the
 *                         sticky action bar to the Concept modal if missing.
 *   market-insights-worker.js:689-702  GET /v1/snapshot/:id returns
 *                         {asset_id, current_downloads, last_seen, is_fresh,
 *                          today_snapshot, seven_day_baseline,
 *                          thirty_day_baseline, delta_7d, delta_30d,
 *                          has_7d, has_30d} — 404 {error:"asset_not_in_library"}
 * ---------------------------------------------------------------------------
 * INTEGRATOR CALL POINTS (this file only defines them; index.html is NOT
 * edited by this module — the integrator wires these in one place):
 *   1. After the page loads:            SLMeta.init()
 *      (wraps the preview modal, installs Escape + info-icon handlers,
 *       mounts the Library type chart + observers.)
 *   2. After miOpenContributor renders: SLMeta.mountContributorDetail(files)
 *      files = miCache.contribDetail.files (MI file objects) — or call
 *      SLMeta.mountAll() and let the #miContribDetail observer do it.
 *   3. After miLoadLibrary renders:     SLMeta.mountLibrary(files)
 *      files = miCache.library.files — renders the FR-MI-1 type chart.
 *   4. After Deep Analysis renders:     SLMeta.mountDeepAnalysis(files)
 *      files = the analysed asset list (same shape as Library files).
 *      The #slDeepContent observer in mountAll() also attempts this when
 *      the contributor-patterns table appears.
 *   5. Search results / Unique Concept / bulk output:
 *      SLMeta.renderBadge(container, assets, opts)   (FR-POLISH-1)
 *      SLMeta.renderSelectionBar(container, assets)  (FR-POLISH-4)
 *      SLMeta.attachCopyIcons(container)             (FR-POLISH-2)
 *   6. Per-asset history:                SLMeta.renderSnapshot(container, id)
 * ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ i18n */
  /* All UI strings live here. English + Roman Urdu (Latin script only,
     never Devanagari) + Bangla. Language resolution mirrors the app:
     window.lang when valid, else localStorage 'stocklensa_lang', else 'en'. */
  window.SL_META_TEXTS = {
    en: {
      insightTitle: 'Metadata Insight',
      metaStrategy: 'Metadata Strategy',
      fromCurrentOutput: 'From current output',
      fromCurrentOutputNote: 'These numbers are computed from the assets shown on this page right now — not from trends, the saved pool, or history.',
      basedOn: 'Based on {n_assets}',
      asset_one: 'asset',
      asset_many: 'assets',
      titleLength: 'Title length',
      keywordCount: 'Keyword count',
      min: 'Min', max: 'Max', avg: 'Average',
      topKeywords: 'Top repeated keywords',
      keyword: 'Keyword', uses: 'Assets using it',
      perType: 'Breakdown by file type',
      singleTypeOne: 'All {n_assets} is a {type}.',
      singleTypeMany: 'All {n_assets} are {type}.',
      fileType: 'File type', assets: 'Assets', downloads: 'Downloads',
      noAssets: 'No assets to analyse yet.',
      generatePrompt: 'Generate AI Prompt',
      handoffTitle: 'AI Handoff Prompt',
      handoffIntro: 'Edit the prompt below, copy it, then attach the StockLensa export file (CSV, JSON or TXT) and paste both into your AI tool. The AI writes metadata using only this session’s data.',
      copyPrompt: 'Copy prompt', copied: 'Copied to clipboard.',
      copyFailed: 'Copy did not work. Select the text and copy it manually.',
      downloadTxt: 'Download as .txt',
      close: 'Close',
      exportCsv: 'Export CSV', exportJson: 'Export JSON', exportTxt: 'Export TXT',
      badgeClean: 'Clean · No duplicates',
      badgeDup: '{n} duplicate(s) found',
      removeDuplicates: 'Remove duplicates',
      duplicatesRemoved: 'Duplicates removed.',
      copyTitle: 'Copy title', copyBoth: 'Copy title + keywords',
      downloadPreview: 'Download preview',
      previewDownloadFailed: 'Preview download did not work. Open the asset on Adobe Stock and save it from there.',
      snapshotTitle: 'Download history',
      currentDownloads: 'Current downloads',
      lastSeen: 'Last observed',
      baseline7: '7-day baseline', baseline30: '30-day baseline',
      delta7: 'Change (7 days)', delta30: 'Change (30 days)',
      noBaseline7: 'No 7-day baseline yet — tracking needs an observation from 7 days ago.',
      noBaseline30: 'No 30-day baseline yet — tracking needs an observation from 30 days ago.',
      fresh: 'Fresh — observed recently',
      stale: 'Not fresh — last observation is older than 3 days',
      notInLibrary: 'This asset is not in the Community Library yet, so no history is available.',
      snapshotError: 'History could not be loaded. Check the connection and try again.',
      snapshotLoading: 'Loading history…',
      selection: 'Selected', selectAll: 'Select all', clearSelection: 'Clear',
      exportSelected: 'Export selected',
      infoInsight: 'Title length, keyword count, the most repeated keywords and the breakdown by file type are all measured from the assets currently shown. A short title range means the contributor writes similar-length titles; a wide range means mixed lengths.',
      infoHandoff: 'The prompt carries only this session’s numbers. Add your own rules by editing the text before copying.',
      infoBadge: 'Checks the shown assets for repeated asset IDs and for the same title by the same contributor.',
      infoSnapshot: 'A snapshot records the download count observed on a date. Seven- and thirty-day changes need observations separated by those periods.',
      infoChart: 'Adds recorded downloads for the assets in each file type, from the assets currently loaded — not all Adobe Stock downloads.'
    },
    roman: {
      insightTitle: 'Metadata Insight',
      metaStrategy: 'Metadata Strategy',
      fromCurrentOutput: 'Maujooda output se',
      fromCurrentOutputNote: 'Ye numbers is waqt page par dikhaye gaye assets se calculate huwe hain — trends, saved pool ya history se nahi.',
      basedOn: '{n_assets} ki buniyad par',
      asset_one: 'asset',
      asset_many: 'assets',
      titleLength: 'Title ki length',
      keywordCount: 'Keywords ki tadaad',
      min: 'Kam', max: 'Zyada', avg: 'Average',
      topKeywords: 'Sab se zyada repeat hone wale keywords',
      keyword: 'Keyword', uses: 'Kitne assets mein',
      perType: 'File type ke mutabiq tafseel',
      singleTypeOne: 'Sab {n_assets} {type} hai.',
      singleTypeMany: 'Sab {n_assets} {type} hain.',
      fileType: 'File type', assets: 'Assets', downloads: 'Downloads',
      noAssets: 'Abhi analyse karne ke liye koi asset nahi.',
      generatePrompt: 'AI Prompt Banayein',
      handoffTitle: 'AI Handoff Prompt',
      handoffIntro: 'Neeche prompt edit karein, copy karein, phir StockLensa export file (CSV, JSON ya TXT) attach karke dono apne AI tool mein paste karein. AI sirf is session ke data se metadata likhega.',
      copyPrompt: 'Prompt copy karein', copied: 'Clipboard mein copy ho gaya.',
      copyFailed: 'Copy nahi ho saka. Text select karke manually copy karein.',
      downloadTxt: '.txt download karein',
      close: 'Band karein',
      exportCsv: 'CSV export karein', exportJson: 'JSON export karein', exportTxt: 'TXT export karein',
      badgeClean: 'Clean · Koi duplicate nahi',
      badgeDup: '{n} duplicate(s) mile',
      removeDuplicates: 'Duplicates hatayein',
      duplicatesRemoved: 'Duplicates hata diye gaye.',
      copyTitle: 'Title copy karein', copyBoth: 'Title + keywords copy karein',
      downloadPreview: 'Preview download karein',
      previewDownloadFailed: 'Preview download nahi ho saka. Asset ko Adobe Stock par khol kar wahan se save karein.',
      snapshotTitle: 'Download history',
      currentDownloads: 'Maujooda downloads',
      lastSeen: 'Aakhri dafa dekha gaya',
      baseline7: '7 din pehle ka baseline', baseline30: '30 din pehle ka baseline',
      delta7: 'Tabdeeli (7 din)', delta30: 'Tabdeeli (30 din)',
      noBaseline7: 'Abhi 7 din ka baseline nahi — 7 din pehle ka observation chahiye.',
      noBaseline30: 'Abhi 30 din ka baseline nahi — 30 din pehle ka observation chahiye.',
      fresh: 'Fresh — haal hi mein observe hua',
      stale: 'Fresh nahi — aakhri observation 3 din se purani hai',
      notInLibrary: 'Ye asset abhi Community Library mein nahi, is liye history available nahi.',
      snapshotError: 'History load nahi ho saki. Connection check karke dobara try karein.',
      snapshotLoading: 'History load ho rahi hai…',
      selection: 'Selected', selectAll: 'Sab select karein', clearSelection: 'Clear',
      exportSelected: 'Selected export karein',
      infoInsight: 'Title ki length, keywords ki tadaad, sab se zyada repeat hone wale keywords aur file type ke mutabiq tafseel — sab maujooda assets se measure huwe hain. Chhoti title range ka matlab hai contributor ek jaisi length ke titles likhta hai; bari range ka matlab mixed lengths.',
      infoHandoff: 'Prompt mein sirf is session ke numbers hain. Apne rules copy karne se pehle text edit karke add karein.',
      infoBadge: 'Dikhaye gaye assets mein repeat asset IDs aur aik hi contributor ke aik jaise titles check karta hai.',
      infoSnapshot: 'Snapshot kisi date par observe kiya gaya download count save karta hai. 7 aur 30 din ki tabdeeli ke liye utne faslay ke observations zaroori hain.',
      infoChart: 'Har file type ke maujooda loaded assets ke recorded downloads jorta hai — poori Adobe Stock ke downloads nahi.'
    },
    bn: {
      insightTitle: 'মেটাডেটা ইনসাইট',
      metaStrategy: '\u09ae\u09c7\u099f\u09be\u09a1\u09c7\u099f\u09be \u0995\u09cc\u09b6\u09b2',
      fromCurrentOutput: 'বর্তমান আউটপুট থেকে',
      fromCurrentOutputNote: 'এই সংখ্যাগুলো এই মুহূর্তে পাতায় দেখানো অ্যাসেট থেকেই হিসাব করা হয়েছে — ট্রেন্ড, সংরক্ষিত পুল বা ইতিহাস থেকে নয়.',
      basedOn: '{n_assets}ের ভিত্তিতে',
      asset_one: 'টি asset',
      asset_many: 'টি asset',
      titleLength: 'Title-এর দৈর্ঘ্য',
      keywordCount: 'Keyword সংখ্যা',
      min: 'সর্বনিম্ন', max: 'সর্বোচ্চ', avg: 'গড়',
      topKeywords: 'সবচেয়ে বেশি পুনরাবৃত্ত keyword',
      keyword: 'Keyword', uses: 'কত অ্যাসেটে আছে',
      perType: 'ফাইলের ধরন অনুযায়ী বিবরণ',
      singleTypeOne: 'সব {n_assets} {type}.',
      singleTypeMany: 'সব {n_assets} {type}.',
      fileType: 'ফাইলের ধরন', assets: 'অ্যাসেট', downloads: 'ডাউনলোড',
      noAssets: 'বিশ্লেষণের জন্য এখনও কোনো অ্যাসেট নেই.',
      generatePrompt: 'AI Prompt তৈরি করুন',
      handoffTitle: 'AI Handoff Prompt',
      handoffIntro: 'নিচের prompt সম্পাদনা করুন, কপি করুন, তারপর StockLensa এক্সপোর্ট ফাইল (CSV, JSON বা TXT) সংযুক্ত করে দুটোই আপনার AI টুলে পেস্ট করুন. AI শুধু এই সেশনের তথ্য দিয়েই মেটাডেটা লিখবে.',
      copyPrompt: 'Prompt কপি করুন', copied: 'Clipboard-এ কপি হয়েছে.',
      copyFailed: 'কপি করা যায়নি. Text নির্বাচন করে কপি করুন.',
      downloadTxt: '.txt ডাউনলোড',
      close: 'বন্ধ করুন',
      exportCsv: 'CSV এক্সপোর্ট', exportJson: 'JSON এক্সপোর্ট', exportTxt: 'TXT এক্সপোর্ট',
      badgeClean: 'Clean · কোনো duplicate নেই',
      badgeDup: '{n}টি duplicate পাওয়া গেছে',
      removeDuplicates: 'Duplicate সরান',
      duplicatesRemoved: 'Duplicate সরানো হয়েছে.',
      copyTitle: 'Title কপি', copyBoth: 'Title + keyword কপি',
      downloadPreview: 'প্রিভিউ ডাউনলোড',
      previewDownloadFailed: 'প্রিভিউ ডাউনলোড করা যায়নি. Adobe Stock-এ অ্যাসেটটি খুলে সেখান থেকে সংরক্ষণ করুন.',
      snapshotTitle: 'ডাউনলোডের ইতিহাস',
      currentDownloads: 'বর্তমান ডাউনলোড',
      lastSeen: 'সর্বশেষ পর্যবেক্ষণ',
      baseline7: '৭ দিন আগের baseline', baseline30: '৩০ দিন আগের baseline',
      delta7: 'পরিবর্তন (৭ দিন)', delta30: 'পরিবর্তন (৩০ দিন)',
      noBaseline7: 'এখনও ৭ দিনের baseline নেই — ৭ দিন আগের observation দরকার.',
      noBaseline30: 'এখনও ৩০ দিনের baseline নেই — ৩০ দিন আগের observation দরকার.',
      fresh: 'Fresh — সম্প্রতি পর্যবেক্ষণ করা হয়েছে',
      stale: 'Fresh নয় — সর্বশেষ পর্যবেক্ষণ ৩ দিনের বেশি পুরোনো',
      notInLibrary: 'এই অ্যাসেটটি এখনও Community Library-তে নেই, তাই ইতিহাস পাওয়া যাচ্ছে না.',
      snapshotError: 'ইতিহাস লোড করা যায়নি. সংযোগ যাচাই করে আবার চেষ্টা করুন.',
      snapshotLoading: 'ইতিহাস লোড হচ্ছে…',
      selection: 'নির্বাচিত', selectAll: 'সব নির্বাচন করুন', clearSelection: 'Clear',
      exportSelected: 'নির্বাচিত এক্সপোর্ট',
      infoInsight: 'Title-এর দৈর্ঘ্য, keyword সংখ্যা, সবচেয়ে বেশি পুনরাবৃত্ত keyword এবং ফাইলের ধরন অনুযায়ী বিবরণ — সব বর্তমানে দেখানো অ্যাসেট থেকে মাপা হয়েছে. ছোট title range মানে contributor একই দৈর্ঘ্যের title লেখেন; বড় range মানে মিশ্র দৈর্ঘ্য.',
      infoHandoff: 'Prompt-এ শুধু এই সেশনের সংখ্যা আছে. কপি করার আগে text সম্পাদনা করে নিজের নিয়ম যোগ করুন.',
      infoBadge: 'দেখানো অ্যাসেটে পুনরাবৃত্ত asset ID এবং একই contributor-এর একই title পরীক্ষা করে.',
      infoSnapshot: 'Snapshot একটি নির্দিষ্ট দিনে দেখা download count সংরক্ষণ করে. ৭ ও ৩০ দিনের পরিবর্তন পেতে ওই সময়ের ব্যবধান থাকা observation দরকার.',
      infoChart: 'প্রতিটি ফাইলের ধরনের বর্তমানে লোড করা অ্যাসেটের recorded download যোগ করে — পুরো Adobe Stock-এর ডাউনলোড নয়.'
    }
  };

  /* ------------------------------------------------------------ utilities */
  function lang() {
    try {
      if (typeof window.lang === 'string' && window.SL_META_TEXTS[window.lang]) return window.lang;
      var l = localStorage.getItem('stocklensa_lang');
      if (l && window.SL_META_TEXTS[l]) return l;
    } catch (e) { /* storage unavailable — fall through to English */ }
    return 'en';
  }
  function tr(key) {
    var l = lang();
    return (window.SL_META_TEXTS[l] && window.SL_META_TEXTS[l][key]) ||
           window.SL_META_TEXTS.en[key] || key;
  }
  function nAssets(n){n=Number(n)||0;return fmt(n)+' '+((n===1)?tr('asset_one'):tr('asset_many'))}
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmt(n) { return (Number(n) || 0).toLocaleString(); }
  function fmtNum(n, d) { var v = Number(n); return isNaN(v) ? '—' : v.toFixed(d == null ? 1 : d); }
  function toast(msg) {
    if (typeof window.toast === 'function') { try { window.toast(msg); return; } catch (e) {} }
    try { console.log('[StockLensa] ' + msg); } catch (e) {}
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); ta.remove(); resolve(); }
      catch (e) { ta.remove(); reject(e); }
    });
  }
  /* Info icon (data-slmeta-info="key"): click toggles a short explanation in
     the user's language. Same pattern as enhancements.js .sl-info bubbles.
     NOTE: the attribute is deliberately NOT data-sl-info — stocklensa-info.js
     (SLInfo) converts every [data-sl-info] node into a second info button,
     which duplicated every meta.js icon (two (i) icons, the second showing a
     generic unrelated tooltip). Meta buttons use their own namespace. */
  function infoBtn(key) {
    return '<span class="sl-meta-help"><button class="sl-meta-info" type="button" aria-label="Info" data-slmeta-info="' + esc(key) + '">i</button>' +
      '<span class="sl-meta-pop" role="tooltip">' + esc(tr(key)) + '</span></span>';
  }
  function bindInfoClicks(root) {
    (root || document).addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-slmeta-info]') : null;
      if (!b) {
        if (root === document) document.querySelectorAll('.sl-meta-help.open').forEach(function (x) { x.classList.remove('open'); });
        return;
      }
      var wrap = b.closest('.sl-meta-help');
      if (!wrap) return;
      var was = wrap.classList.contains('open');
      document.querySelectorAll('.sl-meta-help.open').forEach(function (x) { x.classList.remove('open'); });
      wrap.classList.toggle('open', !was);
      e.stopPropagation();
    });
  }

  /* ------------------------------------------------------- asset normalising */
  /* Accepts both shapes in the app: MI file objects (asset_id,
     contributor_name, file_type, upload_date, thumbnail_url) and search
     assets (id, creator, kind, upload, thumb, url). Never invents a value:
     missing downloads/views stay null (never 0). */
  var KNOWN_TYPES = ['Photo', 'Vector', 'Illustration', 'Video', 'Template', '3D'];
  function normType(raw) {
    var t = String(raw || '').trim();
    if (!t) return 'Other';
    var found = KNOWN_TYPES.filter(function (k) { return k.toLowerCase() === t.toLowerCase(); });
    return found.length ? found[0] : 'Other';
  }
  function keywordsOf(a) {
    var v = a.keywords;
    var arr = [];
    if (Array.isArray(v)) arr = v;
    else if (typeof v === 'string') {
      try { var p = JSON.parse(v); arr = Array.isArray(p) ? p : v.split(','); }
      catch (e) { arr = v.split(','); }
    }
    var seen = {};
    return arr.map(function (k) { return String(k || '').trim(); })
      .filter(function (k) { if (!k) return false; var key = k.toLowerCase(); if (seen[key]) return false; seen[key] = true; return true; });
  }
  function normalizeAsset(a) {
    a = a || {};
    var id = String(a.asset_id || a.id || '');
    var title = String(a.title || '');
    var creator = String(a.contributor_name || a.creator || '');
    var country = String(a.contributor_country || a.contributorCountry || a.country || a.countryName || '');
    var dl = (a.downloads === undefined || a.downloads === null || a.downloads === '') ? null : Number(a.downloads);
    var views = (a.views === undefined || a.views === null || a.views === '') ? null : Number(a.views);
    return {
      id: id,
      title: title,
      keywords: keywordsOf(a),
      category: String(a.category || ''),
      fileType: normType(a.file_type || a.kind),
      downloads: (dl === null || isNaN(dl)) ? null : dl,
      views: (views === null || isNaN(views)) ? null : views,
      contributor: creator,
      country: country,
      uploadDate: String(a.upload_date || a.upload || '').slice(0, 10),
      adobeUrl: a.url || (id ? 'https://stock.adobe.com/stock-photo/id/' + encodeURIComponent(id) : ''),
      thumbUrl: String(a.thumbnail_url || a.thumb || ''),
      prompt: typeof a.prompt === 'string' ? a.prompt : '',
      name: String(a.name || a.title || id || '')
    };
  }

  /* ------------------------------------------------- insight computation */
  function computeInsight(assets) {
    var list = (Array.isArray(assets) ? assets : []).map(normalizeAsset);
    var n = list.length;
    function range(vals) {
      if (!vals.length) return { min: 0, max: 0, avg: 0 };
      var sum = 0, mn = Infinity, mx = -Infinity;
      vals.forEach(function (v) { sum += v; if (v < mn) mn = v; if (v > mx) mx = v; });
      return { min: mn, max: mx, avg: sum / vals.length };
    }
    var titleRange = range(list.map(function (a) { return a.title.trim().length; }));
    var kwRange = range(list.map(function (a) { return a.keywords.length; }));
    var counts = {}, display = {};
    list.forEach(function (a) {
      a.keywords.forEach(function (k) {
        var key = k.toLowerCase();
        counts[key] = (counts[key] || 0) + 1;
        if (!display[key]) display[key] = k;
      });
    });
    var topKeywords = Object.keys(counts).map(function (k) {
      return { keyword: display[k], count: counts[k], share: n ? counts[k] / n : 0 };
    }).sort(function (a, b) { return b.count - a.count; }).slice(0, 10);
    var byType = {};
    list.forEach(function (a) {
      var t = byType[a.fileType] || (byType[a.fileType] = { count: 0, titles: [], kws: [], downloads: 0, downloadsKnown: 0 });
      t.count++;
      t.titles.push(a.title.trim().length);
      t.kws.push(a.keywords.length);
      if (a.downloads !== null) { t.downloads += a.downloads; t.downloadsKnown++; }
    });
    Object.keys(byType).forEach(function (k) {
      var t = byType[k];
      t.title = range(t.titles); t.keywords = range(t.kws);
      delete t.titles; delete t.kws;
    });
    var dlKnown = list.filter(function (a) { return a.downloads !== null; });
    var totalDl = dlKnown.reduce(function (s, a) { return s + a.downloads; }, 0);
    return {
      sampleSize: n,
      title: titleRange,
      keywords: kwRange,
      topKeywords: topKeywords,
      byType: byType,
      downloads: {
        total: totalDl,
        known: dlKnown.length,
        avg: dlKnown.length ? totalDl / dlKnown.length : 0,
        max: dlKnown.length ? Math.max.apply(null, dlKnown.map(function (a) { return a.downloads; })) : 0
      }
    };
  }

  /* ------------------------------------------------------ insight panel */
  function renderInsight(container, assets, opts) {
    var el = typeof container === 'string' ? document.getElementById(container) : container;
    if (!el) return null;
    opts = opts || {};
    var ins = computeInsight(assets);
    ensureStyles();
    if (!ins.sampleSize) { el.innerHTML = '<div class="sl-meta-panel"><p class="muted">' + esc(tr('noAssets')) + '</p></div>'; return ins; }
    var typeKeys = Object.keys(ins.byType).sort(function (a, b) { return ins.byType[b].count - ins.byType[a].count; });
    var singleType = typeKeys.length === 1 ? typeKeys[0] : null;
    var rows = typeKeys.map(function (t) {
      var b = ins.byType[t];
      return '<tr><td><b>' + esc(t) + '</b></td><td>' + fmt(b.count) + '</td><td>' + b.title.min + '–' + b.title.max + '</td><td>' + b.keywords.min + '–' + b.keywords.max + '</td><td>' + fmt(b.downloads) + '</td></tr>';
    }).join('');
    var kwRows = ins.topKeywords.map(function (k) {
      return '<tr><td>' + esc(k.keyword) + '</td><td>' + fmt(k.count) + '</td><td>' + Math.round(k.share * 100) + '%</td></tr>';
    }).join('');
    el.innerHTML =
      '<section class="sl-meta-panel' + (opts.highlight ? ' sl-meta-panel--highlight' : '') + '" data-slmeta-insight>' +
      '<div class="sl-meta-head"><div class="sl-meta-head-title"><h3>' + esc(tr('insightTitle')) + ' ' + infoBtn('infoInsight') + '</h3></div>' + (opts.highlight ? '<div class="sl-meta-head-tags"><span class="sl-meta-strategy-tag">' + esc(tr('metaStrategy')) + '</span></div>' : '') + '</div>' +
      '<p class="sl-meta-note">' + esc(tr('fromCurrentOutputNote')) + '</p>' +
      '<p class="sl-meta-sample">' + esc(tr('basedOn').replace('{n_assets}', nAssets(ins.sampleSize))) + '</p>' +
      '<div class="sl-meta-grid">' +
      '<div class="sl-meta-stat"><span>' + esc(tr('titleLength')) + '</span><b>' + ins.title.min + '–' + ins.title.max + '</b><small>' + esc(tr('avg')) + ': ' + fmtNum(ins.title.avg) + '</small></div>' +
      '<div class="sl-meta-stat"><span>' + esc(tr('keywordCount')) + '</span><b>' + ins.keywords.min + '–' + ins.keywords.max + '</b><small>' + esc(tr('avg')) + ': ' + fmtNum(ins.keywords.avg) + '</small></div>' +
      '</div>' +
      '<div class="sl-meta-two-col' + (opts.hideTopKeywords ? ' sl-meta-two-col--single' : '') + '">' +
      (opts.hideTopKeywords ? '' : '<div><h4>' + esc(tr('topKeywords')) + '</h4>' +
      (kwRows ? '<div class="sl-table-wrap"><table class="sl-table sl-meta-table"><thead><tr><th>' + esc(tr('keyword')) + '</th><th>' + esc(tr('uses')) + '</th><th>%</th></tr></thead><tbody>' + kwRows + '</tbody></table></div>' : '<p class="muted">—</p>') +
      '</div>') +
      '<div><h4>' + esc(tr('perType')) + '</h4>' +
      (singleType
        ? '<p class="sl-meta-single-type">' + esc(tr(ins.sampleSize === 1 ? 'singleTypeOne' : 'singleTypeMany').replace('{n_assets}', nAssets(ins.sampleSize)).replace('{type}', singleType + ((ins.sampleSize === 1 || singleType === '3D') ? '' : 's'))) + '</p>'
        : '<div class="sl-table-wrap"><table class="sl-table sl-meta-table"><thead><tr><th>' + esc(tr('fileType')) + '</th><th>' + esc(tr('assets')) + '</th><th>' + esc(tr('titleLength')) + '</th><th>' + esc(tr('keywordCount')) + '</th><th>' + esc(tr('downloads')) + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>') +
      '</div></div>' +
      (opts.hideActions ? '' :
      '<div class="sl-meta-actions">' +
      '<button type="button" class="btn" data-slmeta-handoff>' + esc(tr('generatePrompt')) + '</button>' +
      '<button type="button" class="btn2" data-slmeta-export="csv">' + esc(tr('exportCsv')) + '</button>' +
      '<button type="button" class="btn2" data-slmeta-export="json">' + esc(tr('exportJson')) + '</button>' +
      '<button type="button" class="btn2" data-slmeta-export="txt">' + esc(tr('exportTxt')) + '</button>' +
      '</div>') + '</section>';
    if (!opts.hideActions) {
    el.querySelector('[data-slmeta-handoff]').addEventListener('click', function () { openHandoffModal(ins, assets); });
    el.querySelectorAll('[data-slmeta-export]').forEach(function (b) {
      b.addEventListener('click', function () {
        var f = b.getAttribute('data-slmeta-export');
        var text = f === 'csv' ? exporters.toCSV(assets) : f === 'json' ? exporters.toJSON(assets) : exporters.toTXT(assets);
        exporters.download('stocklensa-metadata.' + f, text, f === 'json' ? 'application/json' : f === 'csv' ? 'text/csv' : 'text/plain');
      });
    });
    }
    return ins;
  }

  /* ---------------------------------------------------- AI handoff prompt */
  /* Basis: this session's output + the attached export file ONLY. No
     personal preset rules (no "49 keywords", no "title 70–120") are
     included by default — the user adds their own rules by editing. */
  function buildHandoffPrompt(insight, assets) {
    var ins = insight || computeInsight(assets);
    var types = Object.keys(ins.byType).map(function (t) { return t + ' (' + ins.byType[t].count + ')'; }).join(', ') || '—';
    var top = ins.topKeywords.map(function (k) { return k.keyword + ' (' + k.count + ')'; }).join(', ') || '—';
    var lines = [
      'Write metadata for Adobe Stock assets using ONLY the data in the attached export file (CSV / JSON / TXT) and the session rules below.',
      '',
      'Session rules — from current output (' + ins.sampleSize + ' assets):',
      '- Title length: ' + ins.title.min + ' to ' + ins.title.max + ' characters (average ' + fmtNum(ins.title.avg) + ').',
      '- Keyword count: ' + ins.keywords.min + ' to ' + ins.keywords.max + ' keywords per asset (average ' + fmtNum(ins.keywords.avg) + ').',
      '- Most repeated keywords in this output: ' + top + '.',
      '- File types in this output: ' + types + '.',
      '- Source: current output only — do not use trends, saved-pool data or history.',
      '',
      'Instructions:',
      '1. Read every row of the attached export file (asset ID, title, keywords, category, file type, downloads, contributor, upload date).',
      '2. For each asset, write a clear descriptive title within the title range above and a keyword list within the keyword count range above.',
      '3. Keep the most repeated keywords above where they genuinely describe the asset; do not force them onto unrelated assets.',
      '4. Match the file type: photo titles describe a photo, vector titles describe a vector, and so on.',
      '5. Use plain, searchable words a buyer would type. No invented brand names, no claims about sales or earnings.',
      '6. Return the result as a table with the same asset IDs as the export file, so each row can be matched back to its asset.',
      '',
      'If anything in the export file is unclear, say so instead of guessing.'
    ];
    return lines.join('\n');
  }
  var lastHandoff = { insight: null, assets: [] };
  var handoffScrollY = 0;
  function openHandoffModal(insight, assets) {
    ensureStyles();
    lastHandoff = { insight: insight, assets: assets || [] };
    handoffScrollY = window.scrollY || window.pageYOffset || 0;
    var old = document.getElementById('slMetaHandoffOverlay');
    if (old) old.remove();
    var ov = document.createElement('div');
    ov.id = 'slMetaHandoffOverlay';
    ov.className = 'sl-meta-overlay open';
    ov.innerHTML =
      '<div class="sl-meta-modal" role="dialog" aria-modal="true" aria-labelledby="slMetaHandoffTitle">' +
      '<div class="sl-meta-modal-head"><h2 id="slMetaHandoffTitle">' + esc(tr('handoffTitle')) + '</h2>' +
      '<button type="button" class="modal-close" data-slmeta-handoff-close aria-label="' + esc(tr('close')) + '">×</button></div>' +
      '<p class="muted small">' + esc(tr('handoffIntro')) + '</p>' +
      '<span class="sl-meta-source">' + esc(tr('fromCurrentOutput')) + ' · ' + esc(tr('basedOn').replace('{n_assets}', nAssets(insight ? insight.sampleSize : 0))) + '</span>' +
      '<textarea id="slMetaHandoffText" rows="16" spellcheck="false">' + esc(buildHandoffPrompt(insight, assets)) + '</textarea>' +
      '<div class="sl-meta-sticky-bar">' +
      '<button type="button" class="btn" data-slmeta-handoff-copy>' + esc(tr('copyPrompt')) + '</button>' +
      '<button type="button" class="btn2" data-slmeta-handoff-dl>' + esc(tr('downloadTxt')) + '</button>' +
      '<button type="button" class="btn2" data-slmeta-handoff-close>' + esc(tr('close')) + '</button>' +
      '</div></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) {
      if (e.target === ov) closeHandoffModal();
      var c = e.target.closest ? e.target.closest('[data-slmeta-handoff-close]') : null;
      if (c) closeHandoffModal();
      var cp = e.target.closest ? e.target.closest('[data-slmeta-handoff-copy]') : null;
      if (cp) {
        var ta = document.getElementById('slMetaHandoffText');
        copyText(ta ? ta.value : '').then(function () { toast(tr('copied')); }).catch(function () { toast(tr('copyFailed')); });
      }
      var dl = e.target.closest ? e.target.closest('[data-slmeta-handoff-dl]') : null;
      if (dl) {
        var ta2 = document.getElementById('slMetaHandoffText');
        exporters.download('stocklensa-ai-prompt.txt', ta2 ? ta2.value : '', 'text/plain');
      }
    });
  }
  function closeHandoffModal() {
    var ov = document.getElementById('slMetaHandoffOverlay');
    if (ov) ov.remove();
    restoreScroll(handoffScrollY);
  }
  function restoreScroll(y) {
    requestAnimationFrame(function () {
      window.scrollTo({ top: y || 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
  }

  /* ------------------------------------------------------------- exporters */
  function csvCell(v) {
    var s = String(v == null ? '' : v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  var EXPORT_FIELDS = ['id', 'title', 'keywords', 'category', 'fileType', 'downloads', 'views', 'contributor', 'country', 'uploadDate', 'adobeUrl', 'thumbUrl'];
  var exporters = {
    toCSV: function (assets) {
      var list = (Array.isArray(assets) ? assets : []).map(normalizeAsset);
      var head = ['asset_id', 'title', 'keywords', 'category', 'file_type', 'downloads', 'views', 'contributor', 'country', 'upload_date', 'adobe_url', 'thumbnail_url'];
      var lines = [head.map(csvCell).join(',')];
      list.forEach(function (a) {
        lines.push([
          a.id, a.title, a.keywords.join(', '), a.category, a.fileType,
          a.downloads === null ? '' : a.downloads,
          a.views === null ? '' : a.views,
          a.contributor, a.country, a.uploadDate, a.adobeUrl, a.thumbUrl
        ].map(csvCell).join(','));
      });
      return lines.join('\n');
    },
    toJSON: function (assets) {
      var list = (Array.isArray(assets) ? assets : []).map(normalizeAsset);
      return JSON.stringify({ source: 'current output', sample_size: list.length, exported_at: new Date().toISOString(), assets: list }, null, 2);
    },
    toTXT: function (assets) {
      /* Flow-style '[prompt] | [name]' lines where a prompt exists,
         otherwise one readable block per asset. */
      var list = (Array.isArray(assets) ? assets : []).map(normalizeAsset);
      var out = [];
      list.forEach(function (a) {
        if (a.prompt) { out.push(a.prompt + ' | ' + (a.name || a.id)); return; }
        out.push('Asset #' + a.id);
        out.push('Title: ' + a.title);
        out.push('Keywords: ' + a.keywords.join(', '));
        out.push('Type: ' + a.fileType + (a.category ? ' · ' + a.category : ''));
        out.push('Downloads: ' + (a.downloads === null ? '—' : a.downloads));
        out.push('Contributor: ' + a.contributor + (a.country ? ' (' + a.country + ')' : ''));
        out.push('Upload: ' + (a.uploadDate || '—'));
        out.push('Adobe: ' + a.adobeUrl);
        out.push('');
      });
      return out.join('\n');
    },
    download: function (filename, text, mime) {
      try {
        var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url; a.download = filename || 'stocklensa-export.txt';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      } catch (e) { toast(tr('copyFailed')); }
    }
  };

  /* ------------------------------------------------- badge + dedupe (F/G) */
  function normKey(s) { return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function badgeFor(assets) {
    var list = (Array.isArray(assets) ? assets : []).map(normalizeAsset);
    var seenId = {}, seenTitle = {}, dups = [];
    list.forEach(function (a) {
      if (a.id) {
        if (seenId[a.id]) dups.push({ asset: a, reason: 'id', matches: [seenId[a.id]] });
        else seenId[a.id] = a.id;
      }
      var tk = normKey(a.title) + '|' + normKey(a.contributor);
      if (a.title && a.contributor) {
        if (seenTitle[tk]) dups.push({ asset: a, reason: 'title-creator', matches: [seenTitle[tk]] });
        else seenTitle[tk] = a.id;
      }
    });
    return { clean: dups.length === 0, duplicates: dups, total: list.length };
  }
  function renderBadge(container, assets, opts) {
    var el = typeof container === 'string' ? document.getElementById(container) : container;
    if (!el) return null;
    opts = opts || {};
    ensureStyles();
    var b = badgeFor(assets);
    var html;
    if (b.clean) {
      html = '<span class="sl-meta-badge sl-meta-badge-clean">' + esc(tr('badgeClean')) + '</span>';
    } else {
      html = '<span class="sl-meta-badge sl-meta-badge-dup">' + esc(tr('badgeDup').replace('{n}', b.duplicates.length)) + '</span>' +
        ' <button type="button" class="btn2 sl-meta-badge-btn" data-slmeta-remove-dups>' + esc(tr('removeDuplicates')) + '</button>';
    }
    el.innerHTML = '<div class="sl-meta-badge-wrap">' + html + ' ' + infoBtn('infoBadge') + '</div>';
    var btn = el.querySelector('[data-slmeta-remove-dups]');
    if (btn) btn.addEventListener('click', function () {
      var kept = [], seenId = {}, seenTitle = {};
      (Array.isArray(assets) ? assets : []).forEach(function (raw) {
        var a = normalizeAsset(raw);
        var tk = normKey(a.title) + '|' + normKey(a.contributor);
        if ((a.id && seenId[a.id]) || (a.title && a.contributor && seenTitle[tk])) return;
        if (a.id) seenId[a.id] = true;
        if (a.title && a.contributor) seenTitle[tk] = true;
        kept.push(raw);
      });
      var removed = (assets || []).length - kept.length;
      if (typeof opts.onRemove === 'function') opts.onRemove(kept, removed);
      el.dispatchEvent(new CustomEvent('slmeta:duplicates-removed', { detail: { kept: kept, removed: removed }, bubbles: true }));
      toast(tr('duplicatesRemoved'));
      renderBadge(el, kept, opts);
    });
    return b;
  }

  /* ------------------------------------------------- copy helpers (G4) */
  var copyHelpers = {
    /* One-click copy with clipboard API + execCommand fallback + feedback. */
    copy: function (text) {
      return copyText(text).then(function () { toast(tr('copied')); }).catch(function () { toast(tr('copyFailed')); });
    },
    copyTitle: function (asset) { return this.copy(normalizeAsset(asset).title); },
    copyTitleKeywords: function (asset) {
      var a = normalizeAsset(asset);
      return this.copy(a.title + '\n\n' + a.keywords.join(', '));
    },
    /* Small icon buttons. Call on a container after it renders; safe to
       call repeatedly (marks handled nodes). Skips cards that already carry
       the enhancements.js data-sl-copy buttons. */
    attach: function (container) {
      var root = typeof container === 'string' ? document.getElementById(container) : container;
      if (!root) return;
      ensureStyles();
      root.querySelectorAll('.rcard, article').forEach(function (card) {
        if (card.dataset.slmetaCopyDone) return;
        if (card.querySelector('[data-sl-copy]')) { card.dataset.slmetaCopyDone = '1'; return; }
        var titleEl = card.querySelector('.rtitle');
        if (!titleEl) return;
        var id = null;
        var m = (card.innerHTML.match(/openPreview\('([^']+)'\)/) || [])[1];
        if (m) id = m;
        if (!id) return;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sl-meta-copyicon';
        btn.setAttribute('data-slmeta-copy', 'title');
        btn.setAttribute('data-asset-id', id);
        btn.setAttribute('aria-label', tr('copyTitle'));
        btn.setAttribute('title', tr('copyTitle'));
        btn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';
        titleEl.appendChild(btn);
        card.dataset.slmetaCopyDone = '1';
      });
    }
  };
  function findAssetForCopy(id) {
    try { if (typeof window.findAssetById === 'function') { var r = window.findAssetById(id); if (r) return r; } } catch (e) {}
    try { if (typeof window.miFindAsset === 'function') { var f = window.miFindAsset(id); if (f) return f; } } catch (e) {}
    try {
      var cache = window.miCache || {};
      var pools = [cache.library && cache.library.files, cache.contribDetail && cache.contribDetail.files, cache.sellDetail && cache.sellDetail.files];
      for (var i = 0; i < pools.length; i++) {
        var arr = pools[i];
        if (Array.isArray(arr)) for (var j = 0; j < arr.length; j++) if (String(arr[j].asset_id) === String(id)) return arr[j];
      }
    } catch (e) {}
    return null;
  }

  /* ------------------------------------------- selection + bulk export */
  var selection = new Set();
  function selectionBar(container, assets) {
    var el = typeof container === 'string' ? document.getElementById(container) : container;
    if (!el) return null;
    ensureStyles();
    var list = Array.isArray(assets) ? assets : [];
    function render() {
      var n = selection.size;
      el.innerHTML = '<div class="sl-meta-selbar">' +
        '<span><b>' + fmt(n) + '</b> ' + esc(tr('selection')) + ' / ' + fmt(list.length) + '</span>' +
        '<button type="button" class="btn2" data-slmeta-sel-all>' + esc(tr('selectAll')) + '</button>' +
        '<button type="button" class="btn2" data-slmeta-sel-clear>' + esc(tr('clearSelection')) + '</button>' +
        '<button type="button" class="btn" data-slmeta-sel-export="csv" ' + (n ? '' : 'disabled') + '>' + esc(tr('exportSelected')) + ' CSV</button>' +
        '<button type="button" class="btn" data-slmeta-sel-export="json" ' + (n ? '' : 'disabled') + '>' + esc(tr('exportSelected')) + ' JSON</button>' +
        '<button type="button" class="btn" data-slmeta-sel-export="txt" ' + (n ? '' : 'disabled') + '>' + esc(tr('exportSelected')) + ' TXT</button>' +
        '</div>';
      el.querySelector('[data-slmeta-sel-all]').addEventListener('click', function () {
        list.forEach(function (a) { selection.add(String(normalizeAsset(a).id)); });
        syncCheckboxes(); render();
      });
      el.querySelector('[data-slmeta-sel-clear]').addEventListener('click', function () {
        selection.clear(); syncCheckboxes(); render();
      });
      el.querySelectorAll('[data-slmeta-sel-export]').forEach(function (b) {
        b.addEventListener('click', function () {
          var f = b.getAttribute('data-slmeta-sel-export');
          var sel = list.filter(function (a) { return selection.has(String(normalizeAsset(a).id)); });
          var text = f === 'csv' ? exporters.toCSV(sel) : f === 'json' ? exporters.toJSON(sel) : exporters.toTXT(sel);
          exporters.download('stocklensa-selected.' + f, text, f === 'json' ? 'application/json' : f === 'csv' ? 'text/csv' : 'text/plain');
        });
      });
    }
    function syncCheckboxes() {
      document.querySelectorAll('[data-slmeta-select]').forEach(function (cb) {
        cb.checked = selection.has(String(cb.getAttribute('data-slmeta-select')));
      });
    }
    render();
    return { render: render, sync: syncCheckboxes };
  }
  /* Checkbox HTML for a card; the integrator places it in card markup.
     Delegated change handling is installed by init(). */
  function selectionCheckboxHtml(asset) {
    var id = String(normalizeAsset(asset).id);
    return '<label class="sl-meta-selbox"><input type="checkbox" data-slmeta-select="' + esc(id) + '"' + (selection.has(id) ? ' checked' : '') + '><span>' + esc(tr('selection')) + '</span></label>';
  }

  /* --------------------------------------------- G1 type chart (FR-MI-1) */
  function renderTypeChart(container, stats) {
    var el = typeof container === 'string' ? document.getElementById(container) : container;
    if (!el) return null;
    ensureStyles();
    var items = [];
    if (Array.isArray(stats)) {
      items = stats.map(function (s) { return { file_type: String(s.file_type || s.type || 'Other'), downloads: Number(s.downloads) || 0, files: Number(s.files) || 0 }; });
    } else if (stats && stats.byType) {
      items = Object.keys(stats.byType).map(function (k) { return { file_type: k, downloads: stats.byType[k].downloads || 0, files: stats.byType[k].count || 0 }; });
    }
    items = items.filter(function (x) { return x.downloads > 0 || x.files > 0; })
      .sort(function (a, b) { return b.downloads - a.downloads; });
    if (!items.length) { el.innerHTML = '<div class="sl-meta-panel"><p class="muted">' + esc(tr('noAssets')) + '</p></div>'; return items; }
    /* Reuse the enhancements.js barChart when it is exposed on window;
       it is not (IIFE-local), so the self-contained SVG renderer below is
       the normal path. */
    if (typeof window.barChart === 'function') {
      try { el.innerHTML = '<section class="sl-meta-panel"><h4>' + esc(tr('downloads')) + ' — ' + esc(tr('fileType')) + ' ' + infoBtn('infoChart') + '</h4>' + window.barChart(items, 'file_type', 'downloads') + '</section>'; return items; } catch (e) {}
    }
    var max = Math.max.apply(null, items.map(function (x) { return x.downloads; }).concat([1]));
    var W = 560, rowH = 30, pad = 8;
    var H = items.length * rowH + pad * 2;
    var colors = { Photo: '#38bdf8', Vector: '#f43f5e', Illustration: '#f59e0b', Video: '#a78bfa', Template: '#34d399', '3D': '#fb7185', Other: '#94a3b8' };
    var bars = items.map(function (x, i) {
      var y = pad + i * rowH;
      var w = Math.max(4, Math.round((x.downloads / max) * 360));
      var c = colors[x.file_type] || colors.Other;
      return '<g><text x="0" y="' + (y + 15) + '" class="sl-meta-svg-label">' + esc(x.file_type) + '</text>' +
        '<rect x="110" y="' + (y + 4) + '" width="' + w + '" height="16" rx="4" fill="' + c + '"/>' +
        '<text x="' + (118 + w) + '" y="' + (y + 17) + '" class="sl-meta-svg-value">' + fmt(x.downloads) + '</text></g>';
    }).join('');
    el.innerHTML = '<section class="sl-meta-panel sl-meta-chart"><h4>' + esc(tr('downloads')) + ' — ' + esc(tr('fileType')) + ' ' + infoBtn('infoChart') + '</h4>' +
      '<p class="sl-meta-note">' + esc(tr('fromCurrentOutput')) + '</p>' +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="' + esc(tr('downloads')) + ' by file type">' + bars + '</svg></section>';
    return items;
  }

  /* ------------------------------------------- snapshots UI (FR-MI-2) */
  function miFetch(path) {
    if (typeof window.miApi === 'function') return window.miApi(path);
    var base = (typeof window.MI_API === 'string' && window.MI_API) ? window.MI_API : '';
    return fetch(base + path, { headers: { 'Accept': 'application/json' } }).then(function (r) {
      if (!r.ok) { var e = new Error('MI HTTP ' + r.status); e.status = r.status; throw e; }
      return r.json();
    });
  }
  function signed(n) { if (n === null || n === undefined) return '—'; var v = Number(n) || 0; return (v > 0 ? '+' : '') + fmt(v); }
  function renderSnapshot(container, assetId) {
    var el = typeof container === 'string' ? document.getElementById(container) : container;
    if (!el) return Promise.resolve(null);
    ensureStyles();
    var id = String(assetId || '');
    el.innerHTML = '<div class="sl-meta-panel"><p class="muted">' + esc(tr('snapshotLoading')) + '</p></div>';
    return miFetch('/v1/snapshot/' + encodeURIComponent(id)).then(function (d) {
      var rows = '';
      function row(label, value, note) {
        rows += '<tr><td>' + esc(label) + '</td><td><b>' + value + '</b>' + (note ? '<div class="muted small">' + esc(note) + '</div>' : '') + '</td></tr>';
      }
      row(tr('currentDownloads'), fmt(d.current_downloads), tr('lastSeen') + ': ' + (d.last_seen || '—'));
      row(tr('baseline7'), d.seven_day_baseline ? fmt(d.seven_day_baseline.downloads) + ' · ' + esc(d.seven_day_baseline.snapshot_date) : '—', d.has_7d ? '' : tr('noBaseline7'));
      row(tr('baseline30'), d.thirty_day_baseline ? fmt(d.thirty_day_baseline.downloads) + ' · ' + esc(d.thirty_day_baseline.snapshot_date) : '—', d.has_30d ? '' : tr('noBaseline30'));
      row(tr('delta7'), signed(d.delta_7d));
      row(tr('delta30'), signed(d.delta_30d));
      el.innerHTML = '<section class="sl-meta-panel"><h4>' + esc(tr('snapshotTitle')) + ' — #' + esc(id) + ' ' + infoBtn('infoSnapshot') + '</h4>' +
        '<p class="sl-meta-note">' + esc(d.is_fresh ? tr('fresh') : tr('stale')) + '</p>' +
        '<div class="sl-table-wrap"><table class="sl-table sl-meta-table"><tbody>' + rows + '</tbody></table></div></section>';
      return d;
    }).catch(function (e) {
      var msg = (e && e.status === 404) ? tr('notInLibrary') : tr('snapshotError');
      el.innerHTML = '<div class="sl-meta-panel"><p class="muted">' + esc(msg) + '</p></div>';
      return null;
    });
  }

  /* --------------------------------- modal upgrade: preview + concept */
  var previewScrollY = 0, previewAssetId = null, previewWrapped = false;
  function wrapPreviewModal() {
    if (previewWrapped) return;
    if (typeof window.openPreview !== 'function' || typeof window.closePreview !== 'function') return;
    previewWrapped = true;
    var origOpen = window.openPreview, origClose = window.closePreview;
    window.openPreview = function (id) {
      previewScrollY = window.scrollY || window.pageYOffset || 0;
      previewAssetId = String(id || '');
      var r = origOpen(id);
      injectPreviewBar();
      return r;
    };
    window.closePreview = function () {
      var r = origClose();
      restoreScroll(previewScrollY);
      previewAssetId = null;
      return r;
    };
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      var m = document.getElementById('pvModal');
      if (m && m.classList.contains('open') && typeof window.closePreview === 'function') {
        e.stopPropagation();
        window.closePreview();
      }
    });
    document.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-slmeta-dl-preview]') : null;
      if (b) { downloadPreview(); return; }
      var c = e.target.closest ? e.target.closest('[data-slmeta-copy-preview]') : null;
      if (c) {
        var a = findAssetForCopy(previewAssetId);
        if (!a) { toast(tr('copyFailed')); return; }
        if (c.getAttribute('data-slmeta-copy-preview') === 'both') copyHelpers.copyTitleKeywords(a);
        else copyHelpers.copyTitle(a);
      }
    });
  }
  function injectPreviewBar() {
    var modal = document.getElementById('pvModal');
    if (!modal) return;
    var box = modal.querySelector('.modal-box');
    if (!box || box.querySelector('[data-slmeta-pvbar]')) return;
    var bar = document.createElement('div');
    bar.className = 'sl-meta-sticky-bar';
    bar.setAttribute('data-slmeta-pvbar', '1');
    bar.innerHTML =
      '<button type="button" class="btn" data-slmeta-dl-preview>' + esc(tr('downloadPreview')) + '</button>' +
      '<button type="button" class="btn2" data-slmeta-copy-preview="title">' + esc(tr('copyTitle')) + '</button>' +
      '<button type="button" class="btn2" data-slmeta-copy-preview="both">' + esc(tr('copyBoth')) + '</button>';
    box.appendChild(bar);
  }
  function downloadPreview() {
    var a = findAssetForCopy(previewAssetId);
    var thumb = a ? normalizeAsset(a).thumbUrl : '';
    if (!thumb) {
      var img = document.querySelector('#pvImgWrap img');
      thumb = img ? img.getAttribute('src') : '';
    }
    if (!thumb) { toast(tr('previewDownloadFailed')); return; }
    /* Direct fetch first, Worker thumbnail proxy (/v1/thumb) on failure —
       same fallback as the Studio thumbnail fetch. */
    var fetchBlob = (typeof window.fetchThumbBlob === 'function')
      ? window.fetchThumbBlob(thumb)
      : fetch(thumb, { mode: 'cors' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); });
    fetchBlob.then(function (blob) {
      if (!blob) throw new Error('no blob');
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = 'stocklensa-preview-' + (previewAssetId || 'asset') + '.jpg';
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }).catch(function () { toast(tr('previewDownloadFailed')); });
  }
  /* Concept modal: enhancements.js ALREADY wraps openConceptPicker /
     closeConceptModal for scroll restore — do not re-wrap. Only add the
     sticky action bar once (F2), if it is missing. Escape already closes
     it via the global handler (index.html:1609). */
  function upgradeConceptModal() {
    var modal = document.getElementById('conceptModal');
    if (!modal) return;
    var box = modal.querySelector('.modal-box');
    if (!box || box.querySelector('[data-slmeta-conceptbar]')) return;
    var actions = box.querySelector('.modal-actions');
    if (actions) actions.classList.add('sl-meta-sticky-bar');
    else {
      var bar = document.createElement('div');
      bar.className = 'sl-meta-sticky-bar';
      bar.setAttribute('data-slmeta-conceptbar', '1');
      box.appendChild(bar);
    }
  }

  /* ------------------------------------------------------------ mounts */
  function filesFromCache(key) {
    try {
      var c = window.miCache || {};
      if (key === 'library' && c.library) return c.library.files || [];
      if (key === 'contrib' && c.contribDetail) return c.contribDetail.files || [];
      if (key === 'sell' && c.sellDetail) return c.sellDetail.files || [];
    } catch (e) {}
    return [];
  }
  function mountLibrary(files) {
    var list = document.getElementById('miLibList');
    if (!list) return null;
    var mount = document.getElementById('slMetaLibraryMount');
    if (!mount) {
      mount = document.createElement('div');
      mount.id = 'slMetaLibraryMount';
      list.parentNode.insertBefore(mount, list);
    }
    var f = files && files.length ? files : filesFromCache('library');
    if (!f.length) { mount.innerHTML = ''; return null; }
    return renderTypeChart(mount, computeInsight(f));
  }
  function mountContributorDetail(files) {
    var cd = document.getElementById('miContribDetail');
    if (!cd) return null;
    var mount = document.getElementById('slMetaContribMount');
    if (!mount) {
      mount = document.createElement('div');
      mount.id = 'slMetaContribMount';
      cd.insertBefore(mount, cd.firstChild);
    }
    var f = files && files.length ? files : filesFromCache('contrib');
    if (!f.length) { mount.innerHTML = ''; return null; }
    return renderInsight(mount, f, {highlight:true});
  }
  function mountDeepAnalysis(files) {
    var host = document.getElementById('slDeepContent');
    if (!host) return null;
    var mount = document.getElementById('slMetaDeepMount');
    if (!mount) {
      mount = document.createElement('div');
      mount.id = 'slMetaDeepMount';
      host.insertBefore(mount, host.firstChild);
    }
    var f = files && files.length ? files : filesFromCache('library');
    if (!f.length) { mount.innerHTML = ''; return null; }
    return renderInsight(mount, f);
  }
  var observersStarted = false;
  function mountAll() {
    ensureStyles();
    wrapPreviewModal();
    upgradeConceptModal();
    if (!observersStarted) {
      observersStarted = true;
      try {
        if ('MutationObserver' in window) {
          var cd = document.getElementById('miContribDetail');
          if (cd) new MutationObserver(function () { mountContributorDetail(); }).observe(cd, { childList: true, subtree: false });
          var lib = document.getElementById('miLibList');
          if (lib) new MutationObserver(function () { mountLibrary(); }).observe(lib, { childList: true, subtree: false });
          var deep = document.getElementById('slDeepContent');
          if (deep) new MutationObserver(function () { mountDeepAnalysis(); }).observe(deep, { childList: true, subtree: false });
        }
      } catch (e) {}
    }
    mountLibrary();
    mountContributorDetail();
    mountDeepAnalysis();
    return true;
  }

  /* ------------------------------------------------------------- styles */
  var stylesDone = false;
  function ensureStyles() {
    if (stylesDone || !document.head) return;
    stylesDone = true;
    var s = document.createElement('style');
    s.id = 'sl-meta-styles';
    s.textContent = [
      '.sl-meta-panel{background:var(--surface,#0e1628);border:1px solid var(--border,#1e293b);border-radius:14px;padding:16px;margin:12px 0}',
      '.sl-meta-panel--highlight{border-color:var(--accent,#f43f5e);box-shadow:0 0 0 3px rgba(244,63,94,.14)}',
      '.sl-meta-strategy-tag{display:inline-block;background:linear-gradient(90deg,#f43f5e,#f59e0b);color:#fff;font-size:12px;font-weight:800;padding:4px 10px;border-radius:999px}',
      '.sl-meta-panel h3,.sl-meta-panel h4{margin:0 0 8px}',
      '.sl-meta-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}',
      '.sl-meta-head-title{display:flex;align-items:center;gap:8px;min-width:0}',
      '.sl-meta-head-title h3{margin:0}',
      '.sl-meta-head-tags{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '.sl-meta-source{display:inline-block;background:var(--accent,#f43f5e);color:#fff;font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px}',
      '.sl-meta-note{color:var(--muted,#94a3b8);font-size:13px;margin:6px 0}',
      '.sl-meta-sample{font-size:13px;font-weight:700;margin:4px 0 12px}',
      '.sl-meta-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin-bottom:14px}',
      '.sl-meta-stat{background:var(--surface3,#16213a);border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:4px}',
      '.sl-meta-stat span{font-size:12px;color:var(--muted,#94a3b8)}',
      '.sl-meta-stat b{font-size:18px}',
      '.sl-meta-stat small{font-size:12px;color:var(--muted,#94a3b8)}',
      '.sl-meta-two-col{display:grid;grid-template-columns:1fr 1fr;gap:16px}',
      '.sl-meta-panel .sl-meta-two-col>div{min-width:0}',
      '.sl-meta-two-col--single{grid-template-columns:1fr}',
      '@media (max-width:900px){.sl-meta-two-col{grid-template-columns:1fr}}',
      '.sl-meta-panel .sl-meta-table{width:100%;border-collapse:collapse;font-size:13px;min-width:0}',
      '.sl-meta-panel .sl-meta-table th,.sl-meta-panel .sl-meta-table td{padding:6px 8px;text-align:left;border-bottom:1px solid var(--border,#1e293b);white-space:normal}',
      '@media (max-width:1000px){.sl-meta-panel .sl-meta-table{font-size:12px}.sl-meta-panel .sl-meta-table th,.sl-meta-panel .sl-meta-table td{padding:4px 4px}}',
      '.sl-meta-single-type{color:var(--muted,#94a3b8);font-size:13px;margin:2px 0 0}',
      '.sl-meta-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}',
      '.sl-meta-badge-wrap{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:8px 0}',
      '.sl-meta-badge{display:inline-block;padding:5px 12px;border-radius:999px;font-size:13px;font-weight:700}',
      '.sl-meta-badge-clean{background:#14532d;color:#bbf7d0}',
      '.sl-meta-badge-dup{background:#78350f;color:#fde68a}',
      '.sl-meta-copyicon{display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;margin-left:6px;width:26px;height:26px;border-radius:8px;border:1px solid var(--border,#1e293b);background:transparent;color:inherit;cursor:pointer}',
      '.sl-meta-copyicon:hover{border-color:var(--accent,#f43f5e)}',
      '.sl-meta-selbar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:var(--surface,#0e1628);border:1px solid var(--border,#1e293b);border-radius:12px;padding:10px 12px;margin:10px 0}',
      '.sl-meta-selbox{display:inline-flex;align-items:center;gap:4px;font-size:12px;cursor:pointer}',
      '.sl-meta-help{position:relative;display:inline-block}',
      '.sl-meta-info{width:18px;height:18px;border-radius:50%;border:1px solid var(--border,#1e293b);background:transparent;color:inherit;font-size:11px;line-height:1;cursor:pointer}',
      '.sl-meta-pop{display:none;position:absolute;left:0;top:24px;z-index:60;width:260px;max-width:calc(100vw - 32px);background:var(--surface,#0e1628);border:1px solid var(--border,#1e293b);border-radius:10px;padding:10px;font-size:13px;box-shadow:0 8px 24px rgba(0,0,0,.4)}',
      '.sl-meta-help.open .sl-meta-pop{display:block}',
      '.sl-meta-overlay{position:fixed;inset:0;background:rgba(2,6,23,.7);display:none;align-items:flex-start;justify-content:center;z-index:80;padding:24px 12px;overflow-y:auto}',
      '.sl-meta-overlay.open{display:flex}',
      '.sl-meta-modal{background:var(--surface,#0e1628);border:1px solid var(--border,#1e293b);border-radius:16px;max-width:720px;width:100%;padding:18px}',
      '.sl-meta-modal-head{display:flex;justify-content:space-between;align-items:center;gap:10px}',
      '.sl-meta-modal textarea{width:100%;box-sizing:border-box;margin-top:10px;border-radius:10px;border:1px solid var(--border,#1e293b);background:var(--surface3,#16213a);color:inherit;padding:12px;font:inherit;font-size:14px;line-height:1.5;resize:vertical}',
      '.sl-meta-sticky-bar{position:sticky;bottom:0;display:flex;gap:8px;flex-wrap:wrap;background:var(--surface,#0e1628);padding:12px 0 2px;margin-top:12px;border-top:1px solid var(--border,#1e293b);z-index:5}',
      '.sl-meta-svg-label{fill:var(--muted,#94a3b8);font-size:12px}',
      '.sl-meta-svg-value{fill:currentColor;font-size:12px;font-weight:700}'
    ].join('\n');
    document.head.appendChild(s);
  }

  /* -------------------------------------------------------------- init */
  var inited = false;
  function init() {
    if (inited) return true;
    inited = true;
    ensureStyles();
    wrapPreviewModal();
    upgradeConceptModal();
    bindInfoClicks(document);
    document.addEventListener('change', function (e) {
      var cb = e.target.closest ? e.target.closest('[data-slmeta-select]') : null;
      if (!cb) return;
      var id = String(cb.getAttribute('data-slmeta-select'));
      if (cb.checked) selection.add(id); else selection.delete(id);
      document.querySelectorAll('.sl-meta-selbar').forEach(function () { /* count refreshes on next renderSelectionBar call */ });
    });
    document.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-slmeta-copy]') : null;
      if (!b) return;
      var a = findAssetForCopy(b.getAttribute('data-asset-id'));
      if (!a) { toast(tr('copyFailed')); return; }
      if (b.getAttribute('data-slmeta-copy') === 'both') copyHelpers.copyTitleKeywords(a);
      else copyHelpers.copyTitle(a);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeHandoffModal();
    });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountAll);
    else mountAll();
    return true;
  }

  /* ----------------------------------------------------------- public API */
  window.SLMeta = {
    computeInsight: computeInsight,
    renderInsight: renderInsight,
    buildHandoffPrompt: buildHandoffPrompt,
    openHandoffModal: openHandoffModal,
    closeHandoffModal: closeHandoffModal,
    exporters: exporters,
    badgeFor: badgeFor,
    renderBadge: renderBadge,
    copyHelpers: copyHelpers,
    renderTypeChart: renderTypeChart,
    renderSnapshot: renderSnapshot,
    normalizeAsset: normalizeAsset,
    selection: selection,
    selectionCheckboxHtml: selectionCheckboxHtml,
    renderSelectionBar: selectionBar,
    mountAll: mountAll,
    mountLibrary: mountLibrary,
    mountContributorDetail: mountContributorDetail,
    mountDeepAnalysis: mountDeepAnalysis,
    wrapPreviewModal: wrapPreviewModal,
    upgradeConceptModal: upgradeConceptModal,
    tr: tr,
    init: init
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
