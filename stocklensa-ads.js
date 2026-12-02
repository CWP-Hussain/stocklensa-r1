/* ============================================================================
 * StockLensa R1 — Ad placements (provider OFF until activation)
 * File: stocklensa-ads.js  (NEW module — does not edit any existing file)
 *
 * PRD: STOCKLENSA_PRD_R1.md §10e (FR-ADS-1 to FR-ADS-5).
 *
 * PROVIDER STATE — OFF BY DEFAULT:
 *   window.SL_ADS = { enabled: false, zones: {} }
 *   There are NO zone IDs anywhere in this file. While disabled, every
 *   placement renders empty/hidden: no broken ad boxes, no placeholder
 *   content, no layout shift. Nothing is loaded from any ad network.
 *
 * ACTIVATION (owner decision, after he supplies zone IDs):
 *   1. Owner supplies the zone IDs from his ad-network account.
 *   2. Integrator sets  SL_ADS.enabled = true  and fills SL_ADS.zones
 *      with the supplied IDs (interstitial / banner / bannerBottom /
 *      popunder / native) — never commit real IDs to a public repo without
 *      the owner's say-so; the shipped default stays OFF.
 *   3. Call SLAds.init() again (or reload the page).
 *
 * PLACEMENTS (FR-ADS-1):
 *   - Interstitial after 3 searches, first-visit day 5, daily cap 8.
 *   - In-feed banner after every 6th result card.
 *   - Bottom banner above the footer.
 *   - Popunder, max 1 per session.
 *   - Native "Discover more" unit at the end of results.
 *
 * RELATION TO THE EXISTING AD CODE (index.html, verified):
 *   index.html already carries dormant ad machinery with the provider OFF:
 *     ~4090  const MONETAG = { enabled:false, interstitialZoneId:'', … }
 *     4108   renderAdSlots()            bottom banner (#adBottom, line 1204)
 *     4111   adSlotHtml(kind, idx)      in-feed slot, used at line 1939
 *     4116   armInfeedAds() / 4120 armNativeAds() / 4119 nativeHtml()
 *     4121   showAdModal() / 4129 closeAdModal()  (#adModal, line 1383)
 *     ~4172  noteSearchDone()           counts searches, shows the
 *            interstitial after the free-search allowance, arms popunder
 *     4182   armPopunder()              max 1/session via sessionStorage
 *   This module does NOT replace that code and does NOT touch MONETAG.
 *   It is the R1 placement layer on top of it:
 *     - SLAds.noteSearch() is the single counter the integrator calls
 *       from noteSearchDone() (or from the search-complete path). It owns
 *       the R1 rules (3 searches, day 5, cap 8) and, when enabled, shows
 *       the interstitial through the existing showAdModal() when the
 *       existing MONETAG zone is configured, or through its own shell
 *       when zones come via SL_ADS.zones. When disabled it only counts.
 *     - SLAds.mountInfeed() wraps window.render() (same pattern as
 *       enhancements.js) so in-feed slots survive re-renders; when
 *       disabled the wrapper is a pure pass-through.
 *     - SLAds.mountBottom() drives the existing #adBottom element.
 *     - SLAds.mountNative() / mountPopunder() mirror nativeHtml() /
 *       armPopunder() with SL_ADS-gated loading.
 *   Because MONETAG.enabled stays false until the owner activates it,
 *   the built-in showAdModal()/adSlotHtml() paths stay dormant and this
 *   module cannot double-fire an interstitial: noteSearch() checks
 *   SL_ADS.enabled first and returns early while OFF.
 *
 * QUALITY (FR-ADS-2 / FR-ADS-5):
 *   - Responsive: slot sizes are capped by CSS (stocklensa-ads.css),
 *     mobile 320x50 / 300x250, desktop up to 728x90 / 970x250; slots never
 *     overlap content or controls and never cover the search bar/results.
 *   - No layout shift: a slot takes space ONLY after its creative loads
 *     (.sl-ad-loaded); while disabled or unloaded it is display:none.
 *   - Ads never block search: the interstitial fires only after a search
 *     has completed (900 ms delay, and only when no run is active), the
 *     popunder fires only on a user click, and neither blocks the UI.
 *   - No auto-play sound: creatives are loaded from the provider only;
 *     this module never creates audio/video elements.
 *   - Every active unit carries a visible "Ad" label (FR-ADS-4).
 *
 * NAMESPACE: window.SL_ADS (config) and window.SLAds (API) only.
 * Vanilla JS, no dependencies. No keys, secrets, contact values or
 * engine (actor) names anywhere in this file.
 * ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------- configuration */
  /* Provider OFF. No zone IDs. Fill zones only after the owner activates. */
  window.SL_ADS = {
    enabled: false,
    zones: {
      interstitial: '',
      banner: '',
      bannerBottom: '',
      popunder: '',
      native: ''
    }
  };

  /* R1 placement rules (PRD §10e, FR-ADS-1). */
  var SEARCHES_BEFORE_INTERSTITIAL = 3;
  var FIRST_VISIT_DAY = 5;      /* interstitials start on day 5 */
  var DAILY_CAP = 8;            /* max interstitials per day */
  var INFEED_EVERY = 6;         /* banner after every 6th result card */

  /* localStorage keys (this module's own counters — separate from the
     existing stocklensa_ad_* keys used by index.html). */
  var K_FIRST_SEEN = 'sl_ads_first_seen';
  var K_SINCE = 'sl_ads_since_interstitial';
  var K_DAY = 'sl_ads_day';
  var K_TODAY = 'sl_ads_today';
  var K_POP_DONE = 'sl_ads_pop_done'; /* sessionStorage */

  /* ------------------------------------------------------------ helpers */
  function storeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function storeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function todayKey() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function daysSinceFirstSeen() {
    var first = storeGet(K_FIRST_SEEN);
    var today = new Date().toDateString();
    if (!first) { storeSet(K_FIRST_SEEN, today); return 0; }
    var a = new Date(first), b = new Date(today);
    if (isNaN(a.getTime())) { storeSet(K_FIRST_SEEN, today); return 0; }
    return Math.max(0, Math.round((b - a) / 86400000));
  }
  function searchesSince() { return parseInt(storeGet(K_SINCE) || '0', 10) || 0; }
  function todayCount() {
    if (storeGet(K_DAY) !== todayKey()) { storeSet(K_DAY, todayKey()); storeSet(K_TODAY, '0'); return 0; }
    return parseInt(storeGet(K_TODAY) || '0', 10) || 0;
  }
  function adsOn() { return !!(window.SL_ADS && window.SL_ADS.enabled); }
  function zone(name) {
    var z = (window.SL_ADS && window.SL_ADS.zones) || {};
    return typeof z[name] === 'string' ? z[name].trim() : '';
  }
  /* Same load guard as index.html loadAdScript(): one script per slot. */
  function loadAdScript(url, container) {
    if (!url || !container) return false;
    if (container.dataset && container.dataset.slAdLoaded) return true;
    var s = document.createElement('script');
    s.src = url; s.async = true;
    container.appendChild(s);
    if (container.dataset) container.dataset.slAdLoaded = '1';
    container.classList.add('sl-ad-loaded');
    return true;
  }
  function adLabel() { return '<span class="sl-ad-tag">Ad</span>'; }

  /* ---------------------------------------------------- interstitial */
  function showInterstitial() {
    if (!adsOn()) return false;
    if (todayCount() >= DAILY_CAP) return false;
    storeSet(K_TODAY, String(todayCount() + 1));
    /* Prefer the existing modal (index.html:1383 #adModal /
       #adInterstitialSlot) when its zone is configured there; otherwise
       use this module's own shell with the SL_ADS zone. */
    if (typeof window.showAdModal === 'function' && window.MONETAG && window.MONETAG.interstitialZoneId) {
      try { window.showAdModal(); return true; } catch (e) {}
    }
    var z = zone('interstitial');
    if (!z) return false; /* no zone configured: never show an empty modal */
    var ov = document.getElementById('slAdsInterstitialOverlay');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'slAdsInterstitialOverlay';
      ov.className = 'sl-ad-interstitial-overlay';
      ov.innerHTML = '<div class="sl-ad-interstitial" role="dialog" aria-modal="true" aria-label="Advertisement">' +
        '<button type="button" class="sl-ad-close" data-slads-close aria-label="Close">×</button>' +
        adLabel() + '<div class="sl-ad-body" id="slAdsInterstitialBody"></div></div>';
      document.body.appendChild(ov);
      ov.addEventListener('click', function (e) {
        if (e.target === ov || (e.target.closest && e.target.closest('[data-slads-close]'))) hideInterstitial();
      });
    }
    var body = document.getElementById('slAdsInterstitialBody');
    if (body) loadAdScript(z, body);
    ov.classList.add('open');
    return true;
  }
  function hideInterstitial() {
    var ov = document.getElementById('slAdsInterstitialOverlay');
    if (ov) ov.classList.remove('open');
    if (typeof window.closeAdModal === 'function') { try { window.closeAdModal(); } catch (e) {} }
  }

  /* ------------------------------------------------- search counting */
  /* Integrator call: from noteSearchDone() (index.html ~4172) after a
     search completes, or from the search-complete path. While OFF it only
     counts — no ad is ever shown. */
  function noteSearch() {
    var n = searchesSince() + 1;
    storeSet(K_SINCE, String(n));
    armPopunder();
    if (!adsOn()) return { shown: false, enabled: false, searchesSince: n };
    if (n < SEARCHES_BEFORE_INTERSTITIAL) return { shown: false, enabled: true, searchesSince: n };
    if (daysSinceFirstSeen() < FIRST_VISIT_DAY - 1) return { shown: false, enabled: true, searchesSince: n, reason: 'before-day-5' };
    if (todayCount() >= DAILY_CAP) { storeSet(K_SINCE, '0'); return { shown: false, enabled: true, searchesSince: 0, reason: 'daily-cap' }; }
    storeSet(K_SINCE, '0');
    var shown = false;
    /* Same guard as index.html noteSearchDone(): never interrupt a run. */
    setTimeout(function () {
      if (typeof window.runActive !== 'undefined' && window.runActive) return;
      shown = showInterstitial();
    }, 900);
    return { shown: true, enabled: true, searchesSince: 0, pending: true };
  }

  /* ------------------------------------------------------ in-feed */
  var renderWrapped = false;
  function mountInfeed() {
    if (!adsOn()) { removeSlots('.sl-ad-infeed'); return 0; }
    var z = zone('banner');
    if (!z) { removeSlots('.sl-ad-infeed'); return 0; }
    var grid = document.querySelector('#results .grid');
    if (!grid) return 0;
    var cards = grid.querySelectorAll(':scope > .rcard');
    var inserted = 0;
    var existing = grid.querySelectorAll('.sl-ad-infeed').length;
    if (existing) return existing;
    for (var i = INFEED_EVERY - 1; i < cards.length; i += INFEED_EVERY) {
      var slot = document.createElement('div');
      slot.className = 'sl-ad-slot sl-ad-infeed';
      slot.innerHTML = adLabel() + '<div class="sl-ad-body"></div>';
      cards[i].insertAdjacentElement('afterend', slot);
      inserted++;
    }
    /* Load the creative into the first slot only (provider dedupes the
       rest); mirrors armInfeedAds() in index.html:4116. */
    var first = grid.querySelector('.sl-ad-infeed .sl-ad-body');
    if (first) loadAdScript(z, first);
    return inserted;
  }
  function removeSlots(sel) {
    document.querySelectorAll(sel).forEach(function (el) { el.remove(); });
  }
  function wrapRender() {
    if (renderWrapped) return;
    if (typeof window.render !== 'function') return;
    renderWrapped = true;
    var orig = window.render;
    window.render = function () {
      var r = orig.apply(this, arguments);
      try { mountInfeed(); mountNative(); } catch (e) {}
      return r;
    };
  }

  /* ------------------------------------------------------ bottom */
  function mountBottom() {
    var bot = document.getElementById('adBottom');
    if (!adsOn() || !zone('bannerBottom')) {
      if (bot) bot.classList.add('hidden');
      removeSlots('.sl-ad-bottom-slot');
      return false;
    }
    if (bot) {
      bot.classList.remove('hidden');
      var body = bot.querySelector('.ad-body');
      if (body) loadAdScript(zone('bannerBottom'), body);
      return true;
    }
    var slot = document.createElement('div');
    slot.className = 'sl-ad-slot sl-ad-bottom-slot';
    slot.innerHTML = adLabel() + '<div class="sl-ad-body"></div>';
    var footer = document.querySelector('footer') || document.body;
    footer.insertAdjacentElement('beforebegin', slot);
    loadAdScript(zone('bannerBottom'), slot.querySelector('.sl-ad-body'));
    return true;
  }

  /* ------------------------------------------------------- native */
  function mountNative() {
    if (!adsOn() || !zone('native')) { removeSlots('.sl-ad-native'); return false; }
    var results = document.getElementById('results');
    if (!results) return false;
    if (results.querySelector('.sl-ad-native')) return true;
    var slot = document.createElement('div');
    slot.className = 'sl-ad-slot sl-ad-native';
    slot.innerHTML = adLabel() + '<div class="sl-ad-native-title">Discover more</div><div class="sl-ad-body"></div>';
    results.appendChild(slot);
    loadAdScript(zone('native'), slot.querySelector('.sl-ad-body'));
    return true;
  }

  /* ---------------------------------------------------- popunder */
  var popunderArmed = false;
  function mountPopunder() { armPopunder(); return popunderArmed; }
  function armPopunder() {
    if (!adsOn() || popunderArmed || !zone('popunder')) return false;
    try { if (sessionStorage.getItem(K_POP_DONE)) return false; } catch (e) { return false; }
    popunderArmed = true;
    function onFirstClick() {
      if (typeof window.runActive !== 'undefined' && window.runActive) return;
      try { sessionStorage.setItem(K_POP_DONE, '1'); } catch (e) {}
      loadAdScript(zone('popunder'), document.body);
      document.removeEventListener('click', onFirstClick);
    }
    document.addEventListener('click', onFirstClick);
    return true;
  }

  /* --------------------------------------------------------- init */
  var inited = false;
  function init() {
    inited = true;
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') hideInterstitial();
    });
    if (!adsOn()) {
      /* OFF: guarantee no visible slot anywhere. */
      removeSlots('.sl-ad-infeed, .sl-ad-native, .sl-ad-bottom-slot');
      var bot = document.getElementById('adBottom');
      if (bot) bot.classList.add('hidden');
      return { enabled: false };
    }
    wrapRender();
    mountBottom();
    mountInfeed();
    mountNative();
    armPopunder();
    return { enabled: true };
  }
  function status() {
    return {
      enabled: adsOn(),
      zonesConfigured: {
        interstitial: !!zone('interstitial'),
        banner: !!zone('banner'),
        bannerBottom: !!zone('bannerBottom'),
        popunder: !!zone('popunder'),
        native: !!zone('native')
      },
      searchesSinceInterstitial: searchesSince(),
      daysSinceFirstSeen: daysSinceFirstSeen(),
      interstitialsToday: todayCount(),
      dailyCap: DAILY_CAP
    };
  }

  window.SLAds = {
    init: init,
    status: status,
    noteSearch: noteSearch,
    mountInfeed: mountInfeed,
    mountBottom: mountBottom,
    mountNative: mountNative,
    mountPopunder: mountPopunder,
    showInterstitial: showInterstitial,
    hideInterstitial: hideInterstitial
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
