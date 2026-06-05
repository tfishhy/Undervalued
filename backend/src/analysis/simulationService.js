const YahooFinance = require('yahoo-finance2').default;
const { db } = require('../db/db');

const yf = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

const DAILY_BUDGET = 1000 / 21; // ~$47.62 per trading day (morning snapshot only)

// ── Lightweight price fetching (no quoteSummary) ───────────────────────────────

async function getSimplePrice(ticker) {
  try {
    const q = await yf.quote(ticker);
    return q?.regularMarketPrice ?? null;
  } catch {
    return null;
  }
}

async function batchPrices(tickers) {
  const map = new Map();
  if (!tickers.length) return map;
  const BATCH = 10;
  for (let i = 0; i < tickers.length; i += BATCH) {
    const batch = tickers.slice(i, i + BATCH);
    if (i > 0) await new Promise(r => setTimeout(r, 120));
    const results = await Promise.all(batch.map(async t => [t, await getSimplePrice(t)]));
    for (const [t, p] of results) if (p !== null) map.set(t, p);
  }
  return map;
}

// ── DB prepared statements ────────────────────────────────────────────────────

const getAllSims        = db.prepare(`SELECT * FROM simulations ORDER BY id`);
const getSimById       = db.prepare(`SELECT * FROM simulations WHERE id = ?`);
const getHoldingsBySim = db.prepare(
  `SELECT * FROM simulation_holdings WHERE sim_id = ? ORDER BY run_date ASC, ticker ASC`
);
const holdingExists = db.prepare(
  `SELECT 1 FROM simulation_holdings WHERE sim_id = ? AND run_date = ? AND ticker = ? LIMIT 1`
);
const insertHolding = db.prepare(
  `INSERT INTO simulation_holdings (sim_id, run_date, ticker, shares, price_at_buy, cost_basis)
   VALUES (?, ?, ?, ?, ?, ?)`
);

// Picks per sim type — prefer tm.price (stored by pipeline), fall back to ms.price
const getHotPicks = db.prepare(
  `SELECT tm.ticker, COALESCE(tm.price, ms.price) as price
   FROM ticker_mentions tm
   LEFT JOIN market_signals ms ON ms.run_id = tm.run_id AND ms.ticker = tm.ticker
   WHERE tm.run_id = ? AND tm.bucket = 'hot'
   ORDER BY tm.mention_count DESC LIMIT ?`
);
const getSleptOnPicks = db.prepare(
  `SELECT tm.ticker, COALESCE(tm.price, ms.price) as price
   FROM ticker_mentions tm
   LEFT JOIN market_signals ms ON ms.run_id = tm.run_id AND ms.ticker = tm.ticker
   WHERE tm.run_id = ? AND tm.bucket = 'slept_on'
   ORDER BY tm.mention_count DESC LIMIT ?`
);
const getGemPicks = db.prepare(
  `SELECT tm.ticker, COALESCE(tm.price, ms.price) as price
   FROM ticker_mentions tm
   LEFT JOIN market_signals ms ON ms.run_id = tm.run_id AND ms.ticker = tm.ticker
   WHERE tm.run_id = ? AND tm.bucket = 'hidden_gem'
   ORDER BY tm.mention_count DESC LIMIT ?`
);
const getConvergencePicks = db.prepare(
  `SELECT cp.ticker, COALESCE(tm.price, ms.price) as price
   FROM convergence_picks cp
   LEFT JOIN market_signals ms ON ms.run_id = cp.run_id AND ms.ticker = cp.ticker
   LEFT JOIN ticker_mentions tm ON tm.run_id = cp.run_id AND tm.ticker = cp.ticker
   WHERE cp.run_id = ?
   ORDER BY cp.confidence DESC LIMIT ?`
);

// ── Pick selection per sim config ─────────────────────────────────────────────

function rawPicksForSim(runId, config) {
  const { type, pickCount } = config;

  if (type === 'hot')         return getHotPicks.all(runId, pickCount);
  if (type === 'convergence') return getConvergencePicks.all(runId, pickCount);
  if (type === 'slept_on')    return getSleptOnPicks.all(runId, pickCount);

  if (type === 'gems_first') {
    const gems = getGemPicks.all(runId, pickCount);
    if (gems.length >= pickCount) return gems.slice(0, pickCount);
    const fill = getSleptOnPicks.all(runId, pickCount - gems.length);
    return [...gems, ...fill];
  }

  if (type === 'blended') {
    const hot    = getHotPicks.all(runId, 2);
    const slept  = getSleptOnPicks.all(runId, 1);
    const gems   = getGemPicks.all(runId, 1);
    const seen   = new Set();
    const picks  = [];
    for (const p of [...hot, ...slept, ...gems]) {
      if (!seen.has(p.ticker)) { seen.add(p.ticker); picks.push(p); }
    }
    return picks.slice(0, 4);
  }

  return [];
}

// ── Snapshot (called after each pipeline run) ─────────────────────────────────

