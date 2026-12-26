#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const OUT_PATH = path.join(ROOT, 'data', 'market-rates.json');
const USAGE_LOG_PATH = path.join(ROOT, 'data', 'api-usage-log.json');

const METALCHARTS_SYMBOLS = ['NI', 'ZN', 'JBP', 'HG', 'ALI', 'XAU', 'XAG', 'XPT'];
const PRECIOUS_METALS = new Set(['XAU', 'XAG', 'XPT']);
const METAL_NAMES = {
  NI: 'NICKEL (LME)',
  ZN: 'ZINC',
  JBP: 'STEEL',
  HG: 'COPPER',
  ALI: 'ALUMINUM',
  XAU: 'GOLD (24K)',
  XAG: 'SILVER',
  XPT: 'PLATINUM',
};
const FX_SYMBOLS = ['USD', 'GBP', 'EUR', 'AED'];
const GRAMS_PER_TOZ = 31.1034768;
const LB_PER_KG = 2.20462262;

function readJsonSafe(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function getISTInfo() {
  const now = new Date();
  const istParts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(now);

  const map = Object.fromEntries(istParts.map((p) => [p.type, p.value]));
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthIdx = Math.max(0, Number(map.month) - 1);
  const isWeekend = map.weekday === 'Sat' || map.weekday === 'Sun';
  const updatedAtIST = `${map.day} ${monthNames[monthIdx] || map.month}, ${map.hour}:${map.minute} ${(map.dayPeriod || '').toUpperCase()} IST`.trim();
  const monthKey = `${map.year}-${map.month}`;
  return { updatedAtIST, updatedAtISO: now.toISOString(), isWeekend, monthKey };
}

function convertMetalPrice(sym, rawPrice, rawUnit) {
  const u = String(rawUnit || '').toLowerCase().trim();

  if (PRECIOUS_METALS.has(sym)) {
    let perGram = rawPrice;
    if (!u || u.includes('toz') || u.includes('troy') || u === 'oz') {
      perGram = rawPrice / GRAMS_PER_TOZ;
    } else if (u === 'kg' || u.includes('kilogram')) {
      perGram = rawPrice / 1000;
    }
    return { price: perGram, unit: '/g' };
  }

  let perKg = rawPrice;
  if (u === 'mt' || u.includes('tonne') || u.includes('metric_ton') || u === 't') {
    perKg = rawPrice / 1000;
  } else if (u === 'lb' || u === 'lbs' || u.includes('pound')) {
    perKg = rawPrice * LB_PER_KG;
  } else if (u === 'g' || u === 'gram' || u === 'grams') {
    perKg = rawPrice * 1000;
  } else if (u.includes('toz') || u.includes('troy') || u === 'oz') {
    perKg = (rawPrice / GRAMS_PER_TOZ) * 1000;
  } else if (!u) {
    perKg = sym === 'HG' ? rawPrice * LB_PER_KG : rawPrice / 1000;
  }

  return { price: perKg, unit: '/kg' };
}

function extractMetalEntry(payload, sym, fallback) {
  const sources = [
    payload?.prices?.[sym],
    payload?.data?.[sym],
    payload?.rates?.[sym],
    payload?.[sym],
    Array.isArray(payload?.data) ? payload.data.find((x) => (x.symbol || x.code) === sym) : null,
    Array.isArray(payload?.prices) ? payload.prices.find((x) => (x.symbol || x.code) === sym) : null,
  ].filter(Boolean);

  const raw = sources[0];
  if (raw == null) return fallback || null;

  const rawPrice = typeof raw === 'number' ? raw : Number(raw.price ?? raw.rate ?? raw.value ?? raw.spot);
  if (!Number.isFinite(rawPrice) || rawPrice <= 0) return fallback || null;

  const rawUnit = typeof raw === 'object' ? (raw.unit || raw.units || '') : '';
  const converted = convertMetalPrice(sym, rawPrice, rawUnit);

  const change = typeof raw === 'object'
    ? Number(raw.change_24h ?? raw.changePct ?? raw.change_pct ?? raw.changePercent ?? raw.pct_change ?? raw.change ?? fallback?.changePct ?? 0)
    : Number(fallback?.changePct ?? 0);

  return {
    symbol: sym,
    name: METAL_NAMES[sym] || fallback?.name || sym,
    price: Number(converted.price.toFixed(2)),
    unit: converted.unit,
    changePct: Number.isFinite(change) ? Number(change.toFixed(2)) : 0,
  };
}

// Call 1: Live Intraday Forex (ExchangeRate-API Open Access)
async function fetchOpenExchangeRates(existingFx) {
  const res = await fetch('https://open.er-api.com/v6/latest/USD', {
    headers: { Accept: 'application/json' },
  });
  console.log(`[fetch-rates] Call 1 open.er-api HTTP status: ${res.status}`);
  if (!res.ok) throw new Error(`open.er-api HTTP ${res.status}`);

  const payload = await res.json();
  const rates = payload?.rates || {};
  const inr = Number(rates.INR);
  if (!Number.isFinite(inr) || inr <= 0) throw new Error('open.er-api missing INR rate');

  const crossRates = {
    USD: inr,
    GBP: inr / Number(rates.GBP),
    EUR: inr / Number(rates.EUR),
    AED: inr / Number(rates.AED),
  };

  const updated = { ...existingFx };
  for (const code of FX_SYMBOLS) {
    const val = crossRates[code];
    if (Number.isFinite(val) && val > 0) {
      const price = Number(val.toFixed(2));
      const prevPrice = existingFx?.[code]?.price;
      const changePct = prevPrice && prevPrice > 0
        ? Number((((price - prevPrice) / prevPrice) * 100).toFixed(2))
        : Number(existingFx?.[code]?.changePct ?? 0);
      updated[code] = {
        pair: `${code}/INR`,
        price,
        unit: 'INR',
        changePct,
      };
    }
  }
  return updated;
}

// Call 2: Metal Spot Prices (MetalCharts Official API)
async function fetchMetalCharts(existingMetals) {
  const apiKey = (process.env.METALCHARTS_API_KEY || '').trim();
  if (!apiKey) {
    console.warn('[fetch-rates] METALCHARTS_API_KEY not set; preserving previous metal rates.');
    return { metals: existingMetals, updated: false, httpStatus: 'SKIPPED_NO_KEY' };
  }

  const res = await fetch('https://api.metalcharts.org/v1/prices?currency=INR', {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: 'application/json',
    },
  });

  console.log(`[fetch-rates] Call 2 MetalCharts HTTP status: ${res.status}`);
  if (!res.ok) {
    return { metals: existingMetals, updated: false, httpStatus: res.status };
  }

  const payload = await res.json();
  const updated = { ...existingMetals };
  for (const sym of METALCHARTS_SYMBOLS) {
    const entry = extractMetalEntry(payload, sym, existingMetals?.[sym]);
    if (entry) updated[sym] = entry;
  }
  return { metals: updated, updated: true, httpStatus: res.status };
}

