#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const OUT_PATH = path.join(__dirname, '..', 'data', 'market-rates.json');
const METAL_SYMBOLS = ['NI', 'ZN', 'JBP', 'HG', 'ALI', 'XAU', 'XAG', 'XPT'];
const PRECIOUS_METALS = new Set(['XAU', 'XAG', 'XPT']);
const FX_SYMBOLS = ['USD', 'GBP', 'EUR', 'AED'];
const GRAMS_PER_TOZ = 31.1034768;
const KG_PER_LB = 0.45359237;

function readExisting() {
  try {
    return JSON.parse(fs.readFileSync(OUT_PATH, 'utf8'));
  } catch {
    return null;
  }
}

function getISTInfo() {
  const now = new Date();
  const istParts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(now);

  const map = Object.fromEntries(istParts.map((p) => [p.type, p.value]));
  const isWeekend = map.weekday === 'Sat' || map.weekday === 'Sun';
  const updatedAtIST = `${map.day} ${map.month}, ${map.hour}:${map.minute} ${(map.dayPeriod || '').toUpperCase()} IST`.trim();
  return { updatedAtIST, updatedAtISO: now.toISOString(), isWeekend };
}

function convertMetalPrice(sym, rawPrice, rawUnit) {
  const u = String(rawUnit || '').toLowerCase().trim();
  const isPrecious = PRECIOUS_METALS.has(sym);

  if (isPrecious) {
    // Target: /g
    if (!u || u.includes('toz') || u.includes('troy') || u === 'oz') {
      return { price: rawPrice / GRAMS_PER_TOZ, unit: '/g' };
    }
    if (u === 'kg' || u.includes('kilogram')) {
      return { price: rawPrice / 1000, unit: '/g' };
    }
    return { price: rawPrice, unit: '/g' };
  }

  // Industrial metals target: /kg
  if (u === 'mt' || u.includes('tonne') || u.includes('metric_ton') || u === 't') {
    return { price: rawPrice / 1000, unit: '/kg' };
  }
  if (u === 'lb' || u === 'lbs' || u.includes('pound')) {
    return { price: rawPrice / KG_PER_LB, unit: '/kg' };
  }
  if (u === 'g' || u === 'gram' || u === 'grams') {
    return { price: rawPrice * 1000, unit: '/kg' };
  }
  if (u.includes('toz') || u.includes('troy') || u === 'oz') {
    return { price: (rawPrice / GRAMS_PER_TOZ) * 1000, unit: '/kg' };
  }
  return { price: rawPrice, unit: '/kg' };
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
    name: sym === 'XAU' ? 'GOLD (24K SPOT)' : (fallback?.name || sym),
    price: Number(converted.price.toFixed(2)),
    unit: converted.unit,
    changePct: Number.isFinite(change) ? Number(change.toFixed(2)) : 0,
  };
}

async function fetchMetalCharts(existingMetals) {
  const apiKey = (process.env.METALCHARTS_API_KEY || '').trim();
  if (!apiKey) {
    console.warn('[fetch-rates] METALCHARTS_API_KEY is not set; preserving previous metal rates.');
    return { metals: existingMetals, updated: false };
  }

  const res = await fetch('https://api.metalcharts.org/v1/prices?currency=INR', {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: 'application/json',
    },
  });

  console.log(`[fetch-rates] MetalCharts HTTP status: ${res.status}`);
  if (!res.ok) {
    throw new Error(`MetalCharts HTTP ${res.status}`);
  }

  const payload = await res.json();
  console.log('[fetch-rates] MetalCharts top-level keys:', Object.keys(payload || {}));
  const sample = payload?.prices?.XAU || payload?.data?.XAU || payload?.XAU || null;
  if (sample) console.log('[fetch-rates] MetalCharts XAU sample:', JSON.stringify(sample));

  const updated = { ...existingMetals };
  for (const sym of METAL_SYMBOLS) {
    const entry = extractMetalEntry(payload, sym, existingMetals?.[sym]);
    if (entry) updated[sym] = entry;
  }
  return { metals: updated, updated: true };
}

async function fetchOpenExchangeRates(existingFx) {
  const res = await fetch('https://open.er-api.com/v6/latest/USD', {
    headers: { Accept: 'application/json' },
  });

  console.log(`[fetch-rates] open.er-api HTTP status: ${res.status}`);
  if (!res.ok) {
    throw new Error(`open.er-api HTTP ${res.status}`);
  }

  const payload = await res.json();
  const rates = payload?.rates || {};
  const inr = Number(rates.INR);
  if (!Number.isFinite(inr) || inr <= 0) {
    throw new Error('open.er-api missing INR rate');
  }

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

async function main() {
  const existing = readExisting() || { metals: {}, forex: {} };
  const ist = getISTInfo();

  let metals = existing.metals || {};
  let forex = existing.forex || {};
  let metalUpdated = false;
  let fxUpdated = false;

  try {
    const mc = await fetchMetalCharts(metals);
    metals = mc.metals;
    metalUpdated = mc.updated;
  } catch (err) {
    console.error('[fetch-rates] MetalCharts fetch failed, keeping previous metal rates:', err.message);
  }

  try {
    forex = await fetchOpenExchangeRates(forex);
    fxUpdated = true;
  } catch (err) {
    console.error('[fetch-rates] open.er-api fetch failed, keeping previous forex rates:', err.message);
  }

  // Always preserve manual weekly benchmarks CR (Ferro-Chrome) & MO (Molybdenum)
  if (existing.metals?.CR) metals.CR = existing.metals.CR;
  if (existing.metals?.MO) metals.MO = existing.metals.MO;
  if (metals.XAU) metals.XAU.name = 'GOLD (24K SPOT)';

  if (!metalUpdated && !fxUpdated && existing.updatedAtIST) {
    console.warn('[fetch-rates] Both APIs failed; skipping file overwrite to preserve valid previous data.');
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
