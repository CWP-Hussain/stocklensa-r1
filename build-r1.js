#!/usr/bin/env node
'use strict';
/* ==================================================================
   StockLensa R1 build — build-r1.js
   Minifies the shipped site into dist/ (same filenames, no source
   maps, comments stripped). Run from this directory:
       node build-r1.js
   What it does:
   - Copies the whole package to dist/, EXCEPT build tooling, the
     i18n merge record, internal root *.md docs (incl. LEGAL_REVIEW,
     which names the owner) and the D1 .sql files (applied manually
     via wrangler, never served as site content).
   - Minifies *.js (external files AND inline <script> blocks in
     *.html, except JSON-LD): string-aware comment stripping +
     whitespace compaction. Newlines are KEPT (ASI-safe); no
     identifier mangling.
   - Minifies *.css (comment stripping + whitespace compaction).
   - Rewrites root-relative site asset paths (src/href "/stocklensa-*",
     "/favicon*") to relative paths in ROOT *.html files, so the dist
     package also opens by double-click (file://) — root-relative paths
     resolve to file:///stocklensa-... there and nothing loads. Relative
     paths work identically on Cloudflare Pages.
   - Verifies every minified JS file/block with `node --check` and
     by comparing the multiset of string/regex/template literal
     values before/after. A file that fails verification is copied
     VERBATIM and recorded in the manifest — the build never ships
     a file it cannot prove equivalent.
   - Writes dist/manifest.json (file list, sizes, sha256, notes).
   No dependencies. Nothing is deployed by this script.
   ================================================================== */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ROOT = __dirname;
const DIST = path.join(ROOT, 'dist');
const EXCLUDED_FILES = new Set([
  'build-r1.js',
  'stocklensa-i18n-additions.js', // merge record, not loaded by the site
  'market-insights-migration-v3.sql',
  'market-insights-migration-v4.sql',
  'market-insights-schema.sql', // D1 files: applied manually, never served
]);
const EXCLUDED_DIRS = new Set(['dist', '.git', 'node_modules']);

function isIdStart(ch) {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_' || ch === '$' || ch.charCodeAt(0) > 127;
}
function isIdChar(ch) {
  return isIdStart(ch) || (ch >= '0' && ch <= '9');
}
function isDigit(ch) { return ch >= '0' && ch <= '9'; }

const REGEX_AFTER_KEYWORDS = new Set([
  'return', 'typeof', 'case', 'delete', 'void', 'in', 'of',
  'instanceof', 'new', 'yield', 'await', 'else', 'do',
]);