function appendUsageLog(ist, mcStatus) {
  const log = readJsonSafe(USAGE_LOG_PATH, { quotaMonthlyLimit: 200, runs: [] });
  const runs = Array.isArray(log.runs) ? log.runs : [];
  runs.push({
    timestampIST: ist.updatedAtIST,
    timestampISO: ist.updatedAtISO,
    month: ist.monthKey,
    metalChartsHttpStatus: mcStatus,
  });
  const trimmed = runs.slice(-200);
  const monthlyCalls = trimmed.filter(
    (r) => r.month === ist.monthKey && typeof r.metalChartsHttpStatus === 'number'
  ).length;

  const nextLog = {
    quotaMonthlyLimit: 200,
    currentMonth: ist.monthKey,
    monthlyMetalChartsCalls: monthlyCalls,
    runs: trimmed,
  };
  fs.mkdirSync(path.dirname(USAGE_LOG_PATH), { recursive: true });
  fs.writeFileSync(USAGE_LOG_PATH, JSON.stringify(nextLog, null, 2) + '\n', 'utf8');
  console.log(`[fetch-rates] MetalCharts monthly usage: ${monthlyCalls}/200 (${ist.monthKey})`);
}

async function main() {
  const existing = readJsonSafe(OUT_PATH, { metals: {}, forex: {} });
  const ist = getISTInfo();

  let metals = { ...(existing.metals || {}) };
  let forex = { ...(existing.forex || {}) };
  let fxOk = false;
  let mcOk = false;
  let mcStatus = 'NOT_RUN';

  try {
    forex = await fetchOpenExchangeRates(forex);
    fxOk = true;
  } catch (err) {
    console.error('[fetch-rates] open.er-api failed:', err.message);
  }

  try {
    const mc = await fetchMetalCharts(metals);
    metals = mc.metals;
    mcOk = mc.updated;
    mcStatus = mc.httpStatus;
  } catch (err) {
    console.error('[fetch-rates] MetalCharts failed:', err.message);
    mcStatus = 'ERROR';
  }

  appendUsageLog(ist, mcStatus);

  if (!fxOk && !mcOk && existing.updatedAtIST) {
    console.warn('[fetch-rates] All API calls failed; skipping market-rates.json overwrite.');
    return;
  }

  const output = {
    updatedAtIST: ist.updatedAtIST,
    updatedAtISO: ist.updatedAtISO,
    isWeekend: ist.isWeekend,
    metals,
    forex,
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log(`[fetch-rates] Updated ${OUT_PATH} (${ist.updatedAtIST}) | USD/INR=${forex?.USD?.price}`);
}

main().catch((err) => {
  console.error('[fetch-rates] Fatal error:', err);
  process.exitCode = 1;
});
