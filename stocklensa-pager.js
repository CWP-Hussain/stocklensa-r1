/* StockLensa R1 — Reusable pager (stocklensa-pager.js)
 * NEW file for the R1 rebuild. Vanilla JS, no framework, no dependencies.
 * PRD FR-NAV-1: 100 results per page, everywhere. Pager at the bottom of
 * each page: [Back] [1 2 3 ...] [Next] + "Go to page" input + count
 * ("Showing 1-100 of 2,347"). Hidden when the total fits on one page.
 *
 * API: window.SLPager = { render(container, opts), paginateArray(items,
 *        page, perPage), setLabels(labels), labels }
 *
 *   SLPager.render(container, {
 *     total: 2347,            // required: total item count
 *     page: 1,               // current page (1-based, default 1)
 *     perPage: 100,          // default 100 (FR-NAV-1)
 *     onPage: function (p) {}, // required: caller re-renders its list
 *                              //   for page p, then calls render() again
 *     labels: { ... }        // optional per-call label overrides
 *   });
 *   Returns { page, perPage, total, totalPages, start, end } where
 *   start/end are 1-based inclusive item numbers (0, 0 when total is 0).
 *   When total <= perPage the container is emptied and hidden, and the
 *   same state object is still returned.
 *
 * COUNT TEXT / i18n: the count line comes from labels.showing, a template
 * with {start}, {end} and {total} placeholders, e.g.
 *   "Showing {start}-{end} of {total}".
 * The i18n module supplies it per language via SLPager.setLabels() or the
 * per-call labels option. Fallback is English — a missing translation
 * NEVER renders as a raw key name (PRD FR-UX-2).
 *
 * DEFAULT LABELS (English):
 *   back: 'Back', next: 'Next', goToPage: 'Go to page', jump: 'Go',
 *   showing: 'Showing {start}-{end} of {total}',
 *   pageLabel: 'Page', previousPage: 'Previous page', nextPage: 'Next page',
 *   goToPageInput: 'Go to page number'
 *
 * KEYBOARD / A11Y: real <button> and <input> elements, aria-labels on
 * every control, aria-current="page" on the current page, Enter in the
 * Go-to-page input jumps. Out-of-range input is clamped; non-numeric
 * input is ignored and the field resets to the current page.
 */
