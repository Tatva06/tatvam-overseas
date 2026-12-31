#!/usr/bin/env node
/**
 * Weekly SEO & Technical Health Check for https://www.tatvamoverseasinc.com
 * Uses Node.js built-ins only (Node 18+ fetch).
 *
 * Usage:
 *   node scripts/health-check.js [baseUrl]
 *
 * Exits 0 if all checks PASS, 1 if any check FAILS.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const BASE_URL = (process.argv[2] || process.env.BASE_URL || 'https://www.tatvamoverseasinc.com').replace(/\/$/, '');
const UA = 'Mozilla/5.0 (compatible; TatvamHealthCheck/1.0; +https://www.tatvamoverseasinc.com)';

const passes = [];
const failures = [];

function decodeEntities(str) {
  return String(str)
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function pass(msg) { passes.push(`PASS: ${msg}`); }
function fail(msg) { failures.push(`FAIL: ${msg}`); }

function walkLocalHtml(dir, rootDir = dir) {
  let results = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === '.git' || ent.name === 'node_modules' || ent.name === 'scripts' || ent.name === 'docs' || ent.name === 'src-images') continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      results = results.concat(walkLocalHtml(full, rootDir));
    } else if (ent.name.endsWith('.html')) {
      results.push(path.relative(rootDir, full).replace(/\\/g, '/'));
    }
  }
  return results;
}

async function checkExternalUrl(url) {
  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36' },
      signal: AbortSignal.timeout(12000),
    });
    return res.status;
  } catch (err) {
    return `ERR(${err.message})`;
  }
}

async function main() {
  console.log(`Running health check against ${BASE_URL} ...`);

  // 1. Fetch live sitemap
  const smUrl = `${BASE_URL}/sitemap.xml`;
  const smRes = await fetch(smUrl, { headers: { 'User-Agent': UA } });
  if (smRes.status !== 200) {
    fail(`Sitemap ${smUrl} returned HTTP ${smRes.status}`);
    printAndExit();
    return;
  }
  const smXml = await smRes.text();
  if (smXml.includes('<changefreq>') || smXml.includes('<priority>')) {
    fail('sitemap.xml contains <changefreq> or <priority>');
  } else {
    pass('sitemap.xml excludes <changefreq> and <priority>');
  }

  const locs = [...smXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].trim());
  if (locs.length === 0) {
    fail('sitemap.xml has 0 URLs');
    printAndExit();
    return;
  }
  pass(`sitemap.xml loaded with ${locs.length} URLs`);

  const titles = new Map();
  const descs = new Map();
  const checkedInternal = new Map();
  let marketNotesHtml = null;

  // 2. Check every URL in sitemap (in batches of 8 for speed)
  const BATCH_SIZE = 8;
  for (let i = 0; i < locs.length; i += BATCH_SIZE) {
    const batch = locs.slice(i, i + BATCH_SIZE);
    await Promise.all(batch.map(async (loc) => {
    let res;
    try {
      res = await fetch(loc, { redirect: 'manual', headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(15000) });
    } catch (err) {
      fail(`${loc} fetch error: ${err.message}`);
      return;
    }

    if (res.status !== 200) {
      fail(`${loc} returned HTTP ${res.status} (expected 200, no redirects)`);
      return;
    }

    const html = await res.text();
    if (loc.endsWith('/market-notes')) marketNotesHtml = html;

    // Noindex check
    const xRobots = res.headers.get('x-robots-tag') || '';
    const metaNoindex = /<meta[^>]+name=["']robots["'][^>]+noindex/i.test(html);
    if (/noindex/i.test(xRobots) || metaNoindex) {
      fail(`${loc} has noindex (${xRobots || 'meta robots'})`);
    }

    // Canonical check
    const canMatch = html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i);
    if (!canMatch || canMatch[1] !== loc) {
      fail(`${loc} canonical mismatch: got "${canMatch ? canMatch[1] : 'none'}"`);
    }

    // Title & description checks
    const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
    const title = titleMatch ? decodeEntities(titleMatch[1].trim()) : '';
    if (!title) fail(`${loc} missing <title>`);
    else if (title.length > 60) fail(`${loc} title too long (${title.length} > 60): "${title}"`);
    if (title) {
      if (titles.has(title)) fail(`Duplicate title "${title}" on ${loc} and ${titles.get(title)}`);
      else titles.set(title, loc);
    }

    const descMatch = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)["']/i);
    const desc = descMatch ? decodeEntities(descMatch[1].trim()) : '';
    if (!desc) fail(`${loc} missing meta description`);
    else if (desc.length > 155) fail(`${loc} description too long (${desc.length} > 155)`);
    if (desc) {
      if (descs.has(desc)) fail(`Duplicate description on ${loc} and ${descs.get(desc)}`);
      else descs.set(desc, loc);
    }

    // H1 count
    const h1Count = (html.match(/<h1[\s>]/gi) || []).length;
    if (h1Count !== 1) fail(`${loc} has ${h1Count} <h1> tags (expected 1)`);

    // JSON-LD parse & FAQPage parity
    for (const jm of html.matchAll(/<script\s+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
      let parsed;
      try {
        parsed = JSON.parse(jm[1]);
      } catch (err) {
        fail(`${loc} invalid JSON-LD: ${err.message}`);
        continue;
      }
      for (const node of (parsed['@graph'] || [parsed])) {
        if (node['@type'] === 'FAQPage' && Array.isArray(node.mainEntity)) {
          for (const q of node.mainEntity) {
            const qName = (q.name || '').trim();
            const qEsc = qName.replace(/&/g, '&amp;');
            if (!html.includes(qName) && !html.includes(qEsc)) {
              fail(`${loc} FAQPage question missing from visible HTML: "${qName}"`);
            }
          }
        }
      }
    }

    // Image alt, width, height
    for (const im of html.matchAll(/<img\b[^>]*>/gi)) {
      const tag = im[0];
      if (!/\balt=/i.test(tag) || !/\bwidth=/i.test(tag) || !/\bheight=/i.test(tag)) {
        fail(`${loc} <img> missing alt/width/height: ${tag.slice(0, 100)}`);
      }
    }

    // Internal links check
    for (const hm of html.matchAll(/href=["']([^"']+)["']/gi)) {
      const h = hm[1];
      if (h.startsWith('http://') || h.startsWith('https://') || h.startsWith('mailto:') || h.startsWith('tel:') || h.startsWith('#') || h.startsWith('javascript:')) continue;
      if (!h.startsWith('/')) {
        fail(`${loc} relative internal link: "${h}"`);
        continue;
      }
      const clean = h.split('#')[0].split('?')[0];
      if (clean.endsWith('.html')) {
        fail(`${loc} .html internal link: "${h}"`);
      }
      if (!checkedInternal.has(clean)) {
        checkedInternal.set(clean, 'PENDING');
        try {
          const lr = await fetch(`${BASE_URL}${clean}`, { method: 'HEAD', redirect: 'follow', headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(10000) });
          checkedInternal.set(clean, lr.status);
        } catch (err) {
          checkedInternal.set(clean, `ERR(${err.message})`);
        }
      }
      const st = checkedInternal.get(clean);
      if (st !== 'PENDING' && st !== 200) {
        fail(`${loc} broken internal link "${h}" -> HTTP ${st}`);
      }
    }
    }));
  }

  // 3. Local orphan check (if running in repo)
  const repoRoot = path.join(__dirname, '..');
  if (fs.existsSync(path.join(repoRoot, 'index.html'))) {
    const localFiles = walkLocalHtml(repoRoot);
    const sitemapPaths = new Set(locs.map(l => {
      const p = new URL(l).pathname;
      return p === '/' ? 'index.html' : p.slice(1) + '.html';
    }));
    const ignored = new Set(['404.html', 'admin.html']);
    const orphans = localFiles.filter(f => !sitemapPaths.has(f) && !ignored.has(f));
    if (orphans.length > 0) {
      fail(`Orphan HTML files not in sitemap.xml: ${orphans.join(', ')}`);
    } else {
      pass('Zero orphan HTML files outside sitemap.xml');
    }
  }

  // 4. External links on /market-notes
  if (marketNotesHtml) {
    const mainSection = (marketNotesHtml.match(/<main[\s\S]*?<\/main>/i) || [marketNotesHtml])[0];
    const extUrls = [...new Set([...mainSection.matchAll(/href=["'](https?:\/\/[^"']+)["']/gi)].map(m => m[1]))]
      .filter(u => !u.startsWith('https://wa.me/'));
    for (const eu of extUrls) {
      const st = await checkExternalUrl(eu);
      if (st !== 200) {
        fail(`/market-notes external link returned ${st}: ${eu}`);
      } else {
        pass(`/market-notes external link 200: ${eu}`);
      }
    }
  }

  printAndExit();
}

function printAndExit() {
  console.log('\n=== HEALTH CHECK SUMMARY ===');
  for (const p of passes) console.log(p);
  for (const f of failures) console.log(f);
  console.log(`\nTotal PASS: ${passes.length} | Total FAIL: ${failures.length}`);
  process.exit(failures.length > 0 ? 1 : 0);
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
