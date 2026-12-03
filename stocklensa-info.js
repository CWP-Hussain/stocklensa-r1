/* StockLensa R1 — Unified info (i) icon system (stocklensa-info.js)
 * NEW file for the R1 rebuild. Vanilla JS, no framework, no dependencies.
 * PRD FR-UX-1: ONE system replacing the two partial v2.6.1 systems:
 *   - System 1 (.sl-info in stocklensa-enhancements.js): no Escape, no
 *     close button, 18x18px targets, generic aria-labels, one text reused
 *     for 6 placements, no aria-describedby / aria-controls linkage.
 *   - System 2 (.engine-info-btn in index.html): no aria-expanded, no
 *     Escape, no outside-click close, 19x19px targets.
 * This module fixes all of that. It is ADDITIVE: it does not remove or
 * rewrite either old system. The integrator switches old buttons over to
 * it (see "MIGRATION" below) in a later wave.
 *
 * API: window.SLInfo = { add(el, key), init(), setLang(lang),
 *        closeAll(), getText(key), texts }
 *   SLInfo.add(el, key) — attach an (i) button beside element `el`
 *     (inserted immediately after it). `key` names the text in
 *     window.SL_INFO_TEXTS. Returns the button, or null.
 *   SLInfo.init() — attach to every [data-sl-info="key"] element on the
 *     page. Safe to call again after dynamic content renders (deduped).
 *   SLInfo.setLang('en' | 'roman' | 'bn') — re-render labels + open panel.
 *   SLInfo.getText(key) — text for the current language, with fallback
 *     selected language -> English -> safe generic text. A missing
 *     translation NEVER renders as a raw key name (PRD FR-UX-2).
 *
 * BEHAVIOUR: (i) icon beside a feature (custom inline SVG, never emoji).
 * Hover on desktop (250 ms delay) shows a 1-2 sentence description;
 * click/tap pins the panel open; Escape closes any open panel; a visible
 * close button is always present; hit target 28x28px (>= 24x24px);
 * focusable with aria-expanded / aria-controls / aria-describedby and
 * topic-specific aria-labels; only one panel open at a time; clicking
 * elsewhere closes a pinned panel.
 *
 * MIGRATION (for the integrator — do NOT do this in this file):
 *   1. Old .sl-info buttons: replace help('infoX') calls in
 *      stocklensa-enhancements.js with data-sl-info="key" attributes on
 *      the heading/label, then call SLInfo.init() after render. Key map:
 *      infoMonthly->perMonth, infoPerformance->performance,
 *      infoHighAverage->trending, infoFresh->snapshots,
 *      infoDemand->poolStats, infoKeywords->poolTopKeywords,
 *      infoDeep->deepAnalysis, infoDownloadsByType->downloadsByType,
 *      infoCompetition->competition, infoPulse->categoryPulse,
 *      infoTrending->trending, infoSnapshot->snapshots,
 *      infoAI->aiSplit, infoCost->costEstimator, infoPool->optIn,
 *      infoLibraryFilters->libraryFilters,
 *      infoContributorFilters->contributorFilters,
 *      infoPoolStats->poolStats, infoPoolDownloads->poolDownloads,
 *      infoMetadata->navMetadata, infoWatchlist->navWatchlist,
 *      infoAiPredictions->aiPredictions, infoSearchImage->searchImage.
 *      RULE (2026-12-03): every (i) shows its own section's text, never
 *      another section's. optIn is reserved for the opt-in sharing control
 *      itself (its label carries the text); no (i) button uses it.
 *      (infoDeep was reused for 6 placements — pick the key that matches
 *      each placement instead of reusing one text.)
 *   2. Old .engine-info-btn buttons (index.html, 5 buttons, toggleEngineHelp):
 *      add data-sl-info="creditCheck|engineCore|searchKeyword|
 *      searchAssetId|snapshots" to the matching headings and delete the
 *      toggleEngineHelp panels once SLInfo covers them.
 *   3. Only after both are switched: remove the old .sl-info /
 *      .engine-info-btn CSS and handlers. Until then both systems coexist;
 *      SLInfo only touches elements it created or [data-sl-info] nodes.
 *
 * TEXTS: window.SL_INFO_TEXTS = { en: {...}, roman: {...}, bn: {...} }.
 * Roman Urdu is Latin script only (never Devanagari). Technical terms stay
 * in English where contributors naturally use them.
 */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* Texts — one 1-2 sentence description per key, in all 3 languages.  */
  /* ------------------------------------------------------------------ */

  window.SL_INFO_TEXTS = {
    en: {
      navHome: 'Home shows the search box and the latest highlights. Start every research session from here.',
      navSearch: 'Search Adobe Stock by keyword, contributor or asset ID. Results show real recorded downloads, not guesses.',
      navKeyword: 'Keyword search finds assets for one search term and ranks them by downloads. Use it to check demand before you create.',
      navFileId: 'File ID lookup checks downloads for specific Adobe Stock asset IDs. Paste up to 50 IDs in one request.',
      navResults: 'Results list the assets found by your last search, with downloads, contributor and keywords for each asset.',
      navLibrary: 'Market Library is the shared pool of public asset data from contributors who opted in. It is cached data, not live Adobe data.',
      navContributors: 'Contributors lists the creators found in the shared pool, ranked by downloads, assets or latest upload.',
      navDeep: 'Deep Analysis summarises the shared pool by file type, category, keywords and AI flag. It describes the pool sample, not all of Adobe Stock.',
      navPulse: 'Category Pulse compares supply and average downloads per category in the shared pool. Scores appear only when enough data has been collected.',
      navTrending: 'Trending shows assets whose recorded downloads actually grew between daily snapshots. It needs enough 7-day baselines before it activates.',
      navStudio: 'Lensa Creative Studio turns a reference asset into an original concept and a production prompt. It never copies the reference.',
      navMetadata: 'Metadata Checker reviews a title and keywords before you upload. It checks length, duplicates and weak words.',
      navWatchlist: 'Watchlist saves creators you track. A re-check tells you how many new uploads appeared since your last check.',
      navApi: 'API Settings is where you add your own Apify and Gemini keys and choose your search engines. Keys stay in your browser only.',
      navFeedback: 'Feedback shows real ratings from contributors and lets you leave your own. It helps improve the tool.',
      searchKeyword: 'Type one keyword to find matching Adobe Stock assets. Sort by most downloaded to see what buyers actually buy.',
      searchContributor: 'Enter a contributor ID to load that creator\u2019s portfolio and download totals. Use it to study a competitor or your own account.',
      searchAssetId: 'Paste Adobe Stock asset IDs, one per line, to check their downloads. Missing IDs are listed so you can copy them.',
      searchImage: 'Search by Image reads what your picture shows and searches those terms. It matches keywords from the image, not pixels.',
      engineCore: 'Lensa Core is the balanced default engine: full download data at a mid-range price. Best for everyday keyword research.',
      engineDeep: 'Lensa Deep returns the richest asset detail, including extra metadata fields. It costs more per run than Core.',
      engineExplore: 'Lensa Explore finds wider results, including assets other engines miss. Use it when Core returns too little.',
      engineLite: 'Lensa Lite is the cheapest engine but returns fewer metrics. Missing download counts are filled in by the Inspector engine.',
      engineInspector: 'Lensa Inspector checks a single asset or a short ID list in detail. It is the default engine for Asset ID lookups.',
      costEstimator: 'The cost estimate shows the expected price before any paid run starts, based on the engine and result depth. Actual charges can also include run fees and platform usage.',
      creditCheck: 'Check remaining credits reads your Apify allowance only. It never starts a paid search or actor run.',
      pagination: 'Results are shown 100 per page. Use Back and Next, tap a page number, or type a page number in Go to page.',
      optIn: 'Opt-in shares only public metadata from your searches with the community pool. It is on by default — every asset with downloads above 0 is shared, highest downloads first (no 20 cap); 0-download and unknown-download assets are never shared. You can turn it off any time.',
      poolStats: 'Pool stats describe the shared community library: how many assets it holds and how fresh the data is. Small pools cannot support reliable trends.',
      country: 'Country is the contributor\u2019s country as reported by the search engine. When no country is reported, it shows Unknown \u2014 it is never guessed.',
      snapshots: 'A snapshot records an asset\u2019s download count on one date. Comparing snapshots 7 and 30 days apart shows real growth.',
      deepAnalysis: 'Deep Analysis breaks the shared pool down by file type, category, top keywords and AI flag. Every figure is labelled with its sample size.',
      categoryPulse: 'Category Pulse scores each category from indexed supply versus average downloads. A score is only shown when category coverage is sufficient.',
      trending: 'Trending ranks assets by their 7-day download gain from daily snapshots. It stays in collecting mode until enough baselines exist.',
      libraryFilters: 'Library filters narrow the shared pool by file type, category, demand or upload date. Filters apply to the pool sample, not to all of Adobe Stock.',
      selection: 'Tick the checkbox on a card to select it. Your selection stays selected when you change pages, so you can export a whole set at once.',
      exports: 'Exports download the selected assets\u2019 metadata as CSV, JSON or TXT. The same data is available in all three formats.',
      metadataInsight: 'Metadata Insight is computed from the assets currently on screen: title length range, keyword count range and the most repeated keywords.',
      aiHandoff: 'Generate AI Prompt builds a ready prompt from this session\u2019s metadata rules. Copy it, attach the exported file, and paste both into another AI to generate metadata.',
      creativeStudio: 'Lensa Creative Studio creates three original concepts from one reference asset, then a production prompt for the one you pick. It blocks religious events, faces, hands and readable text.',
      ads: 'Ads keep StockLensa free. They never block search, never play sound automatically, and never cover the search bar or results.',
      engines: 'Research engines run your searches. Lensa Core is the balanced default; Deep gives the richest detail, Explore finds wider results, Lite is cheapest, and Inspector checks single assets.',
      enrichment: 'When download data is missing, a second engine run fills it in automatically. Turn it off to see only the raw results from your first engine.',
      performance: 'Performance score rates downloads per month from 0 to 100. This filter shows only assets scoring 70 or more.',
      perMonth: 'Downloads per month divides total downloads by the asset’s age in months, so a new asset can rank beside an older best-seller.',
      downloadsByType: 'Downloads by file type adds up the recorded downloads of the pool’s assets in each type, so you can see which type buyers download most.',
      poolTopKeywords: 'The most repeated keywords across the shared pool, with how many assets use each one. Frequent keywords show what the pool’s assets are mostly about.',
      poolDownloads: 'Total recorded downloads across all assets in the shared pool. It grows as more searches are shared.',
      competition: 'Competition lists the pool’s top keywords with how many assets use each one and their average downloads.',
      aiSplit: 'AI split counts the pool’s assets by AI flag: made with AI, traditional, or unknown. Only assets whose AI status is known are counted in the two named groups.',
      aiPredictions: 'AI Predictions suggests neutral commercial themes that may trend soon. Tap a theme to search it — it never suggests religious events.',
      contributorFilters: 'Contributor filters narrow the creators list by sort order, file type, category or country. They apply to the shared pool sample, not to all of Adobe Stock.'
    },
    roman: {
      navHome: 'Home par search box aur latest highlights dikhte hain. Har research yahin se shuru karein.',
      navSearch: 'Keyword, contributor ya asset ID se Adobe Stock search karein. Results mein asli recorded downloads dikhte hain, andaze nahi.',
      navKeyword: 'Keyword search ek term ke matching assets dhoondta hai aur downloads ke hisab se rank karta hai. Banane se pehle demand check karne ke liye use karein.',
      navFileId: 'File ID lookup khaas Adobe Stock asset IDs ke downloads check karta hai. Ek request mein 50 IDs tak paste karein.',
      navResults: 'Results mein aapki aakhri search ke assets hote hain, har asset ke downloads, contributor aur keywords ke saath.',
      navLibrary: 'Market Library opted-in contributors ke public asset data ka shared pool hai. Ye cached data hai, live Adobe data nahi.',
      navContributors: 'Contributors mein shared pool ke creators hote hain, downloads, assets ya latest upload ke hisab se ranked.',
      navDeep: 'Deep Analysis shared pool ko file type, category, keywords aur AI flag ke hisab se summarise karta hai. Ye pool sample ko describe karta hai, pooray Adobe Stock ko nahi.',
      navPulse: 'Category Pulse har category ki supply aur average downloads ko compare karta hai. Score tabhi dikhta hai jab kaafi data collect ho gaya ho.',
      navTrending: 'Trending un assets ko dikhata hai jinke recorded downloads daily snapshots ke darmiyan asal mein barhe hon. Activate hone ke liye kaafi 7-day baselines chahiye hoti hain.',
      navStudio: 'Lensa Creative Studio ek reference asset se original concept aur production prompt banata hai. Ye reference ko copy nahi karta.',
      navMetadata: 'Metadata Checker upload se pehle title aur keywords ko review karta hai. Length, duplicates aur weak words check karta hai.',
      navWatchlist: 'Watchlist mein aap un creators ko save karte hain jinhein track karna ho. Dobara check karne par batata hai ke aakhri check ke baad kitne naye uploads aaye.',
      navApi: 'API Settings mein aap apni Apify aur Gemini keys add karte hain aur search engines choose karte hain. Keys sirf aapke browser mein rehti hain.',
      navFeedback: 'Feedback mein contributors ki asli ratings dikhti hain aur aap apni rating bhi de sakte hain. Is se tool behtar hota hai.',
      searchKeyword: 'Ek keyword likhein aur matching Adobe Stock assets dhoondein. Most downloaded se sort karein taake pata chale buyers asal mein kya khareedte hain.',
      searchContributor: 'Contributor ID likhein taake us creator ka portfolio aur download totals load hon. Competitor ya apna account study karne ke liye use karein.',
      searchAssetId: 'Adobe Stock asset IDs likhein, har line par ek, taake unke downloads check hon. Missing IDs alag se list hoti hain taake aap copy kar sakein.',
      searchImage: 'Search by Image aapki picture mein jo dikh raha hai usay parh kar un terms par search karta hai. Ye image ke keywords match karta hai, pixels nahi.',
      engineCore: 'Lensa Core balanced default engine hai: mukammal download data, darmiyani price par. Rozana keyword research ke liye behtareen hai.',
      engineDeep: 'Lensa Deep sab se zyada detail deta hai, extra metadata fields ke saath. Core se zyada cost hoti hai.',
      engineExplore: 'Lensa Explore zyada wide results deta hai, woh assets bhi jo doosre engines miss kar dein. Jab Core se kam results milen to use karein.',
      engineLite: 'Lensa Lite sab se sasta engine hai lekin kam metrics deta hai. Missing download counts Inspector engine se fill kiye jate hain.',
      engineInspector: 'Lensa Inspector ek asset ya chhoti ID list ko detail mein check karta hai. Asset ID lookup ka default engine hai.',
      costEstimator: 'Cost estimate kisi bhi paid run se pehle expected price dikhata hai, engine aur result depth ke hisab se. Asal charges mein run fees aur platform usage bhi shamil ho sakti hai.',
      creditCheck: 'Check remaining credits sirf aapki Apify allowance parhta hai. Ye kabhi paid search ya actor run start nahi karta.',
      pagination: 'Results har page par 100 dikhte hain. Back aur Next use karein, page number dabayein, ya Go to page mein number likhein.',
      optIn: 'Opt-in aapki searches ka sirf public metadata community pool se share karta hai. Default ON hota hai — downloads 0 se zyada wale har asset share hota hai, sab se zyada downloads pehle (koi 20 cap nahi); 0-download ya unknown-download assets kabhi share nahi hote. Aap kabhi bhi off kar sakte hain.',
      poolStats: 'Pool stats shared community library ko describe karte hain: kitne assets hain aur data kitna fresh hai. Chhota pool reliable trends nahi de sakta.',
      country: 'Country contributor ka woh mulk hai jo search engine ne report kiya ho. Jab country report na ho to Unknown dikhta hai \u2014 kabhi andaza nahi lagaya jata.',
      snapshots: 'Snapshot ek date par asset ke download count ko record karta hai. 7 aur 30 din ke snapshots compare karne se asal growth pata chalti hai.',
      deepAnalysis: 'Deep Analysis shared pool ko file type, category, top keywords aur AI flag ke hisab se todta hai. Har figure ke saath uska sample size likha hota hai.',
      categoryPulse: 'Category Pulse har category ko indexed supply aur average downloads se score karta hai. Score tabhi dikhta hai jab category coverage kaafi ho.',
      trending: 'Trending assets ko unke 7-day download gain ke hisab se rank karta hai, jo daily snapshots se milta hai. Kaafi baselines na hon to collecting mode mein rehta hai.',
      libraryFilters: 'Library filters shared pool ko file type, category, demand ya upload date se narrow karte hain. Filters pool sample par lagte hain, pooray Adobe Stock par nahi.',
      selection: 'Card par checkbox tick karke select karein. Page badalne par bhi selection rehti hai, taake aap poora set ek saath export kar sakein.',
      exports: 'Exports selected assets ka metadata CSV, JSON ya TXT mein download karte hain. Wahi data teenon formats mein milta hai.',
      metadataInsight: 'Metadata Insight screen par mojood assets se compute hota hai: title length range, keyword count range aur sab se zyada repeated keywords.',
      aiHandoff: 'Generate AI Prompt is session ke metadata rules se ready prompt banata hai. Copy karein, exported file attach karein, aur dono ko doosri AI mein paste karein taake metadata generate ho.',
      creativeStudio: 'Lensa Creative Studio ek reference asset se teen original concepts banata hai, phir aapki pasand ke liye production prompt. Ye religious events, faces, hands aur readable text ko block karta hai.',
      ads: 'Ads ki wajah se StockLensa free hai. Ye search ko block nahi karte, khud sound nahi bajate, aur search bar ya results ko cover nahi karte.',
      engines: 'Research engines aapki searches chalate hain. Lensa Core balanced default hai; Deep sab se zyada detail deta hai, Explore zyada wide results dhoondta hai, Lite sab se sasta hai, aur Inspector single assets check karta hai.',
      enrichment: 'Jab download data missing ho to doosra engine run usay automatically fill kar deta hai. Off kar dein taake sirf pehle engine ke raw results dikhein.',
      performance: 'Performance score downloads per month ke hisab se 0 se 100 tak rate karta hai. Ye filter sirf 70 ya zyada score wale assets dikhata hai.',
      perMonth: 'Downloads per month total downloads ko asset ki umar (months) se divide karta hai, taake naya asset purane best-seller ke saath rank kar sake.',
      downloadsByType: 'Downloads by file type pool ke assets ke recorded downloads ko har type ke hisab se jorta hai, taake pata chale buyers sab se zyada kis type ko download karte hain.',
      poolTopKeywords: 'Shared pool mein sab se zyada repeat hone wale keywords, har keyword kitne assets mein hai us ke saath. Zyada repeat hone wale keywords batate hain ke pool ke assets aksar kis baare mein hain.',
      poolDownloads: 'Shared pool ke tamam assets ke total recorded downloads. Jaise jaise zyada searches share hoti hain, ye barhta hai.',
      competition: 'Competition pool ke top keywords list karta hai — har keyword kitne assets mein hai aur uske average downloads.',
      aiSplit: 'AI split pool ke assets ko AI flag ke hisab se ginta hai: AI se bane, traditional, ya unknown. Sirf woh assets jinki AI status maloom hai, do named groups mein gine jate hain.',
      aiPredictions: 'AI Predictions neutral commercial themes suggest karta hai jo jald trend kar sakte hain. Search karne ke liye theme dabayein — ye kabhi religious events suggest nahi karta.',
      contributorFilters: 'Contributor filters creators ki list ko sort order, file type, category ya country se narrow karte hain. Ye shared pool sample par lagte hain, pooray Adobe Stock par nahi.'
    },
    bn: {
      navHome: 'হোমে সার্চ বক্স এবং সর্বশেষ হাইলাইট দেখা যায়। প্রতিটি গবেষণা এখান থেকেই শুরু করুন।',
      navSearch: 'কীওয়ার্ড, কন্ট্রিবিউটর বা অ্যাসেট আইডি দিয়ে Adobe Stock অনুসন্ধান করুন। ফলাফলে আসল রেকর্ড করা ডাউনলোড দেখা যায়, অনুমান নয়।',
      navKeyword: 'কীওয়ার্ড সার্চ একটি শব্দের মিলে যাওয়া অ্যাসেট খুঁজে ডাউনলোড অনুযায়ী সাজায়। কিছু বানানোর আগে চাহিদা যাচাই করতে এটি ব্যবহার করুন।',
      navFileId: 'ফাইল আইডি লুকআপ নির্দিষ্ট Adobe Stock অ্যাসেট আইডির ডাউনলোড যাচাই করে। এক অনুরোধে ৫০টি পর্যন্ত আইডি পেস্ট করুন।',
      navResults: 'ফলাফলে আপনার শেষ অনুসন্ধানের অ্যাসেটগুলো থাকে, প্রতিটির ডাউনলোড, কন্ট্রিবিউটর এবং কীওয়ার্ডসহ।',
      navLibrary: 'মার্কেট লাইব্রেরি হলো অপ্ট-ইন করা কন্ট্রিবিউটরদের পাবলিক অ্যাসেট ডেটার শেয়ার করা পুল। এটি ক্যাশ করা ডেটা, লাইভ Adobe ডেটা নয়।',
      navContributors: 'কন্ট্রিবিউটরসে শেয়ার করা পুলের নির্মাতারা থাকেন, ডাউনলোড, অ্যাসেট বা সর্বশেষ আপলোড অনুযায়ী সাজানো।',
      navDeep: 'ডিপ অ্যানালাইসিস শেয়ার করা পুলকে ফাইল টাইপ, ক্যাটাগরি, কীওয়ার্ড এবং AI ফ্ল্যাগ অনুযায়ী সারাংশ দেয়। এটি পুলের নমুনা বর্ণনা করে, পুরো Adobe Stock নয়।',
      navPulse: 'ক্যাটাগরি পালস প্রতিটি ক্যাটাগরির সরবরাহ এবং গড় ডাউনলোড তুলনা করে। যথেষ্ট ডেটা সংগ্রহ হলেই স্কোর দেখা যায়।',
      navTrending: 'ট্রেন্ডিং সেই অ্যাসেটগুলো দেখায় যাদের রেকর্ড করা ডাউনলোড দৈনিক স্ন্যাপশটের মধ্যে সত্যিই বেড়েছে। চালু হতে যথেষ্ট ৭ দিনের বেসলাইন দরকার।',
      navStudio: 'Lensa Creative Studio একটি রেফারেন্স অ্যাসেট থেকে মৌলিক ধারণা এবং প্রোডাকশন প্রম্পট বানায়। এটি রেফারেন্স কপি করে না।',
      navMetadata: 'মেটাডেটা চেকার আপলোডের আগে টাইটেল এবং কীওয়ার্ড পর্যালোচনা করে। দৈর্ঘ্য, ডুপ্লিকেট এবং দুর্বল শব্দ যাচাই করে।',
      navWatchlist: 'ওয়াচলিস্টে আপনি যে নির্মাতাদের অনুসরণ করেন তাদের সংরক্ষণ করুন। আবার যাচাই করলে জানাবে শেষ যাচাইয়ের পর কত নতুন আপলোড এসেছে।',
      navApi: 'API সেটিংসে আপনি নিজের Apify এবং Gemini কী যোগ করেন এবং সার্চ ইঞ্জিন বেছে নেন। কী শুধু আপনার ব্রাউজারেই থাকে।',
      navFeedback: 'মতামতে কন্ট্রিবিউটরদের আসল রেটিং দেখা যায় এবং আপনি নিজের মতামতও দিতে পারেন। এতে টুলটি আরও ভালো হয়।',
      searchKeyword: 'একটি কীওয়ার্ড লিখে মিলে যাওয়া Adobe Stock অ্যাসেট খুঁজুন। সবচেয়ে বেশি ডাউনলোড অনুযায়ী সাজান, তাহলে বুঝবেন ক্রেতারা আসলে কী কেনেন।',
      searchContributor: 'একজন নির্মাতার পোর্টফোলিও এবং ডাউনলোডের মোট দেখতে কন্ট্রিবিউটর আইডি লিখুন। প্রতিযোগী বা নিজের অ্যাকাউন্ট অধ্যয়ন করতে এটি ব্যবহার করুন।',
      searchAssetId: 'Adobe Stock অ্যাসেট আইডি লিখুন, প্রতি লাইনে একটি করে, তাদের ডাউনলোড যাচাই করতে। অনুপস্থিত আইডিগুলো আলাদা তালিকায় থাকে, যাতে আপনি কপি করতে পারেন।',
      searchImage: 'ছবি দিয়ে অনুসন্ধান আপনার ছবিতে যা দেখা যায় তা পড়ে সেই শব্দগুলো দিয়ে খোঁজে। এটি ছবির কীওয়ার্ড মেলায়, পিক্সেল নয়।',
      engineCore: 'Lensa Core হলো ভারসাম্যপূর্ণ ডিফল্ট ইঞ্জিন: মাঝারি দামে সম্পূর্ণ ডাউনলোড ডেটা। প্রতিদিনের কীওয়ার্ড গবেষণার জন্য সবচেয়ে ভালো।',
      engineDeep: 'Lensa Deep সবচেয়ে বেশি বিস্তারিত তথ্য দেয়, অতিরিক্ত মেটাডেটা ক্ষেত্রসহ। Core-এর চেয়ে খরচ বেশি।',
      engineExplore: 'Lensa Explore আরও বিস্তৃত ফলাফল দেয়, অন্য ইঞ্জিন যা মিস করে তাও। Core থেকে কম ফলাফল পেলে এটি ব্যবহার করুন।',
      engineLite: 'Lensa Lite সবচেয়ে সস্তা ইঞ্জিন, তবে কম মেট্রিক দেয়। অনুপস্থিত ডাউনলোড সংখ্যা Inspector ইঞ্জিন দিয়ে পূরণ করা হয়।',
      engineInspector: 'Lensa Inspector একটি অ্যাসেট বা ছোট আইডি তালিকা বিস্তারিতভাবে যাচাই করে। এটি অ্যাসেট আইডি লুকআপের ডিফল্ট ইঞ্জিন।',
      costEstimator: 'খরচের অনুমান কোনো পেইড রান শুরুর আগেই সম্ভাব্য দাম দেখায়, ইঞ্জিন এবং ফলাফলের গভীরতা অনুযায়ী। আসল চার্জে রান ফি এবং প্ল্যাটফর্ম ব্যবহারও থাকতে পারে।',
      creditCheck: 'অবশিষ্ট ক্রেডিট যাচাই শুধু আপনার Apify ভাতা পড়ে। এটি কখনো পেইড সার্চ বা অ্যাক্টর রান শুরু করে না।',
      pagination: 'ফলাফল প্রতি পাতায় ১০০টি করে দেখানো হয়। Back এবং Next ব্যবহার করুন, পাতার নম্বরে ট্যাপ করুন, অথবা Go to page-এ নম্বর লিখুন।',
      optIn: 'অপ্ট-ইন আপনার অনুসন্ধানের শুধু পাবলিক মেটাডেটা কমিউনিটি পুলের সঙ্গে শেয়ার করে। ডিফল্টভাবে চালু থাকে — ০-এর বেশি ডাউনলোড আছে এমন প্রতিটি অ্যাসেট শেয়ার হয়, সবচেয়ে বেশি ডাউনলোড প্রথমে (কোনো ২০ সীমা নেই); ০ ডাউনলোড বা অজানা ডাউনলোডের অ্যাসেট কখনো শেয়ার হয় না। আপনি যেকোনো সময় বন্ধ করতে পারেন।',
      poolStats: 'পুল পরিসংখ্যান শেয়ার করা কমিউনিটি লাইব্রেরি বর্ণনা করে: কত অ্যাসেট আছে এবং ডেটা কতটা নতুন। ছোট পুল নির্ভরযোগ্য ট্রেন্ড দিতে পারে না।',
      country: 'দেশ হলো কন্ট্রিবিউটরের সেই দেশ যা সার্চ ইঞ্জিন জানিয়েছে। কোনো দেশ জানানো না হলে Unknown দেখায় — কখনো অনুমান করা হয় না।',
      snapshots: 'স্ন্যাপশট একটি তারিখে অ্যাসেটের ডাউনলোড সংখ্যা রেকর্ড করে। ৭ এবং ৩০ দিনের স্ন্যাপশট তুলনা করলে আসল বৃদ্ধি বোঝা যায়।',
      deepAnalysis: 'ডিপ অ্যানালাইসিস শেয়ার করা পুলকে ফাইল টাইপ, ক্যাটাগরি, শীর্ষ কীওয়ার্ড এবং AI ফ্ল্যাগ অনুযায়ী ভাগ করে। প্রতিটি সংখ্যার সঙ্গে তার নমুনার আকার লেখা থাকে।',
      categoryPulse: 'ক্যাটাগরি পালস প্রতিটি ক্যাটাগরিকে ইনডেক্স করা সরবরাহ বনাম গড় ডাউনলোড দিয়ে স্কোর করে। ক্যাটাগরি কভারেজ যথেষ্ট হলেই স্কোর দেখা যায়।',
      trending: 'ট্রেন্ডিং অ্যাসেটগুলোকে তাদের ৭ দিনের ডাউনলোড বৃদ্ধি অনুযায়ী সাজায়, যা দৈনিক স্ন্যাপশট থেকে আসে। যথেষ্ট বেসলাইন না থাকলে এটি সংগ্রহ মোডে থাকে।',
      libraryFilters: 'লাইব্রেরি ফিল্টার শেয়ার করা পুলকে ফাইল টাইপ, ক্যাটাগরি, চাহিদা বা আপলোডের তারিখ দিয়ে সংকীর্ণ করে। ফিল্টার পুলের নমুনায় প্রযোজ্য, পুরো Adobe Stock-এ নয়।',
      selection: 'কার্ডের চেকবক্সে টিক দিয়ে সেটি নির্বাচন করুন। পাতা বদলালেও নির্বাচন থাকে, তাই পুরো সেট একসঙ্গে এক্সপোর্ট করা যায়।',
      exports: 'এক্সপোর্ট নির্বাচিত অ্যাসেটের মেটাডেটা CSV, JSON বা TXT হিসেবে ডাউনলোড করে। একই ডেটা তিনটি ফরম্যাটেই পাওয়া যায়।',
      metadataInsight: 'মেটাডেটা ইনসাইট বর্তমানে পর্দায় থাকা অ্যাসেট থেকে গণনা করা হয়: টাইটেলের দৈর্ঘ্যের পরিসর, কীওয়ার্ড সংখ্যার পরিসর এবং সবচেয়ে বেশি পুনরাবৃত্ত কীওয়ার্ড।',
      aiHandoff: 'Generate AI Prompt এই সেশনের মেটাডেটা নিয়ম থেকে একটি প্রস্তুত প্রম্পট বানায়। কপি করুন, এক্সপোর্ট করা ফাইল সংযুক্ত করুন এবং দুটোই অন্য AI-তে পেস্ট করুন, যাতে মেটাডেটা তৈরি হয়।',
      creativeStudio: 'Lensa Creative Studio একটি রেফারেন্স অ্যাসেট থেকে তিনটি মৌলিক ধারণা বানায়, তারপর আপনার পছন্দের জন্য প্রোডাকশন প্রম্পট। এটি ধর্মীয় অনুষ্ঠান, মুখ, হাত এবং পড়া যায় এমন লেখা ব্লক করে।',
      ads: 'বিজ্ঞাপনের কারণে StockLensa বিনামূল্যে চলে। এগুলো অনুসন্ধানে বাধা দেয় না, নিজে থেকে শব্দ বাজায় না এবং সার্চ বার বা ফলাফল ঢাকে না।',
      engines: 'গবেষণা ইঞ্জিন আপনার অনুসন্ধান চালায়। Lensa Core ভারসাম্যপূর্ণ ডিফল্ট; Deep সবচেয়ে বেশি বিস্তারিত দেয়, Explore আরও বিস্তৃত ফলাফল খোঁজে, Lite সবচেয়ে সস্তা, এবং Inspector একক অ্যাসেট যাচাই করে।',
      enrichment: 'ডাউনলোড ডেটা অনুপস্থিত থাকলে দ্বিতীয় ইঞ্জিন রান তা স্বয়ংক্রিয়ভাবে পূরণ করে। শুধু প্রথম ইঞ্জিনের কাঁচা ফলাফল দেখতে এটি বন্ধ করুন।',
      performance: 'পারফরম্যান্স স্কোর প্রতি মাসের ডাউনলোড অনুযায়ী ০ থেকে ১০০ পর্যন্ত রেট করে। এই ফিল্টার শুধু ৭০ বা তার বেশি স্কোরের অ্যাসেট দেখায়।',
      perMonth: 'প্রতি মাসের ডাউনলোড মোট ডাউনলোডকে অ্যাসেটের বয়স (মাস) দিয়ে ভাগ করে, যাতে নতুন অ্যাসেট পুরোনো বেস্ট-সেলারের পাশে স্থান পেতে পারে।',
      downloadsByType: 'ফাইলের ধরন অনুযায়ী ডাউনলোড পুলের অ্যাসেটের রেকর্ড করা ডাউনলোড প্রতিটি ধরনে যোগ করে, যাতে বোঝা যায় ক্রেতারা কোন ধরন সবচেয়ে বেশি ডাউনলোড করেন।',
      poolTopKeywords: 'শেয়ার করা পুলে সবচেয়ে বেশি পুনরাবৃত্ত কীওয়ার্ড, প্রতিটি কত অ্যাসেটে আছে তা সহ। ঘন ঘন আসা কীওয়ার্ড দেখায় পুলের অ্যাসেটগুলো বেশিরভাগ কী নিয়ে।',
      poolDownloads: 'শেয়ার করা পুলের সব অ্যাসেটের মোট রেকর্ড করা ডাউনলোড। আরও অনুসন্ধান শেয়ার হলে এটি বাড়ে।',
      competition: 'প্রতিযোগিতায় পুলের শীর্ষ কীওয়ার্ড তালিকাভুক্ত থাকে — প্রতিটি কত অ্যাসেটে আছে এবং তার গড় ডাউনলোড কত।',
      aiSplit: 'AI বিভাজন পুলের অ্যাসেট AI ফ্ল্যাগ অনুযায়ী গোনে: AI দিয়ে তৈরি, প্রথাগত, বা অজানা। শুধু যে অ্যাসেটের AI অবস্থা জানা আছে সেগুলোই দুটি নির্দিষ্ট দলে গোনা হয়।',
      aiPredictions: 'AI Predictions নিরপেক্ষ বাণিজ্যিক থিম সুপারিশ করে যা শীঘ্রই ট্রেন্ড করতে পারে। খুঁজতে থিমে ট্যাপ করুন — এটি কখনো ধর্মীয় অনুষ্ঠান সুপারিশ করে না।',
      contributorFilters: 'কন্ট্রিবিউটর ফিল্টার নির্মাতাদের তালিকাকে সাজানোর ক্রম, ফাইলের ধরন, ক্যাটাগরি বা দেশ দিয়ে সংকীর্ণ করে। এগুলো শেয়ার করা পুলের নমুনায় প্রযোজ্য, পুরো Adobe Stock-এ নয়।'
    }
  };

  /* Short topic labels for topic-specific aria-labels. */
  var SL_INFO_LABELS = {
    en: {
      navHome: 'Home', navSearch: 'Search', navKeyword: 'Keyword search',
      navFileId: 'File ID lookup', navResults: 'Results',
      navLibrary: 'Market Library', navContributors: 'Contributors',
      navDeep: 'Deep Analysis', navPulse: 'Category Pulse',
      navTrending: 'Trending', navStudio: 'Lensa Creative Studio',
      navMetadata: 'Metadata Checker', navWatchlist: 'Watchlist',
      navApi: 'API Settings', navFeedback: 'Feedback',
      searchKeyword: 'Keyword search mode', searchContributor: 'Contributor search mode',
      searchAssetId: 'Asset ID search mode', searchImage: 'Search by Image',
      engineCore: 'Lensa Core engine', engineDeep: 'Lensa Deep engine',
      engineExplore: 'Lensa Explore engine', engineLite: 'Lensa Lite engine',
      engineInspector: 'Lensa Inspector engine',
      costEstimator: 'Cost estimator', creditCheck: 'Credit check',
      pagination: 'Pagination', optIn: 'Opt-in sharing',
      poolStats: 'Pool statistics', country: 'Contributor country',
      snapshots: 'Snapshots', deepAnalysis: 'Deep Analysis',
      categoryPulse: 'Category Pulse', trending: 'Trending',
      libraryFilters: 'Library filters', selection: 'Selection',
      exports: 'Exports', metadataInsight: 'Metadata Insight',
      aiHandoff: 'AI handoff prompt', creativeStudio: 'Lensa Creative Studio',
      ads: 'Ads',
      engines: 'Research engines',
      enrichment: 'Missing data',
      performance: 'Performance score',
      perMonth: 'Downloads per month',
      downloadsByType: 'Downloads by type',
      poolTopKeywords: 'Top keywords',
      poolDownloads: 'Pool downloads',
      competition: 'Competition',
      aiSplit: 'AI split',
      aiPredictions: 'AI Predictions',
      contributorFilters: 'Contributor filters'
    },
    roman: {
      navHome: 'Home', navSearch: 'Search', navKeyword: 'Keyword search',
      navFileId: 'File ID lookup', navResults: 'Results',
      navLibrary: 'Market Library', navContributors: 'Contributors',
      navDeep: 'Deep Analysis', navPulse: 'Category Pulse',
      navTrending: 'Trending', navStudio: 'Lensa Creative Studio',
      navMetadata: 'Metadata Checker', navWatchlist: 'Watchlist',
      navApi: 'API Settings', navFeedback: 'Feedback',
      searchKeyword: 'Keyword search', searchContributor: 'Contributor search',
      searchAssetId: 'Asset ID search', searchImage: 'Search by Image',
      engineCore: 'Lensa Core', engineDeep: 'Lensa Deep',
      engineExplore: 'Lensa Explore', engineLite: 'Lensa Lite',
      engineInspector: 'Lensa Inspector',
      costEstimator: 'Cost estimate', creditCheck: 'Credit check',
      pagination: 'Pagination', optIn: 'Opt-in sharing',
      poolStats: 'Pool stats', country: 'Contributor country',
      snapshots: 'Snapshots', deepAnalysis: 'Deep Analysis',
      categoryPulse: 'Category Pulse', trending: 'Trending',
      libraryFilters: 'Library filters', selection: 'Selection',
      exports: 'Exports', metadataInsight: 'Metadata Insight',
      aiHandoff: 'AI handoff prompt', creativeStudio: 'Lensa Creative Studio',
      ads: 'Ads',
      engines: 'Research engines',
      enrichment: 'Missing data',
      performance: 'Performance score',
      perMonth: 'Downloads per month',
      downloadsByType: 'Downloads by type',
      poolTopKeywords: 'Top keywords',
      poolDownloads: 'Pool downloads',
      competition: 'Competition',
      aiSplit: 'AI split',
      aiPredictions: 'AI Predictions',
      contributorFilters: 'Contributor filters'
    },
    bn: {
      navHome: 'হোম', navSearch: 'অনুসন্ধান', navKeyword: 'কীওয়ার্ড সার্চ',
      navFileId: 'ফাইল আইডি লুকআপ', navResults: 'ফলাফল',
      navLibrary: 'মার্কেট লাইব্রেরি', navContributors: 'কন্ট্রিবিউটর',
      navDeep: 'গভীর বিশ্লেষণ', navPulse: 'ক্যাটাগরি পালস',
      navTrending: 'ট্রেন্ডিং', navStudio: 'Lensa Creative Studio',
      navMetadata: 'মেটাডেটা চেকার', navWatchlist: 'ওয়াচলিস্ট',
      navApi: 'API সেটিংস', navFeedback: 'মতামত',
      searchKeyword: 'কীওয়ার্ড সার্চ', searchContributor: 'কন্ট্রিবিউটর সার্চ',
      searchAssetId: 'অ্যাসেট আইডি সার্চ', searchImage: 'ছবি দিয়ে অনুসন্ধান',
      engineCore: 'Lensa Core', engineDeep: 'Lensa Deep',
      engineExplore: 'Lensa Explore', engineLite: 'Lensa Lite',
      engineInspector: 'Lensa Inspector',
      costEstimator: 'খরচের অনুমান', creditCheck: 'ক্রেডিট যাচাই',
      pagination: 'পেজিনেশন', optIn: 'অপ্ট-ইন শেয়ারিং',
      poolStats: 'পুল পরিসংখ্যান', country: 'কন্ট্রিবিউটরের দেশ',
      snapshots: 'স্ন্যাপশট', deepAnalysis: 'গভীর বিশ্লেষণ',
      categoryPulse: 'ক্যাটাগরি পালস', trending: 'ট্রেন্ডিং',
      libraryFilters: 'লাইব্রেরি ফিল্টার', selection: 'নির্বাচন',
      exports: 'এক্সপোর্ট', metadataInsight: 'মেটাডেটা ইনসাইট',
      aiHandoff: 'AI হ্যান্ডঅফ প্রম্পট', creativeStudio: 'Lensa Creative Studio',
      ads: 'বিজ্ঞাপন',
      engines: 'গবেষণা ইঞ্জিন',
      enrichment: 'অনুপস্থিত ডেটা',
      performance: 'পারফরম্যান্স স্কোর',
      perMonth: 'প্রতি মাসের ডাউনলোড',
      downloadsByType: 'ধরন অনুযায়ী ডাউনলোড',
      poolTopKeywords: 'শীর্ষ কীওয়ার্ড',
      poolDownloads: 'পুল ডাউনলোড',
      competition: 'প্রতিযোগিতা',
      aiSplit: 'AI বিভাজন',
      aiPredictions: 'AI Predictions',
      contributorFilters: 'কন্ট্রিবিউটর ফিল্টার'
    }
  };

  var GENERIC = {
    en: 'More information about this feature.',
    roman: 'Is feature ke baare mein mazeed maloomat.',
    bn: 'এই বৈশিষ্ট্য সম্পর্কে আরও তথ্য।'
  };

  var INFO_WORD = { en: 'Information', roman: 'Maloomat', bn: 'তথ্য' };
  var CLOSE_WORD = { en: 'Close', roman: 'Band karein', bn: 'বন্ধ করুন' };

  /* ------------------------------------------------------------------ */
  /* State + language                                                    */
  /* ------------------------------------------------------------------ */

  var lang = 'en';
  var uid = 0;
  var openBtn = null; /* the button whose panel is currently open */
  var hoverTimer = null;
  var listenersBound = false;

  function readLang() {
    try {
      var stored = window.localStorage && localStorage.getItem('stocklensa_lang');
      if (stored === 'en' || stored === 'roman' || stored === 'bn') return stored;
    } catch (e) { /* storage unavailable */ }
    if (typeof window.lang === 'string' &&
        (window.lang === 'roman' || window.lang === 'bn')) return window.lang;
    return 'en';
  }

  function getText(key) {
    var texts = window.SL_INFO_TEXTS || {};
    if (texts[lang] && texts[lang][key]) return texts[lang][key];
    if (texts.en && texts.en[key]) return texts.en[key];
    return GENERIC[lang] || GENERIC.en;
  }

  function getLabel(key) {
    var labels = SL_INFO_LABELS[lang] || SL_INFO_LABELS.en;
    return labels[key] || SL_INFO_LABELS.en[key] || key;
  }

  function infoWord() { return INFO_WORD[lang] || INFO_WORD.en; }
  function closeWord() { return CLOSE_WORD[lang] || CLOSE_WORD.en; }

  function hoverCapable() {
    return window.matchMedia &&
      window.matchMedia('(hover: hover)').matches;
  }

  /* ------------------------------------------------------------------ */
  /* Open / close                                                        */
  /* ------------------------------------------------------------------ */

  function panelFor(btn) {
    var id = btn.getAttribute('aria-controls');
    return id ? document.getElementById(id) : null;
  }

  function isPinned(btn) {
    return btn.getAttribute('data-sl-pinned') === 'true';
  }

  function showPanel(btn, pinned) {
    if (openBtn && openBtn !== btn) hidePanel(openBtn);
    var panel = panelFor(btn);
    if (!panel) return;
    var key = btn.getAttribute('data-sl-info-key');
    var textEl = panel.querySelector('.sl-info-text');
    if (textEl) textEl.textContent = getText(key);
    panel.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    btn.setAttribute('data-sl-pinned', pinned ? 'true' : 'false');
    openBtn = btn;
  }

  function hidePanel(btn) {
    var panel = panelFor(btn);
    if (panel) panel.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('data-sl-pinned', 'false');
    if (openBtn === btn) openBtn = null;
  }

  function closeAll(focusBack) {
    if (!openBtn) return;
    var btn = openBtn;
    hidePanel(btn);
    if (focusBack) {
      try { btn.focus(); } catch (e) { /* ignore */ }
    }
  }

  function bindGlobalListeners() {
    if (listenersBound) return;
    listenersBound = true;
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && openBtn) {
        e.stopPropagation();
        closeAll(true);
      }
    });
    document.addEventListener('click', function (e) {
      if (openBtn && !e.target.closest('.sl-info-wrap')) {
        closeAll(false);
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Building one info button                                            */
  /* ------------------------------------------------------------------ */

  var INFO_SVG =
    '<svg class="sl-info-svg" viewBox="0 0 24 24" fill="none" ' +
    'stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
    'aria-hidden="true" focusable="false">' +
    '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r="0.5" fill="currentColor"/></svg>';

  function refreshButton(btn) {
    var key = btn.getAttribute('data-sl-info-key');
    btn.setAttribute('aria-label', infoWord() + ': ' + getLabel(key));
    var panel = panelFor(btn);
    if (panel) {
      var textEl = panel.querySelector('.sl-info-text');
      if (textEl) textEl.textContent = getText(key);
      var closeBtn = panel.querySelector('.sl-info-close');
      if (closeBtn) closeBtn.setAttribute('aria-label', closeWord());
      panel.setAttribute('aria-label', getLabel(key));
    }
  }

  function add(el, key) {
    if (!el || el.nodeType !== 1 || !key) return null;
    if (el.getAttribute('data-sl-info-added')) {
      return el.parentNode &&
        el.parentNode.querySelector(':scope > .sl-info-wrap > .sl-info-btn');
    }
    bindGlobalListeners();

    uid += 1;
    var panelId = 'sl-info-panel-' + uid;

    var wrap = document.createElement('span');
    wrap.className = 'sl-info-wrap';

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sl-info-btn';
    btn.innerHTML = INFO_SVG;
    btn.setAttribute('data-sl-info-key', key);
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', panelId);
    btn.setAttribute('aria-describedby', panelId);
    btn.setAttribute('aria-haspopup', 'dialog');

    var panel = document.createElement('div');
    panel.className = 'sl-info-panel';
    panel.id = panelId;
    panel.hidden = true;
    panel.setAttribute('role', 'dialog');
    var textEl = document.createElement('p');
    textEl.className = 'sl-info-text';
    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'sl-info-close';
    closeBtn.textContent = '\u00d7'; /* multiplication sign, not emoji */
    closeBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      closeAll(true);
    });
    panel.appendChild(textEl);
    panel.appendChild(closeBtn);

    wrap.appendChild(btn);
    wrap.appendChild(panel);

    /* Insert immediately after the annotated element. */
    if (el.parentNode) {
      el.insertAdjacentElement('afterend', wrap);
    } else {
      return null;
    }
    el.setAttribute('data-sl-info-added', 'true');
    refreshButton(btn);

    var clearHover = function () {
      if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = null; }
    };

    wrap.addEventListener('mouseenter', function () {
      if (!hoverCapable()) return;
      clearHover();
      hoverTimer = setTimeout(function () {
        hoverTimer = null;
        if (!isPinned(btn)) showPanel(btn, false);
      }, 250);
    });
    wrap.addEventListener('mouseleave', function () {
      clearHover();
      if (openBtn === btn && !isPinned(btn)) hidePanel(btn);
    });
    btn.addEventListener('focus', function () {
      if (!isPinned(btn)) showPanel(btn, false);
    });
    btn.addEventListener('blur', function () {
      /* Let focus land on the panel's close button first. */
      setTimeout(function () {
        if (openBtn === btn && !isPinned(btn) &&
            !wrap.contains(document.activeElement)) hidePanel(btn);
      }, 0);
    });
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      clearHover();
      if (openBtn === btn && isPinned(btn)) hidePanel(btn);
      else showPanel(btn, true);
    });

    return btn;
  }

  function init() {
    bindGlobalListeners();
    lang = readLang();
    var nodes = document.querySelectorAll('[data-sl-info]');
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute('data-sl-info');
      if (key) add(nodes[i], key);
    }
  }

  function setLang(l) {
    if (l !== 'en' && l !== 'roman' && l !== 'bn') return;
    lang = l;
    var btns = document.querySelectorAll('.sl-info-btn');
    for (var i = 0; i < btns.length; i++) refreshButton(btns[i]);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.SLInfo = {
    add: add,
    init: init,
    setLang: setLang,
    closeAll: closeAll,
    getText: getText,
    texts: window.SL_INFO_TEXTS
  };
})();