async function takeSnapshot(runId, runDate = null) {
  const today = runDate ?? new Date().toISOString().slice(0, 10);
  const sims  = getAllSims.all();

  for (const sim of sims) {
    const config   = JSON.parse(sim.config);
    const rawPicks = rawPicksForSim(runId, config);
    if (!rawPicks.length) continue;

    // Resolve prices: use market_signals price if available, else fetch live
    const needFetch = rawPicks.filter(p => !p.price || p.price <= 0).map(p => p.ticker);
    const liveMap   = await batchPrices(needFetch);

    const picks = rawPicks.map(p => ({
      ticker: p.ticker,
      price:  (p.price && p.price > 0) ? p.price : (liveMap.get(p.ticker) ?? null),
    })).filter(p => p.price && p.price > 0);

    if (!picks.length) continue;

    const perPickBudget = DAILY_BUDGET / picks.length;
    let saved = 0;

    for (const pick of picks) {
      if (holdingExists.get(sim.id, today, pick.ticker)) continue;
      const shares    = perPickBudget / pick.price;
      const costBasis = perPickBudget; // shares * price = perPickBudget
      insertHolding.run(sim.id, today, pick.ticker, shares, pick.price, costBasis);
      saved++;
    }

    console.log(`[sim] "${sim.name}": ${saved} new holdings for ${today}`);
  }
}

// ── Data helpers ──────────────────────────────────────────────────────────────

function buildSimResult(sim, holdings, priceMap) {
  const enriched = holdings.map(h => {
    const currentPrice = priceMap.get(h.ticker) ?? h.price_at_buy;
    const currentValue = h.shares * currentPrice;
    return {
      date:         h.run_date,
      ticker:       h.ticker,
      shares:       h.shares,
      priceAtBuy:   h.price_at_buy,
      costBasis:    h.cost_basis,
      currentPrice,
      currentValue,
      pnl:          currentValue - h.cost_basis,
    };
  });

  const totalInvested = enriched.reduce((s, h) => s + h.costBasis, 0);
  const currentValue  = enriched.reduce((s, h) => s + h.currentValue, 0);
  const pnl           = currentValue - totalInvested;
  const pnlPercent    = totalInvested > 0 ? (pnl / totalInvested) * 100 : 0;

  return { id: sim.id, name: sim.name, totalInvested, currentValue, pnl, pnlPercent, holdings: enriched };
}

async function getSimulationsData() {
  const sims        = getAllSims.all();
  const allHoldings = sims.flatMap(s => getHoldingsBySim.all(s.id));
  const tickers     = [...new Set(allHoldings.map(h => h.ticker))];
  const priceMap    = await batchPrices(tickers);

  return sims.map(sim => {
    const holdings = getHoldingsBySim.all(sim.id);
    return buildSimResult(sim, holdings, priceMap);
  });
}

async function getSimulationData(id) {
  const sim = getSimById.get(id);
  if (!sim) return null;
  const holdings = getHoldingsBySim.all(id);
  const tickers  = [...new Set(holdings.map(h => h.ticker))];
  const priceMap = await batchPrices(tickers);
  return buildSimResult(sim, holdings, priceMap);
}

async function getSimulationHistory(id) {
  const sim = getSimById.get(id);
  if (!sim) return [];

  const holdings = getHoldingsBySim.all(id);
  if (!holdings.length) return [];

  // Fetch live prices for the latest (today's) data point
  const tickers  = [...new Set(holdings.map(h => h.ticker))];
  const priceMap = await batchPrices(tickers);

  const today = new Date().toISOString().slice(0, 10);
  const dates = [...new Set(holdings.map(h => h.run_date))].sort();

  return dates.map(date => {
    const toDate       = holdings.filter(h => h.run_date <= date);
    const totalInvested = toDate.reduce((s, h) => s + h.cost_basis, 0);

    let portfolioValue;
    if (date >= today) {
      // Use live prices for today and any same-day re-runs
      portfolioValue = toDate.reduce((s, h) => {
        const p = priceMap.get(h.ticker) ?? h.price_at_buy;
        return s + h.shares * p;
      }, 0);
    } else {
      // TODO: Replace with proper historical price fetching per date.
      // For now, use price_at_buy as a proxy — portfolioValue ≈ totalInvested on past dates.
      portfolioValue = totalInvested;
    }

    return { date, totalInvested, portfolioValue };
  });
}

// ── Backfill from historical runs ─────────────────────────────────────────────
// Uses the latest done run per calendar day so each day is represented once.
// For legacy runs where tm.price was not yet stored, patches prices from
// market_signals (any run) before delegating to takeSnapshot.

const patchPriceFromAnyRun = db.prepare(
  `UPDATE ticker_mentions SET price = (
     SELECT ms.price FROM market_signals ms WHERE ms.ticker = ticker_mentions.ticker
     AND ms.price IS NOT NULL LIMIT 1
   ) WHERE run_id = ? AND price IS NULL`
);

async function backfillAllRuns() {
  // Prefer morning run per day (matches live snapshot policy); fall back to evening
  const latestPerDay = db.prepare(
    `SELECT run_id, run_date FROM (
       SELECT id as run_id, date(completed_at) as run_date,
         ROW_NUMBER() OVER (
           PARTITION BY date(completed_at)
           ORDER BY CASE run_type WHEN 'morning' THEN 0 ELSE 1 END, id DESC
         ) as rn
       FROM runs
       WHERE status = 'done' AND completed_at IS NOT NULL
     ) WHERE rn = 1
     ORDER BY run_date ASC`
  ).all();

  console.log(`[sim] Backfilling ${latestPerDay.length} day(s) of historical runs…`);

  // Patch stored prices for any legacy run rows that are still NULL
  for (const { run_id } of latestPerDay) {
    patchPriceFromAnyRun.run(run_id);
  }

  let processed = 0;
  for (const { run_id, run_date } of latestPerDay) {
    await takeSnapshot(run_id, run_date);
    processed++;
  }
  console.log(`[sim] Backfill complete — ${processed} day(s) processed`);
  return processed;
}

module.exports = { takeSnapshot, backfillAllRuns, getSimulationsData, getSimulationData, getSimulationHistory };
