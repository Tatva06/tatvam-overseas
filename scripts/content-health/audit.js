#!/usr/bin/env node
/**
 * Content Health, Repetition, Anchor, Overlap & Schema Parity Auditor
 * Uses Node.js built-in modules only. Excluded from Vercel deployment.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const SITEMAP_PATH = path.join(ROOT, 'sitemap.xml');

function urlToFile(loc) {
  let p = loc.replace(/^https?:\/\/(www\.)?tatvamoverseasinc\.com/, '');
  if (!p || p === '/') return path.join(ROOT, 'index.html');
  p = p.replace(/^\//, '');
  if (p.endsWith('.pdf')) return null;
  if (fs.existsSync(path.join(ROOT, p + '.html'))) return path.join(ROOT, p + '.html');
  if (fs.existsSync(path.join(ROOT, p, 'index.html'))) return path.join(ROOT, p, 'index.html');
  return null;
}

function decodeEntities(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/&bull;/g, '•')
    .replace(/&times;/g, '×')
    .replace(/&darr;|&uarr;/g, '')
    .replace(/&sup3;/g, '³')
    .replace(/&plusmn;/g, '±')
    .replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&lsquo;|&rsquo;/g, "'")
    .replace(/&check;/g, '✓')
    .replace(/&larr;|&rarr;/g, '');
}

function stripTags(html) {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMain(html) {
  let body = html;
  const mainMatch = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  if (mainMatch) body = mainMatch[1];
  // Remove header, footer, nav, breadcrumb bar
  body = body
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ');
  return body;
}

function getSentences(text) {
  return text
    .split(/(?<=[.!?])\s+/)
    .map(s => s.trim())
    .filter(s => s.split(/\s+/).length >= 8);
}

function getNgrams(words, n) {
  const counts = {};
  for (let i = 0; i <= words.length - n; i++) {
    const g = words.slice(i, i + n).join(' ');
    counts[g] = (counts[g] || 0) + 1;
  }
  return counts;
}

function normText(s) {
  return decodeEntities(s).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function run() {
  const sm = fs.readFileSync(SITEMAP_PATH, 'utf8');
  const locs = [...sm.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);

  const pageData = [];
  const sentenceMap = {}; // normalized sentence -> [urls]
  const anchorMap = {}; // `${target}|||${anchor}` -> [sourceUrls]
  const genericAnchors = [];
  const ctaOccurrences = [];
  const schemaIssues = [];
  const blogChecks = [];
  const productChecks = [];

  for (const loc of locs) {
    const file = urlToFile(loc);
    if (!file) continue;
    const raw = fs.readFileSync(file, 'utf8');
    const relPath = path.relative(ROOT, file);
    const mainHtml = extractMain(raw);
    const mainText = stripTags(mainHtml);
    const words = mainText.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter(Boolean);

    // 1. Repetition within page (2-4 word phrases > 4 per 100 words)
    const highPhrases = [];
    if (words.length >= 100) {
      for (const n of [2, 3, 4]) {
        const ng = getNgrams(words, n);
        for (const [phrase, cnt] of Object.entries(ng)) {
          const per100 = (cnt / words.length) * 100;
          if (per100 > 4 && cnt >= 5) {
            highPhrases.push({ phrase, cnt, per100: per100.toFixed(1) });
          }
        }
      }
    }

    // Repeated sentences within page
    const sents = getSentences(mainText);
    const seenLocal = new Set();
    const dupLocal = [];
    for (const s of sents) {
      const k = s.toLowerCase();
      if (seenLocal.has(k)) dupLocal.push(s);
      seenLocal.add(k);
      if (!sentenceMap[k]) sentenceMap[k] = [];
      if (!sentenceMap[k].includes(relPath)) sentenceMap[k].push(relPath);
    }

    // Shared CTA check
    if (/Stockist,\s*Dealer\s*(&amp;|&)\s*Supplier\s*in\s*Mumbai/i.test(raw)) {
      ctaOccurrences.push(relPath);
    }

    // 2. Anchors in main content (excluding header/footer/nav)
    const anchorRe = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let am;
    while ((am = anchorRe.exec(mainHtml)) !== null) {
      const href = am[1].split('#')[0].split('?')[0];
      if (!href || !href.startsWith('/') || href.startsWith('/assets')) continue;
      const anchorText = stripTags(am[2]).trim();
      if (!anchorText) continue;
      const lowerA = anchorText.toLowerCase();
      if (['click here', 'read more', 'learn more', 'here'].includes(lowerA)) {
        genericAnchors.push({ page: relPath, href, anchor: anchorText });
      }
      const key = `${href}|||${lowerA}`;
      if (!anchorMap[key]) anchorMap[key] = [];
      anchorMap[key].push(relPath);
    }

    // 3. Title & H1
    const titleM = raw.match(/<title>(.*?)<\/title>/i);
    const h1M = raw.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    const title = titleM ? normText(titleM[1]) : '';
    const h1 = h1M ? normText(h1M[1]) : '';
    pageData.push({
      loc,
      relPath,
      title,
      h1,
      wordCount: words.length,
      wordSet: new Set(words.filter(w => w.length > 3)),
      highPhrases,
      dupLocal
    });

    // 4. Blog & Product checks
    if (relPath.startsWith('blog/') && relPath !== 'blog.html') {
      const hasShortAnswer = /Short Answer|Quick Answer/i.test(mainHtml);
      const hasToc = /Table of Contents/i.test(mainHtml);
      blogChecks.push({ relPath, words: words.length, hasShortAnswer, hasToc });
    }
    if (relPath.startsWith('products/') && relPath !== 'products.html') {
      const hasHowToOrder = /how to order|ordering/i.test(mainText);
      const hasPriceFactors = /price.*factor|what determines.*price|what affects.*price|pricing/i.test(mainText);
      productChecks.push({ relPath, hasHowToOrder, hasPriceFactors });
    }

    // 5. JSON-LD & FAQ parity
    const ldBlocks = [...raw.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)];
    let faqCount = 0;
    let schemaFaqs = [];
    for (const b of ldBlocks) {
      try {
        const parsed = JSON.parse(b[1]);
        const items = Array.isArray(parsed) ? parsed : (parsed['@graph'] || [parsed]);
        for (const it of items) {
          if (!it || typeof it !== 'object') continue;
          if (it['@type'] === 'Review' || it['@type'] === 'AggregateRating' || it.aggregateRating || it.review) {
            schemaIssues.push(`${relPath}: Contains Review/AggregateRating`);
          }
          if (it['@type'] === 'FAQPage') {
            faqCount++;
            schemaFaqs = (it.mainEntity || []).map(q => ({
              q: normText(q.name || ''),
              a: normText((q.acceptedAnswer && q.acceptedAnswer.text) || '')
            }));
          }
        }
      } catch (e) {
        schemaIssues.push(`${relPath}: Invalid JSON-LD (${e.message})`);
      }
    }
    if (faqCount > 1) schemaIssues.push(`${relPath}: Multiple FAQPage blocks (${faqCount})`);

    // Visible FAQs (<details>, .faq-item, or FAQ card blocks)
    const visFaqs = [];
    const detRe = /<details[^>]*>\s*<summary[^>]*>([\s\S]*?)<\/summary>\s*<div[^>]*>([\s\S]*?)<\/div>\s*<\/details>/gi;
    let dm;
    while ((dm = detRe.exec(raw)) !== null) {
      visFaqs.push({ q: normText(dm[1]), a: normText(dm[2]) });
    }
    if (visFaqs.length === 0) {
      const itemRe = /<div class="faq-item[\s\S]*?<h3[^>]*>([\s\S]*?)<\/h3>[\s\S]*?<div class="faq-content[\s\S]*?<div[^>]*>([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>/gi;
      while ((dm = itemRe.exec(raw)) !== null) {
        visFaqs.push({ q: normText(dm[1]), a: normText(dm[2]) });
      }
    }
    if (visFaqs.length === 0) {
      const faqSec = raw.match(/<!-- Frequently Asked Questions -->[\s\S]*?<\/section>/i);
      if (faqSec) {
        const cardRe = /<div class="border border-slate-200 rounded-xl p-5 bg-slate-50">\s*<h3[^>]*>([\s\S]*?)<\/h3>\s*<p[^>]*>([\s\S]*?)<\/p>/gi;
        while ((dm = cardRe.exec(faqSec[0])) !== null) {
          visFaqs.push({ q: normText(dm[1]), a: normText(dm[2]) });
        }
      }
    }
    if (faqCount === 1 && visFaqs.length !== schemaFaqs.length) {
      schemaIssues.push(`${relPath}: Visible FAQs (${visFaqs.length}) != JSON-LD FAQs (${schemaFaqs.length})`);
    } else if (faqCount === 1) {
      for (let i = 0; i < visFaqs.length; i++) {
        if (visFaqs[i].q !== schemaFaqs[i].q || visFaqs[i].a !== schemaFaqs[i].a) {
          schemaIssues.push(`${relPath}: FAQ #${i + 1} text mismatch between visible and JSON-LD`);
          break;
        }
      }
    }
  }

  // Pairwise similarity > 0.5
  const overlaps = [];
  for (let i = 0; i < pageData.length; i++) {
    for (let j = i + 1; j < pageData.length; j++) {
      const a = pageData[i], b = pageData[j];
      if (a.wordSet.size < 50 || b.wordSet.size < 50) continue;
      let inter = 0;
      for (const w of a.wordSet) if (b.wordSet.has(w)) inter++;
      const union = a.wordSet.size + b.wordSet.size - inter;
      const jaccard = inter / union;
      if (jaccard > 0.5) {
        overlaps.push({ a: a.relPath, b: b.relPath, sim: jaccard.toFixed(2) });
      }
    }
  }

  console.log('=== CONTENT HEALTH AUDIT ===');
  console.log('Pages audited:', pageData.length);
  console.log('\n[1] Shared CTA "Stockist, Dealer & Supplier in Mumbai" found on:', ctaOccurrences.length, 'pages');
  ctaOccurrences.forEach(p => console.log('  -', p));

  console.log('\n[2] Repeated sentences within same page:');
  pageData.filter(p => p.dupLocal.length > 0).forEach(p => console.log('  -', p.relPath, p.dupLocal.length));

  console.log('\n[3] 2-4 word phrases > 4 per 100 words:');
  pageData.filter(p => p.highPhrases.length > 0).forEach(p => console.log('  -', p.relPath, JSON.stringify(p.highPhrases)));

  const crossDups = Object.entries(sentenceMap).filter(([, pages]) => pages.length > 1);
  console.log('\n[4] Cross-page duplicate sentences (8+ words):', crossDups.length);
  crossDups.slice(0, 20).forEach(([s, pages]) => console.log(`  - (${pages.length} pages: ${pages.join(', ')}) "${s.slice(0, 90)}..."`));

  const overAnchors = Object.entries(anchorMap).filter(([, pages]) => pages.length > 3);
  console.log('\n[5] Over-used anchors (>3 uses site-wide):', overAnchors.length);
  overAnchors.forEach(([k, pages]) => console.log(`  - ${k} (${pages.length}x): ${pages.join(', ')}`));
  console.log('Generic anchors:', genericAnchors.length, genericAnchors);

  console.log('\n[6] High-similarity page pairs (>0.5):', overlaps.length);
  overlaps.forEach(o => console.log(`  - ${o.a} <-> ${o.b} (${o.sim})`));

  console.log('\n[7] Blog checks (Short Answer / TOC if >800 words):');
  blogChecks.forEach(b => console.log(`  - ${b.relPath}: words=${b.words}, shortAns=${b.hasShortAnswer}, toc=${b.hasToc}`));

  console.log('\n[8] Product checks (How to order / Price factors):');
  productChecks.forEach(p => console.log(`  - ${p.relPath}: howToOrder=${p.hasHowToOrder}, priceFactors=${p.hasPriceFactors}`));

  console.log('\n[9] Schema / FAQ parity issues:', schemaIssues.length);
  schemaIssues.forEach(s => console.log('  -', s));
}

run();
