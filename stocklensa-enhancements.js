/* StockLensa v2.6.1 — workspace navigation, Market Insights upgrades and contextual guidance.
 * This file extends the existing vanilla application; it does not replace its search engine.
 */
(function () {
  'use strict';

  const TXT = {
    en: {
      navResearch:'Research', navFileId:'File ID', navResults:'Results', navMetadata:'Metadata', navWatchlist:'Watchlist', navIdeas:'AI Trends', navMarket:'Market', navDeep:'Deep Analysis', navTrending:'Trending', navPulse:'Category Pulse', navFeedback:'Feedback', navApi:'API settings',
      tabDeep:'Deep Analysis', tabTrending:'Trending', tabSelling:'Top Library Lists',
      libraryFilters:'Library filters', category:'Category', allCategories:'All categories', noCategoryData:'No category data yet', uploadedFrom:'Uploaded from', uploadedTo:'Uploaded to', librarySort:'Sort by', sortDownloads:'Most downloads', sortLatest:'Latest upload', sortOldest:'Oldest upload', sortFreshness:'Recently observed', sortTitle:'Title A–Z', applyFilters:'Apply filters', resetFilters:'Reset',
      contributorFilters:'Contributor filters', sortContribDownloads:'Most downloads', sortContribFiles:'Most assets', sortContribLatest:'Latest upload', fileType:'File type', allTypes:'All types', contributor:'Contributor', country:'Country', countryUnknown:'Unknown', allCountries:'All countries', assets:'Indexed assets', recordedDownloads:'Recorded downloads', latestUpload:'Latest upload', actions:'Actions', viewFiles:'View files', viewProfile:'Contributor details', contributorTotal:'contributors in this filtered Library sample.', page:'Page', previous:'Previous', next:'Next', keyword:'Keyword', aiLabel:'AI-generated', traditionalLabel:'Traditional (flagged)', unknownLabel:'Unknown / not provided', knownFlagNote:'of records with a known AI flag are marked AI-generated.',
      deepTitle:'Community Library Deep Analysis', deepSub:'Analyze the indexed public assets contributed by users who opted in. This is a library sample, not the complete Adobe Stock marketplace.', loading:'Loading analysis…', refresh:'Refresh analysis', indexedAssets:'Indexed assets', downloads:'Recorded downloads', categories:'Categories', contributors:'Contributors', downloadsByType:'Downloads by file type', categoryMix:'Category distribution', topKeywords:'Top keywords by asset frequency', aiSplit:'AI-generated vs traditional', uploadYears:'Upload-year distribution', uploadMonths:'Uploads by month (last 24 months)', activeMonths:'Active upload months', avgPerMonth:'Uploads per active month', contributorCadence:'Contributor upload patterns', sampleCapNote:'Showing {shown} of {total} indexed assets (analysis sample limit: {limit}).', competition:'Per-keyword competition', assetsUsingOne:'asset uses this keyword', assetsUsingMany:'assets use this keyword', avgDownloads:'Average downloads / asset', copyKeyword:'Copy keyword', copyId:'Copy ID', noCategory:'Category values will appear as new shared records include verified category metadata.', sampleOnly:'Sample only: figures describe the opt-in StockLensa Community Library, not Adobe-wide totals.',
      trendingTitle:'Historical download trends', trendingSub:'True momentum is calculated from StockLensa daily snapshots, not lifetime monthly averages.', collectingTitle:'Historical tracking is collecting data', collectingBody:'A reliable trend list becomes available after enough assets have comparable 7-day snapshots. Existing records cannot provide historical changes before tracking began.', poolAssets:'Assets in library', weekBaselines:'7-day baselines', monthBaselines:'30-day baselines', trendReady:'Recent growth in the Community Library', gain7:'7-day gain', gain30:'30-day gain', snapshotDate:'Last observed', noGains:'No positive 7-day gains are available in the current sample.',
      pulseTitle:'Category Pulse', pulseSub:'Compare indexed supply with observed downloads inside the StockLensa Community Library. This is a relative sample signal, not a marketplace-wide demand forecast.', pulseCollecting:'Category data is still collecting', pulseCollectingBody:'New shared searches must include category metadata. Pulse scores appear only after minimum coverage is reached.', coverage:'Category coverage', opportunitySignal:'Library opportunity signal', supply:'Indexed assets (supply proxy)', demandProxy:'Average downloads (demand proxy)', aiShare:'AI share', unknownAI:'Unknown AI flag', insufficientSample:'Insufficient sample', pulseMethod:'The signal compares average recorded downloads with indexed asset counts among categories in this library sample. It is not buyer demand or Adobe-wide market share.',
      legacyTitle:'Top Library Lists (all-time)', legacyNote:'Curated topic collections ranked by lifetime downloads within the current Community Library. These are not real-time trending lists.', curated:'Curated topic list', libraryOnly:'Library data only', noData:'Not enough data yet',
      copyTitle:'Copy title', copyKeywords:'Copy all keywords', copyBoth:'Copy title + keywords', copied:'Copied to clipboard.', copyFailed:'Could not copy. Select and copy the text manually.',
      infoLabel:'Information', infoClose:'Close information',
      infoMonthly:'Lifetime monthly average: total recorded downloads divided by the asset’s age in months. It does not measure recent week-to-week growth.',
      infoPerformance:'StockLensa’s comparative score uses the asset’s lifetime monthly average and age-based signals. It is a research aid, not an Adobe ranking or a sales guarantee.',
      infoHighAverage:'Shows assets uploaded within the last 180 days that average at least 5 downloads per month over their lifetime. This is not recent weekly growth.',
      infoFresh:'Fresh means the asset was uploaded within the recent-age window used by StockLensa. It describes upload age, not sales momentum.',
      infoDemand:'Demand labels are based on lifetime download counts in the loaded sample or Community Library. They are not buyer search-volume statistics.',
      infoKeywords:'Keyword frequency counts how often a term appears in indexed asset metadata. It does not measure how often buyers search for that term.',
      infoDeep:'Deep Analysis summarizes file types, categories, keywords, AI flags, upload years and contributor patterns from the Community Library sample.',
      infoDownloadsByType:'Adds recorded downloads for the indexed assets in each file type. It describes this loaded sample, not all Adobe Stock downloads.',
      infoCompetition:'Competition is approximated by how many indexed assets use a keyword. Compare it with recorded downloads per asset; this is not the number of all competing Adobe Stock assets.',
      infoPulse:'Category Pulse compares indexed asset supply with average recorded downloads within the shared library. A score is shown only when category coverage is sufficient.',
      infoTrending:'Trending uses actual changes between daily download snapshots. It is different from lifetime downloads per month. New tracking cannot recreate data from before the first snapshot.',
      infoSnapshot:'A snapshot records the download count observed on a date. Seven- and thirty-day gains require observations separated by those time periods.',
      infoAI:'AI vs traditional uses only records with an explicit AI flag. Records with a missing or unknown flag are shown separately and are not assumed to be traditional.',
      infoCost:'Estimated cost uses the selected Apify actor, selected result depth and advertised pricing. Actual charges may also include run fees and platform compute.',
      infoPool:'Only public asset metadata from contributors who opted in is stored. This is not a full Adobe Stock catalogue or an Adobe sales report.',
      coverageLine:'Requested up to {requested} · returned {returned} · unique {unique} · duplicates skipped {duplicates}',
      coverageAsset:'Asset ID lookup: {found} of {requested} found · {missing} missing',
      dateError:'Please choose a valid date range.',
    
  pg_back: "Back",
  pg_next: "Next",
  pg_goto: "Go to page",
  pg_jump: "Jump",
  pg_showing: "Showing {a}–{b} of {n}",
  pg_page: "Page",
  pg_of: "of {n} pages",
  sel_select: "Select",
  sel_selected: "{n} selected",
  sel_select_all: "Select all",
  sel_deselect_all: "Deselect all",
  sel_clear: "Clear selection",
  bulk_title: "Bulk actions",
  bulk_unique_concepts: "Generate Unique Concepts",
  bulk_export_metadata: "Export Metadata",
  bulk_send_page: "Send whole page (100 assets)",
  bulk_progress: "Processing {a} of {b} assets…",
  bulk_done: "Done — your TXT file is ready.",
  bulk_retry: "Retry failed items",
  exp_export: "Export",
  exp_csv: "CSV",
  exp_json: "JSON",
  exp_txt: "TXT",
  exp_download: "Download",
  exp_format_label: "Format",
  exp_all_formats: "CSV, JSON and TXT",
  exp_ready: "Your {format} file is ready.",
  exp_empty: "Nothing selected to export.",
  snap_title: "Download history",
  snap_current: "Current downloads",
  snap_baseline_7d: "7-day baseline",
  snap_baseline_30d: "30-day baseline",
  snap_change_7d: "Change (7 days)",
  snap_change_30d: "Change (30 days)",
  snap_freshness: "Freshness",
  snap_fresh: "Fresh — observed recently",
  snap_stale: "Stale — not observed recently",
  snap_no_baseline: "No baseline yet — snapshots are still being collected.",
  snap_last_seen: "Last observed: {date}",
  snap_view: "View download history",
  snap_baseline_date_7d: "Baseline date (7 days): {date}",
  snap_baseline_date_30d: "Baseline date (30 days): {date}",
  snap_collecting: "Collecting snapshot data — check back after a few days.",
  snap_no_change: "No change",
  g1_title: "Downloads by file type",
  g1_note: "Based on the current Library sample, not Adobe-wide totals.",
  g1_no_data: "Not enough data for a chart yet.",
  cov_line: "Requested up to {requested} · returned {returned} · unique {unique} · duplicates skipped {duplicates} · missing {missing}",
  cov_requested: "Requested",
  cov_returned: "Returned",
  cov_unique: "Unique",
  cov_duplicates: "Duplicates skipped",
  cov_missing: "Missing",
  cov_found: "{found} of {requested} found",
},
    roman: {
      navResearch:'Research', navFileId:'File ID', navResults:'Results', navMetadata:'Metadata', navWatchlist:'Watchlist', navIdeas:'AI Trends', navMarket:'Market', navDeep:'Deep Analysis', navTrending:'Trending', navPulse:'Category Pulse', navFeedback:'Feedback', navApi:'API Settings',
      tabDeep:'Deep Analysis', tabTrending:'Trending', tabSelling:'Top Library Lists',
      libraryFilters:'Library filters', category:'Category', allCategories:'Tamam categories', noCategoryData:'Abhi category data nahi', uploadedFrom:'Upload from', uploadedTo:'Upload to', librarySort:'Sort karein', sortDownloads:'Sab se zyada downloads', sortLatest:'Naya upload pehle', sortOldest:'Purana upload pehle', sortFreshness:'Recently observed', sortTitle:'Title A–Z', applyFilters:'Filters apply karein', resetFilters:'Reset',
      contributorFilters:'Contributor filters', sortContribDownloads:'Sab se zyada downloads', sortContribFiles:'Sab se zyada assets', sortContribLatest:'Latest upload', fileType:'File type', allTypes:'Tamam types', contributor:'Contributor', country:'Mulk', countryUnknown:'Maloom nahi', allCountries:'Tamam mumalik', assets:'Indexed assets', recordedDownloads:'Recorded downloads', latestUpload:'Latest upload', actions:'Actions', viewFiles:'Files dekhein', viewProfile:'Contributor details', contributorTotal:'contributors is filtered Library sample mein.', page:'Page', previous:'Previous', next:'Next', keyword:'Keyword', aiLabel:'AI-generated', traditionalLabel:'Traditional (flagged)', unknownLabel:'Unknown / flag nahi mila', knownFlagNote:'known AI flag walay assets mein AI-generated ka hissa.',
      deepTitle:'Community Library Deep Analysis', deepSub:'Opt-in contributors ke shared public assets ka analysis. Ye StockLensa library ka sample hai, poori Adobe Stock marketplace nahi.', loading:'Analysis load ho raha hai…', refresh:'Analysis refresh karein', indexedAssets:'Indexed assets', downloads:'Recorded downloads', categories:'Categories', contributors:'Contributors', downloadsByType:'File type ke mutabiq downloads', categoryMix:'Category distribution', topKeywords:'Assets mein sab se zyada aane wale keywords', aiSplit:'AI-generated vs traditional', uploadYears:'Upload year ke mutabiq assets', uploadMonths:'Pichle 24 months ke uploads', activeMonths:'Active upload months', avgPerMonth:'Har active month mein uploads', contributorCadence:'Contributors ke upload patterns', sampleCapNote:'{total} indexed assets mein se {shown} ka analysis dikhaya gaya hai (sample limit: {limit}).', competition:'Har keyword ki competition', assetsUsingOne:'asset ye keyword use karta hai', assetsUsingMany:'assets ye keyword use karte hain', avgDownloads:'Average downloads / asset', copyKeyword:'Keyword copy karein', copyId:'ID copy karein', noCategory:'Jab naye shared records mein verified category metadata aayega tab categories yahan nazar aayengi.', sampleOnly:'Sample only: ye figures opt-in StockLensa Community Library ke hain, Adobe ke total nahi.',
      trendingTitle:'Historical download trends', trendingSub:'Asal momentum daily snapshots ke changes se calculate hota hai, lifetime monthly average se nahi.', collectingTitle:'Historical tracking data jama kar rahi hai', collectingBody:'Reliable trend list tab active hogi jab kafi assets ke comparable 7-day snapshots available hon. Tracking shuru hone se pehle ka historical data wapas nahi ban sakta.', poolAssets:'Library assets', weekBaselines:'7-day baselines', monthBaselines:'30-day baselines', trendReady:'Community Library mein recent growth', gain7:'7-day gain', gain30:'30-day gain', snapshotDate:'Last observed', noGains:'Maujooda sample mein positive 7-day gains available nahi.',
      pulseTitle:'Category Pulse', pulseSub:'StockLensa Community Library ke andar indexed supply aur observed downloads compare karein. Ye sample ke andar relative signal hai, poori marketplace ka forecast nahi.', pulseCollecting:'Category data abhi collect ho raha hai', pulseCollectingBody:'Nayi shared searches mein category metadata ana zaroori hai. Minimum coverage puri hone ke baad Pulse score dikhayenge.', coverage:'Category coverage', opportunitySignal:'Library opportunity signal', supply:'Indexed assets (supply ka proxy)', demandProxy:'Average downloads (demand ka proxy)', aiShare:'AI share', unknownAI:'AI flag clear nahi hai', insufficientSample:'Sample abhi kafi nahi', pulseMethod:'Signal is library sample ke categories mein average recorded downloads ko indexed asset counts ke sath compare karta hai. Ye buyers ki demand ya Adobe-wide market share nahi.',
      legacyTitle:'Top Library Lists (all-time)', legacyNote:'Curated topic collections, jo current Community Library mein lifetime downloads ke mutabiq rank hain. Ye real-time trending lists nahi hain.', curated:'Curated topic list', libraryOnly:'Sirf Library data', noData:'Abhi kafi data nahi',
      copyTitle:'Title copy karein', copyKeywords:'Tamam keywords copy karein', copyBoth:'Title + keywords copy karein', copied:'Clipboard mein copy ho gaya.', copyFailed:'Copy nahi ho saka. Text select karke manually copy karein.',
      infoLabel:'Maloomat', infoClose:'Maloomat band karein',
      infoMonthly:'Lifetime monthly average: total recorded downloads ko asset ki age (months) se divide kiya jata hai. Ye recent hafton ki growth nahi batata.',
      infoPerformance:'StockLensa ka comparative score lifetime monthly average aur asset ki age ke signals use karta hai. Ye research ke liye hai, Adobe ranking ya sale ki guarantee nahi.',
      infoHighAverage:'Ye filter pichle 180 din mein upload huwe un assets ko dikhata hai jin ka lifetime average kam az kam 5 downloads per month hai. Ye recent weekly growth nahi.',
      infoFresh:'Fresh ka matlab hai asset StockLensa ke recent upload-age window ke andar upload hua. Ye upload ki age hai, sales momentum nahi.',
      infoDemand:'Demand labels loaded sample ya Community Library ke lifetime download counts par based hain. Ye buyers ke search volume ka data nahi.',
      infoKeywords:'Keyword frequency batati hai ke indexed assets ke metadata mein koi lafz kitni dafa aya. Ye buyers ke search volume ko measure nahi karti.',
      infoDeep:'Deep Analysis Community Library sample se file types, categories, keywords, AI flags, upload years aur contributor patterns summarize karta hai.',
      infoDownloadsByType:'Har file type ke indexed assets ke recorded downloads ko jorta hai. Ye sirf loaded sample ka data hai, poori Adobe Stock marketplace ka nahi.',
      infoCompetition:'Competition ka andaza is baat se lagta hai ke kitne indexed assets ek keyword use karte hain. Isko recorded downloads per asset ke sath dekhein; ye Adobe par tamam competitors ki tadaad nahi.',
      infoPulse:'Category Pulse shared library ke andar indexed asset supply ko average recorded downloads ke sath compare karta hai. Score tabhi show hoga jab category coverage kafi ho.',
      infoTrending:'Trending daily download snapshots ke actual changes use karta hai. Ye lifetime downloads per month se alag hai. Pehle snapshot se pehle ka data wapas nahi ban sakta.',
      infoSnapshot:'Snapshot kisi date par observe kiya gaya download count save karta hai. 7 aur 30 din ka gain nikalne ke liye itne faslay ke observations zaroori hain.',
      infoAI:'AI vs traditional sirf un records ko count karta hai jin ka AI flag clear ho. Missing ya unknown flag ko traditional nahi maana jata; use alag dikhaya jata hai.',
      infoCost:'Estimated cost selected Apify actor, result depth aur advertised pricing se calculate hoti hai. Run fees aur platform compute alag bhi lag sakte hain.',
      infoPool:'Sirf un contributors ka public asset metadata store hota hai jinhon ne sharing opt-in ki ho. Ye poora Adobe Stock catalogue ya Adobe sales report nahi.',
      coverageLine:'Up to {requested} requested · {returned} returned · {unique} unique · {duplicates} duplicates skip',
      coverageAsset:'Asset ID lookup: {requested} mein se {found} mile · {missing} missing',
      dateError:'Date range theek select karein.',
    
  pg_back: "Peeche",
  pg_next: "Agla",
  pg_goto: "Page par jayein",
  pg_jump: "Jayein",
  pg_showing: "{a}–{b} dikhaye ja rahe hain, kul {n} mein se",
  pg_page: "Page",
  pg_of: "kul {n} pages mein se",
  sel_select: "Select karein",
  sel_selected: "{n} selected",
  sel_select_all: "Sab select karein",
  sel_deselect_all: "Sab deselect karein",
  sel_clear: "Selection saaf karein",
  bulk_title: "Bulk actions",
  bulk_unique_concepts: "Generate Unique Concepts",
  bulk_export_metadata: "Export Metadata",
  bulk_send_page: "Poora page bhejein (100 assets)",
  bulk_progress: "{b} mein se {a} assets process ho rahe hain…",
  bulk_done: "Ho gaya — aap ki TXT file tayyar hai.",
  bulk_retry: "Failed items dobara try karein",
  exp_export: "Export",
  exp_csv: "CSV",
  exp_json: "JSON",
  exp_txt: "TXT",
  exp_download: "Download",
  exp_format_label: "Format",
  exp_all_formats: "CSV, JSON aur TXT",
  exp_ready: "Aap ki {format} file tayyar hai.",
  exp_empty: "Export ke liye kuch select nahi hai.",
  snap_title: "Download history",
  snap_current: "Current downloads",
  snap_baseline_7d: "7-day baseline",
  snap_baseline_30d: "30-day baseline",
  snap_change_7d: "Change (7 din)",
  snap_change_30d: "Change (30 din)",
  snap_freshness: "Freshness",
  snap_fresh: "Fresh — haal mein dekha gaya",
  snap_stale: "Stale — haal mein nahi dekha gaya",
  snap_no_baseline: "Abhi koi baseline nahi — snapshots jama ho rahe hain.",
  snap_last_seen: "Aakhri baar dekha gaya: {date}",
  snap_view: "Download history dekhein",
  snap_baseline_date_7d: "Baseline date (7 din): {date}",
  snap_baseline_date_30d: "Baseline date (30 din): {date}",
  snap_collecting: "Snapshot data jama ho raha hai — kuch din baad dobara check karein.",
  snap_no_change: "Koi change nahi",
  g1_title: "File type ke hisaab se downloads",
  g1_note: "Current Library sample ki bunyaad par hai, Adobe-wide totals nahi.",
  g1_no_data: "Chart ke liye abhi kaafi data nahi hai.",
  cov_line: "Requested {requested} tak · mile {returned} · unique {unique} · duplicates skip {duplicates} · missing {missing}",
  cov_requested: "Requested",
  cov_returned: "Mile",
  cov_unique: "Unique",
  cov_duplicates: "Duplicates skip",
  cov_missing: "Missing",
  cov_found: "{requested} mein se {found} mile",
},
    bn: {
      navResearch:'রিসার্চ', navFileId:'File ID', navResults:'রেজাল্ট', navMetadata:'মেটাডেটা', navWatchlist:'ওয়াচলিস্ট', navIdeas:'AI ট্রেন্ড', navMarket:'মার্কেট', navDeep:'ডিপ অ্যানালাইসিস', navTrending:'ট্রেন্ডিং', navPulse:'ক্যাটাগরি পালস', navFeedback:'ফিডব্যাক', navApi:'API সেটিংস',
      tabDeep:'ডিপ অ্যানালাইসিস', tabTrending:'ট্রেন্ডিং', tabSelling:'লাইব্রেরির জনপ্রিয় তালিকা',
      libraryFilters:'লাইব্রেরি ফিল্টার', category:'ক্যাটাগরি', allCategories:'সব ক্যাটাগরি', noCategoryData:'এখনও ক্যাটাগরির ডেটা নেই', uploadedFrom:'আপলোড শুরু', uploadedTo:'আপলোড শেষ', librarySort:'সাজান', sortDownloads:'সর্বাধিক ডাউনলোড', sortLatest:'নতুন আপলোড আগে', sortOldest:'পুরোনো আপলোড আগে', sortFreshness:'সাম্প্রতিক পর্যবেক্ষণ', sortTitle:'Title A–Z', applyFilters:'ফিল্টার প্রয়োগ', resetFilters:'রিসেট',
      contributorFilters:'Contributor ফিল্টার', sortContribDownloads:'সর্বাধিক ডাউনলোড', sortContribFiles:'সর্বাধিক অ্যাসেট', sortContribLatest:'সর্বশেষ আপলোড', fileType:'ফাইলের ধরন', allTypes:'সব ধরন', contributor:'Contributor', country:'দেশ', countryUnknown:'অজানা', allCountries:'সব দেশ', assets:'ইনডেক্স করা অ্যাসেট', recordedDownloads:'রেকর্ড করা ডাউনলোড', latestUpload:'সর্বশেষ আপলোড', actions:'কাজ', viewFiles:'ফাইল দেখুন', viewProfile:'Contributor বিস্তারিত', contributorTotal:'জন contributor এই filtered Library sample-এ আছে।', page:'পৃষ্ঠা', previous:'আগের', next:'পরের', keyword:'Keyword', aiLabel:'AI-generated', traditionalLabel:'Traditional (flagged)', unknownLabel:'অজানা / flag নেই', knownFlagNote:'যেসব অ্যাসেটের AI flag জানা আছে, সেগুলোর মধ্যে AI-generated অংশ।',
      deepTitle:'Community Library ডিপ অ্যানালাইসিস', deepSub:'যেসব ব্যবহারকারী শেয়ার করতে সম্মতি দিয়েছেন, তাদের প্রকাশ্য অ্যাসেটের বিশ্লেষণ। এটি StockLensa লাইব্রেরির নমুনা, পুরো Adobe Stock marketplace নয়।', loading:'বিশ্লেষণ লোড হচ্ছে…', refresh:'বিশ্লেষণ রিফ্রেশ', indexedAssets:'ইনডেক্স করা অ্যাসেট', downloads:'রেকর্ড করা ডাউনলোড', categories:'ক্যাটাগরি', contributors:'Contributors', downloadsByType:'ফাইলের ধরন অনুযায়ী ডাউনলোড', categoryMix:'ক্যাটাগরি বণ্টন', topKeywords:'অ্যাসেটে বেশি ব্যবহৃত keyword', aiSplit:'AI-generated বনাম traditional', uploadYears:'আপলোডের বছর অনুযায়ী', uploadMonths:'গত ২৪ মাসের আপলোড', activeMonths:'সক্রিয় আপলোড মাস', avgPerMonth:'প্রতি সক্রিয় মাসে আপলোড', contributorCadence:'Contributor আপলোডের ধরন', sampleCapNote:'মোট {total}টি ইনডেক্স করা অ্যাসেটের মধ্যে {shown}টির বিশ্লেষণ দেখানো হচ্ছে (সীমা: {limit})।', competition:'প্রতি keyword-এর প্রতিযোগিতা', assetsUsingOne:'টি অ্যাসেটে এই keyword আছে', assetsUsingMany:'টি অ্যাসেটে এই keyword আছে', avgDownloads:'প্রতি অ্যাসেটে গড় ডাউনলোড', copyKeyword:'Keyword কপি', copyId:'ID \u0995\u09aa\u09bf \u0995\u09b0\u09c1\u09a8', noCategory:'নতুন শেয়ার করা রেকর্ডে যাচাইকৃত category metadata এলে এখানে দেখা যাবে।', sampleOnly:'শুধু নমুনা: তথ্যগুলো opt-in StockLensa Community Library থেকে; Adobe-এর মোট পরিসংখ্যান নয়।',
      trendingTitle:'ঐতিহাসিক ডাউনলোড ট্রেন্ড', trendingSub:'প্রকৃত গতি দৈনিক snapshot-এর পরিবর্তন থেকে হিসাব করা হয়; lifetime monthly average থেকে নয়।', collectingTitle:'ঐতিহাসিক ডেটা সংগ্রহ হচ্ছে', collectingBody:'যথেষ্ট অ্যাসেটের তুলনাযোগ্য ৭ দিনের snapshot পাওয়ার পর নির্ভরযোগ্য ট্রেন্ড চালু হবে। ট্র্যাকিং শুরুর আগের ইতিহাস তৈরি করা সম্ভব নয়।', poolAssets:'লাইব্রেরির অ্যাসেট', weekBaselines:'৭ দিনের baseline', monthBaselines:'৩০ দিনের baseline', trendReady:'Community Library-তে সাম্প্রতিক বৃদ্ধি', gain7:'৭ দিনের বৃদ্ধি', gain30:'৩০ দিনের বৃদ্ধি', snapshotDate:'সর্বশেষ পর্যবেক্ষণ', noGains:'বর্তমান নমুনায় ইতিবাচক ৭ দিনের বৃদ্ধি পাওয়া যায়নি।',
      pulseTitle:'Category Pulse', pulseSub:'StockLensa Community Library-তে ইনডেক্স করা supply ও পর্যবেক্ষিত download তুলনা করুন। এটি নমুনার ভেতরের আপেক্ষিক সংকেত, পুরো marketplace-এর পূর্বাভাস নয়।', pulseCollecting:'ক্যাটাগরির তথ্য সংগ্রহ হচ্ছে', pulseCollectingBody:'নতুন shared search-এ category metadata থাকতে হবে। যথেষ্ট coverage হলে Pulse score দেখানো হবে।', coverage:'ক্যাটাগরি coverage', opportunitySignal:'লাইব্রেরি opportunity signal', supply:'ইনডেক্স করা অ্যাসেট (supply proxy)', demandProxy:'গড় ডাউনলোড (demand proxy)', aiShare:'AI অংশ', unknownAI:'AI flag অজানা', insufficientSample:'নমুনা যথেষ্ট নয়', pulseMethod:'এই signal লাইব্রেরির নমুনায় গড় recorded download ও indexed asset সংখ্যা তুলনা করে। এটি buyer demand বা Adobe-wide market share নয়।',
      legacyTitle:'লাইব্রেরির জনপ্রিয় তালিকা (সব সময়ের)', legacyNote:'বর্তমান Community Library-তে lifetime download অনুযায়ী সাজানো curated topic list। এগুলো real-time trending নয়।', curated:'Curated topic list', libraryOnly:'শুধু Library ডেটা', noData:'এখনও যথেষ্ট ডেটা নেই',
      copyTitle:'Title কপি', copyKeywords:'সব keyword কপি', copyBoth:'Title + keyword কপি', copied:'Clipboard-এ কপি হয়েছে।', copyFailed:'কপি করা যায়নি। Text নির্বাচন করে কপি করুন।',
      infoLabel:'তথ্য', infoClose:'তথ্য বন্ধ',
      infoMonthly:'Lifetime monthly average: মোট recorded download-কে অ্যাসেটের বয়স (মাস) দিয়ে ভাগ করা হয়। এটি সাম্প্রতিক সপ্তাহের বৃদ্ধি মাপে না।',
      infoPerformance:'StockLensa comparative score lifetime monthly average এবং অ্যাসেটের বয়সের signal ব্যবহার করে। এটি research সহায়ক, Adobe ranking বা বিক্রির নিশ্চয়তা নয়।',
      infoHighAverage:'এই filter গত ১৮০ দিনের মধ্যে আপলোড হওয়া এমন অ্যাসেট দেখায়, যেগুলোর lifetime average প্রতি মাসে অন্তত ৫টি download। এটি সাম্প্রতিক সাপ্তাহিক বৃদ্ধি নয়।',
      infoFresh:'Fresh মানে অ্যাসেটটি StockLensa-র নির্ধারিত সাম্প্রতিক upload-age সময়সীমার মধ্যে আপলোড হয়েছে। এটি upload-এর বয়স, sales momentum নয়।',
      infoDemand:'Demand label loaded sample বা Community Library-র lifetime download count-এর উপর ভিত্তি করে। এটি buyer search volume নয়।',
      infoKeywords:'Keyword frequency দেখায় indexed asset metadata-তে কোনো শব্দ কতবার এসেছে। এটি buyer search volume মাপে না।',
      infoDeep:'Deep Analysis Community Library sample থেকে file type, category, keyword, AI flag, upload year ও contributor pattern একত্রে দেখায়।',
      infoDownloadsByType:'প্রতিটি file type-এর indexed asset-এর recorded download যোগ করে দেখায়। এটি এই sample-এর তথ্য, পুরো Adobe Stock marketplace-এর নয়।',
      infoCompetition:'কতটি indexed asset একটি keyword ব্যবহার করে, সেটি competition-এর আনুমানিক মান। এর সঙ্গে recorded download per asset তুলনা করুন; এটি Adobe-র সব competitor-এর সংখ্যা নয়।',
      infoPulse:'Category Pulse shared library-র indexed asset supply ও গড় recorded download তুলনা করে। যথেষ্ট category coverage না হলে score দেখানো হবে না।',
      infoTrending:'Trending দৈনিক download snapshot-এর প্রকৃত পরিবর্তন ব্যবহার করে। এটি lifetime downloads per month থেকে আলাদা। প্রথম snapshot-এর আগের তথ্য ফিরিয়ে আনা যায় না।',
      infoSnapshot:'Snapshot একটি নির্দিষ্ট দিনে দেখা download count সংরক্ষণ করে। ৭ ও ৩০ দিনের gain পেতে ওই সময়ের ব্যবধান থাকা observation দরকার।',
      infoAI:'AI বনাম traditional হিসাবের জন্য স্পষ্ট AI flag থাকা record-ই ধরা হয়। flag না থাকলে বা অজানা হলে সেটিকে traditional ধরা হয় না; আলাদা দেখানো হয়।',
      infoCost:'Estimated cost নির্বাচিত Apify actor, result depth এবং প্রকাশিত pricing থেকে হিসাব হয়। Run fee ও platform compute অতিরিক্ত হতে পারে।',
      infoPool:'শুধু opt-in করা contributor-দের public asset metadata সংরক্ষণ করা হয়। এটি সম্পূর্ণ Adobe Stock catalogue বা Adobe sales report নয়।',
      coverageLine:'সর্বোচ্চ {requested} অনুরোধ · {returned} এসেছে · {unique} unique · {duplicates} duplicate বাদ',
      coverageAsset:'Asset ID lookup: {requested}টির মধ্যে {found} পাওয়া গেছে · {missing} নেই',
      dateError:'সঠিক date range নির্বাচন করুন.',
    
  pg_back: "পেছনে",
  pg_next: "পরের",
  pg_goto: "পৃষ্ঠায় যান",
  pg_jump: "যান",
  pg_showing: "{n}টির মধ্যে {a}–{b} দেখানো হচ্ছে",
  pg_page: "পৃষ্ঠা",
  pg_of: "মোট {n} পৃষ্ঠার মধ্যে",
  sel_select: "নির্বাচন করুন",
  sel_selected: "{n}টি নির্বাচিত",
  sel_select_all: "সব নির্বাচন করুন",
  sel_deselect_all: "সব বাতিল করুন",
  sel_clear: "নির্বাচন মুছুন",
  bulk_title: "Bulk actions",
  bulk_unique_concepts: "Generate Unique Concepts",
  bulk_export_metadata: "Export Metadata",
  bulk_send_page: "পুরো পৃষ্ঠা পাঠান (১০০টি asset)",
  bulk_progress: "{b}টির মধ্যে {a}টি asset প্রক্রিয়া করা হচ্ছে…",
  bulk_done: "শেষ — আপনার TXT ফাইল তৈরি।",
  bulk_retry: "ব্যর্থ item আবার চেষ্টা করুন",
  exp_export: "Export",
  exp_csv: "CSV",
  exp_json: "JSON",
  exp_txt: "TXT",
  exp_download: "Download",
  exp_format_label: "Format",
  exp_all_formats: "CSV, JSON ও TXT",
  exp_ready: "আপনার {format} ফাইল তৈরি।",
  exp_empty: "Export করার জন্য কিছু নির্বাচন করা হয়নি।",
  snap_title: "Download history",
  snap_current: "বর্তমান ডাউনলোড",
  snap_baseline_7d: "৭ দিনের baseline",
  snap_baseline_30d: "৩০ দিনের baseline",
  snap_change_7d: "পরিবর্তন (৭ দিন)",
  snap_change_30d: "পরিবর্তন (৩০ দিন)",
  snap_freshness: "Freshness",
  snap_fresh: "Fresh — সম্প্রতি দেখা গেছে",
  snap_stale: "Stale — সম্প্রতি দেখা যায়নি",
  snap_no_baseline: "এখনো কোনো baseline নেই — snapshot সংগ্রহ চলছে।",
  snap_last_seen: "সর্বশেষ দেখা গেছে: {date}",
  snap_view: "Download history দেখুন",
  snap_baseline_date_7d: "Baseline তারিখ (৭ দিন): {date}",
  snap_baseline_date_30d: "Baseline তারিখ (৩০ দিন): {date}",
  snap_collecting: "Snapshot data সংগ্রহ হচ্ছে — কয়েক দিন পর আবার দেখুন।",
  snap_no_change: "কোনো পরিবর্তন নেই",
  g1_title: "ফাইল ধরন অনুযায়ী ডাউনলোড",
  g1_note: "বর্তমান Library sample-এর ভিত্তিতে, Adobe-র মোট হিসাব নয়।",
  g1_no_data: "Chart-এর জন্য এখনো যথেষ্ট data নেই।",
  cov_line: "চাওয়া হয়েছে {requested} পর্যন্ত · এসেছে {returned} · unique {unique} · duplicate বাদ {duplicates} · অনুপস্থিত {missing}",
  cov_requested: "চাওয়া হয়েছে",
  cov_returned: "এসেছে",
  cov_unique: "Unique",
  cov_duplicates: "Duplicate বাদ",
  cov_missing: "অনুপস্থিত",
  cov_found: "{requested}টির মধ্যে {found}টি পাওয়া গেছে",
}
  };

  function currentLang(){try{return (typeof lang!=='undefined' && TXT[lang])?lang:(localStorage.getItem('stocklensa_lang')||'en')}catch(e){return 'en'}}
  function tr(k){const l=currentLang();return (TXT[l]&&TXT[l][k])||TXT.en[k]||k}
  function escapeHtml(v){return String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
  function fmt(n){return Number(n||0).toLocaleString()}
  var SL_INFO_MAP={infoMonthly:'perMonth',infoPerformance:'performance',infoHighAverage:'trending',infoFresh:'snapshots',infoDemand:'poolStats',infoKeywords:'poolTopKeywords',infoDeep:'deepAnalysis',infoDownloadsByType:'downloadsByType',infoCompetition:'competition',infoPulse:'categoryPulse',infoTrending:'trending',infoSnapshot:'snapshots',infoAI:'aiSplit',infoCost:'costEstimator',infoPool:'optIn',infoLibraryFilters:'libraryFilters',infoContributorFilters:'contributorFilters',infoPoolStats:'poolStats',infoPoolDownloads:'poolDownloads',infoMetadata:'navMetadata',infoWatchlist:'navWatchlist',infoAiPredictions:'aiPredictions',infoSearchImage:'searchImage'};
  /* RULE (2026-12-03): every (i) shows its own section's text. optIn is reserved for the opt-in sharing control; no (i) button maps to it. */
  function help(k){var nk=SL_INFO_MAP[k];return nk?'<span data-sl-info="'+nk+'"></span>':'';}
  function addHelp(el,key){if(!el||el.querySelector('[data-sl-info]'))return;el.insertAdjacentHTML('beforeend',help(key))}
  function getApi(path){return window.miApi(path).then(x=>x)}

  function addNav(){/* Retired in R1: navigation is owned by stocklensa-router.js (SLRouter). Kept as a no-op so existing calls stay valid. */}

  function injectStructure(){
    const mi=document.getElementById('market-insights');if(!mi)return;
    const tabs=mi.querySelector('.tabs');
    if(tabs){
      if(!document.getElementById('mi-tab-deep')){const b=document.createElement('button');b.className='tab';b.id='mi-tab-deep';b.type='button';b.dataset.slTab='deep';b.textContent=tr('tabDeep');tabs.appendChild(b);}
      if(!document.getElementById('mi-tab-trending')){const b=document.createElement('button');b.className='tab';b.id='mi-tab-trending';b.type='button';b.dataset.slTab='trending';b.textContent=tr('tabTrending');tabs.appendChild(b);}
      const old=document.getElementById('mi-tab-selling');if(old)old.textContent=tr('tabSelling');
    }
    const sell=document.getElementById('mi-view-selling');
    if(sell){const p=sell.querySelector('p');if(p)p.textContent=tr('legacyNote');}
    if(!document.getElementById('mi-view-deep')){const v=document.createElement('div');v.id='mi-view-deep';v.style.display='none';v.innerHTML='<div class="sl-panel-head"><div><h3>'+escapeHtml(tr('deepTitle'))+help('infoDeep')+'</h3><p class="muted">'+escapeHtml(tr('deepSub'))+'</p></div><button class="btn2" type="button" id="slDeepRefresh">'+escapeHtml(tr('refresh'))+'</button></div><div id="slDeepContent" class="sl-analytics"><p class="muted">'+escapeHtml(tr('loading'))+'</p></div>';sell.insertAdjacentElement('afterend',v);}
    if(!document.getElementById('mi-view-trending')){const v=document.createElement('div');v.id='mi-view-trending';v.style.display='none';v.innerHTML='<div class="sl-panel-head"><div><h3>'+escapeHtml(tr('trendingTitle'))+help('infoTrending')+'</h3><p class="muted">'+escapeHtml(tr('trendingSub'))+'</p></div><button class="btn2" type="button" id="slTrendingRefresh">'+escapeHtml(tr('refresh'))+'</button></div><div id="slTrendingContent" class="sl-analytics"><p class="muted">'+escapeHtml(tr('loading'))+'</p></div>';document.getElementById('mi-view-deep').insertAdjacentElement('afterend',v);}
    if(!document.getElementById('slMiLibraryControls')){
      const demand=document.getElementById('miDemandPills');
      const box=document.createElement('div');box.id='slMiLibraryControls';box.className='sl-filter-panel';box.innerHTML='<div class="sl-filter-title">'+escapeHtml(tr('libraryFilters'))+help('infoLibraryFilters')+'</div><div class="sl-filter-grid"><label>'+escapeHtml(tr('category'))+'<select id="slMiCategory"><option value="">'+escapeHtml(tr('allCategories'))+'</option></select></label><label>'+escapeHtml(tr('uploadedFrom'))+'<input type="date" id="slMiFrom"></label><label>'+escapeHtml(tr('uploadedTo'))+'<input type="date" id="slMiTo"></label><label>'+escapeHtml(tr('librarySort'))+'<select id="slMiSort"><option value="downloads">'+escapeHtml(tr('sortDownloads'))+'</option><option value="latest">'+escapeHtml(tr('sortLatest'))+'</option><option value="oldest">'+escapeHtml(tr('sortOldest'))+'</option><option value="freshness">'+escapeHtml(tr('sortFreshness'))+'</option><option value="title">'+escapeHtml(tr('sortTitle'))+'</option></select></label></div><div class="sl-filter-actions"><button class="btn" type="button" id="slMiApply">'+escapeHtml(tr('applyFilters'))+'</button><button class="btn2" type="button" id="slMiReset">'+escapeHtml(tr('resetFilters'))+'</button></div>';
      if(demand)demand.insertAdjacentElement('afterend',box);
    }
    const contrib=document.getElementById('mi-view-contributors');
    if(contrib&&!document.getElementById('slContribControls')){
      const box=document.createElement('div');box.id='slContribControls';box.className='sl-filter-panel';box.innerHTML='<div class="sl-filter-title">'+escapeHtml(tr('contributorFilters'))+help('infoContributorFilters')+'</div><div class="sl-filter-grid"><label>'+escapeHtml(tr('librarySort'))+'<select id="slContribSort"><option value="downloads">'+escapeHtml(tr('sortContribDownloads'))+'</option><option value="files">'+escapeHtml(tr('sortContribFiles'))+'</option><option value="latest">'+escapeHtml(tr('sortContribLatest'))+'</option></select></label><label>'+escapeHtml(tr('fileType'))+'<select id="slContribType"><option value="">'+escapeHtml(tr('allTypes'))+'</option>'+['Photo','Vector','Illustration','Video','Template','3D'].map(x=>'<option value="'+x+'">'+x+'</option>').join('')+'</select></label><label>'+escapeHtml(tr('category'))+'<select id="slContribCategory"><option value="">'+escapeHtml(tr('allCategories'))+'</option></select></label><label>'+escapeHtml(tr('country'))+'<select id="slContribCountry"><option value="">'+escapeHtml(tr('allCountries'))+'</option></select></label></div><div class="sl-filter-actions"><button class="btn" type="button" id="slContribApply">'+escapeHtml(tr('applyFilters'))+'</button><button class="btn2" type="button" id="slContribReset">'+escapeHtml(tr('resetFilters'))+'</button></div>';
      const list=document.getElementById('miContribList');if(list)list.insertAdjacentElement('beforebegin',box);
    }
    if(!document.getElementById('category-pulse')){
      const sec=document.createElement('section');sec.className='card sl-category-pulse';sec.id='category-pulse';sec.innerHTML='<div class="sl-panel-head"><div><h2>'+escapeHtml(tr('pulseTitle'))+help('infoPulse')+'</h2><p class="muted">'+escapeHtml(tr('pulseSub'))+'</p></div><button class="btn2" id="slPulseRefresh" type="button">'+escapeHtml(tr('refresh'))+'</button></div><div id="slPulseContent" class="sl-analytics"><p class="muted">'+escapeHtml(tr('loading'))+'</p></div>';
      mi.insertAdjacentElement('afterend',sec);
    }
    // One compact, explicit collection-coverage note for the requested-vs-returned issue.
    if(!document.getElementById('slCollectionCoverage')){
      const note=document.createElement('div');note.id='slCollectionCoverage';note.className='sl-coverage-note';note.hidden=true;
      const m=document.getElementById('missingBar');if(m)m.insertAdjacentElement('afterend',note);
    }
  }

  function refreshStaticLabels(){
    const labels={'mi-tab-deep':'tabDeep','mi-tab-trending':'tabTrending','mi-tab-selling':'tabSelling'};
    Object.keys(labels).forEach(id=>{const el=document.getElementById(id);if(el)el.textContent=tr(labels[id]);});
    const p=document.querySelector('#mi-view-selling>p');if(p)p.textContent=tr('legacyNote');
    const setHeading=(selector,key,helpKey)=>{const el=document.querySelector(selector);if(el){el.textContent=tr(key);if(helpKey)el.insertAdjacentHTML('beforeend',help(helpKey));}};
    setHeading('#mi-view-deep h3','deepTitle','infoDeep');setHeading('#mi-view-trending h3','trendingTitle','infoTrending');setHeading('#category-pulse h2','pulseTitle','infoPulse');
    const d=document.querySelector('#mi-view-deep .sl-panel-head p');if(d)d.textContent=tr('deepSub');
    const tp=document.querySelector('#mi-view-trending .sl-panel-head p');if(tp)tp.textContent=tr('trendingSub');
    const cp=document.querySelector('#category-pulse .sl-panel-head p');if(cp)cp.textContent=tr('pulseSub');
    const update=(id,key)=>{const el=document.getElementById(id);if(el)el.textContent=tr(key);};
    update('slDeepRefresh','refresh');update('slTrendingRefresh','refresh');update('slPulseRefresh','refresh');
    update('slMiApply','applyFilters');update('slMiReset','resetFilters');update('slContribApply','applyFilters');update('slContribReset','resetFilters');
    const titleKeys={slMiLibraryControls:'libraryFilters',slContribControls:'contributorFilters'};
    Object.keys(titleKeys).forEach(id=>{const el=document.querySelector('#'+id+' .sl-filter-title');if(el){el.textContent=tr(titleKeys[id]);el.insertAdjacentHTML('beforeend',help(id==='slMiLibraryControls'?'infoLibraryFilters':'infoContributorFilters'));}});
    const labelKeys={slMiCategory:'category',slMiFrom:'uploadedFrom',slMiTo:'uploadedTo',slMiSort:'librarySort',slContribSort:'librarySort',slContribType:'fileType',slContribCategory:'category'};
    Object.keys(labelKeys).forEach(id=>{const input=document.getElementById(id);const label=input&&input.closest('label');if(label&&label.firstChild&&label.firstChild.nodeType===Node.TEXT_NODE)label.firstChild.nodeValue=tr(labelKeys[id])+' ';});
    const optionSets={
      slMiSort:[['downloads','sortDownloads'],['latest','sortLatest'],['oldest','sortOldest'],['freshness','sortFreshness'],['title','sortTitle']],
      slContribSort:[['downloads','sortContribDownloads'],['files','sortContribFiles'],['latest','sortContribLatest']],
    };
    Object.entries(optionSets).forEach(([id,options])=>{const select=document.getElementById(id);if(select){const value=select.value;select.querySelectorAll('option').forEach(o=>{const match=options.find(x=>x[0]===o.value);if(match)o.textContent=tr(match[1]);});select.value=value;}});
    const fileTypeSelect=document.getElementById('slContribType');if(fileTypeSelect&&fileTypeSelect.options.length)fileTypeSelect.options[0].textContent=tr('allTypes');
    const categorySelects=['slMiCategory','slContribCategory'];categorySelects.forEach(id=>{const select=document.getElementById(id);if(select&&select.options.length){select.options[0].textContent=select.options.length>1?tr('allCategories'):tr('noCategoryData');}});
  }

  let deepData=null, pulseData=null, trendingData=null;
  function barChart(items,keyLabel,keyValue){
    if(!items||!items.length)return '<div class="sl-empty">'+escapeHtml(tr('noData'))+'</div>';
    const max=Math.max(1,...items.map(x=>Number(x[keyValue])||0));
    return '<div class="sl-bars">'+items.map(x=>'<div class="sl-bar-row"><div class="sl-bar-top"><span>'+escapeHtml(x[keyLabel]||'Unknown')+'</span><b>'+fmt(x[keyValue])+'</b></div><div class="sl-bar-track"><i style="width:'+Math.max(2,Math.round((Number(x[keyValue])||0)/max*100))+'%"></i></div></div>').join('')+'</div>';
  }
  function statCard(label,value,helpKey){return '<div class="sl-stat-card"><span>'+escapeHtml(label)+(helpKey?help(helpKey):'')+'</span><b>'+escapeHtml(value)+'</b></div>';}
  function renderDeep(data){
    const el=document.getElementById('slDeepContent');if(!el)return;
    deepData=data;
    const o=data.overview||{}, sample=data.sample||{}, types=data.file_types||[], kws=data.top_keywords||[], cats=data.categories||[], ai=data.ai_vs_traditional||{}, years=data.upload_years||[], creators=data.contributor_patterns||[];
    let html='<div class="sl-stat-grid">'+statCard(tr('indexedAssets'),fmt(o.assets),'infoPoolStats')+statCard(tr('downloads'),fmt(o.downloads),'infoPoolDownloads')+statCard(tr('categories'),fmt(o.categories))+statCard(tr('contributors'),fmt(o.contributors))+'</div>';
    html+='<p class="sl-data-note">'+escapeHtml(tr('sampleOnly'))+' '+escapeHtml(tr('category'))+' '+fmt(sample.category_coverage_pct)+'%.'+(sample.sampled?' '+escapeHtml(tr('sampleCapNote').replace('{shown}',fmt(sample.assets)).replace('{total}',fmt(sample.total_pool_assets)).replace('{limit}',fmt(sample.sample_limit))):'')+'</p>';
    html+='<div class="sl-two-col"><section class="sl-analytic-card"><h4>'+escapeHtml(tr('downloadsByType'))+help('infoDownloadsByType')+'</h4>'+barChart(types,'file_type','downloads')+'</section><section class="sl-analytic-card"><h4>'+escapeHtml(tr('categoryMix'))+help('infoPulse')+'</h4>'+(cats.length?barChart(cats,'category','files'):'<p class="muted">'+escapeHtml(tr('noCategory'))+'</p>')+'</section></div>';
    const knownAi=(Number(ai.ai_files)||0)+(Number(ai.traditional_files)||0);const aiPct=knownAi?Math.round((ai.ai_files||0)/knownAi*100):0;
    html+='<section class="sl-analytic-card"><h4>'+escapeHtml(tr('aiSplit'))+help('infoAI')+'</h4><div class="sl-ai-split"><div><b>'+fmt(ai.ai_files)+'</b><span>'+escapeHtml(tr('aiLabel'))+'</span></div><div><b>'+fmt(ai.traditional_files)+'</b><span>'+escapeHtml(tr('traditionalLabel'))+'</span></div><div><b>'+fmt(ai.unknown_files||0)+'</b><span>'+escapeHtml(tr('unknownLabel'))+'</span></div></div><div class="sl-stacked"><i style="width:'+aiPct+'%"></i><span style="width:'+(100-aiPct)+'%"></span></div><p class="muted small">'+aiPct+'% '+escapeHtml(tr('knownFlagNote'))+'</p></section>';
    html+='<div class="sl-two-col"><section class="sl-analytic-card"><h4>'+escapeHtml(tr('topKeywords'))+help('infoKeywords')+'</h4><div class="sl-keyword-list">'+(kws.length?kws.slice(0,25).map(k=>'<button type="button" class="sl-keyword" data-sl-keyword="'+escapeHtml(k.normalized||k.keyword)+'"><b>'+escapeHtml(k.keyword)+'</b><small>'+fmt(k.files)+' '+escapeHtml(tr(k.files===1?'assetsUsingOne':'assetsUsingMany'))+'</small></button>').join(''):'<p class="muted">'+escapeHtml(tr('noData'))+'</p>')+'</div></section><section class="sl-analytic-card"><h4>'+escapeHtml(tr('competition'))+help('infoCompetition')+'</h4>'+(kws.length?'<div class="sl-table-wrap"><table class="sl-table"><thead><tr><th>'+escapeHtml(tr('keyword'))+'</th><th>'+escapeHtml(tr('assets'))+'</th><th>'+escapeHtml(tr('avgDownloads'))+'</th></tr></thead><tbody>'+kws.slice(0,15).map(k=>'<tr><td>'+escapeHtml(k.keyword)+'</td><td>'+fmt(k.files)+'</td><td>'+Number(k.avg_downloads||0).toFixed(1)+'</td></tr>').join('')+'</tbody></table></div>':'<p class="muted">'+escapeHtml(tr('noData'))+'</p>')+'</section></div>';
    html+='<div class="sl-two-col"><section class="sl-analytic-card"><h4>'+escapeHtml(tr('uploadYears'))+'</h4>'+barChart(years,'year','files')+'</section><section class="sl-analytic-card"><h4>'+escapeHtml(tr('uploadMonths'))+help('infoDeep')+'</h4>'+barChart(data.upload_months||[],'month','files')+'</section></div>';
    html+='<section class="sl-analytic-card"><h4>'+escapeHtml(tr('contributorCadence'))+help('infoDeep')+'</h4>'+(creators.length?'<div class="sl-table-wrap"><table class="sl-table"><thead><tr><th>'+escapeHtml(tr('contributor'))+'</th><th>'+escapeHtml(tr('assets'))+'</th><th>'+escapeHtml(tr('activeMonths'))+'</th><th>'+escapeHtml(tr('avgPerMonth'))+'</th><th>'+escapeHtml(tr('latestUpload'))+'</th></tr></thead><tbody>'+creators.slice(0,20).map(c=>'<tr><td>'+escapeHtml(c.name||c.contributor_id)+'</td><td>'+fmt(c.files)+'</td><td>'+fmt(c.active_upload_months||0)+'</td><td>'+Number(c.avg_uploads_per_active_month||0).toFixed(1)+'</td><td>'+escapeHtml(c.latest_upload||'—')+'</td></tr>').join('')+'</tbody></table></div>':'<p class="muted">'+escapeHtml(tr('noData'))+'</p>')+'</section>';
    el.innerHTML=html;
    if(window.SLInfo&&SLInfo.init){try{SLInfo.init();}catch(e){}}
  }

  function renderCategoryOptions(data){
    const cats=(data&&Array.isArray(data.categories)?data.categories:[]).map(x=>x.category).filter(Boolean);
    ['slMiCategory','slContribCategory'].forEach(id=>{const el=document.getElementById(id);if(!el)return;const old=el.value;el.innerHTML='<option value="">'+escapeHtml(cats.length?tr('allCategories'):tr('noCategoryData'))+'</option>'+cats.map(c=>'<option value="'+escapeHtml(c)+'">'+escapeHtml(c)+'</option>').join('');el.value=cats.includes(old)?old:'';el.disabled=!cats.length;});
  }
  function renderPulse(data){
    const el=document.getElementById('slPulseContent');if(!el)return;pulseData=data;
    const sample=data.sample||{}, rows=data.categories||[];
    // Contributors comes from this endpoint's own sample (Worker returns
    // COUNT(DISTINCT contributor_id)). Fall back to Deep Analysis data
    // only for older cached responses; never show a misleading 0 when
    // the number is simply not loaded yet.
    const pulseContributors=sample.contributors!=null?fmt(sample.contributors):((deepData&&deepData.overview&&deepData.overview.contributors!=null)?fmt(deepData.overview.contributors):'—');
    let html='<div class="sl-stat-grid">'+statCard(tr('indexedAssets'),fmt(sample.total_assets))+statCard(tr('coverage'),(Number(sample.coverage_pct)||0)+'%')+statCard(tr('categories'),fmt(sample.categories))+statCard(tr('contributors'),pulseContributors)+'</div>';
    if(data.status!=='ready'){
      html+='<div class="sl-collecting"><b>'+escapeHtml(tr('pulseCollecting'))+'</b><p>'+escapeHtml(tr('pulseCollectingBody'))+'</p><p class="muted small">'+escapeHtml(tr('pulseMethod'))+'</p></div>';
    }else{
      const eligible=rows.filter(r=>r.eligible_for_signal);
      html+='<div class="sl-pulse-tiles">'+eligible.map(r=>{const score=Number(r.opportunity_signal)||0;const band=score>=70?'strong':score>=40?'medium':'limited';return '<article class="sl-pulse-tile" data-band="'+band+'"><div class="sl-pulse-tile-head"><b>'+escapeHtml(r.category)+'</b><span>'+score+'/100</span></div><div class="sl-pulse-meter"><i style="width:'+score+'%"></i></div><div class="sl-pulse-tile-stats"><span>'+fmt(r.files)+' '+escapeHtml(tr('supply'))+'</span><span>'+Number(r.avg_downloads||0).toFixed(1)+' '+escapeHtml(tr('avgDownloads'))+'</span></div></article>';}).join('')+'</div>';
      html+='<div class="sl-table-wrap"><table class="sl-table"><thead><tr><th>'+escapeHtml(tr('category'))+'</th><th>'+escapeHtml(tr('supply'))+'</th><th>'+escapeHtml(tr('demandProxy'))+'</th><th>'+escapeHtml(tr('opportunitySignal'))+'</th><th>'+escapeHtml(tr('aiShare'))+'</th><th>'+escapeHtml(tr('unknownAI'))+'</th></tr></thead><tbody>'+rows.map(r=>'<tr><td><b>'+escapeHtml(r.category)+'</b></td><td>'+fmt(r.files)+'</td><td>'+Number(r.avg_downloads||0).toFixed(1)+'</td><td>'+(r.opportunity_signal==null?'<span class="muted">'+escapeHtml(tr('insufficientSample'))+'</span>':'<span class="sl-score">'+fmt(r.opportunity_signal)+'/100</span>')+'</td><td>'+(r.ai_share==null?'—':Number(r.ai_share).toFixed(1)+'%')+'</td><td>'+fmt(r.unknown_ai_files||0)+'</td></tr>').join('')+'</tbody></table></div><p class="muted small">'+escapeHtml(tr('pulseMethod'))+'</p>';
    }
    el.innerHTML=html;
    if(window.SLInfo&&SLInfo.init){try{SLInfo.init();}catch(e){}}
    renderCategoryOptions(data);
  }
  function signedGain(value){if(value==null)return '—';const n=Number(value)||0;return (n>0?'+':'')+fmt(n)}
  function renderTrending(data){
    const el=document.getElementById('slTrendingContent');if(!el)return;trendingData=data;
    let html='<div class="sl-stat-grid">'+statCard(tr('poolAssets'),fmt(data.total_assets))+statCard(tr('weekBaselines'),fmt(data.assets_with_7d_baseline))+statCard(tr('monthBaselines'),fmt(data.assets_with_30d_baseline))+statCard(tr('gain7'),data.active?'Ready':'Collecting')+'</div>';
    if(!data.active){html+='<div class="sl-collecting"><b>'+escapeHtml(tr('collectingTitle'))+'</b><p>'+escapeHtml(tr('collectingBody'))+'</p><p class="muted small">'+escapeHtml(data.message||'')+'</p></div>';el.innerHTML=html;return;}
    const files=data.assets||[];
    if(!files.length){html+='<div class="sl-collecting">'+escapeHtml(tr('noGains'))+'</div>';el.innerHTML=html;return;}
    html+='<p class="sl-data-note">'+escapeHtml(tr('trendReady'))+' · '+escapeHtml(tr('sampleOnly'))+'</p><div class="sl-trend-grid">'+files.map(f=>'<article class="sl-trend-card" data-asset-id="'+escapeHtml(f.asset_id)+'"><div class="sl-trend-title">'+escapeHtml(f.title||f.asset_id)+'</div><div class="sl-trend-meta">#'+escapeHtml(f.asset_id)+' · '+escapeHtml(f.file_type||'')+' · '+escapeHtml(f.contributor_name||'')+' <button class="copylink ghost-btn" type="button" onclick="slCopyAssetId(\''+escapeHtml(f.asset_id)+'\',this)">'+escapeHtml(tr('copyId'))+'</button></div><div style="margin-top:6px"><span class="sl-country-badge'+(f.contributor_country?'':' unknown')+'">'+escapeHtml(f.contributor_country||tr('countryUnknown'))+'</span></div><div class="sl-trend-gains"><div><b>'+signedGain(f.delta_7d)+'</b><span>'+escapeHtml(tr('gain7'))+'</span></div><div><b>'+signedGain(f.delta_30d)+'</b><span>'+escapeHtml(tr('gain30'))+'</span></div></div><p class="muted small">'+escapeHtml(tr('snapshotDate'))+': '+escapeHtml(f.last_seen||'—')+'</p><a class="btn2" href="https://stock.adobe.com/stock-photo/id/'+encodeURIComponent(f.asset_id)+'" target="_blank" rel="noopener">View on Adobe</a></article>').join('')+'</div>';
    el.innerHTML=html;
    if(window.slAttachSelectionTo&&window.miToAsset){try{window.slAttachSelectionTo(el,files.map(function(f){return window.miToAsset(f);}));}catch(e){}}
  }

  function loadDeep(){const el=document.getElementById('slDeepContent');if(el)el.innerHTML='<p class="muted">'+escapeHtml(tr('loading'))+'</p>';getApi('/v1/deep-analysis').then(function(d){renderDeep(d);if(window.SLMeta&&SLMeta.mountDeepAnalysis){try{SLMeta.mountDeepAnalysis();}catch(e){}}if(window.SLInfo&&SLInfo.init){try{SLInfo.init();}catch(e){}}}).catch(()=>{if(el)el.innerHTML='<div class="sl-collecting">'+escapeHtml(tr('noData'))+retryBtn('deep')+'</div>'});}
  function loadPulse(){const el=document.getElementById('slPulseContent');if(el)el.innerHTML='<p class="muted">'+escapeHtml(tr('loading'))+'</p>';getApi('/v1/category-pulse').then(data=>{renderPulse(data);}).catch(()=>{if(el)el.innerHTML='<div class="sl-collecting">'+escapeHtml(tr('noData'))+retryBtn('pulse')+'</div>'});}
  function loadTrending(){const el=document.getElementById('slTrendingContent');if(el)el.innerHTML='<p class="muted">'+escapeHtml(tr('loading'))+'</p>';getApi('/v1/trending').then(renderTrending).catch(()=>{if(el)el.innerHTML='<div class="sl-collecting">'+escapeHtml(tr('noData'))+retryBtn('trending')+'</div>'});}

  function setMIFiltersFromUi(){const c=document.getElementById('slMiCategory');const f=document.getElementById('slMiFrom');const t=document.getElementById('slMiTo');const s=document.getElementById('slMiSort');const from=f?f.value:'';const to=t?t.value:'';if(from&&to&&from>to){if(typeof window.toast==='function')window.toast(tr('dateError'));return false;}window._slMIFilters={category:c?c.value:'',from,to,sort:s?s.value:'downloads',contributor:window._slMIContributor||''};return true;}
  /* BUG 3 fix (2026-12-02): every Market Insights error state gets a Retry
     button. It re-runs the health check (miInit) and then reloads the tab
     that was showing, so a transient Worker/CORS failure is recoverable
     instead of a dead end. Label comes from the main i18n (mi_retry). */
  function retryBtn(tab){var label='Retry';try{if(typeof window.t==='function')label=window.t('mi_retry')||label;}catch(e){}return '<button class="btn2" type="button" style="margin-top:10px" onclick="slMiRetry(\''+tab+'\')">'+escapeHtml(label)+'</button>';}
  function miRetry(tab){try{if(typeof window.miInit==='function')window.miInit();}catch(e){}setTimeout(function(){try{if(tab==='contributors'&&window.miLoadContributors)window.miLoadContributors(1);else if(tab==='selling'&&window.miLoadSelling)window.miLoadSelling();else if(tab==='deep'&&window.miLoadDeepAnalysis)window.miLoadDeepAnalysis();else if(tab==='trending'&&window.miLoadTrending)window.miLoadTrending();else if(tab==='pulse'&&window.miLoadCategoryPulse)window.miLoadCategoryPulse();else if(window.miLoadLibrary)window.miLoadLibrary(1);}catch(e){}},1200);}
  window.slMiRetry=miRetry;
  function loadLibrary(page){
    page=Math.max(1,page||1);window.miPage=page;const list=document.getElementById('miLibList'),meta=document.getElementById('miLibMeta'),pager=document.getElementById('miLibPager');if(!list)return;
    if(window.miConnected===false){list.innerHTML='<div class="mi-empty"><b>'+escapeHtml((typeof window.t==='function'?window.t('mi_not_connected'):tr('noData')))+'</b><span>'+escapeHtml((typeof window.t==='function'?window.t('mi_not_connected_text'):''))+'</span>'+retryBtn('library')+'</div>';return;}
    if(!setMIFiltersFromUi())return;const f=window._slMIFilters||{};list.innerHTML='<p class="muted">'+escapeHtml(tr('loading'))+'</p>';
    const params=new URLSearchParams({page:String(page),sort:f.sort||'downloads'});
    if(window.miType&&window.miType!=='all')params.set('type',window.miType);if(window.miDemand)params.set('demand',window.miDemand);
    const q=(document.getElementById('miQ')||{}).value||'';if(q.trim())params.set('q',q.trim());if(f.category)params.set('category',f.category);if(f.from)params.set('from',f.from);if(f.to)params.set('to',f.to);if(f.contributor)params.set('contributor',f.contributor);
    getApi('/v1/library?'+params.toString()).then(j=>{
      if(window.miCache)window.miCache.library=j;window.miTotal=Number(j.total)||0;const files=j.files||[];
      if(!files.length){list.innerHTML='<div class="mi-empty"><b>'+escapeHtml(tr('noData'))+'</b><span>'+escapeHtml(tr('noData'))+'</span></div>';if(meta)meta.textContent='0';if(pager)pager.style.display='none';return;}
      const start=(page-1)*100+1,end=start+files.length-1;const updated=(window.miCache&&window.miCache.stats&&window.miCache.stats.last_updated)||j.updated_at||'—';if(meta)meta.textContent=start+'–'+end+' / '+fmt(window.miTotal)+' · Last updated: '+updated;
      list.innerHTML='<div class="grid">'+files.map(f=>window.miCardHtml(f)).join('')+'</div>';
      if(window.slAttachSelectionTo&&window.miToAsset){try{window.slAttachSelectionTo(list,files.map(function(f){return window.miToAsset(f);}));}catch(e){}}
      const pages=Math.max(1,Math.ceil(window.miTotal/100));if(pager){if(window.SLPager&&SLPager.render){pager.style.display='';pager.innerHTML='';try{SLPager.render(pager,{page:page,total:window.miTotal,perPage:100,onPage:function(p){loadLibrary(p);}});}catch(e){pager.style.display='flex';var pi=document.getElementById('miPageInfo');if(pi)pi.textContent=page+' / '+pages;var pv=document.getElementById('miPrevBtn');if(pv)pv.disabled=page<=1;var nx=document.getElementById('miNextBtn');if(nx)nx.disabled=page>=pages;}}else{pager.style.display='flex';var pi2=document.getElementById('miPageInfo');if(pi2)pi2.textContent=page+' / '+pages;var pv2=document.getElementById('miPrevBtn');if(pv2)pv2.disabled=page<=1;var nx2=document.getElementById('miNextBtn');if(nx2)nx2.disabled=page>=pages;}}
      if(window.slRenderLibChart){try{window.slRenderLibChart();}catch(e){}}
      if(window.SLInfo&&SLInfo.init){try{SLInfo.init();}catch(e){}}
    }).catch(()=>{list.innerHTML='<div class="mi-empty"><b>'+escapeHtml(tr('noData'))+'</b><span>Market Insights API needs the updated Worker and D1 migration.</span>'+retryBtn('library')+'</div>';if(meta)meta.textContent='';if(pager)pager.style.display='none';});
  }
  function loadContributors(page){
    page=Math.max(1,page||1);const el=document.getElementById('miContribList');if(!el)return;if(window.miConnected===false){el.innerHTML='<div class="mi-empty"><b>'+escapeHtml((typeof window.t==='function'?window.t('mi_not_connected'):tr('noData')))+'</b><span>'+escapeHtml((typeof window.t==='function'?window.t('mi_not_connected_text'):''))+'</span>'+retryBtn('contributors')+'</div>';return;}
    el.innerHTML='<p class="muted">'+escapeHtml(tr('loading'))+'</p>';
    const sort=(document.getElementById('slContribSort')||{}).value||'downloads';const type=(document.getElementById('slContribType')||{}).value||'';const category=(document.getElementById('slContribCategory')||{}).value||'';const country=(document.getElementById('slContribCountry')||{}).value||'';
    const q=new URLSearchParams({page:String(page),sort});if(type)q.set('type',type);if(category)q.set('category',category);if(country)q.set('country',country);
    getApi('/v1/contributors?'+q.toString()).then(j=>{
      if(window.miCache)window.miCache.contributors=j;const rows=j.contributors||[];if(!rows.length){el.innerHTML='<div class="mi-empty">'+escapeHtml(tr('noData'))+'</div>';return;}
      el.innerHTML='<div class="sl-table-wrap"><table class="sl-table sl-contrib-table"><thead><tr><th>'+escapeHtml(tr('contributor'))+'</th><th>'+escapeHtml(tr('country'))+'</th><th>'+escapeHtml(tr('assets'))+'</th><th>'+escapeHtml(tr('recordedDownloads'))+'</th><th>'+escapeHtml(tr('latestUpload'))+'</th><th>'+escapeHtml(tr('actions'))+'</th></tr></thead><tbody>'+rows.map(c=>'<tr><td><b>'+escapeHtml(c.name||('Contributor '+c.contributor_id))+'</b><small>#'+escapeHtml(c.contributor_id)+'</small></td><td>'+escapeHtml(c.country||'\u2014')+'</td><td>'+fmt(c.files_in_library)+'</td><td>'+fmt(c.total_downloads)+'</td><td>'+escapeHtml(c.latest_upload||'—')+'</td><td><div class="sl-table-actions"><button class="btn2" type="button" data-contrib-files="'+escapeHtml(c.contributor_id)+'">'+escapeHtml(tr('viewFiles'))+'</button><button class="btn2" type="button" data-contrib-detail="'+escapeHtml(c.contributor_id)+'">'+escapeHtml(tr('viewProfile'))+'</button></div></td></tr>').join('')+'</tbody></table></div><div class="sl-pager"><span class="muted small">'+escapeHtml(tr('page'))+' '+page+' / '+Math.max(1,Math.ceil((Number(j.total)||0)/(Number(j.per_page)||24)))+' · '+fmt(j.total||rows.length)+' '+escapeHtml(tr('contributorTotal'))+'</span><div><button type="button" class="btn2" data-contrib-page="'+(page-1)+'" '+(page<=1?'disabled':'')+'>'+escapeHtml(tr('previous'))+'</button> <button type="button" class="btn2" data-contrib-page="'+(page+1)+'" '+(page>=Math.ceil((Number(j.total)||0)/(Number(j.per_page)||24))?'disabled':'')+'>'+escapeHtml(tr('next'))+'</button></div></div>';
      (function(){var sel=document.getElementById('slContribCountry');if(!sel)return;var seen={};Array.prototype.forEach.call(sel.options,function(o){seen[o.value]=1;});rows.forEach(function(c){var v=c.country||'';if(v&&!seen[v]){seen[v]=1;var op=document.createElement('option');op.value=v;op.textContent=v;sel.appendChild(op);}});})();
      if(window.SLInfo&&SLInfo.init){try{SLInfo.init();}catch(e){}}
    }).catch(()=>{el.innerHTML='<div class="mi-empty">'+escapeHtml(tr('noData'))+retryBtn('contributors')+'</div>';});
  }

  function setTab(name){window.miTab=name;['library','contributors','selling','deep','trending'].forEach(x=>{const b=document.getElementById('mi-tab-'+x),v=document.getElementById('mi-view-'+x);if(b)b.classList.toggle('on',x===name);if(v)v.style.display=x===name?'block':'none';});const cd=document.getElementById('miContribDetail');if(cd)cd.style.display='none';if(name==='library')loadLibrary(1);if(name==='contributors')loadContributors(1);if(name==='selling')window.miLoadSelling();if(name==='deep')loadDeep();if(name==='trending')loadTrending();}

  function applyLanguage(){
    addNav();injectStructure();refreshStaticLabels();
    if(deepData)renderDeep(deepData);if(pulseData)renderPulse(pulseData);if(trendingData)renderTrending(trendingData);
    addHelp(document.querySelector('#metaChecker h2'),'infoMetadata');addHelp(document.querySelector('#watchlist h2'),'infoWatchlist');addHelp(document.querySelector('#trends h2'),'infoAiPredictions');addHelp(document.querySelector('#market-insights h2'),'infoPoolStats');
    const sortPer=document.querySelector('#sortPills [data-sort="permonth"]');if(sortPer)addHelp(sortPer,'infoMonthly');const high=document.getElementById('fltRising');if(high)addHelp(high,'infoHighAverage');const perfFilter=document.getElementById('fltPerf70');if(perfFilter)addHelp(perfFilter,'infoPerformance');
    const imgBtn=document.querySelector('#mode-keyword button[onclick*="imageSearch"]');if(imgBtn)addHelp(imgBtn,'infoSearchImage');
    if(window.SLInfo){try{SLInfo.setLang(currentLang());SLInfo.init();}catch(e){}}
    if(window.SLRouter&&SLRouter.setLang){try{SLRouter.setLang(currentLang());}catch(e){}}
    if(window.LensaStudio&&LensaStudio.setLang){try{LensaStudio.setLang(currentLang());}catch(e){}}
    if(window.slApplyPagerLabels){try{window.slApplyPagerLabels();}catch(e){}}
  }

  // Dedupe Market Library keyword chips before they reach cards or copy actions.
  const oldMiKws=window.miKws;
  window.miKws=function(v){let arr=[];if(Array.isArray(v))arr=v;else if(typeof v==='string'){try{const p=JSON.parse(v);arr=Array.isArray(p)?p:[]}catch(e){arr=[];}}const seen=new Set();return arr.map(x=>String(x||'').trim()).filter(x=>{const k=x.toLowerCase();if(!k||seen.has(k))return false;seen.add(k);return true;});};

  // Extend existing Market Library card with the approved metadata-copy controls; retain one Adobe link.
  const oldCard=window.miCardHtml;
  if(typeof oldCard==='function')window.miCardHtml=function(f){let h=oldCard(f);const pos=h.lastIndexOf('</div></article>');if(pos<0)return h;const actions='<div class="sl-copy-actions"><button type="button" class="ghost-btn" data-sl-copy="title" data-asset-id="'+escapeHtml(f.asset_id)+'">'+escapeHtml(tr('copyTitle'))+'</button><button type="button" class="ghost-btn" data-sl-copy="keywords" data-asset-id="'+escapeHtml(f.asset_id)+'">'+escapeHtml(tr('copyKeywords'))+'</button><button type="button" class="ghost-btn" data-sl-copy="both" data-asset-id="'+escapeHtml(f.asset_id)+'">'+escapeHtml(tr('copyBoth'))+'</button></div>';return h.slice(0,pos)+actions+h.slice(pos);};


  // Per-card info buttons REMOVED (Studio UX fix, 2026-12-02): the old
  // wrapper injected up to 4 (i) buttons on EVERY result card. Info icons
  // stay only on section headers, filters and settings (one per group).


  // Search coverage: requested cap vs records actually returned, unique IDs and deduped records.
  const oldCollect=window.collectPublic;
  if(typeof oldCollect==='function')window.collectPublic=function(pub,creator){const c=oldCollect(pub,creator);const raw=Array.isArray(pub)?pub.length:0;const cap=creator?(parseInt((document.getElementById('maxItems')||{}).value,10)||raw):(parseInt((document.getElementById('maxItems')||{}).value,10)||raw);window._slCollectionCoverage={requested:cap,returned:raw,unique:c.ids.length,duplicates:Math.max(0,raw-c.ids.length),mode:'search'};return c;};
  const oldRender=window.render;
  if(typeof oldRender==='function')window.render=function(){oldRender();const el=document.getElementById('slCollectionCoverage');if(!el)return;const mr=window.missingReport;if(mr){el.hidden=false;el.textContent=tr('coverageAsset').replace('{requested}',mr.requested).replace('{found}',mr.found).replace('{missing}',mr.missing.length);return;}const c=window._slCollectionCoverage;if(c&&window.current&&window.current.length){el.hidden=false;el.textContent=tr('cov_line').replace('{requested}',c.requested).replace('{returned}',c.returned).replace('{unique}',c.unique).replace('{duplicates}',c.duplicates).replace('{missing}',Math.max(0,c.requested-c.unique));}else el.hidden=true;};

  // Return to the same card position after the concept dialog closes.
  let conceptScrollY=0;const oldOpenConcept=window.openConceptPicker,oldCloseConcept=window.closeConceptModal;
  if(typeof oldOpenConcept==='function')window.openConceptPicker=function(id){conceptScrollY=window.scrollY||window.pageYOffset||0;return oldOpenConcept(id);};
  if(typeof oldCloseConcept==='function')window.closeConceptModal=function(){const r=oldCloseConcept();requestAnimationFrame(()=>window.scrollTo({top:conceptScrollY,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}));return r;};

  // Recalculate help text and labels after the user switches the global language.
  const oldSetLang=window.setLang;if(typeof oldSetLang==='function')window.setLang=function(l){const r=oldSetLang(l);applyLanguage();if(window.miTab==='deep')loadDeep();if(window.miTab==='trending')loadTrending();return r;};

  // Override the Market Insights tab loaders with the enhanced API-backed views.
  window.miSetTab=setTab;
  window.miLoadLibrary=loadLibrary;
  window.miLoadContributors=loadContributors;
  window.miLoadDeepAnalysis=loadDeep;
  window.miLoadTrending=loadTrending;
  window.miLoadCategoryPulse=loadPulse;

  // Legacy curated lists are explicitly labelled all-time, not current trends.
  window.miLoadSelling=function(){const el=document.getElementById('miSellList');if(!el)return;if(window.miConnected===false){el.innerHTML='<div class="mi-empty"><b>'+escapeHtml((typeof window.t==='function'?window.t('mi_not_connected'):tr('noData')))+'</b><span>'+escapeHtml((typeof window.t==='function'?window.t('mi_not_connected_text'):''))+'</span>'+retryBtn('selling')+'</div>';return;}el.innerHTML='<p class="muted">'+escapeHtml(tr('legacyNote'))+'</p>';getApi('/v1/selling-now').then(j=>{const lists=j.lists||[];el.innerHTML='<div class="mi-list">'+lists.map(l=>'<div class="mi-row"><div><b>'+escapeHtml(l.title)+'</b><div class="muted">'+escapeHtml(tr('libraryOnly'))+' · '+escapeHtml(tr('curated'))+'</div></div><button class="btn2" type="button" data-sl-open-list="'+escapeHtml(l.slug)+'">'+escapeHtml(tr('viewFiles'))+'</button></div>').join('')+'</div>';}).catch(()=>{el.innerHTML='<div class="mi-empty">'+escapeHtml(tr('noData'))+retryBtn('selling')+'</div>';});};

  function copyText(text){if(navigator.clipboard&&navigator.clipboard.writeText){return navigator.clipboard.writeText(text);}return new Promise((resolve,reject)=>{const ta=document.createElement('textarea');ta.value=text;document.body.appendChild(ta);ta.select();try{document.execCommand('copy');ta.remove();resolve();}catch(e){ta.remove();reject(e);}});}
  function findMarketAsset(id){const cache=window.miCache||{};const sets=[cache.library&&cache.library.files,cache.contribDetail&&cache.contribDetail.files,cache.sellDetail&&cache.sellDetail.files];for(const a of sets){if(Array.isArray(a)){const f=a.find(x=>String(x.asset_id)===String(id));if(f)return f;}}return null;}

  function bindEvents(){
    document.addEventListener('click',e=>{
      const tab=e.target.closest('[data-sl-tab]');if(tab){setTab(tab.dataset.slTab);return;}
      const cp=e.target.closest('[data-sl-copy]');if(cp){const f=findMarketAsset(cp.dataset.assetId);if(!f)return;const kws=window.miKws(f.keywords);const text=cp.dataset.slCopy==='title'?String(f.title||''):cp.dataset.slCopy==='keywords'?kws.join(', '):String(f.title||'')+'\n\n'+kws.join(', ');copyText(text).then(()=>window.toast&&window.toast(tr('copied'))).catch(()=>window.toast&&window.toast(tr('copyFailed')));return;}
      const kw=e.target.closest('[data-sl-keyword]');if(kw){const q=document.getElementById('miQ');if(q)q.value=kw.dataset.slKeyword||'';setTab('library');loadLibrary(1);return;}
      const cpager=e.target.closest('[data-contrib-page]');if(cpager){const next=Number(cpager.dataset.contribPage);if(next>0)loadContributors(next);return;}
      const cf=e.target.closest('[data-contrib-files]');if(cf){window._slMIContributor=cf.dataset.contribFiles;setTab('library');loadLibrary(1);return;}
      const cd=e.target.closest('[data-contrib-detail]');if(cd){window.miOpenContributor(cd.dataset.contribDetail);return;}
      const ol=e.target.closest('[data-sl-open-list]');if(ol){window.miOpenList(ol.dataset.slOpenList);return;}
    });
    document.getElementById('slMiApply')?.addEventListener('click',()=>{window._slMIContributor='';loadLibrary(1);});
    document.getElementById('slMiReset')?.addEventListener('click',()=>{['slMiCategory','slMiFrom','slMiTo'].forEach(id=>{const e=document.getElementById(id);if(e)e.value='';});const s=document.getElementById('slMiSort');if(s)s.value='downloads';window._slMIContributor='';loadLibrary(1);});
    document.getElementById('slContribApply')?.addEventListener('click',()=>loadContributors(1));
    document.getElementById('slContribReset')?.addEventListener('click',()=>{['slContribSort','slContribType','slContribCategory','slContribCountry'].forEach((id,i)=>{const e=document.getElementById(id);if(e)e.value=i===0?'downloads':'';});loadContributors(1);});
    document.getElementById('slDeepRefresh')?.addEventListener('click',loadDeep);
    document.getElementById('slTrendingRefresh')?.addEventListener('click',loadTrending);
    document.getElementById('slPulseRefresh')?.addEventListener('click',loadPulse);
  }

  function start(){
    injectStructure();applyLanguage();bindEvents();if(window.SLInfo&&SLInfo.init){try{SLInfo.init();}catch(e){}}
    // Initial category options are based on actual Worker data, not guessed category labels.
    loadPulse();
    // Keep the help bubbles and active nav usable after dynamic content renders.
    const market=document.getElementById('market-insights');if(market){const mo=new MutationObserver(()=>{const title=market.querySelector('h2');addHelp(title,'infoPoolStats');if(window.SLInfo&&SLInfo.init){try{SLInfo.init();}catch(e){}}});mo.observe(market,{childList:true,subtree:true});}
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
