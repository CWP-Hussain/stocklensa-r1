/* ============================================================================
   Lensa Creative Studio — StockLensa R1 module
   File: stocklensa-lcs.js  (NEW file — does not edit any existing file)
   Version: 1.0.0

   Three separate capabilities, connected in a 10-step workflow:
     A. Unique Concept      — 3 differentiated concepts from one reference asset
     B. Creative Direction  — media-aware settings, Auto (AI Recommended) or Custom
     C. Production Prompt   — structured, validated, ready-to-use prompt

   How this module relates to the v2.6.1 Unique Concept implementation
   (index.html, read-only reference — NOT modified):
     REUSED where the global already exists (same behaviour, same storage):
       - window.geminiGenerate(parts, cfg, timeoutMs) — key-pool caller with
         failover / retry / 60s cooldown. Used by the provider adapter.
       - window.fetchThumbB64(url) — 7s timeout, CORS, 1.5 MB cap.
         Reimplemented faithfully below ONLY if the global is absent.
       - window.getGeminiKey() / window.getGeminiModel() — reads
         localStorage stockpulse_gemini_key / stockpulse_gemini_model,
         default model gemini-3.5-flash-lite.
       - window.GEMINI_SYS — the v2.6.1 system prompt (core-subject lock,
         3 differences on different axes, drift guard rules, JSON fields).
         The LCS concept call extends it; it is never silently replaced.
       - window.parseConceptJson / window.conceptOnSubject /
         window.conceptOverlapWarn — drift guard + overlap warning, reused
         when present, reimplemented with identical logic when absent.
       - window.genUniqueConcept(id, isVariation) — the legacy single-concept
         flow is preserved untouched; LensaStudio.openLegacyConcept(id)
         delegates to it. The LCS flow is a separate, stricter path.
     STRICTER in the LCS path (per PRD FR-LCS-2):
       - Thumbnail + full metadata are ALWAYS sent together. If the
         thumbnail fetch fails (one retry), the LCS flow shows a plain
         message and stops — it NEVER falls back to metadata-only.
         (The legacy flow shows a note and continues; that behaviour is
         kept only inside the legacy flow, never in LCS.)
     Provider layer: creative logic lives in LensaStudio.capabilities and
     in LensaStudio.providers.gemini (one adapter, separate operations:
     generateConcepts / understandImage / recommendDirection /
     generatePrompt / validateOutput). No new paid AI provider.
     No user photo uploads: input comes only from a StockLensa output card.

   Guards kept from v2.6.1: core-subject lock, 3 concrete differences on
   different axes, drift guard, overlap warning, no religious events /
   festivals / symbols, no faces, no hands, no readable text (unless the
   subject is typography / numbers), no trademarked or copyrighted
   characters, brands or designs. No fabricated Adobe acceptance or
   sales guarantees anywhere in this module.

   Namespace: window.LensaStudio and window.SL_LCS_TEXTS only.
   Vanilla JS, no framework, no external dependencies.
   ========================================================================== */
