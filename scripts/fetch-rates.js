#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const OUT_PATH = path.join(__dirname, '..', 'data', 'market-rates.json');
const METAL_SYMBOLS = ['NI', 'ZN', 'JBP', 'HG', 'ALI', 'XAU', 'XAG', 'XPT'];
const FX_SYMBOLS = ['USD', 'GBP', 'EUR', 'AED'];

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

  const price = typeof raw === 'number' ? raw : Number(raw.price ?? raw.rate ?? raw.value ?? raw.spot);
  if (!Number.isFinite(price) || price <= 0) return fallback || null;

  const change = typeof raw === 'object'
    ? Number(raw.change_24h ?? raw.changePct ?? raw.change_pct ?? raw.changePercent ?? raw.pct_change ?? raw.change ?? fallback?.changePct ?? 0)
    : Number(fallback?.changePct ?? 0);

  return {
    symbol: sym,
    name: fallback?.name || sym,
    price: Number(price.toFixed(2)),
    unit: (typeof raw === 'object' && raw.unit) ? raw.unit : (fallback?.unit || 'INR'),
    changePct: Number.isFinite(change) ? Number(change.toFixed(2)) : 0,
  };
}

async function fetchMetalCharts(existingMetals) {
  const apiKey = (process.env.METALCHARTS_API_KEY || '').trim();
  if (!apiKey) {
    console.warn('[fetch-rates] METALCHARTS_API_KEY is not set; preserving previous metal rates.');
    return existingMetals;
  }

  const res = await fetch('https://api.metalcharts.org/v1/prices?currency=INR', {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: 'application/json',
    },
  });

  if (!res.ok) {
    throw new Error(`MetalCharts HTTP ${res.status}`);
  }

  const payload = await res.json();
  const updated = { ...existingMetals };
  for (const sym of METAL_SYMBOLS) {
    const entry = extractMetalEntry(payload, sym, existingMetals?.[sym]);
    if (entry) updated[sym] = entry;
  }
  return updated;
}

async function fetchFrankfurter(existingFx) {
  const res = await fetch(`https://api.frankfurter.dev/v1/latest?base=INR&symbols=${FX_SYMBOLS.join(',')}`, {
    headers: { Accept: 'application/json' },
  });

  if (!res.ok) {
    throw new Error(`Frankfurter HTTP ${res.status}`);
  }

  const payload = await res.json();
  const rates = payload?.rates || {};
  const updated = { ...existingFx };

  for (const code of FX_SYMBOLS) {
    const r = Number(rates[code]);
    if (Number.isFinite(r) && r > 0) {
      const inrPerUnit = Number((1 / r).toFixed(2));
      const prevPrice = existingFx?.[code]?.price;
      const changePct = prevPrice && prevPrice > 0
        ? Number((((inrPerUnit - prevPrice) / prevPrice) * 100).toFixed(2))
        : Number(existingFx?.[code]?.changePct ?? 0);
      updated[code] = {
        pair: `${code}/INR`,
        price: inrPerUnit,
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
    metals = await fetchMetalCharts(metals);
    metalUpdated = true;
  } catch (err) {
    console.error('[fetch-rates] MetalCharts fetch failed, keeping previous metal rates:', err.message);
  }

  try {
    forex = await fetchFrankfurter(forex);
    fxUpdated = true;
  } catch (err) {
    console.error('[fetch-rates] Frankfurter fetch failed, keeping previous forex rates:', err.message);
  }

  // Always preserve manual weekly benchmarks CR (Ferro-Chrome) & MO (Molybdenum)
  if (existing.metals?.CR) metals.CR = existing.metals.CR;
  if (existing.metals?.MO) metals.MO = existing.metals.MO;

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
  console.log(`[fetch-rates] Updated ${OUT_PATH} (${ist.updatedAtIST})`);
}

main().catch((err) => {
  console.error('[fetch-rates] Fatal error:', err);
  process.exitCode = 1;
});