(function () {
  'use strict';

  var DEFAULT_LABELS = {
    back: 'Back',
    next: 'Next',
    goToPage: 'Go to page',
    jump: 'Go',
    showing: 'Showing {start}\u2013{end} of {total}',
    pageLabel: 'Page',
    previousPage: 'Previous page',
    nextPage: 'Next page',
    goToPageInput: 'Go to page number'
  };

  var labels = {};
  var uid = 0;

  function copyLabels(src) {
    var out = {};
    var key;
    for (key in DEFAULT_LABELS) {
      if (Object.prototype.hasOwnProperty.call(DEFAULT_LABELS, key)) {
        out[key] = DEFAULT_LABELS[key];
      }
    }
    if (src) {
      for (key in src) {
        if (Object.prototype.hasOwnProperty.call(src, key) &&
            typeof src[key] === 'string' && src[key] !== '') {
          out[key] = src[key];
        }
      }
    }
    return out;
  }

  function getLabels(override) {
    return copyLabels(override || labels);
  }

  function setLabels(next) {
    if (next && typeof next === 'object') labels = next;
  }

  function clampPage(page, totalPages) {
    page = parseInt(page, 10);
    if (isNaN(page) || page < 1) return 1;
    if (page > totalPages) return totalPages;
    return page;
  }

  function formatNumber(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function formatShowing(tpl, start, end, total) {
    return String(tpl)
      .replace('{start}', formatNumber(start))
      .replace('{end}', formatNumber(end))
      .replace('{total}', formatNumber(total));
  }

  /* Windowed page list: always first + last, current +/- 2, with
     '...' gaps. E.g. totalPages 12, current 6 -> [1,'...',4,5,6,7,8,'...',12] */
  function pageList(totalPages, current) {
    var keep = {};
    var i;
    keep[1] = true;
    keep[totalPages] = true;
    for (i = current - 2; i <= current + 2; i++) {
      if (i >= 1 && i <= totalPages) keep[i] = true;
    }
    var pages = Object.keys(keep).map(function (k) { return +k; });
    pages.sort(function (a, b) { return a - b; });
    var out = [];
    var prev = 0;
    pages.forEach(function (p) {
      if (prev && p - prev > 1) out.push('...');
      out.push(p);
      prev = p;
    });
    return out;
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function pageButton(page, current, lab, onPage) {
    var btn = el('button', 'sl-pager-num', String(page));
    btn.type = 'button';
    btn.setAttribute('aria-label', lab.pageLabel + ' ' + page);
    if (page === current) {
      btn.classList.add('active');
      btn.setAttribute('aria-current', 'page');
    }
    btn.addEventListener('click', function () { onPage(page); });
    return btn;
  }

  function render(container, opts) {
    if (typeof container === 'string') container = document.querySelector(container);
    if (!container || !opts || typeof opts.total !== 'number') return null;

    var total = Math.max(0, Math.floor(opts.total));
    var perPage = Math.max(1, Math.floor(opts.perPage || 100));
    var totalPages = Math.max(1, Math.ceil(total / perPage));
    var page = clampPage(opts.page || 1, totalPages);
    var onPage = typeof opts.onPage === 'function' ? opts.onPage : function () {};
    var lab = getLabels(opts.labels);
    var start = total === 0 ? 0 : (page - 1) * perPage + 1;
    var end = Math.min(total, page * perPage);
    var state = {
      page: page, perPage: perPage, total: total,
      totalPages: totalPages, start: start, end: end
    };

    container.innerHTML = '';
    if (total <= perPage) {
      /* 100 or fewer results -> no pager (FR-NAV-1). */
      container.hidden = true;
      return state;
    }
    container.hidden = false;

    uid += 1;
    var nav = el('nav', 'sl-pager');
    nav.setAttribute('aria-label', lab.pageLabel + ' ' + page + ' / ' + totalPages);

    var back = el('button', 'sl-pager-nav', '\u2039 ' + lab.back);
    back.type = 'button';
    back.setAttribute('aria-label', lab.previousPage);
    back.disabled = page <= 1;
    back.addEventListener('click', function () { onPage(page - 1); });
    nav.appendChild(back);

    var pages = el('span', 'sl-pager-pages');
    pageList(totalPages, page).forEach(function (p) {
      if (p === '...') {
        var gap = el('span', 'sl-pager-gap', '\u2026');
        gap.setAttribute('aria-hidden', 'true');
        pages.appendChild(gap);
      } else {
        pages.appendChild(pageButton(p, page, lab, onPage));
      }
    });
    nav.appendChild(pages);

    var next = el('button', 'sl-pager-nav', lab.next + ' \u203A');
    next.type = 'button';
    next.setAttribute('aria-label', lab.nextPage);
    next.disabled = page >= totalPages;
    next.addEventListener('click', function () { onPage(page + 1); });
    nav.appendChild(next);

    var goWrap = el('span', 'sl-pager-goto');
    var goLabel = el('label', 'sl-pager-goto-label', lab.goToPage);
    var inputId = 'sl-pager-goto-' + uid;
    goLabel.setAttribute('for', inputId);
    var input = document.createElement('input');
    input.id = inputId;
    input.className = 'sl-pager-goto-input';
    input.type = 'number';
    input.min = '1';
    input.max = String(totalPages);
    input.value = String(page);
    input.setAttribute('aria-label', lab.goToPageInput);
    input.setAttribute('inputmode', 'numeric');
    var jumpBtn = el('button', 'sl-pager-jump', lab.jump);
    jumpBtn.type = 'button';
    jumpBtn.setAttribute('aria-label', lab.goToPage);

    var jump = function () {
      var wanted = clampPage(input.value, totalPages);
      if (String(wanted) !== String(input.value).trim()) {
        /* Out-of-range: clamp silently (e.g. 999 -> last page). */
      }
      if (isNaN(parseInt(input.value, 10))) {
        input.value = String(page);
        return;
      }
      if (wanted !== page) onPage(wanted);
      else input.value = String(page);
    };
    jumpBtn.addEventListener('click', jump);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        jump();
      }
    });
    goWrap.appendChild(goLabel);
    goWrap.appendChild(input);
    goWrap.appendChild(jumpBtn);
    nav.appendChild(goWrap);

    var count = el('span', 'sl-pager-count',
      formatShowing(lab.showing, start, end, total));
    count.setAttribute('aria-live', 'polite');
    nav.appendChild(count);

    container.appendChild(nav);
    return state;
  }

  function paginateArray(items, page, perPage) {
    var list = Array.isArray(items) ? items : [];
    perPage = Math.max(1, Math.floor(perPage || 100));
    var total = list.length;
    var totalPages = Math.max(1, Math.ceil(total / perPage));
    var p = clampPage(page || 1, totalPages);
    var startIdx = (p - 1) * perPage;
    return {
      items: list.slice(startIdx, startIdx + perPage),
      page: p,
      perPage: perPage,
      total: total,
      totalPages: totalPages,
      start: total === 0 ? 0 : startIdx + 1,
      end: Math.min(total, startIdx + perPage)
    };
  }

  window.SLPager = {
    render: render,
    paginateArray: paginateArray,
    setLabels: setLabels,
    labels: DEFAULT_LABELS
  };
})();
