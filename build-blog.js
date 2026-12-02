#!/usr/bin/env node
/**
 * StockLensa blog builder — ZERO dependencies, no npm install needed.
 *
 *   node build-blog.js
 *
 * Reads content/blog/*.md (frontmatter + markdown) and generates:
 *   - blog/<slug>/index.html   one page per post (Midnight Tech template)
 *   - blog/index.html           listing, newest first
 *   - sitemap.xml               adds /blog/ + every post (idempotent)
 *   - sitemap.html              adds Blog + posts to the visible list
 *
 * The page template (CSS, header, footer, logo, theme toggle) is taken
 * from sitemap.html at build time, so blog pages always match the site.
 * This script never touches index.html (the tool) or any other page.
 *
 * Idempotent: running it twice produces identical output.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const CONTENT_DIR = path.join(ROOT, 'content', 'blog');
const BLOG_OUT = path.join(ROOT, 'blog');
const SITE_URL = 'https://stocklensa.com';

/* ------------------------------------------------------------------ */
/* small helpers                                                       */
/* ------------------------------------------------------------------ */

function escHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escXml(s) {
  return escHtml(s);
}

function escAttr(s) {
  return escHtml(s).replace(/'/g, '&#39;');
}

function slugify(s) {
  return String(s || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function formatDate(iso) {
  // "2026-11-28" -> "28 November 2026"
  const months = ['January','February','March','April','May','June','July',
    'August','September','October','November','December'];
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  if (!m) return iso || '';
  return `${parseInt(m[3], 10)} ${months[parseInt(m[2], 10) - 1]} ${m[1]}`;
}

/* YouTube: accept watch, youtu.be, embed and shorts links, return the
 * 11-character video ID, or null for anything else. Never trust the raw
 * URL in an iframe src — only the extracted ID is used. */
function extractYouTubeId(raw) {
  if (!raw) return null;
  const url = String(raw).trim();
  const patterns = [
    /(?:youtube\.com\/watch\?[^#]*v=)([A-Za-z0-9_-]{11})/,
    /(?:youtu\.be\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
  ];
  for (const re of patterns) {
    const m = re.exec(url);
    if (m) return m[1];
  }
  return null;
}

/* Extra CSS the site template does not have: responsive 16:9 video,
 * captioned figures and responsive article images. */
const BLOG_EXTRA_CSS = `<style>
.video-embed{position:relative;width:100%;aspect-ratio:16/9;margin:18px 0 8px;border-radius:14px;overflow:hidden;background:#000}
.video-embed iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.card img{max-width:100%;height:auto;border-radius:14px}
.card figure{margin:18px 0}
.card figure img{display:block;width:100%}
.card figcaption{color:var(--muted);font-size:13.5px;margin-top:8px;text-align:center}
</style>`;

/* ------------------------------------------------------------------ */
/* markdown: frontmatter + simple block/inline parsing                 */
/* ------------------------------------------------------------------ */

function parseFrontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(text);
  if (!m) return { data: {}, body: text };
  const data = {};
  let currentListKey = null;
  for (const rawLine of m[1].split(/\r?\n/)) {
    const line = rawLine;
    if (/^\s*-\s+/.test(line) && currentListKey) {
      const val = line.replace(/^\s*-\s+/, '').trim().replace(/^"(.*)"$/, '$1');
      data[currentListKey].push(val);
      continue;
    }
    const kv = /^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/.exec(line);
    if (!kv) { currentListKey = null; continue; }
    const key = kv[1];
    let val = kv[2].trim();
    if (val === '') { data[key] = []; currentListKey = key; continue; }
    currentListKey = null;
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    data[key] = val;
  }
  return { data, body: m[2] };
}

function inlineMd(text) {
  // Protect inline code first.
  const codes = [];
  let out = escHtml(text);
  out = out.replace(/`([^`]+)`/g, (m, c) => {
    codes.push(c);
    return '\u0000' + (codes.length - 1) + '\u0000';
  });
  out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g,
    (m, alt, src) => `<img src="${escAttr(src)}" alt="${escAttr(alt)}" loading="lazy">`);
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g,
    (m, label, href) => {
      const external = /^https?:\/\//.test(href) && !href.startsWith(SITE_URL);
      const extra = external ? ' target="_blank" rel="noopener"' : '';
      return `<a href="${escAttr(href)}"${extra}>${label}</a>`;
    });
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  out = out.replace(/\u0000(\d+)\u0000/g, (m, i) => `<code>${codes[+i]}</code>`);
  return out;
}

/* HTML body: allowlisted passthrough for pasted HTML posts (body_format: */
/* HTML in frontmatter). Only the post author writes these files, but a   */
/* paste can carry anything (e.g. a copied <script>), so strip everything */
/* unsafe and keep only simple article tags. Anything not allowed is      */
/* dropped, not escaped, so a pasted post never shows raw tags to readers. */
const HTML_ALLOWED_TAGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'ul', 'ol', 'li', 'blockquote', 'figure', 'figcaption', 'img', 'a', 'strong', 'b', 'em', 'i', 'code', 'pre', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'br', 'hr', 'div', 'span']);
const HTML_ALLOWED_ATTRS = { a: new Set(['href', 'title']), img: new Set(['src', 'alt', 'loading', 'width', 'height']) };

function sanitizeHtmlBody(html) {
  let out = String(html).replace(/<!--[\s\S]*?-->/g, '');
  out = out.replace(/<(script|style|iframe|object|embed|form|input|button|link|meta|title|head|body|html)[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
  out = out.replace(/<(script|style|iframe|object|embed|form|input|button|link|meta|title|head|body|html)[^>]*\/?>/gi, '');
  out = out.replace(/<\/?([A-Za-z][A-Za-z0-9]*)(\s[^>]*)?\/?>/g, (m, tag, attrs) => {
    const t = tag.toLowerCase();
    if (!HTML_ALLOWED_TAGS.has(t)) return '';
    if (m.startsWith('</')) return `</${t}>`;
    const allowed = HTML_ALLOWED_ATTRS[t] || new Set();
    let kept = '';
    if (attrs) {
      const attrRe = /([A-Za-z-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
      let am;
      while ((am = attrRe.exec(attrs))) {
        const name = am[1].toLowerCase();
        const val = am[2] ?? am[3] ?? am[4] ?? '';
        if (!allowed.has(name)) continue;
        if ((name === 'href' || name === 'src') && /^\s*javascript:/i.test(val)) continue;
        kept += ` ${name}="${escAttr(val)}"`;
      }
    }
    return `<${t}${kept}>`;
  });
  return out;
}

function markdownToHtml(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const html = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^\s*$/.test(line)) { i++; continue; }
    const h = /^(#{1,6})\s+(.*)$/.exec(line);
    if (h) {
      const level = h[1].length;
      const text = h[2].trim();
      const id = slugify(text.replace(/<[^>]*>/g, ''));
      html.push(`<h${level}${id ? ` id="${id}"` : ''}>${inlineMd(text)}</h${level}>`);
      i++;
      continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(`<li>${inlineMd(lines[i].replace(/^\s*[-*]\s+/, ''))}</li>`);
        i++;
      }
      html.push('<ul>\n' + items.join('\n') + '\n</ul>');
      continue;
    }
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(`<li>${inlineMd(lines[i].replace(/^\s*\d+[.)]\s+/, ''))}</li>`);
        i++;
      }
      html.push('<ol>\n' + items.join('\n') + '\n</ol>');
      continue;
    }
    if (/^>\s?/.test(line)) {
      const parts = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        parts.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      html.push(`<blockquote><p>${inlineMd(parts.join(' '))}</p></blockquote>`);
      continue;
    }
    // paragraph: gather consecutive non-blank, non-block lines
    const parts = [line];
    i++;
    while (i < lines.length && !/^\s*$/.test(lines[i])
      && !/^(#{1,6}\s|[-*]\s|\d+[.)]\s|>)/.test(lines[i])) {
      parts.push(lines[i]);
      i++;
    }
    // Figure with caption: an image line followed directly (no blank
    // line) by "Caption: ..." becomes <figure><img><figcaption>.
    if (parts.length >= 2 && /^!\[[^\]]*\]\([^)]+\)\s*$/.test(parts[0].trim())
      && /^Caption:\s*/.test(parts[1].trim())) {
      const caption = parts[1].trim().replace(/^Caption:\s*/, '');
      html.push(`<figure>${inlineMd(parts[0].trim())}<figcaption>${inlineMd(caption)}</figcaption></figure>`);
      if (parts.length > 2) {
        html.push(`<p>${inlineMd(parts.slice(2).join(' '))}</p>`);
      }
      continue;
    }
    html.push(`<p>${inlineMd(parts.join(' '))}</p>`);
  }
  return html.join('\n');
}

function wordCount(md) {
  return md.replace(/<[^>]*>/g, ' ').replace(/[#>*`\[\]()\-]/g, ' ').split(/\s+/).filter(Boolean).length;
}

/* ------------------------------------------------------------------ */
/* template: reuse sitemap.html (CSS, header, footer, theme script)    */
/* ------------------------------------------------------------------ */

function loadTemplate() {
  const sitemapHtml = fs.readFileSync(path.join(ROOT, 'sitemap.html'), 'utf8');
  const style = /<style>([\s\S]*?)<\/style>/.exec(sitemapHtml);
  const brand = /<a class="brand"[\s\S]*?<\/a>/.exec(sitemapHtml);
  const themeBtn = /<button class="hbtn theme-btn"[\s\S]*?<\/button>/.exec(sitemapHtml);
  const footer = /<footer>[\s\S]*?<\/footer>/.exec(sitemapHtml);
  // logo data (LOGO_W / LOGO_N) + theme-toggle scripts, verbatim
  const scripts = [...sitemapHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map((m) => m[1])
    .filter((s) => s.includes('LOGO_W') || s.includes('sl-legal-theme'));
  if (!style || !brand || !footer) {
    throw new Error('Could not extract template parts from sitemap.html');
  }
  return {
    style: style[0],
    brand: brand[0],
    themeBtn: themeBtn ? themeBtn[0] : '',
    footer: footer[0],
    scripts: scripts.map((s) => `<script>${s}</script>`).join('\n'),
  };
}

function pageHead(tpl, opts) {
  const jsonLd = JSON.stringify(opts.jsonLd);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escHtml(opts.title)}</title>
<meta name="description" content="${escAttr(opts.description)}">
<link rel="icon" href="/favicon.ico">
<link rel="icon" type="image/png" sizes="512x512" href="/favicon.png">
<link rel="apple-touch-icon" href="/favicon.png">
<link rel="canonical" href="${escAttr(opts.canonical)}">
<meta property="og:type" content="${opts.ogType || 'website'}">
<meta property="og:site_name" content="StockLensa">
<meta property="og:title" content="${escAttr(opts.title)}">
<meta property="og:description" content="${escAttr(opts.description)}">
<meta property="og:url" content="${escAttr(opts.canonical)}">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${escAttr(opts.title)}">
<meta name="twitter:description" content="${escAttr(opts.description)}">
<script type="application/ld+json">${jsonLd}</script>
${tpl.style}
${BLOG_EXTRA_CSS}
</head>
<body>
<div class="wrap">
<header>
${tpl.brand}
<nav class="mainnav" aria-label="Main navigation"><a href="/" data-nav="tool">Tool</a><a href="/about/" data-nav="about">About</a><a href="/why-stocklensa/" data-nav="why">Why StockLensa</a><a href="/contact/" data-nav="contact">Contact</a><a href="/blog/" data-nav="blog"${opts.blogActive ? ' class="active"' : ''}>Blog</a></nav>
${tpl.themeBtn}
<a class="hbtn" href="/">&larr; Back to Tool</a>
</header>`;
}

function pageFoot(tpl) {
  return `${tpl.footer}
</div>
${tpl.scripts}
</body>
</html>
`;
}

/* ------------------------------------------------------------------ */
/* build                                                               */
/* ------------------------------------------------------------------ */

function readPosts() {
  if (!fs.existsSync(CONTENT_DIR)) return [];
  const files = fs.readdirSync(CONTENT_DIR)
    .filter((f) => f.toLowerCase().endsWith('.md'))
    .sort();
  const posts = [];
  for (const file of files) {
    const raw = fs.readFileSync(path.join(CONTENT_DIR, file), 'utf8');
    const { data, body } = parseFrontmatter(raw);
    if (!data.title) throw new Error(`${file}: missing frontmatter title`);
    const slug = slugify(data.slug || data.title);
    if (!slug) throw new Error(`${file}: could not derive a slug`);
    const date = String(data.date || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new Error(`${file}: date must be YYYY-MM-DD, got "${data.date}"`);
    }
    const tags = Array.isArray(data.tags) ? data.tags : [];
    const bodyFormat = String(data.body_format || 'Markdown').trim().toLowerCase();
    const words = wordCount(body);
    const videoUrl = data.video_url ? String(data.video_url).trim() : '';
    const videoId = extractYouTubeId(videoUrl);
    if (videoUrl && !videoId) {
      throw new Error(`${file}: video_url is not a valid YouTube link: "${videoUrl}"`);
    }
    posts.push({
      file,
      title: String(data.title),
      slug,
      date,
      description: String(data.description || ''),
      category: String(data.category || 'Keyword Research'),
      tags,
      cover_image: data.cover_image ? String(data.cover_image) : '',
      video_url: videoUrl,
      video_id: videoId,
      body,
      body_format: bodyFormat,
      html: bodyFormat === 'html' ? sanitizeHtmlBody(body) : markdownToHtml(body),
      words,
      minutes: Math.max(1, Math.ceil(words / 200)),
      url: `${SITE_URL}/blog/${slug}/`,
    });
  }
  // newest first, then title for a stable order
  posts.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.title.localeCompare(b.title)));
  return posts;
}

function buildPostPage(tpl, post) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.description,
    datePublished: post.date,
    dateModified: post.date,
    author: { '@type': 'Organization', name: 'StockLensa', url: SITE_URL },
    publisher: { '@type': 'Organization', name: 'StockLensa', url: SITE_URL },
    mainEntityOfPage: { '@type': 'WebPage', '@id': post.url },
  };
  if (post.cover_image) jsonLd.image = post.cover_image;
  // SEO: tell Google the post's section (category) and its keywords (tags).
  if (post.category) jsonLd.articleSection = post.category;
  if (post.tags.length) jsonLd.keywords = post.tags.join(', ');
  const cover = post.cover_image
    ? `<p><img src="${escAttr(post.cover_image)}" alt="${escAttr(post.title)}" loading="lazy" style="max-width:100%;border-radius:14px"></p>\n`
    : '';
  // "Watch video" section: only when a valid YouTube video_url exists.
  const video = post.video_id
    ? `<h2>Watch the video</h2>\n<div class="video-embed"><iframe src="https://www.youtube-nocookie.com/embed/${post.video_id}" title="${escAttr(post.title)} — video" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>\n`
    : '';
  const tags = post.tags.length
    ? `<p class="updated">Tags: ${post.tags.map((t) => escHtml(t)).join(', ')}</p>`
    : '';
  const body = `<!DOCTYPE html>
${pageHead(tpl, {
  title: `${post.title} — StockLensa Blog`,
  description: post.description,
  canonical: post.url,
  ogType: 'article',
  blogActive: true,
  jsonLd,
})}
<div class="card">
<p><a href="/blog/">&larr; Back to Blog</a></p>
<h1>${escHtml(post.title)}</h1>
<p class="updated">${formatDate(post.date)} &bull; ${escHtml(post.category)} &bull; ${post.minutes} min read</p>
${video}${cover}${post.html}
${tags}
<p><a class="btn-primary" href="/">Try the free StockLensa tool &rarr;</a></p>
<p><a href="/blog/">&larr; Back to Blog</a> &nbsp;&bull;&nbsp; <a href="/">Back to Tool</a></p>
</div>
${pageFoot(tpl)}`;
  const dir = path.join(BLOG_OUT, post.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), body, 'utf8');
}

function buildListPage(tpl, posts) {
  const items = posts.map((p) => `  <li><a href="/blog/${escAttr(p.slug)}/">${escHtml(p.title)}</a> — ${escHtml(p.description)}<br><span class="updated">${formatDate(p.date)} &bull; ${escHtml(p.category)} &bull; ${p.minutes} min read</span></li>`).join('\n');
  const body = `${pageHead(tpl, {
    title: 'Blog — StockLensa',
    description: 'Free guides for Adobe Stock contributors: keyword research, metadata and SEO, niches and trends, AI rejections, and earnings.',
    canonical: `${SITE_URL}/blog/`,
    blogActive: true,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Blog',
      name: 'StockLensa Blog',
      url: `${SITE_URL}/blog/`,
      description: 'Free guides for Adobe Stock contributors.',
    },
  })}
<div class="card">
<h1>StockLensa Blog</h1>
<p class="updated">Guides for Adobe Stock contributors — free, practical, and based on real download data.</p>
<p>Every guide is written for contributors who want to find what sells before they create it. Start with the tool, then read the guide that matches your next upload.</p>
<ul class="sitemap-list">
${items || '  <li>No posts yet.</li>'}
</ul>
<p><a class="btn-primary" href="/">Open the free StockLensa tool &rarr;</a></p>
</div>
${pageFoot(tpl)}`;
  fs.mkdirSync(BLOG_OUT, { recursive: true });
  fs.writeFileSync(path.join(BLOG_OUT, 'index.html'), body, 'utf8');
}

function updateSitemapXml(posts) {
  const p = path.join(ROOT, 'sitemap.xml');
  let xml = fs.readFileSync(p, 'utf8');
  // Remove any blog entries this script added before (idempotent).
  xml = xml.replace(/  <url><loc>https:\/\/stocklensa\.com\/blog\/[^<]*<\/loc><lastmod>[^<]*<\/lastmod><changefreq>weekly<\/changefreq><priority>0\.8<\/priority><\/url>\n/g, '');
  const entries = [`  <url><loc>${SITE_URL}/blog/</loc><lastmod>${posts.length ? posts[0].date : '2026-11-28'}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>`];
  for (const post of posts) {
    entries.push(`  <url><loc>${post.url}</loc><lastmod>${post.date}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>`);
  }
  xml = xml.replace('</urlset>', entries.join('\n') + '\n</urlset>');
  fs.writeFileSync(p, xml, 'utf8');
}

function updateSitemapHtml(posts) {
  const p = path.join(ROOT, 'sitemap.html');
  let html = fs.readFileSync(p, 'utf8');
  // Remove blog entries this script added before (idempotent).
  html = html.replace(/<li><a href="\/blog\/[^"]*">.*?<\/li>\n?/g, '');
  const items = [`<li><a href="/blog/">Blog</a> — guides for Adobe Stock contributors: keyword research, metadata and SEO, niches and trends.</li>`];
  for (const post of posts) {
    items.push(`<li><a href="/blog/${escAttr(post.slug)}/">${escHtml(post.title)}</a> — ${escHtml(post.description)}</li>`);
  }
  const anchor = '<li><a href="/">StockLensa — Adobe Stock Research Tool</a>';
  const idx = html.indexOf(anchor);
  if (idx === -1) throw new Error('Could not find the tool entry in sitemap.html');
  const endOfLi = html.indexOf('</li>', idx) + '</li>'.length;
  html = html.slice(0, endOfLi) + '\n' + items.join('\n') + html.slice(endOfLi);
  // Keep the "Last updated" line honest: newest post date.
  if (posts.length) {
    html = html.replace(
      /<p class="updated">Last updated: [^<]*<\/p>/,
      `<p class="updated">Last updated: ${formatDate(posts[0].date)}</p>`,
    );
  }
  fs.writeFileSync(p, html, 'utf8');
}

function main() {
  const tpl = loadTemplate();
  const posts = readPosts();
  for (const post of posts) buildPostPage(tpl, post);
  buildListPage(tpl, posts);
  updateSitemapXml(posts);
  updateSitemapHtml(posts);
  console.log(`Built ${posts.length} post(s): ${posts.map((p) => p.slug).join(', ') || '(none)'}`);
  console.log('Generated blog/index.html and blog/<slug>/index.html; updated sitemap.xml and sitemap.html.');
}

main();
