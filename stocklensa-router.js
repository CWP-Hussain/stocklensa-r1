/* StockLensa R1 — Hash router (stocklensa-router.js)
 * NEW file for the R1 rebuild. Vanilla JS, no framework, no dependencies.
 * Multi-page navigation (PRD section 6, FR-NAV-1): one page visible at a
 * time, hash routes, browser Back/Forward works, scroll to top on change.
 *
 * ROUTE -> SECTION MAPPING (discovered by reading index.html in the
 * v2.6.1 working copy — see the build report for the full table):
 *   #/home         -> section.hero (no id) + #trustStrip + #research + #trends
 *   #/search        -> #research (mode: keyword)
 *   #/keyword       -> #research (mode: keyword)
 *   #/fileid        -> #research (mode: assets)
 *   #/results       -> #research, scrolled to #results (lives INSIDE #research)
 *   #/library       -> #market-insights + miSetTab('library')
 *   #/contributors  -> #market-insights + miSetTab('contributors')
 *   #/deep          -> #market-insights + miSetTab('deep') [enhancements tab]
 *   #/pulse         -> #category-pulse [created by stocklensa-enhancements.js]
 *   #/trending      -> #market-insights + miSetTab('trending') [enhancements tab]
 *   #/studio        -> #lensa-studio [Lensa Creative Studio mounts here];
 *                      also fires a 'sl:route:studio' event.
 *   #/metadata      -> #metaChecker
 *   #/watchlist     -> #watchlist
 *   #/api           -> #research underneath + opens the key panel (openKeyPanel)
 *   #/feedback      -> #feedback
 *   #/faq (alias)   -> #faq (kept reachable; not in the R1 page list, not in nav)
 *
 * INTEGRATION (integrator step, not done here — this file only ADDS code):
 *   <link rel="stylesheet" href="/stocklensa-router.css">
 *   <script src="/stocklensa-router.js" defer></script>
 *   Load AFTER stocklensa-enhancements.js so #category-pulse / mi-view-deep /
 *   mi-view-trending already exist when the router first renders.
 *   This file owns navigation: the old enhancements workspace nav
 *   (#sl-workspace-nav) was retired in R1 (addNav() is a no-op) and the
 *   static header menu (#headerMenu) keeps only Saved / API Key / Demo /
 *   FAQ / Market Insights / PrinceStockLab.
 *   Desktop top nav shows 8 primary links + a "More" dropdown with the
 *   other 7 — every route stays one tap away, but the bar fits 1180px
 *   with no sideways scrolling. Below 900px the top bar hides and the
 *   mobile bottom bar (5 + More sheet) is the only nav.
 *
 * API: window.SLRouter = { go(route), current(), onChange(fn), routes(),
 *        setLang(lang) }
 *   go('search') | go('#/search') | go('/search') — all accepted.
 *   onChange(fn) — fn(route) fires after every render; returns unsubscribe.
 *   setLang('en' | 'roman' | 'bn') — relabels the injected navs.
 */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* Route table                                                         */
  /* ------------------------------------------------------------------ */

  var ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
    keyword: '<path d="M4 7V5h16v2"/><path d="M9 20h6"/><path d="M12 5v15"/>',
    fileid: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 10h4M7 14h7"/><circle cx="17" cy="14" r="1.4"/>',
    results: '<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/>',
    library: '<path d="M4 19V5a2 2 0 0 1 2-2h13v16H6.5A2.5 2.5 0 0 0 4 19Z"/><path d="M4 19a2.5 2.5 0 0 0 2.5 2.5H19"/><path d="M9 7h6"/>',
    contributors: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5"/><circle cx="17" cy="9" r="2.6"/><path d="M16 15.2c2.6.3 4.7 1.9 5.5 4.8"/>',
    deep: '<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M21 20H3"/>',
    pulse: '<path d="M3 12h4l2.5-6 4 12L16 12h5"/>',
    trending: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    studio: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><path d="m12 8 1.2 2.8L16 12l-2.8 1.2L12 16l-1.2-2.8L8 12l2.8-1.2Z"/>',
    metadata: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h13"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="19" cy="18" r="2"/>',
    watchlist: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
    api: '<circle cx="8" cy="15" r="4.5"/><path d="m11.5 11.5 8-8"/><path d="M17 5l2.5 2.5M14.5 7.5 17 10"/>',
    feedback: '<path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5Z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/>'
  };

  /* Labels in the three R1 languages. Technical terms stay in English
     where contributors naturally use them (PRD FR-UX-2). */
  var LABELS = {
    home:         { en: 'Home',          roman: 'Home',          bn: 'হোম' },
    search:       { en: 'Search',        roman: 'Search',        bn: 'অনুসন্ধান' },
    keyword:      { en: 'Keyword',       roman: 'Keyword',       bn: 'কীওয়ার্ড' },
    fileid:       { en: 'File ID',       roman: 'File ID',       bn: 'ফাইল আইডি' },
    results:      { en: 'Results',       roman: 'Results',       bn: 'ফলাফল' },
    library:      { en: 'Library',       roman: 'Library',       bn: 'লাইব্রেরি' },
    contributors: { en: 'Contributors',  roman: 'Contributors',  bn: 'কন্ট্রিবিউটর' },
    deep:         { en: 'Deep Analysis', roman: 'Deep Analysis', bn: 'গভীর বিশ্লেষণ' },
    pulse:        { en: 'Category Pulse', roman: 'Category Pulse', bn: 'ক্যাটাগরি পালস' },
    trending:     { en: 'Trending',      roman: 'Trending',      bn: 'ট্রেন্ডিং' },
    studio:       { en: 'Studio',        roman: 'Studio',        bn: 'স্টুডিও' },
    metadata:     { en: 'Metadata',      roman: 'Metadata',      bn: 'মেটাডেটা' },
    watchlist:    { en: 'Watchlist',     roman: 'Watchlist',     bn: 'ওয়াচলিস্ট' },
    api:          { en: 'API Settings',  roman: 'API Settings',  bn: 'API সেটিংস' },
    feedback:     { en: 'Feedback',      roman: 'Feedback',      bn: 'মতামত' }
  };

  /* show: selectors of the page root(s) to display for this route.
     mode: search mode to activate via the existing window.setMode().
     miTab: Market Insights tab via the existing window.miSetTab().
     scrollTo: element to bring into view after the page is shown. */
  var ROUTES = [
    { route: 'home',         icon: 'home',         show: ['.hero', '#trustStrip', '#research', '#trends'], nav: 'top' },
    { route: 'search',       icon: 'search',       show: ['#research'], mode: 'keyword', nav: 'top' },
    { route: 'keyword',      icon: 'keyword',      show: ['#research'], mode: 'keyword', nav: 'top' },
    { route: 'fileid',       icon: 'fileid',       show: ['#research'], mode: 'assets', nav: 'top' },
    { route: 'results',      icon: 'results',      show: ['#research'], scrollTo: '#results', nav: 'top' },
    { route: 'library',      icon: 'library',      show: ['#market-insights'], miTab: 'library', nav: 'top' },
    { route: 'contributors', icon: 'contributors', show: ['#market-insights'], miTab: 'contributors', nav: 'top' },
    { route: 'deep',         icon: 'deep',         show: ['#market-insights'], miTab: 'deep', nav: 'top' },
    { route: 'pulse',        icon: 'pulse',        show: ['#category-pulse'], fallbackShow: ['#market-insights'], miTab: 'library', nav: 'top' },
    { route: 'trending',     icon: 'trending',     show: ['#market-insights'], miTab: 'trending', nav: 'top' },
    { route: 'studio',       icon: 'studio',       show: ['#lensa-studio'], studio: true, nav: 'top' },
    { route: 'metadata',     icon: 'metadata',     show: ['#metaChecker'], nav: 'top' },
    { route: 'watchlist',    icon: 'watchlist',    show: ['#watchlist'], nav: 'top' },
    { route: 'api',          icon: 'api',          show: ['#research'], api: true, nav: 'top' },
    { route: 'feedback',     icon: 'feedback',     show: ['#feedback'], nav: 'top' },
    { route: 'faq',          icon: 'feedback',     show: ['#faq'], nav: 'none' }
  ];

  /* Bottom-nav primary routes (mobile). Everything else lives under More. */
  var BOTTOM_ROUTES = ['home', 'search', 'library', 'studio', 'api'];

  /* Desktop top nav: 8 primary links + a "More" dropdown with the other 6.
     Search and Keyword both open #research in keyword mode; Keyword is not
     in the nav at all (same page as Search) but stays reachable as #/keyword. */
  var TOP_PRIMARY = ['home', 'search', 'fileid', 'results', 'library', 'studio', 'metadata', 'watchlist'];
  var TOP_MORE = ['contributors', 'deep', 'pulse', 'trending', 'api', 'feedback'];
  var topMoreOpen = false;

  function moreLabel() {
    return lang === 'bn' ? 'আরও' : lang === 'roman' ? 'Aur' : 'More';
  }

  /* Legacy / bare-id hashes mapped to R1 routes. */
  var LEGACY = {
    research: 'search',
    'market-insights': 'library',
    metaChecker: 'metadata',
    watchlist: 'watchlist',
    feedback: 'feedback',
    faq: 'faq',
    trends: 'home' /* #trends is AI Predictions; it is shown on Home. */
  };

  /* Every top-level page root in .wrap that the router hides/shows.
     .hero has no id in v2.6.1 — selected by class. #category-pulse only
     exists after stocklensa-enhancements.js runs; it is queried fresh on
     every render, so a missing element is a fallback, not a crash. */
  var PAGE_ROOTS = [
    '.hero', '#trustStrip', '#research', '#lensa-studio', '#metaChecker', '#watchlist',
    '#trends', '#market-insights', '#category-pulse', '#faq', '#feedback'
  ];

  var HOME = 'home';
  var current = null;
  var listeners = [];
  var lang = 'en';
  var started = false;
  var moreOpen = false;

  /* ------------------------------------------------------------------ */
  /* Helpers                                                             */
  /* ------------------------------------------------------------------ */

  function $(sel) { return document.querySelector(sel); }

  function reducedMotion() {
    return window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function findRoute(name) {
    for (var i = 0; i < ROUTES.length; i++) {
      if (ROUTES[i].route === name) return ROUTES[i];
    }
    return null;
  }

  function normalize(input) {
    var s = String(input == null ? '' : input).trim();
    s = s.replace(/^#/, '').replace(/^\//, '').replace(/\/$/, '');
    s = s.split('?')[0].split('#')[0].toLowerCase();
    if (!s) return HOME;
    if (findRoute(s)) return s;
    if (LEGACY[s]) return LEGACY[s];
    return null; /* unknown */
  }

  function readLang() {
    try {
      var stored = window.localStorage && localStorage.getItem('stocklensa_lang');
      if (stored === 'en' || stored === 'roman' || stored === 'bn') return stored;
    } catch (e) { /* storage unavailable — fall through */ }
    if (typeof window.lang === 'string' &&
        (window.lang === 'roman' || window.lang === 'bn')) return window.lang;
    return 'en';
  }

  function label(route) {
    var entry = LABELS[route];
    if (!entry) return route;
    return entry[lang] || entry.en || route;
  }

  function iconSvg(key) {
    var path = ICONS[key] || ICONS.search;
    return '<svg class="sl-router-ic" viewBox="0 0 24 24" fill="none" ' +
      'stroke="currentColor" stroke-width="1.9" stroke-linecap="round" ' +
      'stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      path + '</svg>';
  }

  /* ------------------------------------------------------------------ */
  /* Rendering a route                                                   */
  /* ------------------------------------------------------------------ */

  function applyVisibility(def) {
    var wanted = {};
    def.show.forEach(function (sel) { wanted[sel] = true; });
    /* A route whose section does not exist yet (e.g. #category-pulse
       before enhancements run) falls back to its fallbackShow list. */
    var havePrimary = def.show.some(function (sel) { return !!$(sel); });
    if (!havePrimary && def.fallbackShow) {
      def.fallbackShow.forEach(function (sel) { wanted[sel] = true; });
    }
    PAGE_ROOTS.forEach(function (sel) {
      var el = $(sel);
      if (!el) return;
      el.style.display = wanted[sel] ? '' : 'none';
    });
  }

  function enterRoute(def) {
    if (def.mode && typeof window.setMode === 'function') {
      try { window.setMode(def.mode); } catch (e) { /* mode is a nicety */ }
    }
    if (def.miTab && typeof window.miSetTab === 'function') {
      /* Base miSetTab only knows library/contributors/selling. The
         enhancements override adds deep/trending. Never call it with a
         tab whose view does not exist — the base version would hide
         every MI view and load nothing. */
      var viewId = 'mi-view-' + def.miTab;
      var tabExists = !!document.getElementById(viewId) ||
        def.miTab === 'library' || def.miTab === 'contributors' ||
        def.miTab === 'selling';
      try {
        if (tabExists) window.miSetTab(def.miTab);
        else window.miSetTab('library');
      } catch (e) { /* MI tab switch is a nicety */ }
    }
    if (def.studio) {
      /* Lensa Creative Studio (stocklensa-lcs.js) mounts into #slStudioMount. */
      if (window.LensaStudio && typeof window.LensaStudio.mount === 'function') {
        try { window.LensaStudio.mount('#slStudioMount'); } catch (e) { /* mount is a nicety */ }
      }
      try {
        document.dispatchEvent(new CustomEvent('sl:route:studio',
          { detail: { route: 'studio' } }));
      } catch (e) { /* CustomEvent unsupported — ignore */ }
    }
    if (def.api && typeof window.openKeyPanel === 'function') {
      try { window.openKeyPanel(); } catch (e) { /* panel is a nicety */ }
    }
  }

  function markActive() {
    var links = document.querySelectorAll('[data-sl-route]');
    for (var i = 0; i < links.length; i++) {
      var isCurrent = links[i].getAttribute('data-sl-route') === current;
      links[i].classList.toggle('active', isCurrent);
      if (isCurrent) links[i].setAttribute('aria-current', 'page');
      else links[i].removeAttribute('aria-current');
    }
  }

  function scrollAfter(def) {
    if (def.scrollTo) {
      var target = $(def.scrollTo);
      if (target) {
        window.requestAnimationFrame(function () {
          try {
            target.scrollIntoView({
              behavior: reducedMotion() ? 'auto' : 'smooth',
              block: 'start'
            });
          } catch (e) { target.scrollIntoView(); }
        });
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }

  function render(name) {
    var def = findRoute(name) || findRoute(HOME);
    current = def.route;
    /* Route hook for presentation-only CSS (e.g. the compact Home hero). */
    try { document.body.setAttribute('data-sl-route', current); } catch (e) { /* ignore */ }
    applyVisibility(def);
    enterRoute(def);
    /* BUG B defence (fix pass #2, 2026-12-02): re-assert visibility AFTER
       enterRoute. The route-entry code (MI tab load, Studio mount, key
       panel) must never be able to leave a hidden page root visible —
       the live re-check saw #research re-appear on non-search routes
       after Try Demo, and no local repro found the exact path, so the
       router re-asserts its own decision here and via the guard below.
       The router is the sole owner of page-root visibility. */
    applyVisibility(def);
    markActive();
    closeMore();
    closeTopMore();
    if (typeof window.closeHeaderMenu === 'function') {
      try { window.closeHeaderMenu(); } catch (e) { /* ignore */ }
    }
    scrollAfter(def);
    listeners.forEach(function (fn) {
      try { fn(current); } catch (e) { /* listener errors must not break nav */ }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Hash handling                                                       */
  /* ------------------------------------------------------------------ */

  function readHash() {
    return normalize(window.location.hash || '');
  }

  function onHashChange() {
    var name = readHash();
    if (name === null) {
      /* Unknown hash falls back to Home without adding a history entry. */
      try {
        history.replaceState(null, '', '#/' + HOME);
      } catch (e) { window.location.hash = '#/' + HOME; return; }
      render(HOME);
      return;
    }
    render(name);
  }

  function go(input) {
    var name = normalize(input);
    if (name === null) name = HOME;
    var hash = '#/' + name;
    if (window.location.hash === hash) {
      render(name); /* same hash — re-render (e.g. re-open API panel) */
      return;
    }
    window.location.hash = hash; /* fires hashchange -> render */
  }

  /* ------------------------------------------------------------------ */
  /* Injected navigation                                                 */
  /* ------------------------------------------------------------------ */

  function navLink(def) {
    return '<a class="sl-router-link" href="#/' + def.route + '"' +
      ' data-sl-route="' + def.route + '">' +
      iconSvg(def.icon) +
      '<span class="sl-router-label">' + label(def.route) + '</span></a>';
  }

  function buildTopNav() {
    if (document.getElementById('sl-router-nav')) return;
    var header = document.querySelector('header.top');
    if (!header) return;
    var nav = document.createElement('nav');
    nav.id = 'sl-router-nav';
    nav.className = 'sl-router-nav';
    nav.setAttribute('aria-label', 'StockLensa pages');
    var primary = ROUTES.filter(function (d) {
      return TOP_PRIMARY.indexOf(d.route) !== -1;
    }).map(navLink).join('');
    var moreLinks = ROUTES.filter(function (d) {
      return TOP_MORE.indexOf(d.route) !== -1;
    }).map(navLink).join('');
    nav.innerHTML = '<div class="sl-router-inner">' + primary +
      '<span class="sl-router-more-wrap">' +
      '<button type="button" class="sl-router-link sl-router-more" ' +
      'id="sl-router-more-top-btn" aria-expanded="false" ' +
      'aria-controls="sl-router-more-top-menu" aria-haspopup="true">' +
      iconSvg('results') +
      '<span class="sl-router-label">' + moreLabel() + '</span>' +
      '<span aria-hidden="true">&#9662;</span></button>' +
      '<span class="sl-router-more-menu" id="sl-router-more-top-menu" hidden>' +
      moreLinks + '</span></span></div>';
    header.insertAdjacentElement('afterend', nav);
    var moreBtn = document.getElementById('sl-router-more-top-btn');
    if (moreBtn) {
      moreBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        if (topMoreOpen) closeTopMore(); else openTopMore();
      });
    }
    var menu = document.getElementById('sl-router-more-top-menu');
    if (menu) {
      menu.addEventListener('click', function (e) {
        if (e.target.closest('a')) closeTopMore();
      });
    }
  }

  function openTopMore() {
    var menu = document.getElementById('sl-router-more-top-menu');
    var btn = document.getElementById('sl-router-more-top-btn');
    if (!menu || !btn) return;
    topMoreOpen = true;
    menu.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
  }

  function closeTopMore() {
    var menu = document.getElementById('sl-router-more-top-menu');
    var btn = document.getElementById('sl-router-more-top-btn');
    if (!menu || !btn) return;
    if (!topMoreOpen) return;
    topMoreOpen = false;
    menu.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
  }

  function buildBottomNav() {
    if (document.getElementById('sl-router-bottom')) return;
    var bar = document.createElement('nav');
    bar.id = 'sl-router-bottom';
    bar.className = 'sl-router-bottom';
    bar.setAttribute('aria-label', 'StockLensa pages');
    var primary = ROUTES.filter(function (d) {
      return BOTTOM_ROUTES.indexOf(d.route) !== -1;
    }).map(navLink).join('');
    bar.innerHTML = '<div class="sl-router-bottom-inner">' + primary +
      '<button type="button" class="sl-router-link sl-router-more" ' +
      'id="sl-router-more-btn" aria-expanded="false" ' +
      'aria-controls="sl-router-more-sheet" aria-haspopup="true">' +
      iconSvg('results') +
      '<span class="sl-router-label">' + moreLabel() + '</span></button></div>' +
      '<div class="sl-router-more-sheet" id="sl-router-more-sheet" hidden>' +
      ROUTES.filter(function (d) {
        return d.nav === 'top' && BOTTOM_ROUTES.indexOf(d.route) === -1;
      }).map(navLink).join('') + '</div>';
    document.body.appendChild(bar);
    var moreBtn = document.getElementById('sl-router-more-btn');
    if (moreBtn) {
      moreBtn.addEventListener('click', function () {
        if (moreOpen) closeMore(); else openMore();
      });
    }
    var sheet = document.getElementById('sl-router-more-sheet');
    if (sheet) {
      sheet.addEventListener('click', function (e) {
        if (e.target.closest('a')) closeMore();
      });
    }
  }

  function openMore() {
    var sheet = document.getElementById('sl-router-more-sheet');
    var btn = document.getElementById('sl-router-more-btn');
    if (!sheet || !btn) return;
    moreOpen = true;
    sheet.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
  }

  function closeMore() {
    var sheet = document.getElementById('sl-router-more-sheet');
    var btn = document.getElementById('sl-router-more-btn');
    if (!sheet || !btn) return;
    if (!moreOpen) return;
    moreOpen = false;
    sheet.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
  }

  /* BUG B guard (fix pass #2, 2026-12-02): a MutationObserver that
     re-asserts the router's visibility decision whenever any page root's
     style/class/hidden changes. The live re-check saw #research re-appear
     on Library/Studio/Metadata/Watchlist/Feedback/Contributors/Pulse
     after Try Demo, but the trigger was never reproduced locally (desktop
     + mobile, quick/slow nav, MI success AND failure paths, 5s sampling)
     and no code outside this router sets display on a page root — so the
     guard makes isolation hold even against an unidentified re-show path.
     It only ever HIDES roots the current route does not want; it never
     shows anything, and the router's own applyVisibility leaves the state
     consistent, so the guard is a no-op in the normal case. */
  var guarding = false;
  function installVisibilityGuard() {
    if (typeof MutationObserver === 'undefined') return;
    var obs = new MutationObserver(function () {
      if (guarding || !current) return;
      var def = findRoute(current) || findRoute(HOME);
      var wanted = {};
      def.show.forEach(function (sel) { wanted[sel] = true; });
      var havePrimary = def.show.some(function (sel) { return !!$(sel); });
      if (!havePrimary && def.fallbackShow) {
        def.fallbackShow.forEach(function (sel) { wanted[sel] = true; });
      }
      guarding = true;
      try {
        PAGE_ROOTS.forEach(function (sel) {
          if (wanted[sel]) return;
          var el = $(sel);
          if (!el) return;
          if (el.style.display !== 'none') el.style.display = 'none';
        });
      } finally {
        guarding = false;
      }
    });
    PAGE_ROOTS.forEach(function (sel) {
      var el = $(sel);
      if (el) {
        obs.observe(el, {
          attributes: true,
          attributeFilter: ['style', 'class', 'hidden']
        });
      }
    });
  }

  function relabelNavs() {
    var links = document.querySelectorAll('[data-sl-route] .sl-router-label');
    for (var i = 0; i < links.length; i++) {
      var link = links[i].closest('[data-sl-route]');
      if (link) links[i].textContent = label(link.getAttribute('data-sl-route'));
    }
    var moreBtn = document.querySelector('#sl-router-more-btn .sl-router-label');
    if (moreBtn) moreBtn.textContent = moreLabel();
    var topMoreBtn = document.querySelector('#sl-router-more-top-btn .sl-router-label');
    if (topMoreBtn) topMoreBtn.textContent = moreLabel();
  }

  /* ------------------------------------------------------------------ */
  /* Init                                                                */
  /* ------------------------------------------------------------------ */

  function start() {
    if (started) return;
    started = true;
    lang = readLang();
    buildTopNav();
    buildBottomNav();
    window.addEventListener('hashchange', onHashChange);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && moreOpen) closeMore();
      if (e.key === 'Escape' && topMoreOpen) closeTopMore();
    });
    document.addEventListener('click', function (e) {
      if (moreOpen && !e.target.closest('#sl-router-bottom')) closeMore();
      if (topMoreOpen && !e.target.closest('.sl-router-more-wrap')) closeTopMore();
    });
    /* Route nav links through go(): a plain anchor click on the CURRENT
       hash does nothing (no hashchange), so clicking Studio while already
       on #/studio left a blank Studio unmounted. go() re-renders the
       same hash (and re-opens the API panel). Plain left clicks only —
       middle/ctrl/shift-click keeps the browser's new-tab behaviour. */
    document.addEventListener('click', function (e) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target && e.target.closest ? e.target.closest('a.sl-router-link') : null;
      if (!a) return;
      var r = a.getAttribute('data-sl-route');
      if (!r) return;
      e.preventDefault();
      go(r);
    });
    var name = readHash();
    if (name === null) {
      try { history.replaceState(null, '', '#/' + HOME); } catch (err) { /* ignore */ }
      render(HOME);
    } else {
      render(name);
    }
    installVisibilityGuard();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }

  /* ------------------------------------------------------------------ */
  /* Public API                                                          */
  /* ------------------------------------------------------------------ */

  window.SLRouter = {
    go: go,
    current: function () { return current || HOME; },
    onChange: function (fn) {
      if (typeof fn !== 'function') return function () {};
      listeners.push(fn);
      return function () {
        var i = listeners.indexOf(fn);
        if (i !== -1) listeners.splice(i, 1);
      };
    },
    routes: function () {
      return ROUTES.map(function (d) { return d.route; });
    },
    setLang: function (l) {
      if (l === 'en' || l === 'roman' || l === 'bn') {
        lang = l;
        relabelNavs();
      }
    }
  };
})();