/* ------------------------------------------------------------------ */
/* JS tokenizer core: walks the source once, tracking string /        */
/* template / regex / comment state. `emit` receives each chunk of    */
/* code-mode text (already comment-free); literal values are collected */
/* for the equivalence check.                                         */
/* ------------------------------------------------------------------ */
function scanJS(code, emit, collect) {
  let i = 0;
  const n = code.length;
  let mode = 'code'; // code | sq | dq | tpl | regex | line | block
  const stack = []; // template frames: {kind:'tpl'} | {kind:'expr', braces:number}
  let lastTok = { kind: 'start', text: '' }; // last significant code token
  let pendingSpace = false;
  let buf = ''; // current code-mode chunk (whitespace-compacted)
  let lit = ''; // current literal content being collected

  function flushBuf() {
    if (buf) { emit(buf); buf = ''; }
  }
  function setTok(kind, text) { lastTok = { kind, text }; }

  function maybeSpace(nextCh) {
    if (!pendingSpace) return;
    pendingSpace = false;
    if (!buf) return; // start of output (or after a newline): no leading space
    const prev = buf[buf.length - 1];
    if (prev === '\n') return; // a newline already separates the tokens
    const prevWord = /[A-Za-z0-9_$]/.test(prev);
    const nextWord = nextCh && /[A-Za-z0-9_$]/.test(nextCh);
    const danger =
      (prev === '+' && nextCh === '+') || (prev === '-' && nextCh === '-') ||
      (prev === '/' && (nextCh === '/' || nextCh === '*')) ||
      (prev === '<' && nextCh === '!') ||
      (prev === '*' && nextCh === '/');
    if (prevWord && nextWord) { buf += ' '; return; }
    if (danger) { buf += ' '; return; }
    if (prev === '<' && nextCh === '-') { buf += ' '; return; }
    // Keep a space around most operators (safe, small cost); drop it only
    // right after an opener or right before a closer/punctuation.
    const dropAfter = '([{,;:'.indexOf(prev) !== -1;
    const dropBefore = ')]}.,;:?'.indexOf(nextCh) !== -1;
    if (!dropAfter && !dropBefore) buf += ' ';
  }

  function slashIsRegex() {
    if (lastTok.kind === 'start') return true;
    if (lastTok.kind === 'id') return REGEX_AFTER_KEYWORDS.has(lastTok.text);
    if (lastTok.kind === 'num' || lastTok.kind === 'str' || lastTok.kind === 'regex' || lastTok.kind === 'tpl') return false;
    if (lastTok.kind === 'punct') {
      const t = lastTok.text;
      if (t === '++' || t === '--') return false; // postfix: division
      if (t === ')' || t === ']' || t === '}') return false; // division (no regex-after-} in this codebase)
      return true; // any other operator: regex
    }
    return true;
  }

  while (i < n) {
    const ch = code[i];
    const nx = i + 1 < n ? code[i + 1] : '';

    if (mode === 'line') {
      if (ch === '\n') { mode = 'code'; buf += '\n'; pendingSpace = false; }
      i++;
      continue;
    }
    if (mode === 'block') {
      if (ch === '*' && nx === '/') { mode = 'code'; i += 2; continue; }
      i++;
      continue;
    }
    if (mode === 'sq' || mode === 'dq') {
      const q = mode === 'sq' ? "'" : '"';
      if (ch === '\\') { lit += ch + nx; buf += ch + nx; i += 2; continue; }
      if (ch === q) { lit += ''; if (collect) collect(lit); lit = ''; buf += ch; mode = 'code'; setTok('str', ''); i++; continue; }
      if (ch === '\n') { /* unterminated string: copy through, keep newline */ buf += ch; lit += ch; i++; continue; }
      lit += ch; buf += ch; i++;
      continue;
    }
    if (mode === 'tpl') {
      if (ch === '\\') { lit += ch + nx; buf += ch + nx; i += 2; continue; }
      if (ch === '`') { if (collect) collect(lit); lit = ''; buf += ch; stack.pop(); mode = 'code'; setTok('tpl', ''); i++; continue; }
      if (ch === '$' && nx === '{') {
        if (collect) collect(lit); lit = '';
        buf += '${'; stack.push({ kind: 'expr', braces: 0 }); mode = 'code'; setTok('punct', '${'); i += 2; continue;
      }
      lit += ch; buf += ch; i++;
      continue;
    }
    if (mode === 'regex') {
      if (ch === '\\') { lit += ch + nx; buf += ch + nx; i += 2; continue; }
      if (ch === '[') { lit += ch; buf += ch; i++; mode = 'regex-class'; continue; }
      if (ch === '/') {
        let j = i + 1; let flags = '';
        while (j < n && /[a-z]/i.test(code[j])) { flags += code[j]; j++; }
        lit += '/' + flags; if (collect) collect(lit); lit = '';
        buf += '/' + flags; i = j; mode = 'code'; setTok('regex', ''); continue;
      }
      if (ch === '\n') { buf += ch; lit += ch; i++; continue; }
      lit += ch; buf += ch; i++;
      continue;
    }
    if (mode === 'regex-class') {
      if (ch === '\\') { lit += ch + nx; buf += ch + nx; i += 2; continue; }
      if (ch === ']') { lit += ch; buf += ch; i++; mode = 'regex'; continue; }
      lit += ch; buf += ch; i++;
      continue;
    }

    /* mode === 'code' */
    if (ch === ' ' || ch === '\t' || ch === '\r') { pendingSpace = true; i++; continue; }
    if (ch === '\n') { buf += '\n'; pendingSpace = false; i++; continue; }
    if (ch === '/' && nx === '/') { mode = 'line'; i += 2; continue; }
    if (ch === '/' && nx === '*') { mode = 'block'; i += 2; continue; }
    if (ch === "'") { maybeSpace(ch); buf += ch; mode = 'sq'; lit = ''; i++; continue; }
    if (ch === '"') { maybeSpace(ch); buf += ch; mode = 'dq'; lit = ''; i++; continue; }
    if (ch === '`') { maybeSpace(ch); buf += ch; stack.push({ kind: 'tpl' }); mode = 'tpl'; lit = ''; i++; continue; }
    if (ch === '/') {
      if (slashIsRegex()) {
        maybeSpace(ch); buf += ch; mode = 'regex'; lit = ''; i++; continue;
      }
      maybeSpace(ch); buf += ch; setTok('punct', '/'); i++; continue;
    }
    if (ch === '}') {
      const top = stack.length ? stack[stack.length - 1] : null;
      if (top && top.kind === 'expr') {
        if (top.braces === 0) {
          stack.pop(); maybeSpace(ch); buf += ch; mode = 'tpl'; setTok('punct', '}'); i++; continue;
        }
        top.braces--;
      }
      maybeSpace(ch); buf += ch; setTok('punct', '}'); i++; continue;
    }
    if (ch === '{') {
      const top = stack.length ? stack[stack.length - 1] : null;
      if (top && top.kind === 'expr') top.braces++;
      maybeSpace(ch); buf += ch; setTok('punct', '{'); i++; continue;
    }
    if (isIdStart(ch)) {
      let j = i;
      while (j < n && isIdChar(code[j])) j++;
      const word = code.slice(i, j);
      maybeSpace(word[0]); buf += word; setTok('id', word); i = j; continue;
    }
    if (isDigit(ch) || (ch === '.' && isDigit(nx))) {
      // Number literal: hex/oct/bin, decimal with optional fraction and
      // exponent (the exponent sign MUST stay attached: 1.5e-3).
      const rest = code.slice(i);
      const m = rest.match(/^(?:0[xX][0-9a-fA-F]+|0[oO][0-7]+|0[bB][01]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/);
      const num = m ? m[0] : ch;
      maybeSpace(num[0]); buf += num; setTok('num', num); i += num.length; continue;
    }
    // multi-char operators, longest first
    const ops = ['>>>=', '===', '!==', '>>>', '<<=', '>>=', '**=', '...', '=>', '==', '!=', '<=', '>=', '&&', '||', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<', '>>', '**'];
    let matched = null;
    for (const op of ops) {
      if (code.startsWith(op, i)) { matched = op; break; }
    }
    if (matched) {
      maybeSpace(matched[0]); buf += matched; setTok('punct', matched); i += matched.length; continue;
    }
    maybeSpace(ch); buf += ch; setTok('punct', ch); i++;
  }
  flushBuf();
  return { unclosed: mode !== 'code' || stack.length !== 0 };
}

function minifyJS(code) {
  let out = '';
  const res = scanJS(code, (chunk) => { out += chunk; }, null);
  // Drop empty lines and trailing whitespace per line (newlines kept).
  out = out.split('\n').map((l) => l.replace(/[ \t]+$/g, '')).filter((l, idx, arr) => {
    if (l !== '') return true;
    // Keep at most the newline structure: drop blank lines entirely.
    return false;
  }).join('\n');
  return { code: out, unclosed: res.unclosed };
}

function stringLiterals(code) {
  const lits = [];
  scanJS(code, () => {}, (v) => lits.push(v));
  return lits.sort();
}

function minifyCSS(code) {
  let out = '';
  let i = 0;
  const n = code.length;
  let quote = null;
  while (i < n) {
    const ch = code[i];
    const nx = i + 1 < n ? code[i + 1] : '';
    if (quote) {
      out += ch;
      if (ch === '\\') { out += nx; i += 2; continue; }
      if (ch === quote) quote = null;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; out += ch; i++; continue; }
    if (ch === '/' && nx === '*') {
      const end = code.indexOf('*/', i + 2);
      i = end === -1 ? n : end + 2;
      continue;
    }
    out += ch;
    i++;
  }
  // Collapse whitespace runs, then drop spaces around safe punctuation.
  out = out.replace(/\s+/g, ' ');
  out = out.replace(/\s*([{}:;,>+~])\s*/g, '$1');
  out = out.replace(/;}/g, '}');
  /* BUG A fix (fix pass #2, 2026-12-02): the punctuation strip above also
     removes the spaces around + and - INSIDE calc()/min()/max()/clamp(),
     and CSS requires whitespace around the binary + and - there —
     `calc(100%+6px)` is INVALID, so the browser drops the whole
     declaration. That dropped the More menu's `top: calc(100% + 6px)`,
     so the menu overlapped its own trigger button and the 2nd click on
     More hit the Contributors link underneath instead. Restore the
     spaces around binary operators inside math functions. */
  out = fixMathSpaces(out);
  return out.trim();
}

/* Restore required spaces around binary + / - inside CSS math functions
   (calc/min/max/clamp). A + or - is binary when it has an operand on both
   sides (not after '(', ',' or another operator, and not before ')' or
   ','). Unary signs (e.g. calc(-10px)) are left untouched. Quoted strings
   are passed through verbatim. */
function fixMathSpaces(css) {
  var out = '';
  var i = 0, n = css.length;
  var quote = null;
  var depth = 0;      /* current paren depth */
  var mathStack = []; /* paren depths at which each math fn opened */
  while (i < n) {
    var ch = css[i];
    if (quote) {
      out += ch;
      if (ch === '\\' && i + 1 < n) { out += css[i + 1]; i += 2; continue; }
      if (ch === quote) quote = null;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; out += ch; i++; continue; }
    if (ch === '(') {
      if (isMathFnAt(css, i)) mathStack.push(depth);
      depth++;
      out += ch; i++; continue;
    }
    if (ch === ')') {
      depth--;
      if (mathStack.length && mathStack[mathStack.length - 1] === depth) mathStack.pop();
      out += ch; i++; continue;
    }
    if ((ch === '+' || ch === '-') && mathStack.length) {
      var prev = out.length ? out[out.length - 1] : '';
      var next = i + 1 < n ? css[i + 1] : '';
      var binary = prev !== '' && prev !== ' ' && prev !== '(' && prev !== ',' &&
        prev !== '+' && prev !== '-' && prev !== '*' && prev !== '/' &&
        next !== '' && next !== ' ' && next !== ')' && next !== ',' &&
        next !== '+' && next !== '-' && next !== '*' && next !== '/';
      if (binary) {
        out += ' ' + ch + ' ';
        i++;
        continue;
      }
    }
    out += ch;
    i++;
  }
  return out;
}

/* True when the '(' at index i is the opening paren of a CSS math function
   (calc/min/max/clamp). The name must not be part of a longer identifier. */
function isMathFnAt(css, i) {
  var names = ['clamp', 'calc', 'min', 'max'];
  for (var k = 0; k < names.length; k++) {
    var nm = names[k];
    var s = i - nm.length;
    if (s < 0) continue;
    if (css.slice(s, i).toLowerCase() !== nm) continue;
    var prev = s > 0 ? css[s - 1] : '';
    if (/[a-zA-Z0-9_-]/.test(prev)) continue;
    return true;
  }
  return false;
}

/* Build-gate check: find a binary + / - without surrounding spaces inside
   a math function (invalid CSS — the browser drops the declaration).
   Returns the offending snippet, or null when the CSS is clean. */
function findBrokenMath(css) {
  var i = 0, n = css.length;
  var quote = null;
  var depth = 0;
  var mathStack = [];
  while (i < n) {
    var ch = css[i];
    if (quote) {
      if (ch === '\\' && i + 1 < n) { i += 2; continue; }
      if (ch === quote) quote = null;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; i++; continue; }
    if (ch === '(') {
      if (isMathFnAt(css, i)) mathStack.push(depth);
      depth++;
      i++;
      continue;
    }
    if (ch === ')') {
      depth--;
      if (mathStack.length && mathStack[mathStack.length - 1] === depth) mathStack.pop();
      i++;
      continue;
    }
    if ((ch === '+' || ch === '-') && mathStack.length) {
      var prev = i > 0 ? css[i - 1] : '';
      var next = i + 1 < n ? css[i + 1] : '';
      var binary = prev !== '' && prev !== ' ' && prev !== '(' && prev !== ',' &&
        prev !== '+' && prev !== '-' && prev !== '*' && prev !== '/' &&
        next !== '' && next !== ' ' && next !== ')' && next !== ',' &&
        next !== '+' && next !== '-' && next !== '*' && next !== '/';
      if (binary) return css.slice(Math.max(0, i - 25), Math.min(n, i + 26));
    }
    i++;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Verification helpers                                                */
/* ------------------------------------------------------------------ */
function nodeCheck(code, label) {
  const tmp = path.join(DIST, '.check-tmp.js');
  fs.writeFileSync(tmp, code, 'utf8');
  try {
    execFileSync('node', ['--check', tmp], { stdio: 'pipe' });
    return null;
  } catch (e) {
    /* NOTE (2026-12-02): e.stdout is ALWAYS a Buffer — even an empty one,
       which is truthy — so `e.stdout || e.stderr` silently swallowed every
       syntax error and the gate passed broken code. Check .length first. */
    const errText = (e.stderr && e.stderr.length ? e.stderr.toString()
      : (e.stdout && e.stdout.length ? e.stdout.toString() : String(e.message || 'node --check failed')));
    return errText.slice(0, 400) || ('node --check failed (exit ' + e.status + ')');
  } finally {
    try { fs.unlinkSync(tmp); } catch (e) {}
  }
}

function minifyJSVerified(code, label) {
  const m = minifyJS(code);
  if (m.unclosed) return { ok: false, reason: 'unclosed string/template/comment at end of input' };
  const err = nodeCheck(m.code, label);
  if (err) return { ok: false, reason: 'node --check failed: ' + err };
  const a = JSON.stringify(stringLiterals(code));
  const b = JSON.stringify(stringLiterals(m.code));
  if (a !== b) return { ok: false, reason: 'string/regex literal multiset changed (minifier bug)' };
  return { ok: true, code: m.code };
}

/* ------------------------------------------------------------------ */
/* HTML inline-script handling                                         */
/* ------------------------------------------------------------------ */
function processHTML(code, rel, notes) {
  let out = code;
  let offset = 0;
  const re = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi;
  let m;
  const blocks = [];
  while ((m = re.exec(code)) !== null) blocks.push({ attrs: m[1] || '', body: m[2], start: m.index, end: m.index + m[0].length });
  // Work from the end so earlier offsets stay valid.
  for (let b = blocks.length - 1; b >= 0; b--) {
    const blk = blocks[b];
    const attrs = blk.attrs || '';
    if (/src\s*=/.test(attrs)) continue; // external script: untouched
    if (/type\s*=\s*["']application\/ld\+json["']/.test(attrs)) continue; // JSON-LD: not JS
    if (/type\s*=/.test(attrs) && !/type\s*=\s*["'](text\/javascript|module|text\/ecmascript)["']/.test(attrs)) continue;
    if (!blk.body.trim()) continue;
    const v = minifyJSVerified(blk.body, rel + ' inline script');
    if (!v.ok) {
      notes.push(rel + ': inline script kept verbatim (' + v.reason + ')');
      continue;
    }
    const replacement = '<script' + attrs + '>' + v.code + '</script>';
    out = out.slice(0, blk.start) + replacement + out.slice(blk.end);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Root-relative asset paths -> relative (file:// double-click fix)     */
/* ------------------------------------------------------------------ */
function relativizeAssetPaths(code, rel) {
  // Root HTML pages only: dist assets (stocklensa-*.js/css, favicon.*) sit
  // beside them, so root-relative "/stocklensa-..." breaks file:// (it
  // resolves to file:///stocklensa-... and nothing loads). Relative paths
  // work on file:// AND on Cloudflare Pages.
  if (rel.includes('/')) return code;
  return code.replace(/(src|href)="\/(stocklensa-[^"]*|favicon[^"]*)"/g, '$1="$2"');
}

/* ------------------------------------------------------------------ */
/* HTML comments -> stripped (shipped code carries no readable detail)   */
/* ------------------------------------------------------------------ */
function stripHtmlComments(code) {
  // Remove <!-- ... --> section labels from HTML OUTSIDE <script> blocks
  // only — a comment marker inside a JS string must never be touched.
  // The shipped code must carry no readable internal detail (PRD §9/§10c),
  // including the version header comment at the top of index.html.
  const re = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi;
  let out = '';
  let last = 0;
  let m;
  while ((m = re.exec(code)) !== null) {
    out += code.slice(last, m.index).replace(/<!--[\s\S]*?-->/g, '');
    out += m[0];
    last = m.index + m[0].length;
  }
  out += code.slice(last).replace(/<!--[\s\S]*?-->/g, '');
  return out;
}

/* ------------------------------------------------------------------ */
/* Walk + build                                                          */
/* ------------------------------------------------------------------ */
function walk(dir, relBase, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = relBase ? relBase + '/' + entry.name : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (EXCLUDED_DIRS.has(entry.name)) continue;
      walk(full, rel, out);
    } else if (entry.isFile()) {
      out.push({ rel, full });
    }
  }
  return out;
}

function main() {
  const files = walk(ROOT, '', []);
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });
  const manifest = {
    built_at: new Date().toISOString(),
    tool: 'build-r1.js (node, no dependencies)',
    files: [],
    excluded: [],
    notes: [],
  };
  let totalIn = 0;
  let totalOut = 0;

  for (const f of files) {
    const rel = f.rel;
    const base = path.basename(rel);
    const isRoot = !rel.includes('/');
    if (EXCLUDED_FILES.has(rel)) {
      manifest.excluded.push({ path: rel, reason: 'build tooling / merge record / D1 file (not served)' });
      continue;
    }
    if (isRoot && rel.endsWith('.md')) {
      manifest.excluded.push({ path: rel, reason: 'internal root doc (not site content; LEGAL_REVIEW names the owner)' });
      continue;
    }
    const data = fs.readFileSync(f.full);
    totalIn += data.length;
    const dest = path.join(DIST, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    let bytes;
    let minified = false;
    if (rel.endsWith('.js')) {
      const code = data.toString('utf8');
      const v = minifyJSVerified(code, rel);
      if (v.ok) { fs.writeFileSync(dest, v.code, 'utf8'); minified = true; }
      else {
        fs.writeFileSync(dest, data);
        manifest.notes.push(rel + ': JS copied verbatim (' + v.reason + ')');
      }
    } else if (rel.endsWith('.css')) {
      const code = data.toString('utf8');
      const min = minifyCSS(code);
      const open = (min.match(/{/g) || []).length;
      const close = (min.match(/}/g) || []).length;
      /* BUG A gate (fix pass #2): a binary + / - without spaces inside
         calc()/min()/max()/clamp() is invalid CSS and the browser drops
         the declaration — never ship it minified. Fall back to the
         verbatim source (still valid) and record a note. */
      const broken = findBrokenMath(min);
      if (open !== close || min.includes('/*') || broken) {
        fs.writeFileSync(dest, data);
        manifest.notes.push(rel + ': CSS copied verbatim (' +
          (broken ? 'invalid calc/min/max/clamp spacing: ' + broken
                  : 'brace/comment check failed') + ')');
      } else {
        fs.writeFileSync(dest, min, 'utf8');
        minified = true;
      }
    } else if (rel.endsWith('.html')) {
      const code = data.toString('utf8');
      const processed = stripHtmlComments(relativizeAssetPaths(processHTML(code, rel, manifest.notes), rel));
      fs.writeFileSync(dest, processed, 'utf8');
      minified = processed !== code;
    } else {
      fs.writeFileSync(dest, data);
    }
    bytes = fs.statSync(dest).size;
    totalOut += bytes;
    manifest.files.push({
      path: rel,
      bytes,
      sha256: crypto.createHash('sha256').update(fs.readFileSync(dest)).digest('hex'),
      minified,
    });
  }

  // Final gate: node --check every dist JS file + every dist HTML inline block.
  for (const entry of manifest.files.filter((x) => x.path.endsWith('.js'))) {
    const p = path.join(DIST, entry.path);
    try {
      execFileSync('node', ['--check', p], { stdio: 'pipe' });
    } catch (e) {
      console.error('FINAL CHECK FAILED: ' + entry.path);
      process.exit(1);
    }
  }
  for (const entry of manifest.files.filter((x) => x.path.endsWith('.html'))) {
    const code = fs.readFileSync(path.join(DIST, entry.path), 'utf8');
    const re = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi;
    let m;
    while ((m = re.exec(code)) !== null) {
      const attrs = m[1] || '';
      if (/src\s*=/.test(attrs)) continue;
      if (/type\s*=\s*["']application\/ld\+json["']/.test(attrs)) continue;
      if (!m[2].trim()) continue;
      const err = nodeCheck(m[2], entry.path + ' inline');
      if (err) {
        console.error('FINAL INLINE CHECK FAILED: ' + entry.path + ': ' + err);
        process.exit(1);
      }
    }
  }

  manifest.totals = { source_bytes: totalIn, dist_bytes: totalOut, files: manifest.files.length };
  fs.writeFileSync(path.join(DIST, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
  console.log('BUILD OK: ' + manifest.files.length + ' files, ' + totalIn + ' -> ' + totalOut + ' bytes (' +
    Math.round((1 - totalOut / totalIn) * 100) + '% smaller)');
  console.log('excluded: ' + manifest.excluded.length + ' | notes: ' + manifest.notes.length);
  for (const n of manifest.notes) console.log('  note: ' + n);
  for (const e of manifest.excluded) console.log('  excluded: ' + e.path + ' — ' + e.reason);
}

main();