(function () {
  'use strict';

  var VERSION = '1.0.0';

  /* ------------------------------------------------------------------ */
  /* i18n — ALL UI strings via keys: English + Roman Urdu + Bangla.     */
  /* Roman Urdu is Latin script only, never Devanagari.                  */
  /* ------------------------------------------------------------------ */
  var SL_LCS_TEXTS = { en: {}, roman: {}, bn: {} };
  function _L(key, en, roman, bn) {
    SL_LCS_TEXTS.en[key] = en;
    SL_LCS_TEXTS.roman[key] = roman;
    SL_LCS_TEXTS.bn[key] = bn;
  }
  window.SL_LCS_TEXTS = SL_LCS_TEXTS;

  /* --- App / workflow --- */
  _L('app_title', 'Lensa Creative Studio', 'Lensa Creative Studio', 'লেন্সা ক্রিয়েটিভ স্টুডিও');
  _L('app_sub', 'Turn a best-selling asset into a new, original concept — then a ready production prompt.', 'Behtareen asset se naya original concept banayein — phir tayyar production prompt.', 'সেরা বিক্রিত অ্যাসেট থেকে নতুন মৌলিক ধারণা তৈরি করুন — তারপর প্রস্তুত প্রোডাকশন প্রম্পট।');
  _L('app_note_no_guarantee', 'A concept or prompt is an idea, not a guarantee of Adobe Stock acceptance or sales. Always check the result yourself.', 'Concept ya prompt sirf aik idea hai — Adobe Stock acceptance ya sales ki guarantee nahi. Result khud zaroor check karein.', 'ধারণা বা প্রম্পট শুধু একটি আইডিয়া — Adobe Stock-এ গৃহীত হওয়া বা বিক্রির গ্যারান্টি নয়। ফলাফল নিজে যাচাই করুন।');
  _L('step_1', 'Source', 'Source', 'উৎস');
  _L('step_2', 'Output type', 'Output type', 'আউটপুটের ধরন');
  _L('step_3', 'Single / Bundle / Collection', 'Single / Bundle / Collection', 'সিঙ্গেল / বান্ডেল / কালেকশন');
  _L('step_4', 'Auto or Customize', 'Auto ya Customize', 'অটো বা কাস্টমাইজ');
  _L('step_5', 'Settings', 'Settings', 'সেটিংস');
  _L('step_6', 'Buyer use case', 'Buyer use case', 'ক্রেতার ব্যবহার');
  _L('step_7', 'Generate concept', 'Concept banayein', 'ধারণা তৈরি করুন');
  _L('step_8', 'Review and edit', 'Review aur edit', 'পর্যালোচনা ও সম্পাদনা');
  _L('step_9', 'Production prompt', 'Production prompt', 'প্রোডাকশন প্রম্পট');
  _L('step_10', 'Copy / Export', 'Copy / Export', 'কপি / এক্সপোর্ট');
  _L('back', 'Back', 'Peeche', 'পেছনে');
  _L('next', 'Next', 'Agay', 'পরবর্তী');
  _L('source_title', 'Where does the concept start?', 'Concept kahan se shuru ho?', 'ধারণা কোথা থেকে শুরু হবে?');
  _L('source_from_asset', 'From an existing asset', 'Maujooda asset se', 'বিদ্যমান অ্যাসেট থেকে');
  _L('source_from_asset_hint', 'Pick a StockLensa output card. Its thumbnail image AND full metadata go to Gemini together.', 'StockLensa output card chunein. Us ki thumbnail image AUR poori metadata Gemini ko aik saath jayegi.', 'একটি StockLensa আউটপুট কার্ড বেছে নিন। এর থাম্বনেইল ছবি এবং সম্পূর্ণ মেটাডেটা একসাথে Gemini-তে যাবে।');
  _L('source_scratch', 'Start from scratch', 'Scratch se shuru karein', 'শুরু থেকে শুরু করুন');
  _L('source_scratch_hint', 'No reference asset. Describe the core subject and buyer job yourself. No photo upload is needed.', 'Koi reference asset nahi. Core subject aur buyer job khud likhein. Photo upload ki zaroorat nahi.', 'কোনো রেফারেন্স অ্যাসেট নেই। মূল বিষয় এবং ক্রেতার কাজ নিজে লিখুন। ছবি আপলোডের দরকার নেই।');
  _L('source_no_asset', 'No asset selected yet. Open this studio from a Unique Concept button on a results card, or start from scratch.', 'Abhi koi asset select nahi hua. Results card par Unique Concept button se studio kholein, ya scratch se shuru karein.', 'এখনো কোনো অ্যাসেট নির্বাচন করা হয়নি। ফলাফলের কার্ডে Unique Concept বোতাম থেকে স্টুডিও খুলুন, অথবা শুরু থেকে শুরু করুন।');
  _L('core_subject_label', 'Core subject', 'Core subject', 'মূল বিষয়');
  _L('core_subject_ph', 'e.g. golden clock counting down', 'misal: golden clock counting down', 'যেমন: golden clock counting down');
  _L('buyer_job_label', 'Buyer job — who buys it and for what?', 'Buyer job — kaun khareede ga aur kis liye?', 'ক্রেতার কাজ — কে কিনবে এবং কী কাজে?');
  _L('buyer_job_ph', 'e.g. designers needing a New Year countdown visual for social posts', 'misal: designers jinhein social posts ke liye New Year countdown visual chahiye', 'যেমন: সোশ্যাল পোস্টের জন্য নিউ ইয়ার কাউন্টডাউন ভিজ্যুয়াল দরকার এমন ডিজাইনাররা');
  _L('reference_asset', 'Reference asset', 'Reference asset', 'রেফারেন্স অ্যাসেট');
  _L('output_title', 'What will you create?', 'Aap kya banayenge?', 'আপনি কী তৈরি করবেন?');
  _L('bundle_title', 'Single, Bundle or Collection?', 'Single, Bundle ya Collection?', 'সিঙ্গেল, বান্ডেল নাকি কালেকশন?');
  _L('bundle_single', 'Single PNG', 'Single PNG', 'সিঙ্গেল PNG');
  _L('bundle_single_hint', 'One standalone transparent asset. Clean isolation, proper margins, accurate edges.', 'Aik standalone transparent asset. Saaf isolation, durust margins, saaf edges.', 'একটি একক স্বতন্ত্র স্বচ্ছ অ্যাসেট। পরিষ্কার আইসোলেশন, সঠিক মার্জিন, নিখুঁত প্রান্ত।');
  _L('bundle_bundle', 'PNG Bundle', 'PNG Bundle', 'PNG বান্ডেল');
  _L('bundle_bundle_hint', 'A group of related, independently usable objects. Consistent style, logical variation, no duplicates.', 'Mutaliqa objects ka group — har object alag se usable. Aik jaisa style, mantiqi variation, koi duplicate nahi.', 'সম্পর্কিত, আলাদাভাবে ব্যবহারযোগ্য বস্তুর গ্রুপ। সামঞ্জস্যপূর্ণ স্টাইল, যৌক্তিক বৈচিত্র্য, কোনো ডুপ্লিকেট নয়।');
  _L('bundle_collection', 'PNG Collection', 'PNG Collection', 'PNG কালেকশন');
  _L('bundle_collection_hint', 'An organized collection for designers and buyers. Every element independently usable, clean grid, balanced spacing.', 'Designers aur buyers ke liye organized collection. Har element alag se usable, saaf grid, balanced spacing.', 'ডিজাইনার ও ক্রেতাদের জন্য সুসংগঠিত কালেকশন। প্রতিটি উপাদান আলাদাভাবে ব্যবহারযোগ্য, পরিষ্কার গ্রিড, সুষম ব্যবধান।');
  _L('bundle_not_applicable', 'Single / Bundle / Collection applies to PNG output only. Your output type does not need this step.', 'Single / Bundle / Collection sirf PNG output ke liye hai. Is output type ke liye ye step zaroori nahi.', 'সিঙ্গেল / বান্ডেল / কালেকশন শুধু PNG আউটপুটের জন্য। এই আউটপুট ধরনের জন্য এই ধাপ দরকার নেই।');
  _L('mode_title', 'Auto or Customize?', 'Auto ya Customize?', 'অটো নাকি কাস্টমাইজ?');
  _L('mode_auto', 'Auto — AI Recommended', 'Auto — AI Recommended', 'অটো — AI Recommended');
  _L('mode_auto_hint', 'Gemini looks at the metadata, reference image, buyer use case and concept, then recommends settings. You can change any recommendation.', 'Gemini metadata, reference image, buyer use case aur concept dekh kar settings recommend karega. Aap koi bhi recommendation badal sakte hain.', 'Gemini মেটাডেটা, রেফারেন্স ছবি, ক্রেতার ব্যবহার ও ধারণা দেখে সেটিংস সুপারিশ করবে। যেকোনো সুপারিশ আপনি বদলাতে পারবেন।');
  _L('mode_custom', 'Customize manually', 'Khud customize karein', 'নিজে কাস্টমাইজ করুন');
  _L('mode_custom_hint', 'Choose every setting yourself. Auto recommendations stay available on each panel.', 'Har setting khud chunein. Har panel par Auto recommendations phir bhi milengi.', 'প্রতিটি সেটিং নিজে বেছে নিন। প্রতিটি প্যানেলে অটো সুপারিশ তবুও পাওয়া যাবে।');
  _L('ai_recommended', 'AI Recommended', 'AI Recommended', 'AI Recommended');
  _L('auto_apply', 'Apply AI recommendations', 'AI recommendations apply karein', 'AI সুপারিশ প্রয়োগ করুন');
  _L('auto_applied', 'AI recommendations applied. Change any setting you like.', 'AI recommendations apply ho gayein. Jo setting chahain badal lein.', 'AI সুপারিশ প্রয়োগ করা হয়েছে। যেকোনো সেটিং বদলাতে পারেন।');
  _L('auto_failed', 'AI recommendations could not be loaded. Your manual settings are unchanged.', 'AI recommendations load nahi ho sakein. Aap ki manual settings waisi hi hain.', 'AI সুপারিশ লোড করা যায়নি। আপনার ম্যানুয়াল সেটিংস অপরিবর্তিত আছে।');
  _L('settings_title', 'Creative direction', 'Creative direction', 'ক্রিয়েটিভ নির্দেশনা');
  _L('advanced', 'Advanced controls', 'Advanced controls', 'উন্নত নিয়ন্ত্রণ');
  _L('buyer_title', 'Who is this for?', 'Ye kis ke liye hai?', 'এটি কার জন্য?');
  _L('buyer_hint', 'Pick the main buyer use case. It shapes the concept, the composition and the prompt.', 'Main buyer use case chunein. Is se concept, composition aur prompt bante hain.', 'প্রধান ক্রেতার ব্যবহার বেছে নিন। এটি ধারণা, কম্পোজিশন ও প্রম্পট গঠন করে।');
  _L('generate_title', 'Generate concepts', 'Concepts banayein', 'ধারণা তৈরি করুন');
  _L('generate_hint', 'Gemini creates 3 different concepts for the same core subject and buyer job. Pick the best one in the next step.', 'Gemini aik hi core subject aur buyer job ke liye 3 mukhtalif concepts banayega. Agle step mein behtareen chunein.', 'Gemini একই মূল বিষয় ও ক্রেতার কাজের জন্য ৩টি আলাদা ধারণা তৈরি করবে। পরের ধাপে সেরাটি বেছে নিন।');
  _L('generate_btn', 'Generate 3 concepts', '3 concepts banayein', '৩টি ধারণা তৈরি করুন');
  _L('generating', 'Generating concepts…', 'Concepts ban rahe hain…', 'ধারণা তৈরি হচ্ছে…');
  _L('regenerate', 'Regenerate', 'Dobara banayein', 'আবার তৈরি করুন');
  _L('review_title', 'Review and edit the concept', 'Concept ko review aur edit karein', 'ধারণাটি পর্যালোচনা ও সম্পাদনা করুন');
  _L('pick_best', 'Pick the best concept', 'Behtareen concept chunein', 'সেরা ধারণাটি বেছে নিন');
  _L('selected', 'Selected', 'Selected', 'নির্বাচিত');
  _L('select_this', 'Use this concept', 'Is concept ko use karein', 'এই ধারণাটি ব্যবহার করুন');
  _L('edit_prompt_label', 'Production prompt (editable)', 'Production prompt (editable)', 'প্রোডাকশন প্রম্পট (সম্পাদনাযোগ্য)');
  _L('prompt_title', 'Generate the production prompt', 'Production prompt banayein', 'প্রোডাকশন প্রম্পট তৈরি করুন');
  _L('prompt_hint', 'Built from your chosen concept, media settings and buyer use case. Structured into subject, objective, composition, visual direction, technical specs, constraints and output requirements.', 'Aap ke chune hue concept, media settings aur buyer use case se banta hai. Subject, objective, composition, visual direction, technical specs, constraints aur output requirements mein structured hota hai.', 'আপনার বেছে নেওয়া ধারণা, মিডিয়া সেটিংস ও ক্রেতার ব্যবহার থেকে তৈরি। বিষয়, উদ্দেশ্য, কম্পোজিশন, ভিজ্যুয়াল নির্দেশনা, টেকনিক্যাল স্পেসিফিকেশন, সীমাবদ্ধতা ও আউটপুট প্রয়োজনীয়তা অনুযায়ী সাজানো।');
  _L('generate_prompt_btn', 'Generate production prompt', 'Production prompt banayein', 'প্রোডাকশন প্রম্পট তৈরি করুন');
  _L('generating_prompt', 'Generating production prompt…', 'Production prompt ban raha hai…', 'প্রোডাকশন প্রম্পট তৈরি হচ্ছে…');
  _L('copy', 'Copy', 'Copy', 'কপি');
  _L('copied', 'Copied.', 'Copy ho gaya.', 'কপি হয়েছে।');
  _L('copy_failed', 'Copy failed — select the text and copy it manually.', 'Copy nahi hua — text select kar ke manually copy karein.', 'কপি হয়নি — টেক্সট সিলেক্ট করে নিজে কপি করুন।');
  _L('download', 'Download', 'Download', 'ডাউনলোড');
  _L('export_title', 'Copy or export', 'Copy ya export karein', 'কপি বা এক্সপোর্ট করুন');
  _L('export_hint', 'Every export is available in CSV, JSON and TXT.', 'Har export CSV, JSON aur TXT mein milta hai.', 'প্রতিটি এক্সপোর্ট CSV, JSON ও TXT-এ পাওয়া যায়।');
  _L('flow_lines', 'Flow lines', 'Flow lines', 'Flow লাইন');
  _L('flow_lines_hint', 'Paste these lines into Google Flow Agent mode as [prompt] | [name].', 'In lines ko Google Flow Agent mode mein [prompt] | [name] ke tor par paste karein.', 'এই লাইনগুলো Google Flow Agent মোডে [prompt] | [name] হিসেবে পেস্ট করুন।');
  _L('detailed_prompt', 'Detailed prompt', 'Detailed prompt', 'বিস্তারিত প্রম্পট');
  _L('need_key', 'Please save a Gemini key first (API Key panel). Your key stays only in this browser.', 'Pehle Gemini key save karein (API Key panel). Aap ki key sirf isi browser mein rehti hai.', 'প্রথমে একটি Gemini কী সংরক্ষণ করুন (API Key প্যানেল)। আপনার কী শুধু এই ব্রাউজারেই থাকে।');
  _L('thumb_failed', 'The reference thumbnail could not be fetched, so no concept was created. Check your connection and try again. The concept was NOT made from metadata alone.', 'Reference thumbnail fetch nahi ho saki, is liye concept nahi bana. Connection check kar ke dobara try karein. Concept sirf metadata se NAHI banaya gaya.', 'রেফারেন্স থাম্বনেইল আনা যায়নি, তাই ধারণা তৈরি হয়নি। সংযোগ যাচাই করে আবার চেষ্টা করুন। ধারণাটি শুধু মেটাডেটা দিয়ে তৈরি করা হয়নি।');
  _L('thumb_failed_retry', 'Thumbnail fetch failed — retrying once…', 'Thumbnail fetch fail hui — aik dafa dobara try ho raha hai…', 'থাম্বনেইল আনতে ব্যর্থ — আরেকবার চেষ্টা করা হচ্ছে…');
  _L('invalid_output', 'Gemini returned an incomplete answer. Try generating again.', 'Gemini ka jawab incomplete tha. Dobara generate karein.', 'Gemini অসম্পূর্ণ উত্তর দিয়েছে। আবার তৈরি করার চেষ্টা করুন।');
  _L('drift_warn', 'Warning: this concept may have drifted from the original subject — check it, or regenerate.', 'Warning: ye concept original subject se hatt gaya ho sakta hai — check karein ya dobara banayein.', 'সতর্কতা: এই ধারণাটি মূল বিষয় থেকে সরে গিয়ে থাকতে পারে — যাচাই করুন বা আবার তৈরি করুন।');
  _L('overlap_warn', 'Warning: the suggested title is very close to the original title. Change it more before uploading.', 'Warning: suggested title original title ke bohat qareeb hai. Upload se pehle isay aur badlein.', 'সতর্কতা: প্রস্তাবিত শিরোনাম মূল শিরোনামের খুব কাছাকাছি। আপলোডের আগে আরও বদলান।');
  _L('no_concepts_yet', 'No concepts yet. Generate 3 concepts first.', 'Abhi koi concept nahi. Pehle 3 concepts banayein.', 'এখনো কোনো ধারণা নেই। প্রথমে ৩টি ধারণা তৈরি করুন।');
  _L('no_prompt_yet', 'No production prompt yet. Pick a concept, then generate the prompt.', 'Abhi koi production prompt nahi. Pehle concept chunein, phir prompt banayein.', 'এখনো কোনো প্রোডাকশন প্রম্পট নেই। প্রথমে ধারণা বেছে নিন, তারপর প্রম্পট তৈরি করুন।');
  _L('error_generic', 'Something went wrong. Please try again.', 'Kuch ghalat hua. Dobara try karein.', 'কিছু ভুল হয়েছে। আবার চেষ্টা করুন।');
  _L('checklist_contributor', 'Contributor check', 'Contributor check', 'কন্ট্রিবিউটর যাচাই');
  _L('checklist_buyer', 'Buyer check', 'Buyer check', 'ক্রেতা যাচাই');
  _L('check_original', 'Original?', 'Original?', 'মৌলিক?');
  _L('check_practical', 'Practical to create?', 'Banana practical hai?', 'তৈরি করা বাস্তবসম্মত?');
  _L('check_differentiated', 'Clearly different from the reference?', 'Reference se saaf mukhtalif?', 'রেফারেন্স থেকে স্পষ্টভাবে আলাদা?');
  _L('check_approach', 'Right production approach?', 'Production approach durust hai?', 'প্রোডাকশন পদ্ধতি কি সঠিক?');
  _L('check_marketplace', 'Suitable for stock marketplaces?', 'Stock marketplaces ke liye munasib?', 'স্টক মার্কেটপ্লেসের জন্য উপযুক্ত?');
  _L('check_useful', 'Useful for the buyer?', 'Buyer ke liye useful?', 'ক্রেতার জন্য উপযোগী?');
  _L('check_independent', 'Usable independently?', 'Alag se usable?', 'আলাদাভাবে ব্যবহারযোগ্য?');
  _L('check_solves_need', 'Solves a real design need?', 'Asli design need hal karta hai?', 'বাস্তব ডিজাইনের প্রয়োজন মেটায়?');
  _L('check_organized', 'Organized and consistent?', 'Organized aur consistent?', 'সুসংগঠিত ও সামঞ্জস্যপূর্ণ?');
  _L('check_flexible', 'Flexible to reuse?', 'Dobara use mein flexible?', 'পুনঃব্যবহারে নমনীয়?');
  _L('check_clean', 'Clean and professional finish?', 'Saaf aur professional finish?', 'পরিষ্কার ও পেশাদার ফিনিশ?');
  _L('check_pass', 'Yes', 'Haan', 'হ্যাঁ');
  _L('check_review', 'Check', 'Check karein', 'যাচাই করুন');
  _L('checklist_note', 'These are quick self-checks from the concept data, not a guarantee.', 'Ye concept data se quick self-checks hain, guarantee nahi.', 'এগুলো ধারণার ডেটা থেকে দ্রুত স্ব-যাচাই, গ্যারান্টি নয়।');
  _L('diff_label', 'What is different from the original', 'Original se kya mukhtalif hai', 'মূলটি থেকে কী আলাদা');
  _L('buyer_job_out', 'Buyer job', 'Buyer job', 'ক্রেতার কাজ');
  _L('core_subject_out', 'Core subject (kept)', 'Core subject (kept)', 'মূল বিষয় (অপরিবর্তিত)');
  _L('suggested_title', 'Suggested title', 'Suggested title', 'প্রস্তাবিত শিরোনাম');
  _L('suggested_keywords', 'Suggested keywords', 'Suggested keywords', 'প্রস্তাবিত কীওয়ার্ড');
  _L('negative_prompt', 'Negative prompt', 'Negative prompt', 'নেগেটিভ প্রম্পট');
  _L('png_white_note', 'Generation uses a pure white background (#FFFFFF). Remove the background afterwards (for example with Pixelcut) to get the transparent PNG.', 'Generation mein pure white background (#FFFFFF) use hota hai. Transparent PNG ke liye baad mein background remove karein (misal Pixelcut se).', 'তৈরির সময় বিশুদ্ধ সাদা ব্যাকগ্রাউন্ড (#FFFFFF) ব্যবহার হয়। স্বচ্ছ PNG পেতে পরে ব্যাকগ্রাউন্ড সরান (যেমন Pixelcut দিয়ে)।');
  _L('video_no_guarantee', 'A prompt does not guarantee technical compliance with any video platform. Check the platform requirements yourself.', 'Prompt kisi bhi video platform ki technical compliance ki guarantee nahi deta. Platform requirements khud check karein.', 'প্রম্পট কোনো ভিডিও প্ল্যাটফর্মের টেকনিক্যাল মানের গ্যারান্টি দেয় না। প্ল্যাটফর্মের প্রয়োজনীয়তা নিজে যাচাই করুন।');
  _L('html_not_acceptance', 'A prompt or code is NOT an Adobe Stock acceptance guarantee. HTML animation acceptance depends on the agency submission requirements.', 'Prompt ya code Adobe Stock acceptance ki guarantee NAHI hai. HTML animation ki acceptance agency submission requirements par depend karti hai.', 'প্রম্পট বা কোড Adobe Stock-এ গৃহীত হওয়ার গ্যারান্টি নয়। HTML অ্যানিমেশনের গ্রহণযোগ্যতা এজেন্সির সাবমিশন প্রয়োজনীয়তার উপর নির্ভর করে।');
  _L('key_missing_note', 'Gemini key not saved yet. Concepts and prompts need your own free Gemini key.', 'Gemini key abhi save nahi hui. Concepts aur prompts ke liye aap ki apni free Gemini key chahiye.', 'Gemini কী এখনো সংরক্ষণ করা হয়নি। ধারণা ও প্রম্পটের জন্য আপনার নিজের বিনামূল্যের Gemini কী দরকার।');
  /* --- Selection + bulk (PRD §7.5, this module is the selection owner) --- */
  _L('select_all', 'Select all', 'Sab select karein', 'সব নির্বাচন করুন');
  _L('deselect_all', 'Deselect all', 'Sab deselect karein', 'সব অনির্বাচন করুন');
  _L('select_asset', 'Select this asset', 'Is asset ko select karein', 'এই অ্যাসেটটি নির্বাচন করুন');
  _L('clear_selection', 'Clear selection', 'Selection clear karein', 'নির্বাচন মুছুন');
  _L('selected_count', '{n} selected', '{n} selected', '{n}টি নির্বাচিত');
  _L('bulk_generate', 'Generate Unique Concepts', 'Unique Concepts banayein', 'Unique Concepts তৈরি করুন');
  _L('bulk_export', 'Export Metadata', 'Metadata export karein', 'মেটাডেটা এক্সপোর্ট করুন');
  _L('bulk_none', 'Select at least one asset first.', 'Pehle kam az kam aik asset select karein.', 'প্রথমে অন্তত একটি অ্যাসেট নির্বাচন করুন।');
  _L('bulk_progress', 'Working on {done} of {total}…', '{total} mein se {done} ho raha hai…', '{total}-এর মধ্যে {done} হচ্ছে…');
  _L('bulk_done', 'Done: {ok} concepts created, {fail} failed.', 'Mukammal: {ok} concepts ban gaye, {fail} fail hue.', 'সম্পন্ন: {ok}টি ধারণা তৈরি, {fail}টি ব্যর্থ।');
  _L('bulk_retrying', 'Retrying {n} failed…', '{n} failed dobara try ho rahe hain…', '{n}টি ব্যর্থ আবার চেষ্টা করা হচ্ছে…');
  _L('bulk_thumb_skipped', '{n} skipped — thumbnail could not be fetched (never metadata-only).', '{n} skip hue — thumbnail fetch nahi ho saki (kabhi metadata-only nahi).', '{n}টি বাদ — থাম্বনেইল আনা যায়নি (কখনো শুধু মেটাডেটা নয়)।');
  _L('bulk_dl_previews', 'Download previews', 'Previews download karein', 'প্রিভিউ ডাউনলোড করুন');
  _L('bulk_dl_zip', 'Download .zip', '.zip download karein', '.zip ডাউনলোড করুন');
  _L('bulk_dl_progress', 'Downloading {done} of {total}…', '{total} mein se {done} download ho raha hai…', '{total}-এর মধ্যে {done} ডাউনলোড হচ্ছে…');
  _L('bulk_dl_done', 'Downloaded {ok} of {total} previews.', '{total} mein se {ok} previews download ho gaye.', '{total}টির মধ্যে {ok}টি প্রিভিউ ডাউনলোড হয়েছে।');
  _L('bulk_dl_failed_ids', 'Failed: {ids}', 'Fail hue: {ids}', 'ব্যর্থ: {ids}');
  _L('bulk_dl_none', 'No preview image found for the selected assets.', 'Selected assets ke liye koi preview image nahi mili.', 'নির্বাচিত অ্যাসেটের জন্য কোনো প্রিভিউ ছবি পাওয়া যায়নি।');
  _L('export_metadata_title', 'Metadata export', 'Metadata export', 'মেটাডেটা এক্সপোর্ট');
  _L('field_asset_id', 'Asset ID', 'Asset ID', 'অ্যাসেট ID');
  _L('field_id', 'Asset ID', 'Asset ID', 'অ্যাসেট ID');
  _L('field_thumbnail_url', 'Thumbnail URL', 'Thumbnail URL', 'থাম্বনেইল URL');
  _L('field_title', 'Title', 'Title', 'শিরোনাম');
  _L('field_keywords', 'Keywords', 'Keywords', 'কীওয়ার্ড');
  _L('field_category', 'Category', 'Category', 'ক্যাটাগরি');
  _L('field_file_type', 'File type', 'File type', 'ফাইলের ধরন');
  _L('field_downloads', 'Downloads', 'Downloads', 'ডাউনলোড');
  _L('field_views', 'Views', 'Views', 'ভিউ');
  _L('field_contributor', 'Contributor', 'Contributor', 'কন্ট্রিবিউটর');
  _L('field_country', 'Country', 'Country', 'দেশ');
  _L('field_upload_date', 'Upload date', 'Upload date', 'আপলোডের তারিখ');
  _L('field_adobe_url', 'Adobe URL', 'Adobe URL', 'Adobe URL');
  _L('field_thumb_url', 'Thumbnail URL', 'Thumbnail URL', 'থাম্বনেইল URL');
  /* --- Panel field labels --- */
  _L('f_angle', 'Shooting angle', 'Shooting angle', 'শুটিং অ্যাঙ্গেল');
  _L('f_framing', 'Framing', 'Framing', 'ফ্রেমিং');
  _L('f_direction', 'Creative direction', 'Creative direction', 'ক্রিয়েটিভ নির্দেশনা');
  _L('f_lighting', 'Lighting', 'Lighting', 'আলো');
  _L('f_dof', 'Depth of field', 'Depth of field', 'ডেপথ অফ ফিল্ড');
  _L('f_background', 'Background', 'Background', 'ব্যাকগ্রাউন্ড');
  _L('f_placement', 'Subject placement', 'Subject placement', 'বিষয়ের অবস্থান');
  _L('f_negative_space', 'Negative space', 'Negative space', 'নেগেটিভ স্পেস');
  _L('f_perspective', 'Camera perspective', 'Camera perspective', 'ক্যামেরার দৃষ্টিকোণ');
  _L('f_colour', 'Colour treatment', 'Colour treatment', 'রঙের ধরন');
  _L('f_orientation', 'Orientation / aspect ratio', 'Orientation / aspect ratio', 'অরিয়েন্টেশন / আসপেক্ট রেশিও');
  _L('f_style', 'Style', 'Style', 'স্টাইল');
  _L('f_visual_language', 'Visual language', 'Visual language', 'ভিজ্যুয়াল ভাষা');
  _L('f_composition', 'Composition', 'Composition', 'কম্পোজিশন');
  _L('f_line_weight', 'Line weight', 'Line weight', 'লাইনের পুরুত্ব');
  _L('f_palette', 'Colour palette', 'Colour palette', 'রঙের প্যালেট');
  _L('f_shading', 'Shading and texture', 'Shading aur texture', 'শেডিং ও টেক্সচার');
  _L('f_detail', 'Detail level', 'Detail level', 'বিস্তারিত মাত্রা');
  _L('f_use_case', 'Commercial use case', 'Commercial use case', 'বাণিজ্যিক ব্যবহার');
  _L('f_consistency', 'Variation and consistency', 'Variation aur consistency', 'বৈচিত্র্য ও সামঞ্জস্য');
  _L('f_editable', 'Editable shapes', 'Editable shapes', 'সম্পাদনাযোগ্য আকৃতি');
  _L('f_stroke', 'Consistent stroke widths', 'Consistent stroke widths', 'সামঞ্জস্যপূর্ণ স্ট্রোকের প্রস্থ');
  _L('f_colour_consistency', 'Colour consistency', 'Colour consistency', 'রঙের সামঞ্জস্য');
  _L('f_independent', 'Independent elements', 'Independent elements', 'স্বতন্ত্র উপাদান');
  _L('f_modular', 'Modular and reusable', 'Modular aur reusable', 'মডুলার ও পুনঃব্যবহারযোগ্য');
  _L('f_element_count', 'Number of elements', 'Elements ki tadaad', 'উপাদানের সংখ্যা');
  _L('f_grid', 'Grid arrangement', 'Grid arrangement', 'গ্রিড বিন্যাস');
  _L('f_rows', 'Rows', 'Rows', 'সারি');
  _L('f_columns', 'Columns', 'Columns', 'কলাম');
  _L('f_spacing', 'Spacing', 'Spacing', 'ব্যবধান');
  _L('f_scale', 'Visual scale', 'Visual scale', 'ভিজ্যুয়াল স্কেল');
  _L('f_alignment', 'Alignment', 'Alignment', 'সারিবদ্ধকরণ');
  _L('f_transparent', 'Transparent-background requirements', 'Transparent-background requirements', 'স্বচ্ছ ব্যাকগ্রাউন্ডের প্রয়োজনীয়তা');
  _L('f_camera_movement', 'Camera movement', 'Camera movement', 'ক্যামেরা মুভমেন্ট');
  _L('f_video_style', 'Video style', 'Video style', 'ভিডিও স্টাইল');
  _L('f_source_mode', 'Source mode', 'Source mode', 'সোর্স মোড');
  _L('f_loop', 'Loop setting', 'Loop setting', 'লুপ সেটিং');
  _L('f_loop_duration', 'Loop duration (seconds)', 'Loop duration (seconds)', 'লুপের সময়কাল (সেকেন্ড)');
  _L('f_duration', 'Duration (seconds)', 'Duration (seconds)', 'সময়কাল (সেকেন্ড)');
  _L('f_frame_rate', 'Frame rate guidance', 'Frame rate guidance', 'ফ্রেম রেট নির্দেশনা');
  _L('f_resolution', 'Resolution', 'Resolution', 'রেজোলিউশন');
  _L('f_intensity', 'Movement intensity', 'Movement intensity', 'মুভমেন্টের তীব্রতা');
  _L('f_continuity', 'Scene continuity', 'Scene continuity', 'দৃশ্যের ধারাবাহিকতা');
  _L('f_motion_direction', 'Motion direction', 'Motion direction', 'গতির দিক');
  _L('f_anim_style', 'Animation style', 'Animation style', 'অ্যানিমেশন স্টাইল');
  _L('f_timing', 'Timing and duration', 'Timing aur duration', 'টাইমিং ও সময়কাল');
  _L('f_easing', 'Easing', 'Easing', 'ইজিং');
  _L('f_interaction', 'Interaction', 'Interaction', 'ইন্টারঅ্যাকশন');
  _L('f_responsive', 'Responsive layout', 'Responsive layout', 'রেসপন্সিভ লেআউট');
  _L('f_layering', 'Layering', 'Layering', 'লেয়ারিং');
  _L('f_performance', 'Performance', 'Performance', 'পারফরম্যান্স');
  _L('f_browser_compat', 'Browser compatibility', 'Browser compatibility', 'ব্রাউজার সামঞ্জস্য');
  _L('f_reduced_motion', 'Reduced-motion accessibility', 'Reduced-motion accessibility', 'Reduced-motion অ্যাক্সেসিবিলিটি');
  _L('f_architecture', 'Animation architecture', 'Animation architecture', 'অ্যানিমেশন আর্কিটেকচার');
  _L('on', 'On', 'On', 'চালু');
  _L('off', 'Off', 'Off', 'বন্ধ');
  _L('auto', 'Auto', 'Auto', 'অটো');
  _L('custom', 'Custom', 'Custom', 'কাস্টম');
  _L('recommended_by_ai', 'Recommended by AI', 'AI ne recommend kiya', 'AI সুপারিশ করেছে');
  _L('override_note', 'You can change any AI recommendation.', 'Aap koi bhi AI recommendation badal sakte hain.', 'যেকোনো AI সুপারিশ আপনি বদলাতে পারেন।');
  _L('info_default', 'Short explanation for this control.', 'Is control ki mukhtasar wazahat.', 'এই নিয়ন্ত্রণের সংক্ষিপ্ত ব্যাখ্যা।');
  _L('legacy_open', 'Open the classic Unique Concept view for this asset.', 'Is asset ke liye classic Unique Concept view kholein.', 'এই অ্যাসেটের জন্য ক্লাসিক Unique Concept ভিউ খুলুন।');
  _L('close', 'Close', 'Band karein', 'বন্ধ করুন');
  _L('or', 'or', 'ya', 'অথবা');
  _L('step_of', 'Step {n} of 10', 'Step {n} of 10', '১০-এর মধ্যে {n} নম্বর ধাপ');

  /* ------------------------------------------------------------------ */
  /* Option tables — every option value carries en / roman / bn labels,  */
  /* registered into SL_LCS_TEXTS as opt_<value>.                        */
  /* ------------------------------------------------------------------ */
  function regOpts(list) {
    list.forEach(function (o) { _L('opt_' + o[0], o[1], o[2], o[3]); });
    return list.map(function (o) { return o[0]; });
  }

  var OUTPUT_TYPES = regOpts([
    ['photography', 'Photography', 'Photography', 'ফটোগ্রাফি'],
    ['illustration', 'Illustration', 'Illustration', 'ইলাস্ট্রেশন'],
    ['vector', 'Vector', 'Vector', 'ভেক্টর'],
    ['png', 'PNG (transparent)', 'PNG (transparent)', 'PNG (স্বচ্ছ)'],
    ['video', 'Video', 'Video', 'ভিডিও'],
    ['html-animation', 'HTML Animation', 'HTML Animation', 'HTML অ্যানিমেশন']
  ]);

  var PHOTO_ANGLES = regOpts([ /* 11 — spec §3A */
    ['eye-level', 'Eye-level', 'Eye-level', 'আই-লেভেল'],
    ['high-angle', 'High-angle', 'High-angle', 'উঁচু অ্যাঙ্গেল'],
    ['low-angle', 'Low-angle', 'Low-angle', 'নিচু অ্যাঙ্গেল'],
    ['top-down', 'Top-down', 'Top-down', 'উপর থেকে'],
    ['birds-eye', "Bird's-eye view", "Bird's-eye view", 'পাখির চোখের ভিউ'],
    ['worms-eye', "Worm's-eye view", "Worm's-eye view", 'নিচ থেকে উপরের ভিউ'],
    ['three-quarter', 'Three-quarter view', 'Three-quarter view', 'থ্রি-কোয়ার্টার ভিউ'],
    ['side', 'Side view', 'Side view', 'পাশের ভিউ'],
    ['front', 'Front view', 'Front view', 'সামনের ভিউ'],
    ['back', 'Back view', 'Back view', 'পেছনের ভিউ'],
    ['pov', 'POV / first-person', 'POV / first-person', 'POV / প্রথম ব্যক্তি']
  ]);
  var PHOTO_FRAMINGS = regOpts([ /* 9 */
    ['extreme-close-up', 'Extreme close-up', 'Extreme close-up', 'চরম ক্লোজ-আপ'],
    ['close-up', 'Close-up', 'Close-up', 'ক্লোজ-আপ'],
    ['medium-shot', 'Medium shot', 'Medium shot', 'মাঝারি শট'],
    ['full-shot', 'Full shot', 'Full shot', 'পূর্ণ শট'],
    ['wide-shot', 'Wide shot', 'Wide shot', 'ওয়াইড শট'],
    ['macro', 'Macro', 'Macro', 'ম্যাক্রো'],
    ['flat-lay', 'Flat lay', 'Flat lay', 'ফ্ল্যাট লে'],
    ['environmental-portrait', 'Environmental portrait', 'Environmental portrait', 'পরিবেশগত প্রতিকৃতি'],
    ['product-focused', 'Product-focused composition', 'Product-focused composition', 'পণ্য-কেন্দ্রিক কম্পোজিশন']
  ]);
  var PHOTO_DIRECTIONS = regOpts([ /* 8 */
    ['commercial', 'Commercial photography', 'Commercial photography', 'বাণিজ্যিক ফটোগ্রাফি'],
    ['conceptual', 'Conceptual photography', 'Conceptual photography', 'ধারণাগত ফটোগ্রাফি'],
    ['lifestyle', 'Lifestyle photography', 'Lifestyle photography', 'লাইফস্টাইল ফটোগ্রাফি'],
    ['editorial', 'Editorial-style composition', 'Editorial-style composition', 'সম্পাদকীয় ধাঁচের কম্পোজিশন'],
    ['minimalist-product', 'Minimalist product photography', 'Minimalist product photography', 'মিনিমালিস্ট পণ্য ফটোগ্রাফি'],
    ['advertising', 'Advertising composition', 'Advertising composition', 'বিজ্ঞাপন কম্পোজিশন'],
    ['studio', 'Professional studio photography', 'Professional studio photography', 'পেশাদার স্টুডিও ফটোগ্রাফি'],
    ['natural-lifestyle', 'Natural lifestyle scenes', 'Natural lifestyle scenes', 'প্রাকৃতিক লাইফস্টাইল দৃশ্য']
  ]);
  var LIGHTINGS = regOpts([
    ['natural-soft', 'Natural soft light', 'Natural soft light', 'প্রাকৃতিক নরম আলো'],
    ['studio-softbox', 'Studio softbox', 'Studio softbox', 'স্টুডিও সফটবক্স'],
    ['bright-even', 'Bright, even light', 'Bright, even light', 'উজ্জ্বল, সমান আলো'],
    ['dramatic', 'Dramatic directional light', 'Dramatic directional light', 'নাটকীয় দিকনির্দেশক আলো'],
    ['golden-hour', 'Golden-hour warmth', 'Golden-hour warmth', 'গোল্ডেন-আওয়ার উষ্ণতা'],
    ['diffused', 'Diffused daylight', 'Diffused daylight', 'বিচ্ছুরিত দিনের আলো']
  ]);
  var DOFS = regOpts([
    ['shallow', 'Shallow depth of field', 'Shallow depth of field', 'অগভীর ডেপথ অফ ফিল্ড'],
    ['medium-dof', 'Medium depth of field', 'Medium depth of field', 'মাঝারি ডেপথ অফ ফিল্ড'],
    ['deep', 'Deep depth of field', 'Deep depth of field', 'গভীর ডেপথ অফ ফিল্ড'],
    ['selective-focus', 'Selective focus', 'Selective focus', 'নির্বাচিত ফোকাস']
  ]);
  var BACKGROUNDS = regOpts([
    ['plain-white', 'Plain white', 'Plain white', 'সাদা'],
    ['plain-colour', 'Plain colour', 'Plain colour', 'একরঙা'],
    ['natural', 'Natural setting', 'Natural setting', 'প্রাকৃতিক পরিবেশ'],
    ['blurred', 'Blurred background', 'Blurred background', 'ঝাপসা ব্যাকগ্রাউন্ড'],
    ['studio-grey', 'Studio grey', 'Studio grey', 'স্টুডিও ধূসর'],
    ['contextual', 'Contextual scene', 'Contextual scene', 'প্রাসঙ্গিক দৃশ্য']
  ]);
  var PLACEMENTS = regOpts([
    ['centred', 'Centred', 'Centred', 'কেন্দ্রে'],
    ['rule-of-thirds', 'Rule of thirds', 'Rule of thirds', 'রুল অফ থার্ডস'],
    ['left-copy-space', 'Left, with copy space right', 'Left, copy space right', 'বামে, ডানে কপি স্পেস'],
    ['right-copy-space', 'Right, with copy space left', 'Right, copy space left', 'ডানে, বামে কপি স্পেস'],
    ['bottom-copy-space', 'Bottom, with copy space top', 'Bottom, copy space top', 'নিচে, উপরে কপি স্পেস']
  ]);
  var NEGATIVE_SPACES = regOpts([
    ['none', 'None — subject fills the frame', 'None — subject frame bharta hai', 'কোনোটিই নয় — বিষয় ফ্রেম ভরে'],
    ['small', 'Small', 'Small', 'অল্প'],
    ['generous', 'Generous — lots of copy space', 'Generous — bohat copy space', 'প্রচুর — অনেক কপি স্পেস']
  ]);
  var COLOUR_TREATMENTS = regOpts([
    ['true-to-life', 'True-to-life colours', 'True-to-life colours', 'বাস্তবসম্মত রং'],
    ['warm', 'Warm tones', 'Warm tones', 'উষ্ণ টোন'],
    ['cool', 'Cool tones', 'Cool tones', 'শীতল টোন'],
    ['muted', 'Muted tones', 'Muted tones', 'ম্লান টোন'],
    ['vibrant', 'Vibrant colours', 'Vibrant colours', 'প্রাণবন্ত রং']
  ]);
  var ORIENTATIONS = regOpts([
    ['landscape-16-9', 'Landscape 16:9', 'Landscape 16:9', 'ল্যান্ডস্কেপ ১৬:৯'],
    ['portrait-3-4', 'Portrait 3:4', 'Portrait 3:4', 'পোর্ট্রেট ৩:৪'],
    ['square-1-1', 'Square 1:1', 'Square 1:1', 'বর্গাকার ১:১'],
    ['portrait-9-16', 'Portrait 9:16', 'Portrait 9:16', 'পোর্ট্রেট ৯:১৬']
  ]);
  var ILLU_STYLES = regOpts([
    ['flat', 'Flat illustration', 'Flat illustration', 'ফ্ল্যাট ইলাস্ট্রেশন'],
    ['watercolour', 'Watercolour', 'Watercolour', 'জলরং'],
    ['hand-drawn', 'Hand-drawn', 'Hand-drawn', 'হাতে আঁকা'],
    ['geometric', 'Geometric', 'Geometric', 'জ্যামিতিক'],
    ['minimal-line', 'Minimal line art', 'Minimal line art', 'মিনিমাল লাইন আর্ট'],
    ['textured', 'Textured / grain', 'Textured / grain', 'টেক্সচারযুক্ত'],
    ['3d-render', '3D render style', '3D render style', '3D রেন্ডার স্টাইল'],
    ['vintage', 'Vintage', 'Vintage', 'ভিনটেজ']
  ]);
  var VISUAL_LANGUAGES = regOpts([
    ['clean-premium', 'Clean premium', 'Clean premium', 'পরিষ্কার প্রিমিয়াম'],
    ['playful', 'Playful', 'Playful', 'কৌতুকপূর্ণ'],
    ['elegant', 'Elegant', 'Elegant', 'মার্জিত'],
    ['bold-graphic', 'Bold graphic', 'Bold graphic', 'সাহসী গ্রাফিক'],
    ['soft-editorial', 'Soft editorial', 'Soft editorial', 'নরম সম্পাদকীয়']
  ]);
  var COMPOSITIONS = regOpts([
    ['centred-hero', 'Centred hero subject', 'Centred hero subject', 'কেন্দ্রে প্রধান বিষয়'],
    ['asymmetric', 'Asymmetric balance', 'Asymmetric balance', 'অপ্রতিসম ভারসাম্য'],
    ['grid-pattern', 'Grid / pattern', 'Grid / pattern', 'গ্রিড / প্যাটার্ন'],
    ['diagonal-flow', 'Diagonal flow', 'Diagonal flow', 'তির্যক প্রবাহ'],
    ['layered-depth', 'Layered depth', 'Layered depth', 'স্তরযুক্ত গভীরতা']
  ]);
  var PERSPECTIVES = regOpts([
    ['flat-front', 'Flat front view', 'Flat front view', 'সমতল সামনের ভিউ'],
    ['isometric', 'Isometric', 'Isometric', 'আইসোমেট্রিক'],
    ['three-quarter-illu', 'Three-quarter view', 'Three-quarter view', 'থ্রি-কোয়ার্টার ভিউ'],
    ['top-down-illu', 'Top-down', 'Top-down', 'উপর থেকে'],
    ['side-illu', 'Side view', 'Side view', 'পাশের ভিউ']
  ]);
  var LINE_WEIGHTS = regOpts([
    ['thin', 'Thin lines', 'Thin lines', 'পাতলা লাইন'],
    ['medium-line', 'Medium lines', 'Medium lines', 'মাঝারি লাইন'],
    ['bold', 'Bold lines', 'Bold lines', 'মোটা লাইন'],
    ['varied', 'Varied line weight', 'Varied line weight', 'বৈচিত্র্যময় লাইনের পুরুত্ব']
  ]);
  var PALETTES = regOpts([
    ['warm', 'Warm palette', 'Warm palette', 'উষ্ণ প্যালেট'],
    ['cool', 'Cool palette', 'Cool palette', 'শীতল প্যালেট'],
    ['pastel', 'Pastel palette', 'Pastel palette', 'প্যাস্টেল প্যালেট'],
    ['monochrome', 'Monochrome', 'Monochrome', 'একরঙা'],
    ['vibrant', 'Vibrant palette', 'Vibrant palette', 'প্রাণবন্ত প্যালেট'],
    ['earthy', 'Earthy palette', 'Earthy palette', 'মাটির রঙের প্যালেট']
  ]);
  var SHADINGS = regOpts([
    ['flat-no-shade', 'Flat, no shading', 'Flat, no shading', 'ফ্ল্যাট, শেডিং নেই'],
    ['soft-gradient', 'Soft gradients', 'Soft gradients', 'নরম গ্রেডিয়েন্ট'],
    ['grain-texture', 'Grain / paper texture', 'Grain / paper texture', 'দানাদার / কাগজের টেক্সচার'],
    ['halftone', 'Halftone dots', 'Halftone dots', 'হাফটোন ডট'],
    ['watercolour-wash', 'Watercolour wash', 'Watercolour wash', 'জলরঙের ধোয়া']
  ]);
  var DETAIL_LEVELS = regOpts([
    ['minimal', 'Minimal', 'Minimal', 'ন্যূনতম'],
    ['balanced', 'Balanced', 'Balanced', 'সুষম'],
    ['detailed', 'Highly detailed', 'Highly detailed', 'অত্যন্ত বিস্তারিত']
  ]);
  var VECTOR_STYLES = regOpts([ /* 7 — spec §3C */
    ['flat-vector', 'Flat vector', 'Flat vector', 'ফ্ল্যাট ভেক্টর'],
    ['outline', 'Outline', 'Outline', 'আউটলাইন'],
    ['monoline', 'Monoline', 'Monoline', 'মনোলাইন'],
    ['geometric-vector', 'Geometric', 'Geometric', 'জ্যামিতিক'],
    ['hand-drawn-vector', 'Hand-drawn vector', 'Hand-drawn vector', 'হাতে আঁকা ভেক্টর'],
    ['isometric-vector', 'Isometric', 'Isometric', 'আইসোমেট্রিক'],
    ['minimalist', 'Minimalist', 'Minimalist', 'মিনিমালিস্ট']
  ]);
  var PNG_PRESETS = [4, 6, 9, 12, 16]; /* proposed presets, not fixed limits */
  var PNG_GRIDS = regOpts([
    ['auto-grid', 'Auto — let AI arrange', 'Auto — AI arrange kare', 'অটো — AI সাজাবে'],
    ['rows', 'Neat rows', 'Neat rows', 'পরিপাটি সারি'],
    ['columns', 'Neat columns', 'Neat columns', 'পরিপাটি কলাম'],
    ['grid', 'Even grid', 'Even grid', 'সমান গ্রিড'],
    ['scattered', 'Scattered, organic', 'Scattered, organic', 'ছড়ানো, প্রাকৃতিক'],
    ['diagonal', 'Diagonal flow', 'Diagonal flow', 'তির্যক প্রবাহ']
  ]);
  var SPACINGS = regOpts([
    ['tight', 'Tight', 'Tight', 'ঘন'],
    ['balanced-spacing', 'Balanced', 'Balanced', 'সুষম'],
    ['generous-spacing', 'Generous', 'Generous', 'প্রশস্ত']
  ]);
  var SCALES = regOpts([
    ['uniform', 'Uniform scale', 'Uniform scale', 'একরূপ স্কেল'],
    ['varied-scale', 'Varied scale by importance', 'Varied scale by importance', 'গুরুত্ব অনুযায়ী ভিন্ন স্কেল']
  ]);
  var ALIGNMENTS = regOpts([
    ['aligned-baseline', 'Aligned baseline', 'Aligned baseline', 'সারিবদ্ধ বেসলাইন'],
    ['centred-grid', 'Centred in each cell', 'Centred in each cell', 'প্রতিটি ঘরে কেন্দ্রে'],
    ['top-aligned', 'Top-aligned', 'Top-aligned', 'উপরে সারিবদ্ধ']
  ]);
  var VIDEO_ANGLES = regOpts([ /* 11 — spec §5 */
    ['wide', 'Wide', 'Wide', 'ওয়াইড'],
    ['medium', 'Medium', 'Medium', 'মাঝারি'],
    ['close-up-v', 'Close-up', 'Close-up', 'ক্লোজ-আপ'],
    ['extreme-close-up-v', 'Extreme close-up', 'Extreme close-up', 'চরম ক্লোজ-আপ'],
    ['top-down-v', 'Top-down', 'Top-down', 'উপর থেকে'],
    ['low-angle-v', 'Low-angle', 'Low-angle', 'নিচু অ্যাঙ্গেল'],
    ['high-angle-v', 'High-angle', 'High-angle', 'উঁচু অ্যাঙ্গেল'],
    ['side-v', 'Side view', 'Side view', 'পাশের ভিউ'],
    ['pov-v', 'POV', 'POV', 'POV'],
    ['tracking-v', 'Tracking perspective', 'Tracking perspective', 'ট্র্যাকিং দৃষ্টিকোণ'],
    ['overhead', 'Overhead', 'Overhead', 'ওভারহেড']
  ]);
  var VIDEO_MOVEMENTS = regOpts([ /* 10 — spec §5 */
    ['static', 'Static', 'Static', 'স্থির'],
    ['pan', 'Pan', 'Pan', 'প্যান'],
    ['tilt', 'Tilt', 'Tilt', 'টিল্ট'],
    ['dolly-in', 'Dolly-in', 'Dolly-in', 'ডলি-ইন'],
    ['dolly-out', 'Dolly-out', 'Dolly-out', 'ডলি-আউট'],
    ['tracking-m', 'Tracking', 'Tracking', 'ট্র্যাকিং'],
    ['orbit', 'Orbit', 'Orbit', 'অরবিট'],
    ['crane', 'Crane', 'Crane', 'ক্রেন'],
    ['handheld', 'Handheld', 'Handheld', 'হ্যান্ডহেল্ড'],
    ['slow-push-in', 'Slow push-in', 'Slow push-in', 'ধীর পুশ-ইন']
  ]);
  var VIDEO_STYLES = regOpts([ /* 9 — spec §5 */
    ['commercial-v', 'Commercial', 'Commercial', 'বাণিজ্যিক'],
    ['cinematic', 'Cinematic', 'Cinematic', 'সিনেমাটিক'],
    ['product-showcase', 'Product showcase', 'Product showcase', 'পণ্য প্রদর্শন'],
    ['lifestyle-v', 'Lifestyle', 'Lifestyle', 'লাইফস্টাইল'],
    ['nature', 'Nature', 'Nature', 'প্রকৃতি'],
    ['abstract-motion', 'Abstract motion', 'Abstract motion', 'বিমূর্ত গতি'],
    ['conceptual-v', 'Conceptual video', 'Conceptual video', 'ধারণাগত ভিডিও'],
    ['background-footage', 'Background footage', 'Background footage', 'ব্যাকগ্রাউন্ড ফুটেজ'],
    ['slow-motion', 'Slow-motion sequences', 'Slow-motion sequences', 'স্লো-মোশন']
  ]);
  var VIDEO_SOURCES = regOpts([ /* 4 — spec §5 */
    ['text-to-video', 'Text-to-video', 'Text-to-video', 'টেক্সট-টু-ভিডিও'],
    ['image-to-video', 'Image-to-video', 'Image-to-video', 'ছবি-টু-ভিডিও'],
    ['photo-to-video', 'Real photograph-to-video', 'Real photograph-to-video', 'আসল ছবি-টু-ভিডিও'],
    ['video-to-video', 'Video-to-video (where supported)', 'Video-to-video (jahan supported ho)', 'ভিডিও-টু-ভিডিও (যেখানে সমর্থিত)']
  ]);
  var VIDEO_LOOPS = regOpts([
    ['loopable', 'Loopable', 'Loopable', 'লুপযোগ্য'],
    ['non-loopable', 'Non-loopable', 'Non-loopable', 'লুপযোগ্য নয়'],
    ['seamless', 'Seamless loop', 'Seamless loop', 'নিরবচ্ছিন্ন লুপ']
  ]);
  var HTML_STYLES = regOpts([ /* 11 — spec §6 */
    ['css-keyframes', 'CSS keyframe animations', 'CSS keyframe animations', 'CSS কীফ্রেম অ্যানিমেশন'],
    ['svg-anim', 'SVG animations', 'SVG animations', 'SVG অ্যানিমেশন'],
    ['canvas-anim', 'Canvas animations', 'Canvas animations', 'ক্যানভাস অ্যানিমেশন'],
    ['interactive-html', 'Interactive HTML animations', 'Interactive HTML animations', 'ইন্টারঅ্যাক্টিভ HTML অ্যানিমেশন'],
    ['particles', 'Particle systems', 'Particle systems', 'কণা সিস্টেম'],
    ['geometric-anim', 'Geometric animations', 'Geometric animations', 'জ্যামিতিক অ্যানিমেশন'],
    ['abstract-bg', 'Abstract backgrounds', 'Abstract backgrounds', 'বিমূর্ত ব্যাকগ্রাউন্ড'],
    ['animated-typography', 'Animated typography', 'Animated typography', 'অ্যানিমেটেড টাইপোগ্রাফি'],
    ['loading-anim', 'Loading animations', 'Loading animations', 'লোডিং অ্যানিমেশন'],
    ['ui-motion', 'UI motion graphics', 'UI motion graphics', 'UI মোশন গ্রাফিক্স'],
    ['product-presentation', 'Product-presentation animations', 'Product-presentation animations', 'পণ্য উপস্থাপনা অ্যানিমেশন']
  ]);
  var HTML_LOOPS = regOpts([ /* 5 — spec §6 */
    ['loopable-h', 'Loopable', 'Loopable', 'লুপযোগ্য'],
    ['non-loopable-h', 'Non-loopable', 'Non-loopable', 'লুপযোগ্য নয়'],
    ['seamless-infinite', 'Seamless infinite loop', 'Seamless infinite loop', 'নিরবচ্ছিন্ন অসীম লুপ'],
    ['one-shot', 'One-shot animation', 'One-shot animation', 'একবারের অ্যানিমেশন'],
    ['interactive-loop', 'Interactive animation', 'Interactive animation', 'ইন্টারঅ্যাক্টিভ অ্যানিমেশন']
  ]);
  var BUYER_USE_CASES = regOpts([
    ['', 'None — no specific use case', 'Koi nahi — no specific use case', 'কোনোটি নয় — নির্দিষ্ট কোনো ব্যবহার নেই'],
    ['social-media', 'Social media posts', 'Social media posts', 'সোশ্যাল মিডিয়া পোস্ট'],
    ['website', 'Website / hero visuals', 'Website / hero visuals', 'ওয়েবসাইট / হিরো ভিজ্যুয়াল'],
    ['presentation', 'Presentations / slides', 'Presentations / slides', 'উপস্থাপনা / স্লাইড'],
    ['packaging', 'Packaging / product labels', 'Packaging / product labels', 'প্যাকেজিং / পণ্যের লেবেল'],
    ['print', 'Print / posters', 'Print / posters', 'প্রিন্ট / পোস্টার'],
    ['advertising', 'Advertising / campaigns', 'Advertising / campaigns', 'বিজ্ঞাপন / ক্যাম্পেইন'],
    ['editorial', 'Editorial / articles', 'Editorial / articles', 'সম্পাদকীয় / নিবন্ধ'],
    ['e-commerce', 'E-commerce / product listings', 'E-commerce / product listings', 'ই-কমার্স / পণ্যের তালিকা']
  ]);
  var FRAME_RATES = regOpts([
    ['24fps', '24 fps — cinematic', '24 fps — cinematic', '২৪ fps — সিনেমাটিক'],
    ['25fps', '25 fps — broadcast', '25 fps — broadcast', '২৫ fps — সম্প্রচার'],
    ['30fps', '30 fps — standard', '30 fps — standard', '৩০ fps — মানসম্মত'],
    ['60fps', '60 fps — smooth motion', '60 fps — smooth motion', '৬০ fps — মসৃণ গতি']
  ]);
  var RESOLUTIONS = regOpts([
    ['1080p', 'Full HD 1920×1080', 'Full HD 1920×1080', 'ফুল HD ১৯২০×১০৮০'],
    ['4k', '4K 3840×2160', '4K 3840×2160', '৪K ৩৮৪০×২১৬০'],
    ['720p', 'HD 1280×720', 'HD 1280×720', 'HD ১২৮০×৭২০']
  ]);
  var INTENSITIES = regOpts([
    ['subtle', 'Subtle', 'Subtle', 'সূক্ষ্ম'],
    ['moderate', 'Moderate', 'Moderate', 'মাঝারি'],
    ['dynamic', 'Dynamic', 'Dynamic', 'গতিশীল']
  ]);
  var EASINGS = regOpts([
    ['ease-in-out', 'Ease in-out', 'Ease in-out', 'ইজ ইন-আউট'],
    ['ease-out', 'Ease out', 'Ease out', 'ইজ আউট'],
    ['linear', 'Linear', 'Linear', 'লিনিয়ার'],
    ['spring', 'Spring / bounce', 'Spring / bounce', 'স্প্রিং / বাউন্স']
  ]);
  var BOOL_OPTS = regOpts([
    ['yes', 'Yes', 'Haan', 'হ্যাঁ'],
    ['no', 'No', 'Nahi', 'না']
  ]);

  /* Info-icon help texts (short explanations, 3 languages). */
  _L('info_angle', 'The camera viewpoint. Auto picks the angle that shows the core subject best for the buyer.', 'Camera ka viewpoint. Auto woh angle chunta hai jo buyer ke liye core subject ko behtareen dikhaye.', 'ক্যামেরার দৃষ্টিকোণ। অটো সেই অ্যাঙ্গেল বেছে নেয় যা ক্রেতার জন্য মূল বিষয়টি সবচেয়ে ভালো দেখায়।');
  _L('info_framing', 'How close the camera is to the subject. Close framings suit detail; wide framings suit context and copy space.', 'Camera subject ke kitna qareeb hai. Close framing detail ke liye, wide framing context aur copy space ke liye.', 'ক্যামেরা বিষয়ের কত কাছে। ক্লোজ ফ্রেমিং বিশদ বিবরণের জন্য; ওয়াইড ফ্রেমিং প্রসঙ্গ ও কপি স্পেসের জন্য।');
  _L('info_loop', 'Loopable video ends where it begins, so it can play forever. Non-loopable video has a clear beginning, middle and ending.', 'Loopable video wahin khatam hoti hai jahan shuru hui thi, taake hamesha chal sake. Non-loopable video ki clear shuruat, darmiyan aur ending hoti hai.', 'লুপযোগ্য ভিডিও যেখানে শুরু হয় সেখানেই শেষ হয়, তাই চিরকাল চলতে পারে। লুপযোগ্য নয় এমন ভিডিওর স্পষ্ট শুরু, মাঝ ও শেষ থাকে।');
  _L('info_png_count', 'How many elements the sheet holds. 4, 6, 9, 12 and 16 are suggested presets — you can type any count.', 'Sheet mein kitne elements hon. 4, 6, 9, 12 aur 16 suggested presets hain — aap koi bhi tadaad likh sakte hain.', 'শিটে কতটি উপাদান থাকবে। ৪, ৬, ৯, ১২ ও ১৬ প্রস্তাবিত প্রিসেট — যেকোনো সংখ্যা লিখতে পারেন।');
  _L('info_transparent', 'Generation uses a white background. The background is removed afterwards to make the transparent PNG.', 'Generation mein white background use hota hai. Transparent PNG ke liye background baad mein remove kiya jata hai.', 'তৈরিতে সাদা ব্যাকগ্রাউন্ড ব্যবহার হয়। স্বচ্ছ PNG পেতে পরে ব্যাকগ্রাউন্ড সরানো হয়।');
  _L('info_auto', 'AI Recommended examines the metadata, reference image, buyer use case and concept, then suggests settings. Nothing is random.', 'AI Recommended metadata, reference image, buyer use case aur concept dekh kar settings suggest karta hai. Kuch bhi random nahi.', 'AI Recommended মেটাডেটা, রেফারেন্স ছবি, ক্রেতার ব্যবহার ও ধারণা দেখে সেটিংস সুপারিশ করে। কিছুই এলোমেলো নয়।');
  _L('info_source_mode', 'How the video is produced. Real photograph-to-video and video-to-video only work where the generation tool supports them.', 'Video kaise banaya jayega. Real photograph-to-video aur video-to-video sirf wahan kaam karte hain jahan generation tool support kare.', 'ভিডিও কীভাবে তৈরি হবে। আসল ছবি-টু-ভিডিও ও ভিডিও-টু-ভিডিও শুধু সেখানেই কাজ করে যেখানে জেনারেশন টুল সমর্থন করে।');
  _L('info_reduced_motion', 'Respect the viewer setting that asks for less motion. The animation must stay usable with motion reduced.', 'Viewer ki kam motion wali setting ka ehtiram karein. Motion kam hone par bhi animation usable rehni chahiye.', 'কম গতির জন্য দর্শকের সেটিংকে সম্মান করুন। গতি কমালেও অ্যানিমেশন ব্যবহারযোগ্য থাকতে হবে।');
  _L('info_html_disclaimer', 'This studio writes a coding prompt. It does not promise that the resulting HTML will be accepted by any stock agency.', 'Ye studio aik coding prompt likhta hai. Ye waada nahi karta ke result wala HTML kisi stock agency mein accept hoga.', 'এই স্টুডিও একটি কোডিং প্রম্পট লেখে। এটি প্রতিশ্রুতি দেয় না যে ফলাফলের HTML কোনো স্টক এজেন্সিতে গৃহীত হবে।');

  /* ------------------------------------------------------------------ */
  /* Language + small utilities                                          */
  /* ------------------------------------------------------------------ */
  var LANG_KEY = 'sl_lcs_lang';
  function getLang() {
    try {
      var saved = localStorage.getItem(LANG_KEY);
      if (saved && SL_LCS_TEXTS[saved]) return saved;
      var stored = localStorage.getItem('stockpulse_lang');
      if (stored && SL_LCS_TEXTS[stored]) return stored;
    } catch (e) {}
    var docLang = (document.documentElement && document.documentElement.lang || 'en').slice(0, 2);
    if (docLang === 'bn') return 'bn';
    return 'en';
  }
  function setLang(lang) {
    if (!SL_LCS_TEXTS[lang]) return false;
    try { localStorage.setItem(LANG_KEY, lang); } catch (e) {}
    return true;
  }
  function t(key, vars) {
    var lang = getLang();
    var s = (SL_LCS_TEXTS[lang] && SL_LCS_TEXTS[lang][key]) || SL_LCS_TEXTS.en[key] || key;
    if (vars) {
      Object.keys(vars).forEach(function (k) {
        s = s.split('{' + k + '}').join(String(vars[k]));
      });
    }
    return s;
  }
  function escHtml(s) {
    if (window.esc) { try { return window.esc(s); } catch (e) {} }
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function hasFn(name) { return typeof window[name] === 'function'; }
  function toastMsg(msg) {
    if (hasFn('toast')) { try { window.toast(msg); return; } catch (e) {} }
    var host = document.querySelector('.sl-lcs-toast');
    if (host) { host.textContent = msg; host.classList.add('show'); setTimeout(function () { host.classList.remove('show'); }, 3500); }
  }
  function copyText(text, okMsg) {
    function done() { toastMsg(okMsg || t('copied')); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
    } else { fallbackCopy(text, done); }
  }
  function fallbackCopy(text, done) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); document.body.removeChild(ta); done();
    } catch (e) { toastMsg(t('copy_failed')); }
  }
  function downloadFile(filename, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 500);
  }
  function parseJsonLoose(txt) {
    if (hasFn('parseConceptJson')) { try { var r = window.parseConceptJson(txt); if (r) return r; } catch (e) {} }
    try {
      var a = String(txt).indexOf('{'), b = String(txt).lastIndexOf('}');
      if (a > -1 && b > a) return JSON.parse(String(txt).slice(a, b + 1));
    } catch (e) {}
    return null;
  }
  function csvEscape(v) {
    var s = String(v == null ? '' : v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  /* Custom SVG icons (never emoji as UI icons). */
  var ICONS = {
    info: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.5"/><line x1="8" y1="7.2" x2="8" y2="11" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="8" cy="4.8" r="1.1" fill="currentColor"/></svg>',
    check: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2.5 8.5l3.5 3.5 7-8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    warn: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 2L15 13.5H1z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><line x1="8" y1="6.5" x2="8" y2="10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="8" cy="12" r="1" fill="currentColor"/></svg>',
    copy: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><rect x="5" y="5" width="9" height="9" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M11 5V3.5A1.5 1.5 0 0 0 9.5 2h-6A1.5 1.5 0 0 0 2 3.5v6A1.5 1.5 0 0 0 3.5 11H5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
    download: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 2v8M4.5 6.5L8 10l3.5-3.5M2.5 13.5h11" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    spark: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 1.5l1.8 4.7L14.5 8l-4.7 1.8L8 14.5 6.2 9.8 1.5 8l4.7-1.8z" fill="currentColor"/></svg>',
    image: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><rect x="1.5" y="2.5" width="13" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="5.5" cy="6.5" r="1.4" fill="currentColor"/><path d="M2 12l3.5-3.5 3 3L11 9l3 3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
    video: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><rect x="1.5" y="3.5" width="9" height="9" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10.5 6.5l4-2.5v8l-4-2.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
    code: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M5.5 4L2 8l3.5 4M10.5 4L14 8l-3.5 4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    close: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
  };
  /* Info icon (data-sl-lcs-info="key"): click toggles a short explanation in
     the user's language (texts live in SL_LCS_TEXTS, all 3 languages).
     Own namespace ON PURPOSE — data-sl-info would let stocklensa-info.js
     (SLInfo) attach a SECOND info button next to this one (it runs on every
     language switch) showing the generic fallback text, because LCS keys do
     not exist in SL_INFO_TEXTS. Same lesson as stocklensa-meta.js
     (data-slmeta-info). The popover text is rendered inline, like meta.js. */
  function infoIcon(infoKey) {
    return '<span class="sl-lcs-help"><button type="button" class="sl-lcs-info" data-sl-lcs-info="' + escHtml(infoKey) + '" aria-label="' + escHtml(t('info_default')) + '" aria-expanded="false">' + ICONS.info + '</button>' +
      '<span class="sl-lcs-pop" role="tooltip">' + escHtml(t(infoKey)) + '</span></span>';
  }
  function closeLcsInfoPops() {
    document.querySelectorAll('.sl-lcs-help.open').forEach(function (w) {
      w.classList.remove('open');
      var b = w.querySelector('[data-sl-lcs-info]');
      if (b) b.setAttribute('aria-expanded', 'false');
    });
  }

  /* ------------------------------------------------------------------ */
  /* Guards kept from v2.6.1                                             */
  /* ------------------------------------------------------------------ */
  var GUARD_RULES = [
    'No religious events, festivals, holidays or religious symbols.',
    'No human faces. No hands.',
    'No readable text, letters or numbers, unless the core subject itself is typography or numbers.',
    'No trademarked or copyrighted characters, brands or designs. No watermarks or logos. No alcohol.',
    'The new concept must be about the SAME core subject and the SAME buyer job as the reference — never drift to a related but different subject, theme or occasion.',
    'The prompt must name the core subject in its first sentence.',
    'List exactly 3 concrete differences from the original, each on a DIFFERENT axis (for example 1 = composition/layout, 2 = colour palette, 3 = lighting/mood or motion). Never list two differences on the same axis.'
  ].join('\n');
  var CONCEPT_STOP = { the: 1, and: 1, for: 1, with: 1, from: 1, into: 1, that: 1, this: 1, over: 1, under: 1, your: 1, their: 1, background: 1, design: 1, vector: 1, photo: 1, image: 1, style: 1, concept: 1, modern: 1, clean: 1, abstract: 1 };
  function subjTokens(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/[\s-]+/).filter(function (w) { return w.length > 2 && !CONCEPT_STOP[w]; });
  }
  /* Drift guard — identical logic to v2.6.1 conceptOnSubject; reused when present. */
  function conceptOnSubject(data, r) {
    if (hasFn('conceptOnSubject')) { try { return window.conceptOnSubject(data, r); } catch (e) {} }
    if (!data || !data.core_subject || !data.prompt) return true;
    var toks = subjTokens(data.core_subject);
    if (!toks.length) return true;
    var hay = (String(r.title || '') + ' ' + (r.keywords || []).join(' ')).toLowerCase();
    var p = String(data.prompt).toLowerCase();
    var inAsset = toks.some(function (w) { return hay.indexOf(w) > -1; });
    var inPrompt = toks.filter(function (w) { return p.indexOf(w) > -1; }).length >= Math.max(1, Math.ceil(toks.length / 2));
    return inAsset && inPrompt;
  }
  /* Overlap warning — identical logic to v2.6.1 conceptOverlapWarn. */
  function conceptOverlapWarn(data, r) {
    if (hasFn('conceptOverlapWarn')) { try { return window.conceptOverlapWarn(data, r); } catch (e) {} }
    if (!data || !data.suggested_title || !r || !r.title) return false;
    var a = String(data.suggested_title).toLowerCase().split(/[^a-z0-9]+/).filter(function (w) { return w.length > 2; });
    var b = String(r.title).toLowerCase().split(/[^a-z0-9]+/).filter(function (w) { return w.length > 2; });
    if (!a.length || !b.length) return false;
    var shared = a.filter(function (w) { return b.indexOf(w) > -1; }).length;
    return shared / a.length > 0.6;
  }
  function distinctAxes(diff) {
    if (!Array.isArray(diff) || diff.length < 3) return false;
    var axes = ['composition', 'layout', 'arrangement', 'colour', 'color', 'palette', 'lighting', 'mood', 'motion', 'angle', 'background', 'texture', 'material', 'count', 'perspective', 'style'];
    var seen = {};
    var hits = 0;
    diff.slice(0, 3).forEach(function (d) {
      var s = String(d).toLowerCase();
      for (var i = 0; i < axes.length; i++) {
        if (s.indexOf(axes[i]) > -1 && !seen[axes[i]]) { seen[axes[i]] = 1; hits++; break; }
      }
    });
    return hits >= 3;
  }

  /* ------------------------------------------------------------------ */
  /* Gemini access — reuse the existing API-settings storage.            */
  /* Key: localStorage stockpulse_gemini_key (pool stockpulse_gemini_keys) */
  /* Model: localStorage stockpulse_gemini_model, default                 */
  /* gemini-3.5-flash-lite. The model dropdown values in API settings    */
  /* are the source of truth; this module never invents a model name.    */
  /* ------------------------------------------------------------------ */
  var GEMINI_DEFAULT_MODEL = 'gemini-3.5-flash-lite';
  function getGeminiKey() {
    if (hasFn('getGeminiKey')) { try { return window.getGeminiKey() || ''; } catch (e) {} }
    try {
      var raw = localStorage.getItem('stockpulse_gemini_keys');
      if (raw) { var arr = JSON.parse(raw); if (Array.isArray(arr) && arr.length && arr[0].k) return arr[0].k; }
      return localStorage.getItem('stockpulse_gemini_key') || '';
    } catch (e) { return ''; }
  }
  function getGeminiModel() {
    if (hasFn('getGeminiModel')) { try { return window.getGeminiModel() || GEMINI_DEFAULT_MODEL; } catch (e) {} }
    try { return localStorage.getItem('stockpulse_gemini_model') || GEMINI_DEFAULT_MODEL; } catch (e) { return GEMINI_DEFAULT_MODEL; }
  }
  /* Stronger model for code-heavy work, only if the saved/live list has
     it — otherwise the saved model is used. No silent model swap for
     concept calls: concepts always use the saved model. */
  function getCodeModel() {
    var saved = getGeminiModel();
    try {
      var live = window.GEMINI_LIVE_MODELS;
      if (live && live['gemini-3.8-flash']) return 'gemini-3.8-flash';
      if (window.GEMINI_MODELS && window.GEMINI_MODELS['gemini-3.8-flash']) return 'gemini-3.8-flash';
    } catch (e) {}
    return saved;
  }

  /* Thumbnail fetch — reuse window.fetchThumbB64 (7s timeout, CORS,
     1.5 MB cap, returns {mime, data} or null). Reimplemented faithfully
     below ONLY when the global does not exist. One retry is done by the
     caller (getThumbStrict); a second failure is a hard stop.
     Direct fetch first; on failure fall back to the StockLensa thumbnail
     proxy (GET /v1/thumb on the Market Insights Worker, *.ftcdn.net only,
     same 1.5 MB cap) — the Worker fetches server-side, so a blocked or
     slow direct connection no longer blocks concept generation. */
  function thumbProxyBase() {
    try { return (typeof MI_API !== 'undefined' && MI_API) ? MI_API : ''; } catch (e) { return ''; }
  }
  function fetchThumbB64Local(url) {
    return new Promise(function (resolve) {
      if (!url) return resolve(null);
      function toB64(blob, cb) {
        if (!blob || blob.size > 1500000) return cb(null);
        var fr = new FileReader();
        fr.onload = function () { cb({ mime: blob.type || 'image/jpeg', data: String(fr.result).split(',')[1] }); };
        fr.onerror = function () { cb(null); };
        fr.readAsDataURL(blob);
      }
      function attempt(u, cb) {
        var done = false;
        var t = setTimeout(function () { if (!done) { done = true; cb(null); } }, 7000);
        try {
          fetch(u, { mode: 'cors' }).then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) {
            if (done) return; done = true; clearTimeout(t); toB64(b, cb);
          }).catch(function () { if (done) return; done = true; clearTimeout(t); cb(null); });
        } catch (e) { if (done) return; done = true; clearTimeout(t); cb(null); }
      }
      attempt(url, function (v) {
        if (v) return resolve(v);
        var base = thumbProxyBase();
        if (!base) return resolve(null);
        attempt(base + '/v1/thumb?url=' + encodeURIComponent(url), function (v2) { resolve(v2); });
      });
    });
  }
  function fetchThumb(url) {
    if (hasFn('fetchThumbB64')) { try { return window.fetchThumbB64(url); } catch (e) {} }
    return fetchThumbB64Local(url);
  }
  /* Strict thumbnail rule (FR-LCS-2): retry once, then throw — never a
     silent metadata-only fallback. */
  function getThumbStrict(url) {
    return fetchThumb(url).then(function (img) {
      if (img) return img;
      toastMsg(t('thumb_failed_retry'));
      return fetchThumb(url).then(function (img2) {
        if (img2) return img2;
        var err = new Error(t('thumb_failed'));
        err.code = 'thumb_failed';
        throw err;
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Provider layer — provider-independent AI layer, Gemini adapter.     */
  /* Creative logic is NOT hardcoded into Gemini-specific functions:     */
  /* capabilities call provider operations; the adapter translates them  */
  /* into Gemini calls. Each operation uses a capability-matched model:  */
  /* vision + concept use the saved model; code prompts prefer the       */
  /* stronger saved/live model when available. No new paid provider.     */
  /* ------------------------------------------------------------------ */
  function geminiCallInternal(parts, cfg, timeoutMs, model) {
    var key = getGeminiKey();
    if (!key) { var e = new Error(t('need_key')); e.code = 'no_key'; return Promise.reject(e); }
    var m = model || getGeminiModel();
    var ctrl = null, timer = null, timedOut = false;
    if (typeof AbortController !== 'undefined') {
      ctrl = new AbortController();
      timer = setTimeout(function () { timedOut = true; try { ctrl.abort(); } catch (e2) {} }, timeoutMs || 60000);
    }
    var opts = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: parts }], generationConfig: cfg })
    };
    if (ctrl) opts.signal = ctrl.signal;
    return fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(m) + ':generateContent?key=' + encodeURIComponent(key), opts)
      .then(function (resp) {
        if (timer) clearTimeout(timer);
        if (!resp.ok) { var err = new Error('Gemini HTTP ' + resp.status); err.status = resp.status; throw err; }
        return resp.json();
      })
      .then(function (j) {
        var txt = '';
        try { txt = j.candidates[0].content.parts.map(function (p) { return p.text || ''; }).join(''); } catch (e3) { txt = ''; }
        if (!txt) throw new Error('Gemini returned an empty answer.');
        return { text: txt, model: m };
      })
      .catch(function (e) {
        if (timer) clearTimeout(timer);
        if (timedOut) { var te = new Error('timeout'); te.timeout = true; throw te; }
        throw e;
      });
  }
  /* Call through the existing shared caller when available (key-pool
     failover + retry + cooldown), else the internal caller above.
     Retries the whole call once after a short delay on retryable errors. */
  function providerCall(parts, cfg, timeoutMs, modelOverride) {
    function once() {
      if (hasFn('geminiGenerate') && !modelOverride) {
        try { return window.geminiGenerate(parts, cfg, timeoutMs || 60000); } catch (e) { return Promise.reject(e); }
      }
      return geminiCallInternal(parts, cfg, timeoutMs, modelOverride || getGeminiModel());
    }
    return once().catch(function (e) {
      var retryable = !!e && (e.timeout === true || e.name === 'AbortError' || e.status === undefined || e.status === 429 || e.status === 503 || e.status === 500 || e.status === 502 || e.status === 504);
      if (!retryable) throw e;
      return new Promise(function (res) { setTimeout(res, 2000); }).then(once);
    });
  }

  var geminiProvider = {
    name: 'gemini',
    /* Operation 1 — concept generation (3 concepts, structured JSON). */
    generateConcepts: function (parts, opts) {
      return providerCall(parts, { temperature: 0.7, maxOutputTokens: 2048, responseMimeType: 'application/json' }, 60000);
    },
    /* Operation 2 — image understanding (vision, low temperature). */
    understandImage: function (parts) {
      return providerCall(parts, { temperature: 0.2, maxOutputTokens: 1024, responseMimeType: 'application/json' }, 45000);
    },
    /* Operation 3 — creative direction recommendations. */
    recommendDirection: function (parts) {
      return providerCall(parts, { temperature: 0.4, maxOutputTokens: 1024, responseMimeType: 'application/json' }, 45000);
    },
    /* Operation 4 — production prompt generation (structured JSON). */
    generatePrompt: function (parts, isCode) {
      var model = isCode ? getCodeModel() : null;
      return providerCall(parts, { temperature: 0.5, maxOutputTokens: 2048, responseMimeType: 'application/json' }, 60000, model);
    },
    /* Operation 5 — output validation (local, no API call). */
    validateOutput: function (obj, kind) { return validateOutput(obj, kind); }
  };
  var providers = {
    gemini: geminiProvider,
    active: 'gemini',
    getActive: function () { return providers[providers.active] || geminiProvider; },
    register: function (name, adapter) { providers[name] = adapter; }
  };

  /* ------------------------------------------------------------------ */
  /* Asset payload — full metadata, always sent WITH the thumbnail.      */
  /* ------------------------------------------------------------------ */
  function assetPayload(asset) {
    if (!asset) return null;
    return {
      id: asset.id || asset.asset_id || '',
      title: String(asset.title || ''),
      keywords: (asset.keywords || []).slice(0, 20),
      category: asset.category || '',
      file_type: asset.kind || asset.fileType || asset.type || '',
      downloads: (asset.hasDownloads === false ? null : (asset.downloads || 0)),
      views: asset.views || 0,
      contributor: asset.contributor || asset.author || '',
      country: asset.country || asset.contributorCountry || '',
      upload_date: asset.upload || asset.uploadDate || '',
      adobe_url: asset.url || asset.adobeUrl || '',
      thumbnail_url: asset.thumb || asset.thumbnail || ''
    };
  }
  function assetToText(p) {
    return JSON.stringify({
      title: p.title,
      keywords_most_relevant_first: p.keywords.slice(0, 16),
      asset_type: p.file_type,
      category: p.category,
      downloads: p.downloads,
      views: p.views,
      contributor: p.contributor,
      country: p.country,
      upload_date: p.upload_date
    });
  }

  /* ------------------------------------------------------------------ */
  /* System prompts. Concept work extends the v2.6.1 GEMINI_SYS verbatim */
  /* when it exists; the fallback below restates the same rules in      */
  /* LCS wording so the module still works standalone.                   */
  /* ------------------------------------------------------------------ */
  function conceptSystemPrompt() {
    var base = '';
    if (typeof window.GEMINI_SYS === 'string' && window.GEMINI_SYS) base = window.GEMINI_SYS;
    else base = 'You are a stock-content concept designer for Adobe Stock contributors. You receive ONE top-selling asset (title, keywords, type, category, downloads, upload date and its preview image). Create new, original concepts the contributor can generate and upload.\n\nCORE SUBJECT LOCK: work out the asset\'s CORE SUBJECT, the main thing a buyer types to find it. Every new concept MUST be about that same core subject, for the same buyer job and use case. Never drift to a related but different subject, theme or occasion. The prompt must name the core subject in its first sentence.\n\nADOBE SIMILAR-CONTENT GUARD: the new concept must NOT be a minimal change — no tiny angle shift, no small lighting or colour tweak, no crop or flip, no same character/icon/design repeated. The title and keywords of the new concept MUST differ from the original.\n\nWHAT YOU MAY CHANGE: only the treatment — composition, camera angle or layout, colour palette, lighting, materials and texture, background, and for video the motion. Keep the same asset type.\n\nList exactly 3 concrete differences from the original, each on a DIFFERENT axis (for example 1 = composition/layout, 2 = colour palette, 3 = lighting/mood or motion). Never list two differences on the same axis.\n\nBUYER + CONTRIBUTOR THINKING: state WHO will buy this asset, HOW they will search for it (the exact search words), and WHAT the use case is (social post, packaging, presentation, website, print). State the buyer and the use case clearly in buyer_job.\n\nFILE TYPE STYLE: Photo = hyper-realistic, real-world photography, camera and lens details, natural light, true-to-life colours, studio photography quality. Illustration = clean premium illustration, polished composition, professional finish. Vector = pure vector shapes only, flat fills, clean editable paths, no raster texture, no gradients, no photographic effects. Video/Animation = detailed motion prompt: scene, movement, camera work, seamless loop or intro-action-outro structure, style. PNG = isolated object or set on a pure white background (#FFFFFF), hyper-realistic studio photography quality, true-to-life colours, natural soft lighting, sharp clean edges with no white fringe, no shadow cast on the background, subject fully inside the frame with a small even margin. For PNG, suggested_title and suggested_keywords describe the finished TRANSPARENT PNG asset (for example \'isolated on transparent background\'), while the generation prompt itself specifies a pure white background for easy background removal.';
    return base + '\n\nLCS EXTENSION — RETURN 3 CONCEPTS, NOT 1: output JSON only, exactly {"concepts":[{"core_subject":"...","buyer_job":"...","concept_name":"...","different_from_original":["...","...","..."],"prompt":"...","negative_prompt":"...","suggested_title":"...","suggested_keywords":["..."],"similarity_verdict":"safe"}, ...]} with exactly 3 concepts. Each concept must differ from the original AND from the other two concepts. Each prompt is 90 to 160 words, starts with the core subject, then palette with hex codes, layers and composition, lighting, and for video a short motion timeline. Each suggested_title is an Adobe-ready English title (70-120 characters) that differs from the original title; each suggested_keywords list has up to 20 relevant English keywords for the NEW concept (most relevant first, no root repetition); similarity_verdict is "safe" if the concept clearly differs from the original, or "warning" if it is close.\n\nGUARDS (apply to all 3 concepts):\n' + GUARD_RULES;
  }
  function singleConceptSystemPrompt() {
    var base = '';
    if (typeof window.GEMINI_SYS === 'string' && window.GEMINI_SYS) base = window.GEMINI_SYS;
    else base = conceptSystemPrompt();
    return base + '\n\nGUARDS:\n' + GUARD_RULES;
  }
  function directionSystemPrompt() {
    return 'You are a creative director for Adobe Stock contributors. You receive a chosen concept, the reference asset metadata, the buyer use case and the output type. Recommend the most suitable production settings for that concept — never random settings for variation\'s sake. If two concepts need different camera angles, say so through different recommendations. Return JSON only, exactly {"recommendations":{"<setting_key>":"<one of the allowed values>"},"reasons":{"<setting_key>":"one short sentence why this fits the concept and buyer"}}. Only recommend keys from the allowed list given in the request, and only values from the allowed values given. Keep recommendations practical and commercially sensible.\n\nGUARDS:\n' + GUARD_RULES;
  }
  function promptSystemPrompt(isCode) {
    var base = 'You are a production-prompt writer for Adobe Stock contributors. You receive a chosen concept, the creative direction settings, the output type and the buyer use case. Write ONE detailed, ready-to-use production prompt. Return JSON only, exactly {"subject":"...","creative_objective":"...","buyer_use_case":"...","composition":"...","visual_direction":"...","technical_specs":"...","production_constraints":"...","negative_constraints":"...","final_output_requirements":"...","prompt_text":"...","negative_prompt":"..."}. Every one of the 9 sections is required and must be a non-empty string. prompt_text is the full ready-to-paste prompt (90-200 words for image/video, as detailed as needed for code), starting with the core subject. negative_constraints lists what must NOT appear. Do not promise Adobe Stock acceptance or sales. Do not invent download numbers.\n\nGUARDS:\n' + GUARD_RULES;
    if (isCode) {
      base += '\n\nHTML ANIMATION RULES: the prompt must describe HTML structure, CSS styling, JavaScript behaviour, animation sequence, timing and duration, easing, keyframes, object movement, interaction behaviour, responsive layout, background, layering, performance, browser compatibility and reduced-motion accessibility. Demand clean, self-contained, usable HTML/CSS/JS with no unnecessary external dependencies, responsive rendering, clean code, efficient animation and clear instructions for previewing and exporting. State clearly in final_output_requirements that a prompt or code is NOT an Adobe Stock acceptance guarantee.';
    }
    return base;
  }

  /* ------------------------------------------------------------------ */
  /* Validation — structured JSON outputs, validated before rendering.   */
  /* ------------------------------------------------------------------ */
  var CONCEPT_FIELDS = ['core_subject', 'buyer_job', 'concept_name', 'different_from_original', 'prompt', 'negative_prompt', 'suggested_title', 'suggested_keywords', 'similarity_verdict'];
  var PROMPT_FIELDS = ['subject', 'creative_objective', 'buyer_use_case', 'composition', 'visual_direction', 'technical_specs', 'production_constraints', 'negative_constraints', 'final_output_requirements'];
  function validateConcept(c) {
    if (!c || typeof c !== 'object') return { ok: false, reason: 'not an object' };
    for (var i = 0; i < CONCEPT_FIELDS.length; i++) {
      var f = CONCEPT_FIELDS[i];
      if (f === 'different_from_original' || f === 'suggested_keywords') {
        if (!Array.isArray(c[f]) || !c[f].length) return { ok: false, reason: 'missing ' + f };
      } else if (!c[f] || !String(c[f]).trim()) return { ok: false, reason: 'missing ' + f };
    }
    if (c.different_from_original.length < 3) return { ok: false, reason: 'fewer than 3 differences' };
    if (!distinctAxes(c.different_from_original)) return { ok: false, reason: 'differences not on 3 different axes' };
    return { ok: true };
  }
  function validatePrompt(p) {
    if (!p || typeof p !== 'object') return { ok: false, reason: 'not an object' };
    for (var i = 0; i < PROMPT_FIELDS.length; i++) {
      if (!p[PROMPT_FIELDS[i]] || !String(p[PROMPT_FIELDS[i]]).trim()) return { ok: false, reason: 'missing ' + PROMPT_FIELDS[i] };
    }
    if (!p.prompt_text || !String(p.prompt_text).trim()) return { ok: false, reason: 'missing prompt_text' };
    return { ok: true };
  }
  function validateOutput(obj, kind) {
    if (kind === 'concept') return validateConcept(obj);
    if (kind === 'prompt') return validatePrompt(obj);
    if (kind === 'concepts') {
      if (!obj || !Array.isArray(obj.concepts) || obj.concepts.length !== 3) return { ok: false, reason: 'expected exactly 3 concepts' };
      for (var i = 0; i < 3; i++) {
        var v = validateConcept(obj.concepts[i]);
        if (!v.ok) return { ok: false, reason: 'concept ' + (i + 1) + ': ' + v.reason };
      }
      return { ok: true };
    }
    return { ok: false, reason: 'unknown kind' };
  }

  /* ------------------------------------------------------------------ */
  /* Capability A — Unique Concept (3 concepts at once).                 */
  /* Input rule enforced here: thumbnail + full metadata together,       */
  /* thumbnail failure (after one retry) stops with a plain message.     */
  /* ------------------------------------------------------------------ */
  function buildConceptParts(asset, scratch, outputType, bundleMode, extraText) {
    var userText;
    if (asset) {
      var p = assetPayload(asset);
      userText = 'Original asset (top seller): ' + assetToText(p) +
        '. File type for the new concept: ' + (outputType || p.file_type || 'Photo') + '.' +
        (bundleMode && bundleMode !== 'single' ? ' PNG mode: ' + bundleMode + ' — arrange the subject as a ' + bundleMode + ' the buyer would use together; every element independently usable.' : '') +
        ' Keep the SAME core subject and buyer job; change only composition, palette, lighting, texture and motion.' +
        (extraText ? ' ' + extraText : '');
    } else {
      userText = 'No reference asset (start from scratch). Core subject: ' + (scratch.coreSubject || '') +
        '. Buyer job: ' + (scratch.buyerJob || '') +
        '. File type for the new concept: ' + (outputType || 'Photo') + '.' +
        (extraText ? ' ' + extraText : '');
    }
    return userText;
  }
  function conceptsFromResponse(res, asset) {
    var data = parseJsonLoose(res.text);
    if (!data) return { ok: false, reason: 'unparseable JSON' };
    var v = validateOutput(data, 'concepts');
    if (!v.ok) return { ok: false, reason: v.reason };
    var list = data.concepts.map(function (c) {
      var drift = asset ? !conceptOnSubject(c, asset) : false;
      var overlap = asset ? conceptOverlapWarn(c, asset) : false;
      c._drift = drift;
      c._overlap = overlap;
      if (overlap) c.similarity_verdict = 'warning';
      return c;
    });
    return { ok: true, concepts: list, model: res.model };
  }
  var capabilityUniqueConcept = {
    /* 3 concepts at once. Retries once on invalid/incomplete data.
       For a reference asset the thumbnail is fetched FIRST and the call
       is only made when the thumbnail is in hand. */
    generateThree: function (input) {
      var asset = input.asset || null;
      var userText = buildConceptParts(asset, input.scratch || {}, input.outputType, input.bundleMode, input.extraText);
      function run() {
        var sys = conceptSystemPrompt();
        if (!asset) {
          var parts = [{ text: sys + '\n\n' + userText + ' (No reference image — work from the description above.)' }];
          return providers.getActive().generateConcepts(parts).then(function (res) { return conceptsFromResponse(res, null); });
        }
        return getThumbStrict(asset.thumb || asset.thumbnail || '').then(function (img) {
          var parts = [{ text: sys + '\n\n' + userText + ' A preview image of the original asset is attached: use it to identify the core subject accurately.' }];
          parts.push({ inline_data: { mime_type: img.mime, data: img.data } });
          return providers.getActive().generateConcepts(parts).then(function (res) { return conceptsFromResponse(res, asset); });
        });
      }
      return run().then(function (r) {
        if (r.ok) return r;
        /* One retry with a drift/quality correction note. */
        var parts2 = null;
        var sys = conceptSystemPrompt();
        if (!asset) {
          parts2 = [{ text: sys + '\n\n' + userText + '\n\nCORRECTION: your previous answer was incomplete or invalid JSON. Return exactly 3 complete concepts in the specified JSON format, each with all required fields.' }];
          return providers.getActive().generateConcepts(parts2).then(function (res) { return conceptsFromResponse(res, null); });
        }
        return getThumbStrict(asset.thumb || asset.thumbnail || '').then(function (img) {
          var p2 = [{ text: sys + '\n\n' + userText + ' A preview image of the original asset is attached: use it to identify the core subject accurately.\n\nCORRECTION: your previous answer was incomplete or invalid JSON. Return exactly 3 complete concepts in the specified JSON format, each with all required fields.' }];
          p2.push({ inline_data: { mime_type: img.mime, data: img.data } });
          return providers.getActive().generateConcepts(p2).then(function (res) { return conceptsFromResponse(res, asset); });
        });
      });
    },
    /* Single concept (one asset) — used by bulk generation. Same strict
       thumbnail rule and same v2.6.1 JSON fields as genUniqueConcept. */
    generateOne: function (asset, outputType, bundleMode) {
      var userText = buildConceptParts(asset, {}, outputType, bundleMode, '');
      var sys = singleConceptSystemPrompt();
      return getThumbStrict(asset.thumb || asset.thumbnail || '').then(function (img) {
        var parts = [{ text: sys + '\n\n' + userText + ' A preview image of the original asset is attached: use it to identify the core subject accurately.' }];
        parts.push({ inline_data: { mime_type: img.mime, data: img.data } });
        return providers.getActive().generateConcepts(parts).then(function (res) {
          var data = parseJsonLoose(res.text);
          if (!data) return { ok: false, reason: 'unparseable JSON' };
          var v = validateConcept(data);
          if (!v.ok) return { ok: false, reason: v.reason };
          data._drift = !conceptOnSubject(data, asset);
          data._overlap = conceptOverlapWarn(data, asset);
          if (data._overlap) data.similarity_verdict = 'warning';
          return { ok: true, concept: data, model: res.model };
        });
      });
    }
  };

  /* ------------------------------------------------------------------ */
  /* Capability B — Creative Direction. Auto mode ("AI Recommended")     */
  /* examines metadata, reference image, buyer use case, concept and     */
  /* existing settings; recommendations are shown and overridable.       */
  /* ------------------------------------------------------------------ */
  var PANEL_FIELDS = {
    photography: [
      { key: 'angle', label: 'f_angle', options: PHOTO_ANGLES, info: 'info_angle' },
      { key: 'framing', label: 'f_framing', options: PHOTO_FRAMINGS, info: 'info_framing' },
      { key: 'direction', label: 'f_direction', options: PHOTO_DIRECTIONS },
      { key: 'lighting', label: 'f_lighting', options: LIGHTINGS },
      { key: 'dof', label: 'f_dof', options: DOFS },
      { key: 'background', label: 'f_background', options: BACKGROUNDS },
      { key: 'placement', label: 'f_placement', options: PLACEMENTS },
      { key: 'negativeSpace', label: 'f_negative_space', options: NEGATIVE_SPACES },
      { key: 'colour', label: 'f_colour', options: COLOUR_TREATMENTS },
      { key: 'orientation', label: 'f_orientation', options: ORIENTATIONS }
    ],
    illustration: [
      { key: 'style', label: 'f_style', options: ILLU_STYLES },
      { key: 'visualLanguage', label: 'f_visual_language', options: VISUAL_LANGUAGES },
      { key: 'composition', label: 'f_composition', options: COMPOSITIONS },
      { key: 'perspective', label: 'f_perspective', options: PERSPECTIVES },
      { key: 'lineWeight', label: 'f_line_weight', options: LINE_WEIGHTS },
      { key: 'palette', label: 'f_palette', options: PALETTES },
      { key: 'shading', label: 'f_shading', options: SHADINGS },
      { key: 'background', label: 'f_background', options: BACKGROUNDS },
      { key: 'detail', label: 'f_detail', options: DETAIL_LEVELS },
      { key: 'consistency', label: 'f_consistency', options: ['consistent', 'varied-but-cohesive'].map(function (v) { _L('opt_' + v, v === 'consistent' ? 'Consistent set' : 'Varied but cohesive', v === 'consistent' ? 'Consistent set' : 'Varied but cohesive', v === 'consistent' ? 'সামঞ্জস্যপূর্ণ সেট' : 'বৈচিত্র্যময় কিন্তু সুসংগত'); return v; }) }
    ],
    vector: [
      { key: 'style', label: 'f_style', options: VECTOR_STYLES },
      { key: 'editable', label: 'f_editable', options: BOOL_OPTS },
      { key: 'stroke', label: 'f_stroke', options: BOOL_OPTS },
      { key: 'colourConsistency', label: 'f_colour_consistency', options: BOOL_OPTS },
      { key: 'independent', label: 'f_independent', options: BOOL_OPTS },
      { key: 'modular', label: 'f_modular', options: BOOL_OPTS },
      { key: 'palette', label: 'f_palette', options: PALETTES },
      { key: 'background', label: 'f_background', options: BACKGROUNDS }
    ],
    png: [
      { key: 'elementCount', label: 'f_element_count', options: null, info: 'info_png_count' },
      { key: 'grid', label: 'f_grid', options: PNG_GRIDS },
      { key: 'rows', label: 'f_rows', options: null },
      { key: 'columns', label: 'f_columns', options: null },
      { key: 'spacing', label: 'f_spacing', options: SPACINGS },
      { key: 'scale', label: 'f_scale', options: SCALES },
      { key: 'alignment', label: 'f_alignment', options: ALIGNMENTS },
      { key: 'background', label: 'f_background', options: ['plain-white-png', 'transparent-note'].map(function (v) { _L('opt_' + v, v === 'plain-white-png' ? 'Pure white #FFFFFF at generation' : 'Transparent after background removal', v === 'plain-white-png' ? 'Generation mein pure white #FFFFFF' : 'Background removal ke baad transparent', v === 'plain-white-png' ? 'তৈরিতে বিশুদ্ধ সাদা #FFFFFF' : 'ব্যাকগ্রাউন্ড সরানোর পর স্বচ্ছ'); return v; }), info: 'info_transparent' },
      { key: 'palette', label: 'f_palette', options: PALETTES },
      { key: 'style', label: 'f_style', options: ILLU_STYLES }
    ],
    video: [
      { key: 'angle', label: 'f_angle', options: VIDEO_ANGLES },
      { key: 'movement', label: 'f_camera_movement', options: VIDEO_MOVEMENTS },
      { key: 'style', label: 'f_video_style', options: VIDEO_STYLES },
      { key: 'sourceMode', label: 'f_source_mode', options: VIDEO_SOURCES, info: 'info_source_mode' },
      { key: 'loop', label: 'f_loop', options: VIDEO_LOOPS, info: 'info_loop' },
      { key: 'loopDuration', label: 'f_loop_duration', options: null },
      { key: 'duration', label: 'f_duration', options: null },
      { key: 'frameRate', label: 'f_frame_rate', options: FRAME_RATES },
      { key: 'resolution', label: 'f_resolution', options: RESOLUTIONS },
      { key: 'intensity', label: 'f_intensity', options: INTENSITIES },
      { key: 'continuity', label: 'f_continuity', options: BOOL_OPTS },
      { key: 'lighting', label: 'f_lighting', options: LIGHTINGS },
      { key: 'motionDirection', label: 'f_motion_direction', options: ['left-to-right', 'right-to-left', 'towards-viewer', 'away-from-viewer', 'upward', 'downward'].map(function (v) { _L('opt_' + v, v.replace(/-/g, ' '), v.replace(/-/g, ' '), v.replace(/-/g, ' ')); return v; }) },
      { key: 'background', label: 'f_background', options: BACKGROUNDS }
    ],
    'html-animation': [
      { key: 'animStyle', label: 'f_anim_style', options: HTML_STYLES },
      { key: 'loop', label: 'f_loop', options: HTML_LOOPS, info: 'info_loop' },
      { key: 'architecture', label: 'f_architecture', options: ['css-only', 'css-js', 'svg-js', 'canvas-js'].map(function (v) { _L('opt_' + v, v === 'css-only' ? 'CSS only' : v === 'css-js' ? 'CSS + JavaScript' : v === 'svg-js' ? 'SVG + JavaScript' : 'Canvas + JavaScript', v, v); return v; }) },
      { key: 'timing', label: 'f_timing', options: null },
      { key: 'easing', label: 'f_easing', options: EASINGS },
      { key: 'interaction', label: 'f_interaction', options: BOOL_OPTS },
      { key: 'responsive', label: 'f_responsive', options: BOOL_OPTS },
      { key: 'layering', label: 'f_layering', options: BOOL_OPTS },
      { key: 'performance', label: 'f_performance', options: BOOL_OPTS },
      { key: 'browserCompat', label: 'f_browser_compat', options: BOOL_OPTS },
      { key: 'reducedMotion', label: 'f_reduced_motion', options: BOOL_OPTS, info: 'info_reduced_motion' },
      { key: 'background', label: 'f_background', options: BACKGROUNDS }
    ]
  };
  function defaultSettings(outputType) {
    var d = {
      photography: { angle: 'eye-level', framing: 'medium-shot', direction: 'commercial', lighting: 'natural-soft', dof: 'medium-dof', background: 'plain-white', placement: 'centred', negativeSpace: 'small', colour: 'true-to-life', orientation: 'landscape-16-9' },
      illustration: { style: 'flat', visualLanguage: 'clean-premium', composition: 'centred-hero', perspective: 'flat-front', lineWeight: 'medium-line', palette: 'warm', shading: 'flat-no-shade', background: 'plain-white', detail: 'balanced', consistency: 'consistent' },
      vector: { style: 'flat-vector', editable: 'yes', stroke: 'yes', colourConsistency: 'yes', independent: 'yes', modular: 'yes', palette: 'warm', background: 'plain-white' },
      png: { elementCount: 9, grid: 'auto-grid', rows: 3, columns: 3, spacing: 'balanced-spacing', scale: 'uniform', alignment: 'centred-grid', background: 'plain-white-png', palette: 'warm', style: 'flat' },
      video: { angle: 'wide', movement: 'static', style: 'commercial-v', sourceMode: 'text-to-video', loop: 'seamless', loopDuration: 6, duration: 8, frameRate: '30fps', resolution: '1080p', intensity: 'moderate', continuity: 'yes', lighting: 'natural-soft', motionDirection: 'left-to-right', background: 'plain-white' },
      'html-animation': { animStyle: 'css-keyframes', loop: 'seamless-infinite', architecture: 'css-js', timing: '3s', easing: 'ease-in-out', interaction: 'no', responsive: 'yes', layering: 'yes', performance: 'yes', browserCompat: 'yes', reducedMotion: 'yes', background: 'plain-white' }
    };
    return JSON.parse(JSON.stringify(d[outputType] || d.photography));
  }
  var capabilityCreativeDirection = {
    panelFields: function (outputType) { return PANEL_FIELDS[outputType] || PANEL_FIELDS.photography; },
    defaults: defaultSettings,
    /* Auto mode: Gemini recommends settings for this concept. Only keys
       in the panel and values in the allowed lists are accepted. */
    recommend: function (input) {
      var fields = PANEL_FIELDS[input.outputType] || PANEL_FIELDS.photography;
      var allowed = {};
      fields.forEach(function (f) { if (f.options) allowed[f.key] = f.options; });
      var req = {
        concept: input.concept || null,
        output_type: input.outputType,
        buyer_use_case: input.buyerUseCase || '',
        reference_asset: input.asset ? assetToText(assetPayload(input.asset)) : null,
        existing_settings: input.settings || {},
        allowed_settings: allowed
      };
      var parts = [{ text: directionSystemPrompt() + '\n\nRequest: ' + JSON.stringify(req) }];
      return providers.getActive().recommendDirection(parts).then(function (res) {
        var data = parseJsonLoose(res.text);
        if (!data || !data.recommendations || typeof data.recommendations !== 'object') return { ok: false, reason: 'invalid recommendations' };
        var clean = {}, reasons = {};
        Object.keys(data.recommendations).forEach(function (k) {
          if (allowed[k] && allowed[k].indexOf(data.recommendations[k]) > -1) {
            clean[k] = data.recommendations[k];
            if (data.reasons && data.reasons[k]) reasons[k] = data.reasons[k];
          }
        });
        if (!Object.keys(clean).length) return { ok: false, reason: 'no usable recommendations' };
        return { ok: true, recommendations: clean, reasons: reasons, model: res.model };
      });
    }
  };

  /* ------------------------------------------------------------------ */
  /* Capability C — Production Prompt (structured, 9 sections).          */
  /* ------------------------------------------------------------------ */
  var capabilityProductionPrompt = {
    generate: function (input) {
      var isCode = input.outputType === 'html-animation';
      var isVideo = input.outputType === 'video';
      var isPng = input.outputType === 'png';
      var req = {
        concept: input.concept,
        output_type: input.outputType,
        bundle_mode: input.bundleMode || null,
        direction_settings: input.settings || {},
        buyer_use_case: input.buyerUseCase || '',
        reference_asset: input.asset ? assetToText(assetPayload(input.asset)) : null
      };
      var extra = '';
      if (isPng) extra = ' PNG RULES: generation uses a pure white background (#FFFFFF); the background is removed afterwards to make the transparent PNG. State explicitly that every element is independently usable and describe exactly how the collection is arranged (grid, rows, columns, spacing, alignment). Mode: ' + (input.bundleMode || 'single') + (input.bundleMode !== 'single' ? ', element count ' + ((input.settings || {}).elementCount || '') : '') + '.';
      if (isVideo) extra = ' VIDEO RULES: describe camera movement, shot progression and loop behaviour. Loopable or seamless loop means the ending transitions naturally back into the beginning (start/end continuity). Non-loopable means a meaningful beginning, middle and ending. Do NOT claim the prompt guarantees technical compliance with any video platform.';
      if (isCode) extra = ' HTML RULES: the prompt must instruct the coding model to produce clean, self-contained, usable HTML/CSS/JS with no unnecessary external dependencies.';
      var parts = [{ text: promptSystemPrompt(isCode) + '\n\nRequest: ' + JSON.stringify(req) + extra }];
      function attempt(correction) {
        var p = correction ? [{ text: parts[0].text + correction }] : parts;
        return providers.getActive().generatePrompt(p, isCode).then(function (res) {
          var data = parseJsonLoose(res.text);
          if (!data) return { ok: false, reason: 'unparseable JSON' };
          var v = validatePrompt(data);
          if (!v.ok) return { ok: false, reason: v.reason };
          return { ok: true, prompt: data, model: res.model };
        });
      }
      return attempt(null).then(function (r) {
        if (r.ok) return r;
        return attempt('\n\nCORRECTION: your previous answer was incomplete or invalid. Return the full JSON with ALL 9 required sections non-empty, plus prompt_text and negative_prompt.');
      });
    },
    /* Render the structured prompt as readable text (sections in order). */
    toText: function (p) {
      var labels = { subject: 'Subject', creative_objective: 'Creative objective', buyer_use_case: 'Buyer / use case', composition: 'Composition', visual_direction: 'Visual direction', technical_specs: 'Technical specs', production_constraints: 'Production constraints', negative_constraints: 'Negative constraints', final_output_requirements: 'Final output requirements' };
      var out = [];
      PROMPT_FIELDS.forEach(function (f) { out.push(labels[f] + ': ' + p[f]); });
      out.push('---\n' + (p.prompt_text || ''));
      if (p.negative_prompt) out.push('Negative prompt: ' + p.negative_prompt);
      return out.join('\n\n');
    }
  };

  /* ------------------------------------------------------------------ */
  /* Buyer-focused intelligence — checklists computed from concept data. */
  /* These are quick self-checks, never guarantees.                     */
  /* ------------------------------------------------------------------ */
  function buildChecklists(concept, asset, outputType, bundleMode) {
    var c = concept || {};
    var words = String(c.prompt || '').split(/\s+/).filter(Boolean).length;
    var diffOk = Array.isArray(c.different_from_original) && c.different_from_original.length >= 3 && distinctAxes(c.different_from_original);
    var practical = words >= 60 && words <= 220;
    var differentiated = diffOk && !c._overlap && !c._drift;
    var approach = !!outputType;
    var marketplace = !c._drift && !c._overlap && String(c.prompt || '').length > 40;
    var independent = outputType !== 'png' || bundleMode === 'single' || /independently usable/i.test(String(c.prompt || '') + ' ' + String(c.buyer_job || ''));
    var contributor = [
      { key: 'check_original', pass: diffOk },
      { key: 'check_practical', pass: practical },
      { key: 'check_differentiated', pass: differentiated },
      { key: 'check_approach', pass: approach },
      { key: 'check_marketplace', pass: marketplace }
    ];
    var buyer = [
      { key: 'check_useful', pass: !!(c.buyer_job && String(c.buyer_job).length > 10) },
      { key: 'check_independent', pass: independent },
      { key: 'check_solves_need', pass: !!(c.buyer_job && String(c.buyer_job).length > 10) },
      { key: 'check_organized', pass: outputType !== 'png' || bundleMode === 'single' || /arrang|grid|rows|columns/i.test(String(c.prompt || '')) },
      { key: 'check_flexible', pass: independent },
      { key: 'check_clean', pass: !/watermark|logo|blurry|low resolution/i.test(String(c.prompt || '')) }
    ];
    return { contributor: contributor, buyer: buyer };
  }

  /* ------------------------------------------------------------------ */
  /* Workflow state + mount / render. 10 steps, progressive disclosure,  */
  /* sensible defaults, collapsible advanced controls — never a huge     */
  /* form. The router renders this as the #/studio page content.        */
  /* ------------------------------------------------------------------ */
  function freshState() {
    return {
      step: 1,
      source: 'asset', /* 'asset' | 'scratch' */
      asset: null,
      scratch: { coreSubject: '', buyerJob: '' },
      outputType: 'photography',
      bundleMode: 'single', /* png only: single | bundle | collection */
      mode: 'auto', /* 'auto' | 'custom' */
      settings: defaultSettings('photography'),
      autoRecs: null, /* {recommendations, reasons} */
      autoApplied: false,
      buyerUseCase: '', /* no use case pre-selected — user picks one or leaves None */
      concepts: [],
      conceptsModel: '',
      selectedIdx: -1,
      editedPrompt: '',
      production: null,
      productionModel: '',
      busy: false,
      busyMsg: '',
      error: '',
      notice: ''
    };
  }
  var S = freshState();
  var mountEl = null;
  var lcsEscBound = false;
  var onAssetNeeded = null; /* optional callback set by the integrator */

  function setStep(n) {
    S.step = Math.max(1, Math.min(10, n));
    S.error = '';
    render();
  }
  function stepComplete(n) {
    if (n === 1) return S.source === 'scratch' ? !!(S.scratch.coreSubject.trim() && S.scratch.buyerJob.trim()) : !!S.asset;
    if (n === 2) return !!S.outputType;
    if (n === 3) return S.outputType !== 'png' || !!S.bundleMode;
    if (n === 4) return !!S.mode;
    if (n === 5) return true;
    if (n === 6) return true; /* buyer use case is optional — None is a valid choice */
    if (n === 7) return S.concepts.length === 3;
    if (n === 8) return S.selectedIdx >= 0;
    if (n === 9) return !!S.production;
    if (n === 10) return !!S.production;
    return true;
  }
  function canAdvance() { return stepComplete(S.step); }

  function fieldControl(f, value) {
    var label = '<label class="sl-lcs-flabel" for="slf-' + f.key + '">' + escHtml(t(f.label)) + (f.info ? ' ' + infoIcon(f.info) : '') + '</label>';
    if (!f.options) {
      var num = (f.key === 'elementCount' || f.key === 'rows' || f.key === 'columns' || f.key === 'loopDuration' || f.key === 'duration');
      if (num) {
        var min = f.key === 'elementCount' ? 1 : f.key === 'duration' || f.key === 'loopDuration' ? 2 : 1;
        var max = f.key === 'elementCount' ? 64 : f.key === 'duration' || f.key === 'loopDuration' ? 60 : 12;
        return '<div class="sl-lcs-field">' + label + '<input id="slf-' + f.key + '" class="sl-lcs-input" type="number" min="' + min + '" max="' + max + '" value="' + escHtml(String(value == null ? '' : value)) + '" data-setting="' + f.key + '">' + (f.key === 'elementCount' ? '<div class="sl-lcs-presets">' + PNG_PRESETS.map(function (n) { return '<button type="button" class="sl-lcs-chip' + (Number(value) === n ? ' on' : '') + '" data-preset-count="' + n + '">' + n + '</button>'; }).join('') + '<span class="sl-lcs-muted">' + escHtml(t('info_png_count')) + '</span></div>' : '') + '</div>';
      }
      return '<div class="sl-lcs-field">' + label + '<input id="slf-' + f.key + '" class="sl-lcs-input" type="text" value="' + escHtml(String(value == null ? '' : value)) + '" data-setting="' + f.key + '"></div>';
    }
    var opts = f.options.map(function (v) {
      return '<option value="' + escHtml(v) + '"' + (String(value) === v ? ' selected' : '') + '>' + escHtml(t('opt_' + v)) + '</option>';
    }).join('');
    var rec = S.autoRecs && S.autoRecs.recommendations && S.autoRecs.recommendations[f.key];
    var recBadge = rec ? '<span class="sl-lcs-rec">' + ICONS.spark + ' ' + escHtml(t('ai_recommended')) + ': ' + escHtml(t('opt_' + rec)) + (S.autoRecs.reasons && S.autoRecs.reasons[f.key] ? ' — ' + escHtml(S.autoRecs.reasons[f.key]) : '') + '</span>' : '';
    return '<div class="sl-lcs-field">' + label + '<select id="slf-' + f.key + '" class="sl-lcs-input" data-setting="' + f.key + '">' + opts + '</select>' + recBadge + '</div>';
  }
  function panelHtml() {
    var type = S.outputType;
    var fields = PANEL_FIELDS[type] || PANEL_FIELDS.photography;
    var basic = fields.slice(0, 4), advanced = fields.slice(4);
    var html = '<div class="sl-lcs-panel-grid">' + basic.map(function (f) { return fieldControl(f, S.settings[f.key]); }).join('') + '</div>';
    if (advanced.length) {
      html += '<details class="sl-lcs-details"><summary>' + escHtml(t('advanced')) + ' (' + advanced.length + ')</summary><div class="sl-lcs-panel-grid">' + advanced.map(function (f) { return fieldControl(f, S.settings[f.key]); }).join('') + '</div></details>';
    }
    return html;
  }
  function checklistHtml(titleKey, items) {
    return '<div class="sl-lcs-checklist"><h4>' + escHtml(t(titleKey)) + '</h4><ul>' + items.map(function (it) {
      return '<li class="' + (it.pass ? 'pass' : 'review') + '"><span class="sl-lcs-check-ic">' + (it.pass ? ICONS.check : ICONS.warn) + '</span><span>' + escHtml(t(it.key)) + '</span><span class="sl-lcs-check-state">' + escHtml(t(it.pass ? 'check_pass' : 'check_review')) + '</span></li>';
    }).join('') + '</ul><p class="sl-lcs-muted">' + escHtml(t('checklist_note')) + '</p></div>';
  }
  function conceptCardHtml(c, idx) {
    var sel = S.selectedIdx === idx;
    var lists = buildChecklists(c, S.asset, S.outputType, S.bundleMode);
    var warn = '';
    if (c._drift) warn += '<p class="sl-lcs-warn">' + ICONS.warn + ' ' + escHtml(t('drift_warn')) + '</p>';
    if (c._overlap) warn += '<p class="sl-lcs-warn">' + ICONS.warn + ' ' + escHtml(t('overlap_warn')) + '</p>';
    return '<article class="sl-lcs-concept' + (sel ? ' selected' : '') + '" data-concept-idx="' + idx + '">' +
      '<div class="sl-lcs-concept-head"><h4>' + escHtml(c.concept_name || '') + '</h4>' + (sel ? '<span class="sl-lcs-badge">' + escHtml(t('selected')) + '</span>' : '') + '</div>' +
      '<p class="sl-lcs-muted"><strong>' + escHtml(t('core_subject_out')) + ':</strong> ' + escHtml(c.core_subject || '') + '</p>' +
      '<p><strong>' + escHtml(t('buyer_job_out')) + ':</strong> ' + escHtml(c.buyer_job || '') + '</p>' +
      '<p><strong>' + escHtml(t('diff_label')) + ':</strong></p><ol class="sl-lcs-diff">' + (c.different_from_original || []).map(function (d) { return '<li>' + escHtml(String(d)) + '</li>'; }).join('') + '</ol>' +
      '<label class="sl-lcs-flabel">' + escHtml(t('edit_prompt_label')) + '</label>' +
      '<textarea class="sl-lcs-textarea" rows="5" data-concept-prompt="' + idx + '">' + escHtml(c.prompt || '') + '</textarea>' +
      '<p class="sl-lcs-muted"><strong>' + escHtml(t('negative_prompt')) + ':</strong> ' + escHtml(c.negative_prompt || '') + '</p>' +
      '<p class="sl-lcs-muted"><strong>' + escHtml(t('suggested_title')) + ':</strong> ' + escHtml(c.suggested_title || '') + '</p>' +
      '<p class="sl-lcs-muted"><strong>' + escHtml(t('suggested_keywords')) + ':</strong> ' + escHtml((c.suggested_keywords || []).join(', ')) + '</p>' +
      warn +
      checklistHtml('checklist_contributor', lists.contributor) +
      checklistHtml('checklist_buyer', lists.buyer) +
      '<div class="sl-lcs-row"><button type="button" class="sl-lcs-btn primary" data-action="select-concept" data-idx="' + idx + '">' + (sel ? escHtml(t('selected')) : escHtml(t('select_this'))) + '</button>' +
      '<button type="button" class="sl-lcs-btn" data-action="copy-concept" data-idx="' + idx + '">' + ICONS.copy + ' ' + escHtml(t('copy')) + '</button></div>' +
      '</article>';
  }
  function render() {
    if (!mountEl) return;
    var steps = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    var stepper = '<ol class="sl-lcs-steps">' + steps.map(function (n) {
      return '<li class="' + (n === S.step ? 'active' : '') + (stepComplete(n) ? ' done' : '') + '" data-action="goto-step" data-step="' + n + '"><span class="sl-lcs-step-n">' + n + '</span><span class="sl-lcs-step-l">' + escHtml(t('step_' + n)) + '</span></li>';
    }).join('') + '</ol>';
    var body = '';
    var keyNote = getGeminiKey() ? '' : '<p class="sl-lcs-warn">' + ICONS.warn + ' ' + escHtml(t('key_missing_note')) + '</p>';
    if (S.step === 1) {
      var assetBox = '';
      if (S.source === 'asset') {
        assetBox = S.asset
          ? '<div class="sl-lcs-asset"><img src="' + escHtml(S.asset.thumb || S.asset.thumbnail || '') + '" alt="" class="sl-lcs-thumb"><div><strong>' + escHtml(S.asset.title || S.asset.id || '') + '</strong><br><span class="sl-lcs-muted">' + escHtml((S.asset.keywords || []).slice(0, 8).join(', ')) + '</span></div><button type="button" class="sl-lcs-btn" data-action="clear-asset">' + escHtml(t('close')) + '</button></div>'
          : '<p class="sl-lcs-muted">' + escHtml(t('source_no_asset')) + '</p>';
      } else {
        assetBox = '<div class="sl-lcs-field"><label class="sl-lcs-flabel" for="sl-scratch-subject">' + escHtml(t('core_subject_label')) + '</label><input id="sl-scratch-subject" class="sl-lcs-input" type="text" placeholder="' + escHtml(t('core_subject_ph')) + '" value="' + escHtml(S.scratch.coreSubject) + '" data-scratch="coreSubject"></div>' +
          '<div class="sl-lcs-field"><label class="sl-lcs-flabel" for="sl-scratch-job">' + escHtml(t('buyer_job_label')) + '</label><input id="sl-scratch-job" class="sl-lcs-input" type="text" placeholder="' + escHtml(t('buyer_job_ph')) + '" value="' + escHtml(S.scratch.buyerJob) + '" data-scratch="buyerJob"></div>';
      }
      body = '<h3>' + escHtml(t('source_title')) + '</h3>' +
        '<div class="sl-lcs-choices">' +
        '<button type="button" class="sl-lcs-choice' + (S.source === 'asset' ? ' on' : '') + '" data-action="set-source" data-value="asset"><strong>' + escHtml(t('source_from_asset')) + '</strong><span>' + escHtml(t('source_from_asset_hint')) + '</span></button>' +
        '<button type="button" class="sl-lcs-choice' + (S.source === 'scratch' ? ' on' : '') + '" data-action="set-source" data-value="scratch"><strong>' + escHtml(t('source_scratch')) + '</strong><span>' + escHtml(t('source_scratch_hint')) + '</span></button>' +
        '</div>' + assetBox;
    } else if (S.step === 2) {
      body = '<h3>' + escHtml(t('output_title')) + '</h3><div class="sl-lcs-choices">' + OUTPUT_TYPES.map(function (v) {
        var ic = v === 'video' ? ICONS.video : v === 'html-animation' ? ICONS.code : ICONS.image;
        return '<button type="button" class="sl-lcs-choice' + (S.outputType === v ? ' on' : '') + '" data-action="set-output" data-value="' + escHtml(v) + '">' + ic + ' <strong>' + escHtml(t('opt_' + v)) + '</strong></button>';
      }).join('') + '</div>';
    } else if (S.step === 3) {
      if (S.outputType !== 'png') {
        body = '<h3>' + escHtml(t('step_3')) + '</h3><p class="sl-lcs-muted">' + escHtml(t('bundle_not_applicable')) + '</p>';
      } else {
        body = '<h3>' + escHtml(t('bundle_title')) + '</h3><div class="sl-lcs-choices">' +
          '<button type="button" class="sl-lcs-choice' + (S.bundleMode === 'single' ? ' on' : '') + '" data-action="set-bundle" data-value="single"><strong>' + escHtml(t('bundle_single')) + '</strong><span>' + escHtml(t('bundle_single_hint')) + '</span></button>' +
          '<button type="button" class="sl-lcs-choice' + (S.bundleMode === 'bundle' ? ' on' : '') + '" data-action="set-bundle" data-value="bundle"><strong>' + escHtml(t('bundle_bundle')) + '</strong><span>' + escHtml(t('bundle_bundle_hint')) + '</span></button>' +
          '<button type="button" class="sl-lcs-choice' + (S.bundleMode === 'collection' ? ' on' : '') + '" data-action="set-bundle" data-value="collection"><strong>' + escHtml(t('bundle_collection')) + '</strong><span>' + escHtml(t('bundle_collection_hint')) + '</span></button>' +
          '</div><p class="sl-lcs-note">' + escHtml(t('png_white_note')) + '</p>';
      }
    } else if (S.step === 4) {
      body = '<h3>' + escHtml(t('mode_title')) + '</h3><div class="sl-lcs-choices">' +
        '<button type="button" class="sl-lcs-choice' + (S.mode === 'auto' ? ' on' : '') + '" data-action="set-mode" data-value="auto"><strong>' + ICONS.spark + ' ' + escHtml(t('mode_auto')) + '</strong><span>' + escHtml(t('mode_auto_hint')) + '</span></button>' +
        /* The (i) sits OUTSIDE the choice button on purpose: a <button> inside
           a <button> is invalid HTML — the parser hoists the inner button out,
           which detached it from its .sl-lcs-help wrapper (popover never opened). */
        infoIcon('info_auto') +
        '<button type="button" class="sl-lcs-choice' + (S.mode === 'custom' ? ' on' : '') + '" data-action="set-mode" data-value="custom"><strong>' + escHtml(t('mode_custom')) + '</strong><span>' + escHtml(t('mode_custom_hint')) + '</span></button>' +
        '</div>' +
        (S.mode === 'auto' ? '<div class="sl-lcs-row"><button type="button" class="sl-lcs-btn primary" data-action="apply-auto">' + ICONS.spark + ' ' + escHtml(t('auto_apply')) + '</button></div><p class="sl-lcs-muted">' + escHtml(t('override_note')) + '</p>' : '');
    } else if (S.step === 5) {
      body = '<h3>' + escHtml(t('settings_title')) + ' — ' + escHtml(t('opt_' + S.outputType)) + '</h3>' +
        (S.mode === 'auto' && !S.autoApplied ? '<p class="sl-lcs-note">' + ICONS.spark + ' ' + escHtml(t('mode_auto_hint')) + ' <button type="button" class="sl-lcs-btn small" data-action="apply-auto">' + escHtml(t('auto_apply')) + '</button></p>' : '') +
        panelHtml() +
        (S.outputType === 'png' ? '<p class="sl-lcs-note">' + escHtml(t('png_white_note')) + '</p>' : '') +
        (S.outputType === 'video' ? '<p class="sl-lcs-note">' + escHtml(t('video_no_guarantee')) + '</p>' : '') +
        (S.outputType === 'html-animation' ? '<p class="sl-lcs-note">' + escHtml(t('html_not_acceptance')) + ' ' + infoIcon('info_html_disclaimer') + '</p>' : '');
    } else if (S.step === 6) {
      body = '<h3>' + escHtml(t('buyer_title')) + '</h3><p class="sl-lcs-muted">' + escHtml(t('buyer_hint')) + '</p><div class="sl-lcs-choices">' + BUYER_USE_CASES.map(function (v) {
        return '<button type="button" class="sl-lcs-choice' + (S.buyerUseCase === v ? ' on' : '') + '" data-action="set-buyer" data-value="' + escHtml(v) + '"><strong>' + escHtml(t('opt_' + v)) + '</strong></button>';
      }).join('') + '</div>';
    } else if (S.step === 7) {
      body = '<h3>' + escHtml(t('generate_title')) + '</h3><p class="sl-lcs-muted">' + escHtml(t('generate_hint')) + '</p>' + keyNote +
        '<div class="sl-lcs-row"><button type="button" class="sl-lcs-btn primary" data-action="generate-concepts" ' + (S.busy ? 'disabled' : '') + '>' + ICONS.spark + ' ' + escHtml(S.concepts.length ? t('regenerate') : t('generate_btn')) + '</button></div>' +
        (S.busy ? '<p class="sl-lcs-busy">' + escHtml(S.busyMsg || t('generating')) + '</p>' : '') +
        (S.concepts.length ? '<p class="sl-lcs-muted">' + escHtml(t('pick_best')) + ' — ' + escHtml(t('step_8')) + '</p>' : '');
    } else if (S.step === 8) {
      body = '<h3>' + escHtml(t('review_title')) + '</h3>' +
        (S.concepts.length ? '<div class="sl-lcs-concepts">' + S.concepts.map(function (c, i) { return conceptCardHtml(c, i); }).join('') + '</div>' : '<p class="sl-lcs-muted">' + escHtml(t('no_concepts_yet')) + '</p>');
    } else if (S.step === 9) {
      body = '<h3>' + escHtml(t('prompt_title')) + '</h3><p class="sl-lcs-muted">' + escHtml(t('prompt_hint')) + '</p>' +
        (S.selectedIdx < 0 ? '<p class="sl-lcs-warn">' + escHtml(t('no_concepts_yet')) + '</p>' :
          '<div class="sl-lcs-row"><button type="button" class="sl-lcs-btn primary" data-action="generate-prompt" ' + (S.busy ? 'disabled' : '') + '>' + ICONS.spark + ' ' + escHtml(t('generate_prompt_btn')) + '</button></div>' +
          (S.busy ? '<p class="sl-lcs-busy">' + escHtml(S.busyMsg || t('generating_prompt')) + '</p>' : '') +
          (S.production ? '<label class="sl-lcs-flabel">' + escHtml(t('edit_prompt_label')) + '</label><textarea class="sl-lcs-textarea" rows="10" data-production-edit>' + escHtml(S.editedPrompt || capabilityProductionPrompt.toText(S.production)) + '</textarea>' +
            '<div class="sl-lcs-row"><button type="button" class="sl-lcs-btn" data-action="copy-prompt">' + ICONS.copy + ' ' + escHtml(t('copy')) + '</button></div>' : ''));
    } else if (S.step === 10) {
      /* Flow line = prompt_text ONLY (never the detailed block): Flow Agent
         mode needs one ready-to-paste prompt per line. The detailed block
         lives in its own section below — never flattened into the Flow line. */
      var flowLine = '';
      if (S.production && S.concepts[S.selectedIdx]) {
        var c = S.concepts[S.selectedIdx];
        flowLine = String(S.production.prompt_text || '').replace(/\s+/g, ' ').trim() + ' | ' + (c.concept_name || 'Unique Concept');
      }
      body = '<h3>' + escHtml(t('export_title')) + '</h3><p class="sl-lcs-muted">' + escHtml(t('export_hint')) + '</p>' +
        (S.production
          ? '<label class="sl-lcs-flabel">' + escHtml(t('flow_lines')) + '</label><p class="sl-lcs-muted">' + escHtml(t('flow_lines_hint')) + '</p>' +
            '<textarea class="sl-lcs-textarea" rows="3" readonly>' + escHtml(flowLine) + '</textarea>' +
            '<div class="sl-lcs-row"><button type="button" class="sl-lcs-btn" data-action="copy-flow">' + ICONS.copy + ' ' + escHtml(t('copy')) + '</button>' +
            '<button type="button" class="sl-lcs-btn" data-action="export-prompt" data-format="txt">' + ICONS.download + ' TXT</button>' +
            '<button type="button" class="sl-lcs-btn" data-action="export-prompt" data-format="json">' + ICONS.download + ' JSON</button>' +
            '<button type="button" class="sl-lcs-btn" data-action="export-prompt" data-format="csv">' + ICONS.download + ' CSV</button></div>' +
            '<div style="margin-top:14px"><label class="sl-lcs-flabel">' + escHtml(t('detailed_prompt')) + '</label><textarea class="sl-lcs-textarea" rows="10" readonly>' + escHtml(S.editedPrompt || capabilityProductionPrompt.toText(S.production)) + '</textarea></div>'
          : '<p class="sl-lcs-muted">' + escHtml(t('no_prompt_yet')) + '</p>') +
        '<p class="sl-lcs-note">' + escHtml(t('app_note_no_guarantee')) + '</p>';
    }
    var nav = '<div class="sl-lcs-nav">' +
      (S.step > 1 ? '<button type="button" class="sl-lcs-btn" data-action="goto-step" data-step="' + (S.step - 1) + '">← ' + escHtml(t('back')) + '</button>' : '<span></span>') +
      '<span class="sl-lcs-muted">' + escHtml(t('step_of', { n: S.step })) + '</span>' +
      (S.step < 10 ? '<button type="button" class="sl-lcs-btn primary" data-action="goto-step" data-step="' + (S.step + 1) + '"' + (canAdvance() ? '' : ' disabled') + '>' + escHtml(t('next')) + ' →</button>' : '') +
      '</div>';
    var err = S.error ? '<p class="sl-lcs-error" role="alert">' + escHtml(S.error) + '</p>' : '';
    var notice = S.notice ? '<p class="sl-lcs-note" role="status">' + escHtml(S.notice) + '</p>' : '';
    mountEl.innerHTML = '<div class="sl-lcs">' +
      '<header class="sl-lcs-head"><div class="sl-lcs-head-text"><h2>' + escHtml(t('app_title')) + '</h2><p class="sl-lcs-muted">' + escHtml(t('app_sub')) + '</p></div>' +
      '<div class="sl-lcs-lang" role="group" aria-label="Language">' + ['en', 'roman', 'bn'].map(function (l) { return '<button type="button" class="sl-lcs-chip' + (getLang() === l ? ' on' : '') + '" data-action="set-lang" data-value="' + l + '">' + (l === 'en' ? 'English' : l === 'roman' ? 'Roman Urdu' : 'বাংলা') + '</button>'; }).join('') + '</div></header>' +
      stepper + err + notice + '<section class="sl-lcs-body">' + body + '</section>' + nav +
      '<footer class="sl-lcs-foot"><p class="sl-lcs-muted">' + escHtml(t('app_note_no_guarantee')) + '</p><div class="sl-lcs-toast" aria-live="polite"></div></footer>' +
      '</div>';
  }
  function setBusy(on, msg) {
    S.busy = !!on;
    S.busyMsg = msg || '';
    if (!on) render();
    else {
      var b = mountEl && mountEl.querySelector('.sl-lcs-busy');
      if (b) b.textContent = S.busyMsg;
      var btns = mountEl ? mountEl.querySelectorAll('[data-action="generate-concepts"],[data-action="generate-prompt"]') : [];
      for (var i = 0; i < btns.length; i++) btns[i].disabled = true;
    }
  }
  function doGenerateConcepts() {
    if (!getGeminiKey()) { S.error = t('need_key'); render(); return; }
    if (S.source === 'asset' && !S.asset) { S.error = t('source_no_asset'); render(); return; }
    if (S.source === 'scratch' && (!S.scratch.coreSubject.trim() || !S.scratch.buyerJob.trim())) { S.error = t('source_no_asset'); render(); return; }
    setBusy(true, t('generating'));
    S.error = '';
    capabilityUniqueConcept.generateThree({
      asset: S.source === 'asset' ? S.asset : null,
      scratch: S.scratch,
      outputType: S.outputType,
      bundleMode: S.outputType === 'png' ? S.bundleMode : null,
      extraText: 'Buyer use case: ' + t('opt_' + S.buyerUseCase) + '.'
    }).then(function (r) {
      setBusy(false);
      if (!r.ok) { S.error = t('invalid_output') + ' (' + (r.reason || '') + ')'; render(); return; }
      S.concepts = r.concepts;
      S.conceptsModel = r.model || '';
      S.selectedIdx = 0;
      S.notice = '';
      setStep(8);
    }).catch(function (e) {
      setBusy(false);
      S.error = (e && e.code === 'thumb_failed') ? t('thumb_failed') : (e && e.code === 'no_key') ? t('need_key') : (e && e.message ? e.message : t('error_generic'));
      render();
    });
  }
  function doGeneratePrompt() {
    if (S.selectedIdx < 0 || !S.concepts[S.selectedIdx]) { S.error = t('no_concepts_yet'); render(); return; }
    if (!getGeminiKey()) { S.error = t('need_key'); render(); return; }
    setBusy(true, t('generating_prompt'));
    S.error = '';
    var c = S.concepts[S.selectedIdx];
    var concept = JSON.parse(JSON.stringify(c));
    delete concept._drift; delete concept._overlap;
    if (concept.prompt && S.concepts[S.selectedIdx]._editedPrompt) concept.prompt = S.concepts[S.selectedIdx]._editedPrompt;
    capabilityProductionPrompt.generate({
      concept: concept,
      outputType: S.outputType,
      bundleMode: S.outputType === 'png' ? S.bundleMode : null,
      settings: S.settings,
      buyerUseCase: t('opt_' + S.buyerUseCase),
      asset: S.source === 'asset' ? S.asset : null
    }).then(function (r) {
      setBusy(false);
      if (!r.ok) { S.error = t('invalid_output') + ' (' + (r.reason || '') + ')'; render(); return; }
      S.production = r.prompt;
      S.productionModel = r.model || '';
      S.editedPrompt = capabilityProductionPrompt.toText(r.prompt);
      setStep(10);
    }).catch(function (e) {
      setBusy(false);
      S.error = (e && e.code === 'no_key') ? t('need_key') : (e && e.message ? e.message : t('error_generic'));
      render();
    });
  }
  function doApplyAuto() {
    if (!getGeminiKey()) { S.error = t('need_key'); render(); return; }
    setBusy(true, t('generating'));
    var concept = S.selectedIdx >= 0 && S.concepts[S.selectedIdx] ? S.concepts[S.selectedIdx] : null;
    capabilityCreativeDirection.recommend({
      concept: concept,
      outputType: S.outputType,
      buyerUseCase: t('opt_' + S.buyerUseCase),
      asset: S.source === 'asset' ? S.asset : null,
      settings: S.settings
    }).then(function (r) {
      setBusy(false);
      if (!r.ok) { S.error = t('auto_failed'); render(); return; }
      S.autoRecs = { recommendations: r.recommendations, reasons: r.reasons };
      Object.keys(r.recommendations).forEach(function (k) { S.settings[k] = r.recommendations[k]; });
      S.autoApplied = true;
      S.notice = t('auto_applied');
      setStep(5);
    }).catch(function (e) {
      setBusy(false);
      S.error = (e && e.code === 'no_key') ? t('need_key') : t('auto_failed');
      render();
    });
  }
  function onMountEvent(e) {
    var el = e.target.closest ? e.target.closest('[data-action]') : null;
    if (e.type === 'click') {
      /* Studio (i) icons: toggle this popover, close the others. Early return
         so the click never also triggers the enclosing control (the icon sits
         inside <label>s and, for Auto mode, inside the choice button). */
      var infoBtn = e.target.closest ? e.target.closest('[data-sl-lcs-info]') : null;
      if (infoBtn) {
        e.preventDefault();
        var wrap = infoBtn.closest('.sl-lcs-help');
        var wasOpen = wrap && wrap.classList.contains('open');
        closeLcsInfoPops();
        if (wrap && !wasOpen) {
          wrap.classList.add('open');
          infoBtn.setAttribute('aria-expanded', 'true');
        }
        return;
      }
      /* Click elsewhere inside Studio closes any open info popover. */
      closeLcsInfoPops();
    }
    if (e.type === 'change' || e.type === 'input') {
      var sEl = e.target.closest ? e.target.closest('[data-setting]') : null;
      if (sEl) {
        var k = sEl.getAttribute('data-setting');
        var v = sEl.value;
        if (sEl.type === 'number') v = Number(v);
        S.settings[k] = v;
        if (k === 'elementCount' && S.outputType === 'png') {
          var n = Number(v) || 0;
          var cols = Math.max(1, Math.ceil(Math.sqrt(n)));
          S.settings.columns = cols;
          S.settings.rows = Math.max(1, Math.ceil(n / cols));
        }
        if (S.autoRecs && S.autoRecs.recommendations) delete S.autoRecs.recommendations[k];
        /* Manual change overrides the AI recommendation: remove its badge
           from this field right away (no full re-render, keeps focus). */
        var _recBadge = sEl.parentNode ? sEl.parentNode.querySelector('.sl-lcs-rec') : null;
        if (_recBadge && _recBadge.parentNode) _recBadge.parentNode.removeChild(_recBadge);
        return;
      }
      var scEl = e.target.closest ? e.target.closest('[data-scratch]') : null;
      if (scEl) { S.scratch[scEl.getAttribute('data-scratch')] = scEl.value; return; }
      var cpEl = e.target.closest ? e.target.closest('[data-concept-prompt]') : null;
      if (cpEl) { var ci = Number(cpEl.getAttribute('data-concept-prompt')); if (S.concepts[ci]) S.concepts[ci]._editedPrompt = cpEl.value; return; }
      var peEl = e.target.closest ? e.target.closest('[data-production-edit]') : null;
      if (peEl) { S.editedPrompt = peEl.value; return; }
      return;
    }
    if (e.type === 'click') {
      var preset = e.target.closest ? e.target.closest('[data-preset-count]') : null;
      if (preset) {
        var n2 = Number(preset.getAttribute('data-preset-count'));
        S.settings.elementCount = n2;
        var cols2 = Math.max(1, Math.ceil(Math.sqrt(n2)));
        S.settings.columns = cols2;
        S.settings.rows = Math.max(1, Math.ceil(n2 / cols2));
        render();
        return;
      }
    }
    if (!el || e.type !== 'click') return;
    var action = el.getAttribute('data-action');
    if (action === 'goto-step') { var n = Number(el.getAttribute('data-step')); if (n < S.step || canAdvance()) setStep(n); return; }
    if (action === 'set-lang') { setLang(el.getAttribute('data-value')); render(); return; }
    if (action === 'set-source') { S.source = el.getAttribute('data-value'); S.error = ''; render(); return; }
    if (action === 'clear-asset') { S.asset = null; render(); return; }
    if (action === 'set-output') {
      S.outputType = el.getAttribute('data-value');
      S.settings = defaultSettings(S.outputType);
      S.autoRecs = null; S.autoApplied = false;
      render(); return;
    }
    if (action === 'set-bundle') { S.bundleMode = el.getAttribute('data-value'); if (S.bundleMode === 'single') S.settings.elementCount = 1; else if (S.bundleMode === 'bundle') S.settings.elementCount = 6; else S.settings.elementCount = 9; render(); return; }
    if (action === 'set-mode') { S.mode = el.getAttribute('data-value'); render(); return; }
    if (action === 'apply-auto') { doApplyAuto(); return; }
    if (action === 'set-buyer') { S.buyerUseCase = el.getAttribute('data-value'); render(); return; }
    if (action === 'generate-concepts') { doGenerateConcepts(); return; }
    if (action === 'select-concept') { S.selectedIdx = Number(el.getAttribute('data-idx')); render(); return; }
    if (action === 'copy-concept') {
      var idx = Number(el.getAttribute('data-idx'));
      var c = S.concepts[idx];
      if (c) copyText(c._editedPrompt || c.prompt || '');
      return;
    }
    if (action === 'generate-prompt') { doGeneratePrompt(); return; }
    if (action === 'copy-prompt') { copyText(S.editedPrompt || (S.production ? capabilityProductionPrompt.toText(S.production) : '')); return; }
    if (action === 'copy-flow') {
      var ta = mountEl.querySelector('textarea[readonly]');
      if (ta) copyText(ta.value);
      return;
    }
    if (action === 'export-prompt') {
      var fmt = el.getAttribute('data-format');
      var base = 'lensa-studio-prompt-' + Date.now();
      if (fmt === 'json') downloadFile(base + '.json', JSON.stringify({ concept: S.concepts[S.selectedIdx], production: S.production, model: S.productionModel }, null, 2), 'application/json');
      else if (fmt === 'csv') downloadFile(base + '.csv', 'section,text\n' + PROMPT_FIELDS.map(function (f) { return csvEscape(f) + ',' + csvEscape(S.production[f]); }).join('\n') + '\n' + csvEscape('prompt_text') + ',' + csvEscape(S.production.prompt_text || ''), 'text/csv');
      else downloadFile(base + '.txt', 'FLOW LINES — paste into Google Flow Agent mode as [prompt] | [name]\n' + String((S.production || {}).prompt_text || '').replace(/\s+/g, ' ').trim() + ' | ' + ((S.concepts[S.selectedIdx] || {}).concept_name || 'Unique Concept') + '\n\nDETAILED PROMPT\n' + (S.editedPrompt || capabilityProductionPrompt.toText(S.production)), 'text/plain');
      return;
    }
  }
  function mount(container, opts) {
    var el = typeof container === 'string' ? document.querySelector(container) : container;
    if (!el) throw new Error('LensaStudio.mount: container not found');
    if (opts && opts.asset) S.asset = opts.asset;
    if (opts && opts.outputType) { S.outputType = opts.outputType; S.settings = defaultSettings(opts.outputType); }
    if (opts && opts.onAssetNeeded) onAssetNeeded = opts.onAssetNeeded;
    mountEl = el;
    mountEl.classList.add('sl-lcs-host');
    if (!lcsEscBound) {
      lcsEscBound = true;
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') closeLcsInfoPops();
      });
    }
    mountEl.removeEventListener('click', onMountEvent);
    mountEl.removeEventListener('change', onMountEvent);
    mountEl.removeEventListener('input', onMountEvent);
    mountEl.addEventListener('click', onMountEvent);
    mountEl.addEventListener('change', onMountEvent);
    mountEl.addEventListener('input', onMountEvent);
    render();
    return api;
  }
  function openForAsset(asset, container, opts) {
    S = freshState();
    S.asset = asset || null;
    S.source = asset ? 'asset' : 'scratch';
    if (asset && asset.kind) {
      var map = { Photo: 'photography', Illustration: 'illustration', Vector: 'vector', PNG: 'png', Video: 'video' };
      if (map[asset.kind]) { S.outputType = map[asset.kind]; S.settings = defaultSettings(S.outputType); }
    }
    if (container) return mount(container, opts);
    if (mountEl) { render(); }
    return api;
  }

  /* ------------------------------------------------------------------ */
  /* Selection + bulk + exports (PRD §7.5). This module is the           */
  /* selection owner: checkbox on every asset card + Select All,         */
  /* selection persists across pages, bulk action bar.                   */
  /* ------------------------------------------------------------------ */
  var SEL_STORE_KEY = 'sl_lcs_selection_v1';
  var selIds = [];
  var selAssets = {}; /* id -> last-seen asset object */
  try {
    var savedSel = JSON.parse(sessionStorage.getItem(SEL_STORE_KEY) || '[]');
    if (Array.isArray(savedSel)) selIds = savedSel.filter(function (x) { return typeof x === 'string' || typeof x === 'number'; });
  } catch (e) { selIds = []; }
  function persistSelection() {
    try { sessionStorage.setItem(SEL_STORE_KEY, JSON.stringify(selIds)); } catch (e) {}
  }
  function selectionCount() { return selIds.length; }
  function isSelected(id) { return selIds.indexOf(id) > -1; }
  function toggleSelect(asset) {
    var id = asset.id != null ? asset.id : asset.asset_id;
    if (id == null) return false;
    selAssets[id] = asset;
    var i = selIds.indexOf(id);
    if (i > -1) selIds.splice(i, 1); else selIds.push(id);
    persistSelection();
    syncCardCheckboxes();
    return isSelected(id);
  }
  function selectAll(assets) {
    (assets || []).forEach(function (a) {
      var id = a.id != null ? a.id : a.asset_id;
      if (id == null) return;
      selAssets[id] = a;
      if (selIds.indexOf(id) === -1) selIds.push(id);
    });
    persistSelection();
    syncCardCheckboxes();
  }
  function clearSelection() {
    selIds = [];
    persistSelection();
    syncCardCheckboxes();
  }
  function selectedAssets() {
    return selIds.map(function (id) { return selAssets[id] || null; }).filter(Boolean);
  }
  function syncCardCheckboxes() {
    document.querySelectorAll('[data-sl-select]').forEach(function (cb) {
      var id = cb.getAttribute('data-sl-select');
      var numId = Number(id);
      cb.checked = isSelected(id) || (!isNaN(numId) && isSelected(numId));
    });
    document.querySelectorAll('[data-sl-selected-count]').forEach(function (el) { el.textContent = t('selected_count', { n: selectionCount() }); });
    /* Bulk bar stays visible on every card list (discoverability): the
       user must see Select-all without selecting something first. */
  }
  /* Add a selection checkbox to an asset card element. Call once per
     card after results render; state persists across pages. */
  function attachCardCheckbox(cardEl, asset) {
    if (!cardEl || !asset) return null;
    var id = asset.id != null ? asset.id : asset.asset_id;
    if (id == null) return null;
    selAssets[id] = asset;
    var existing = cardEl.querySelector('[data-sl-select]');
    if (existing) { existing.checked = isSelected(id); return existing; }
    var label = document.createElement('label');
    label.className = 'sl-lcs-select';
    label.title = t('select_asset');
    var cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.setAttribute('data-sl-select', String(id));
    cb.checked = isSelected(id);
    cb.setAttribute('aria-label', t('select_asset') + ' — ' + String(asset.title || id).slice(0, 60));
    cb.addEventListener('click', function (ev) { ev.stopPropagation(); });
    cb.addEventListener('change', function () { toggleSelect(asset); });
    label.appendChild(cb);
    var span = document.createElement('span');
    span.className = 'sl-lcs-select-box';
    span.innerHTML = ICONS.check;
    label.appendChild(span);
    if (cardEl.firstChild) cardEl.insertBefore(label, cardEl.firstChild); else cardEl.appendChild(label);
    return cb;
  }
  /* Bulk action bar HTML (integrator places it above results). Buttons
     call the bulk functions below; counts update via syncCardCheckboxes. */
  function bulkBarHtml() {
    return '<div class="sl-lcs-bulkbar" data-sl-bulk-bar="">' +
      '<span data-sl-selected-count>' + escHtml(t('selected_count', { n: selectionCount() })) + '</span>' +
      '<button type="button" class="sl-lcs-btn" data-sl-bulk-select-all>' + escHtml(t('select_all')) + '</button>' +
      '<button type="button" class="sl-lcs-btn primary" data-sl-bulk-generate>' + ICONS.spark + ' ' + escHtml(t('bulk_generate')) + '</button>' +
      '<button type="button" class="sl-lcs-btn" data-sl-bulk-dl>' + escHtml(t('bulk_dl_previews')) + '</button>' +
      '<button type="button" class="sl-lcs-btn" data-sl-bulk-dl-zip>' + escHtml(t('bulk_dl_zip')) + '</button>' +
      '<button type="button" class="sl-lcs-btn" data-sl-bulk-export data-format="csv">CSV</button>' +
      '<button type="button" class="sl-lcs-btn" data-sl-bulk-export data-format="json">JSON</button>' +
      '<button type="button" class="sl-lcs-btn" data-sl-bulk-export data-format="txt">TXT</button>' +
      '<button type="button" class="sl-lcs-btn" data-sl-bulk-clear>' + escHtml(t('deselect_all')) + '</button>' +
      '<span class="sl-lcs-bulk-progress" data-sl-bulk-progress></span></div>';
  }
  function wireBulkBar(barEl) {
    if (!barEl) return;
    var sa = barEl.querySelector('[data-sl-bulk-select-all]');
    if (sa) sa.addEventListener('click', function () { selectAll(barEl._slAssets || []); });
    var gen = barEl.querySelector('[data-sl-bulk-generate]');
    if (gen) gen.addEventListener('click', function () {
      bulkGenerateConcepts(selectedAssets(), function (p) {
        var pr = barEl.querySelector('[data-sl-bulk-progress]');
        if (pr) pr.textContent = t('bulk_progress', { done: p.done, total: p.total });
      }).then(function (r) {
        var pr = barEl.querySelector('[data-sl-bulk-progress]');
        if (pr) pr.textContent = '';
        if (r.results.length) downloadFile('lensa-studio-bulk-concepts-' + Date.now() + '.txt', buildBulkTxt(r.results, r.failed, r.skippedThumb), 'text/plain');
        toastMsg(t('bulk_done', { ok: r.ok, fail: r.failed.length + r.skippedThumb.length }));
      }).catch(function (e) { toastMsg(e && e.message ? e.message : t('error_generic')); });
    });
    barEl.querySelectorAll('[data-sl-bulk-export]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var assets = selectedAssets();
        if (!assets.length) { toastMsg(t('bulk_none')); return; }
        exportMetadata(assets, btn.getAttribute('data-format'));
      });
    });
    var dl = barEl.querySelector('[data-sl-bulk-dl]');
    if (dl) dl.addEventListener('click', function () { downloadSelectedPreviews(barEl, false); });
    var dlz = barEl.querySelector('[data-sl-bulk-dl-zip]');
    if (dlz) dlz.addEventListener('click', function () { downloadSelectedPreviews(barEl, true); });
    var clr = barEl.querySelector('[data-sl-bulk-clear]');
    if (clr) clr.addEventListener('click', function () { clearSelection(); });
    syncCardCheckboxes();
  }

  /* Bulk Unique Concept: selected assets (or a whole 100-asset page
     passed in), thumbnail + full metadata per asset, chunked in groups
     of 10 with progress + one retry for failures. Thumbnail failure
     skips that asset with a note — never metadata-only. */
  function bulkGenerateConcepts(assets, onProgress) {
    var list = (assets || []).slice();
    if (!list.length) return Promise.reject(new Error(t('bulk_none')));
    if (!getGeminiKey()) return Promise.reject(new Error(t('need_key')));
    var results = [], failed = [], skippedThumb = [];
    var done = 0, total = list.length;
    function progress() { if (onProgress) { try { onProgress({ done: done, total: total }); } catch (e) {} } }
    function runOne(asset, attemptNo) {
      return capabilityUniqueConcept.generateOne(asset).then(function (r) {
        if (r.ok) return { ok: true, asset: asset, concept: r.concept, model: r.model };
        if (attemptNo < 1) return runOne(asset, 1);
        return { ok: false, asset: asset, reason: r.reason };
      }).catch(function (e) {
        if (e && e.code === 'thumb_failed') return { ok: false, skippedThumb: true, asset: asset };
        if (attemptNo < 1) return runOne(asset, 1);
        return { ok: false, asset: asset, reason: e && e.message ? e.message : String(e) };
      });
    }
    function runChunk(chunk) {
      var seq = Promise.resolve();
      chunk.forEach(function (asset) {
        seq = seq.then(function () {
          return runOne(asset, 0).then(function (r) {
            done++;
            progress();
            if (r.ok) results.push(r);
            else if (r.skippedThumb) skippedThumb.push(r);
            else failed.push(r);
          });
        });
      });
      return seq;
    }
    var chain = Promise.resolve();
    for (var i = 0; i < list.length; i += 10) {
      (function (chunk) { chain = chain.then(function () { return runChunk(chunk); }); })(list.slice(i, i + 10));
    }
    return chain.then(function () {
      return { ok: results.length, total: total, results: results, failed: failed, skippedThumb: skippedThumb };
    });
  }
  /* One TXT output with BOTH Flow '[prompt] | [name]' lines AND
     per-asset blocks (prompt + suggested title + keywords + original
     metadata). */
  function buildBulkTxt(results, failed, skippedThumb) {
    var lines = [];
    lines.push('LENSA CREATIVE STUDIO — BULK UNIQUE CONCEPTS');
    lines.push('Generated: ' + new Date().toISOString());
    lines.push('Concepts: ' + results.length + ' | Failed: ' + (failed || []).length + ' | Skipped (thumbnail could not be fetched, never metadata-only): ' + (skippedThumb || []).length);
    lines.push('');
    lines.push('=== FLOW LINES — paste into Google Flow Agent mode as [prompt] | [name] ===');
    results.forEach(function (r) {
      var p = (r.concept._editedPrompt || r.concept.prompt || '').replace(/\s+/g, ' ').trim();
      lines.push(p + ' | ' + (r.concept.concept_name || 'Unique Concept'));
    });
    lines.push('');
    lines.push('=== PER-ASSET CONCEPTS ===');
    results.forEach(function (r, i) {
      var c = r.concept, a = r.asset;
      lines.push('--- ' + (i + 1) + '. ' + (c.concept_name || 'Unique Concept') + ' ---');
      lines.push('Original asset: ' + (a.title || a.id || ''));
      lines.push('Original asset ID: ' + (a.id || a.asset_id || ''));
      lines.push('Original keywords: ' + (a.keywords || []).join(', '));
      lines.push('Original category: ' + (a.category || '') + ' | File type: ' + (a.kind || a.fileType || '') + ' | Downloads: ' + (a.downloads || 0) + ' | Upload date: ' + (a.upload || a.uploadDate || ''));
      lines.push('Core subject (kept): ' + (c.core_subject || ''));
      lines.push('Buyer job: ' + (c.buyer_job || ''));
      lines.push('Different from original: ' + (c.different_from_original || []).join(' ; '));
      lines.push('Prompt: ' + (c._editedPrompt || c.prompt || ''));
      lines.push('Negative prompt: ' + (c.negative_prompt || ''));
      lines.push('Suggested title: ' + (c.suggested_title || ''));
      lines.push('Suggested keywords: ' + (c.suggested_keywords || []).join(', '));
      lines.push('Similarity verdict: ' + (c.similarity_verdict || 'safe') + (c._overlap ? ' (overlap warning)' : '') + (c._drift ? ' (drift warning)' : ''));
      lines.push('');
    });
    if ((failed || []).length) {
      lines.push('=== FAILED (retry these) ===');
      failed.forEach(function (f) { lines.push('- ' + (f.asset.title || f.asset.id || '') + ' — ' + (f.reason || '')); });
      lines.push('');
    }
    if ((skippedThumb || []).length) {
      lines.push('=== SKIPPED — THUMBNAIL COULD NOT BE FETCHED ===');
      skippedThumb.forEach(function (f) { lines.push('- ' + (f.asset.title || f.asset.id || '')); });
      lines.push('');
    }
    lines.push('Note: a concept or prompt is an idea, not a guarantee of Adobe Stock acceptance or sales.');
    return lines.join('\n');
  }

  /* ------------------------------------------------------------------ */
  /* Bulk preview download (B3): each selected asset's preview image,
     direct fetch first, Worker thumbnail proxy (/v1/thumb) on failure
     (same fallback as the Studio thumbnail fetch). Individual files,
     or one .zip (vanilla STORE writer below — no compression, no
     dependency). Failures are reported by asset ID, never silent.    */
  /* ------------------------------------------------------------------ */
  function thumbBlobFor(asset) {
    var url = (asset && (asset.thumb || asset.thumbnail || asset.thumbnail_url)) || '';
    if (!url) return Promise.resolve(null);
    if (typeof window.fetchThumbBlob === 'function') return window.fetchThumbBlob(url);
    return fetch(url, { mode: 'cors' }).then(function (r) { return r.ok ? r.blob() : null; }).catch(function () { return null; });
  }
  function downloadBlobFile(name, blob) {
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url; link.download = name;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(function () { if (URL.revokeObjectURL) URL.revokeObjectURL(url); }, 2000);
  }
  function previewFileName(asset, i) {
    var id = String(asset.id != null ? asset.id : (asset.asset_id || ('asset' + (i + 1))));
    return 'stocklensa-preview-' + id.replace(/[^A-Za-z0-9_-]/g, '') + '.jpg';
  }
  function blobToBytes(blob) {
    if (blob.arrayBuffer) return blob.arrayBuffer().then(function (ab) { return new Uint8Array(ab); });
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(new Uint8Array(fr.result)); };
      fr.onerror = function () { reject(new Error('read failed')); };
      fr.readAsArrayBuffer(blob);
    });
  }
  /* Minimal ZIP writer (STORE, no compression, no dependency):
     local file headers + central directory + end record. */
  var CRC_TABLE = (function () {
    var table = [], c;
    for (var n = 0; n < 256; n++) { c = n; for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); table[n] = c >>> 0; }
    return table;
  })();
  function crc32(bytes) {
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ bytes[i]) & 0xFF];
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function buildZip(files) {
    /* files: [{name, bytes:Uint8Array}] -> Uint8Array (.zip, STORE) */
    var localParts = [], centralParts = [], offset = 0;
    var d = new Date();
    var dosTime = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF;
    var dosDate = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
    files.forEach(function (f) {
      var nameBytes = new TextEncoder().encode(f.name);
      var crc = crc32(f.bytes), size = f.bytes.length;
      var local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true);
      local.setUint16(4, 20, true);
      local.setUint16(6, 0x0800, true);
      local.setUint16(8, 0, true);
      local.setUint16(10, dosTime, true);
      local.setUint16(12, dosDate, true);
      local.setUint32(14, crc, true);
      local.setUint32(18, size, true);
      local.setUint32(22, size, true);
      local.setUint16(26, nameBytes.length, true);
      local.setUint16(28, 0, true);
      localParts.push(new Uint8Array(local.buffer), nameBytes, f.bytes);
      var central = new DataView(new ArrayBuffer(46));
      central.setUint32(0, 0x02014b50, true);
      central.setUint16(4, 20, true);
      central.setUint16(6, 20, true);
      central.setUint16(8, 0x0800, true);
      central.setUint16(10, 0, true);
      central.setUint16(12, dosTime, true);
      central.setUint16(14, dosDate, true);
      central.setUint32(16, crc, true);
      central.setUint32(20, size, true);
      central.setUint32(24, size, true);
      central.setUint16(28, nameBytes.length, true);
      central.setUint16(30, 0, true);
      central.setUint16(32, 0, true);
      central.setUint16(34, 0, true);
      central.setUint16(36, 0, true);
      central.setUint32(38, 0, true);
      central.setUint32(42, offset, true);
      centralParts.push(new Uint8Array(central.buffer), nameBytes);
      offset += 30 + nameBytes.length + size;
    });
    var centralSize = centralParts.reduce(function (s, p) { return s + p.length; }, 0);
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, centralSize, true);
    end.setUint32(16, offset, true);
    var parts = localParts.concat(centralParts);
    parts.push(new Uint8Array(end.buffer));
    var totalLen = parts.reduce(function (s, p) { return s + p.length; }, 0);
    var out = new Uint8Array(totalLen), at = 0;
    parts.forEach(function (p) { out.set(p, at); at += p.length; });
    return out;
  }
  function downloadSelectedPreviews(barEl, asZip) {
    var assets = selectedAssets();
    if (!assets.length) { toastMsg(t('bulk_none')); return Promise.resolve({ ok: 0, total: 0, failed: [] }); }
    var pr = barEl ? barEl.querySelector('[data-sl-bulk-progress]') : null;
    var total = assets.length, done = 0, ok = [], failed = [];
    function progress() { if (pr) pr.textContent = t('bulk_dl_progress', { done: done, total: total }); }
    progress();
    var seq = Promise.resolve();
    assets.forEach(function (asset, i) {
      seq = seq.then(function () {
        return thumbBlobFor(asset).then(function (blob) {
          done++; progress();
          if (blob) ok.push({ asset: asset, blob: blob, name: previewFileName(asset, i) });
          else failed.push(asset);
        });
      });
    });
    return seq.then(function () {
      if (!ok.length) {
        if (pr) pr.textContent = '';
        toastMsg(t('bulk_dl_none'));
        return { ok: 0, total: total, failed: failed };
      }
      var finish = function () {
        if (pr) pr.textContent = '';
        var msg = t('bulk_dl_done', { ok: ok.length, total: total });
        if (failed.length) msg += ' ' + t('bulk_dl_failed_ids', { ids: failed.map(function (a) { return String(a.id != null ? a.id : (a.asset_id || '')); }).join(', ') });
        toastMsg(msg);
        return { ok: ok.length, total: total, failed: failed };
      };
      if (!asZip) {
        ok.forEach(function (f) { downloadBlobFile(f.name, f.blob); });
        return finish();
      }
      var reads = ok.map(function (f) { return blobToBytes(f.blob).then(function (bytes) { return { name: f.name, bytes: bytes }; }); });
      return Promise.all(reads).then(function (files) {
        var zipBytes = buildZip(files);
        var dd = new Date();
        var stamp = dd.getFullYear() + '-' + ('0' + (dd.getMonth() + 1)).slice(-2) + '-' + ('0' + dd.getDate()).slice(-2);
        downloadBlobFile('stocklensa-previews-' + stamp + '.zip', new Blob([zipBytes], { type: 'application/zip' }));
        return finish();
      }).catch(function () {
        if (pr) pr.textContent = '';
        toastMsg(t('error_generic'));
        return { ok: 0, total: total, failed: failed };
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Exports — every export in CSV, JSON and TXT (FR-SEL-4). Metadata    */
  /* fields (FR-SEL-3): asset ID, title, keywords, category, file type,  */
  /* downloads, views, contributor + country, upload date, Adobe URL,    */
  /* thumbnail URL.                                                        */
  /* ------------------------------------------------------------------ */
  var META_FIELDS = ['id', 'title', 'keywords', 'category', 'file_type', 'downloads', 'views', 'contributor', 'country', 'upload_date', 'adobe_url', 'thumbnail_url'];
  function metadataRows(assets) {
    return (assets || []).map(function (a) {
      var p = assetPayload(a) || {};
      return {
        id: p.id, title: p.title, keywords: (p.keywords || []).join(', '),
        category: p.category, file_type: p.file_type, downloads: p.downloads == null ? '' : p.downloads,
        views: p.views || 0, contributor: p.contributor, country: p.country,
        upload_date: p.upload_date, adobe_url: p.adobe_url, thumbnail_url: p.thumbnail_url
      };
    });
  }
  function metadataToCSV(assets) {
    var rows = metadataRows(assets);
    var head = META_FIELDS.map(function (f) { return csvEscape(t('field_' + f)); }).join(',');
    var body = rows.map(function (r) { return META_FIELDS.map(function (f) { return csvEscape(r[f]); }).join(','); }).join('\n');
    return head + '\n' + body;
  }
  function metadataToTXT(assets) {
    var rows = metadataRows(assets);
    return rows.map(function (r, i) {
      return '--- ' + (i + 1) + ' ---\n' + META_FIELDS.map(function (f) { return t('field_' + f) + ': ' + r[f]; }).join('\n');
    }).join('\n\n');
  }
  function exportMetadata(assets, format) {
    var list = assets || [];
    if (!list.length) { toastMsg(t('bulk_none')); return null; }
    var base = 'lensa-studio-metadata-' + Date.now();
    if (format === 'json') { var j = JSON.stringify(metadataRows(list), null, 2); downloadFile(base + '.json', j, 'application/json'); return j; }
    if (format === 'csv') { var c = metadataToCSV(list); downloadFile(base + '.csv', c, 'text/csv'); return c; }
    var txt = metadataToTXT(list); downloadFile(base + '.txt', txt, 'text/plain'); return txt;
  }

  /* ------------------------------------------------------------------ */
  /* Legacy delegation — the v2.6.1 Unique Concept flow stays untouched.  */
  /* ------------------------------------------------------------------ */
  function openLegacyConcept(id) {
    if (hasFn('genUniqueConcept')) { window.genUniqueConcept(id, false); return true; }
    return false;
  }

  /* ------------------------------------------------------------------ */
  /* Public API                                                            */
  /* ------------------------------------------------------------------ */
  var api = {
    version: VERSION,
    mount: mount,
    openForAsset: openForAsset,
    openLegacyConcept: openLegacyConcept,
    getState: function () { return S; },
    reset: function () { S = freshState(); if (mountEl) render(); return api; },
    setLang: setLang,
    getLang: getLang,
    t: t,
    texts: SL_LCS_TEXTS,
    providers: providers,
    capabilities: {
      uniqueConcept: capabilityUniqueConcept,
      creativeDirection: capabilityCreativeDirection,
      productionPrompt: capabilityProductionPrompt
    },
    guards: {
      conceptOnSubject: conceptOnSubject,
      conceptOverlapWarn: conceptOverlapWarn,
      validateOutput: validateOutput,
      rules: GUARD_RULES
    },
    selection: {
      toggle: toggleSelect,
      selectAll: selectAll,
      clear: clearSelection,
      count: selectionCount,
      isSelected: isSelected,
      assets: selectedAssets,
      attachCardCheckbox: attachCardCheckbox,
      sync: syncCardCheckboxes,
      bulkBarHtml: bulkBarHtml,
      wireBulkBar: wireBulkBar
    },
    bulk: {
      generateUniqueConcepts: bulkGenerateConcepts,
      buildBulkTxt: buildBulkTxt,
      downloadPreviews: downloadSelectedPreviews,
      buildZip: buildZip
    },
    exports: {
      metadata: exportMetadata,
      metadataToCSV: metadataToCSV,
      metadataToTXT: metadataToTXT,
      metadataRows: metadataRows,
      download: downloadFile
    },
    options: {
      outputTypes: OUTPUT_TYPES,
      photoAngles: PHOTO_ANGLES,
      photoFramings: PHOTO_FRAMINGS,
      photoDirections: PHOTO_DIRECTIONS,
      illustrationStyles: ILLU_STYLES,
      vectorStyles: VECTOR_STYLES,
      pngPresets: PNG_PRESETS,
      videoAngles: VIDEO_ANGLES,
      videoMovements: VIDEO_MOVEMENTS,
      videoStyles: VIDEO_STYLES,
      videoSources: VIDEO_SOURCES,
      videoLoops: VIDEO_LOOPS,
      htmlStyles: HTML_STYLES,
      htmlLoops: HTML_LOOPS,
      buyerUseCases: BUYER_USE_CASES,
      panelFields: PANEL_FIELDS
    }
  };
  window.LensaStudio = api;
  /* Direct load / reload of #/studio: the router (stocklensa-router.js)
     runs before this module loads, so its mount call is skipped and the
     Studio region stays blank. Mount now if the current route is the
     Studio and the mount point is still empty. */
  try {
    var _slHash = (window.location.hash || '').replace(/^#\/?/, '');
    if (_slHash === 'studio') {
      var _slMount = document.getElementById('slStudioMount');
      if (_slMount && !_slMount.hasChildNodes()) mount('#slStudioMount');
    }
  } catch (e) { /* mount is a nicety on load */ }
})();
