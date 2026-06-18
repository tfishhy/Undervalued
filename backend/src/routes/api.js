const { Router } = require('express');
const { db, getLatestRun, getTodaysSummary, getMarketSignalsByRun, getLatestConvergencePicks } = require('../db/db');
const { getRemainingTokens } = require('../analysis/aiFilter');
const { getTickerPrice } = require('../analysis/priceService');
const { takeSnapshot, backfillAllRuns, getSimulationsData, getSimulationData, getSimulationHistory } = require('../analysis/simulationService');

const DAILY_TOKEN_LIMIT = 50000;
const router = Router();

// ── Prepared queries ──────────────────────────────────────────────────────────

const getRunById = db.prepare(
  `SELECT id, run_type, started_at, completed_at, status, post_count
   FROM runs WHERE id = ?`
);

const getLastNRuns = db.prepare(
  `SELECT id, run_type, started_at, completed_at, status, post_count
   FROM runs ORDER BY id DESC LIMIT ?`
);

const getLatestDoneRun = db.prepare(
  `SELECT id, run_type, started_at, completed_at, status, post_count
   FROM runs WHERE status = 'done' ORDER BY id DESC LIMIT 1`
);

const getTickersByRunAndBucket = db.prepare(
  `SELECT tm.ticker, tm.mention_count, tm.price_change, tm.bucket,
          tm.ai_summary, tm.sentiment,
          ms.relative_volume, ms.signal_type
   FROM ticker_mentions tm
   LEFT JOIN market_signals ms ON tm.ticker = ms.ticker AND ms.run_id = tm.run_id
   WHERE tm.run_id = ? AND tm.bucket = ?
   ORDER BY tm.mention_count DESC`
);

const getAllTickersByRun = db.prepare(
  `SELECT ticker, mention_count, price_change, bucket, ai_summary, sentiment
   FROM ticker_mentions
   WHERE run_id = ?
   ORDER BY mention_count DESC`
);

const getTickerRow = db.prepare(
  `SELECT tm.ticker, tm.mention_count, tm.price_change, tm.bucket,
          tm.ai_summary, tm.sentiment,
          r.id AS run_id
   FROM ticker_mentions tm
   JOIN runs r ON r.id = tm.run_id
   WHERE tm.ticker = ?
   ORDER BY r.id DESC LIMIT 1`
);

const getPostsByTicker = db.prepare(
  `SELECT p.reddit_id, p.subreddit, p.title, p.url, p.upvotes,
          p.num_comments, p.created_utc, p.flair
   FROM posts p
   WHERE (p.title LIKE ? OR p.body LIKE ?)
     AND p.run_id = ?
   ORDER BY p.num_comments DESC
   LIMIT 10`
);

const getMarketSignalByTicker = db.prepare(
  `SELECT signal_type, price, change24h, relative_volume, market_cap
   FROM market_signals
   WHERE run_id = ? AND ticker = ?
   LIMIT 1`
);

const getMarketSignalByTickerLatest = db.prepare(
  `SELECT ms.signal_type, ms.price, ms.change24h, ms.relative_volume, ms.market_cap
   FROM market_signals ms
   JOIN runs r ON r.id = ms.run_id
   WHERE ms.ticker = ? AND r.status = 'done'
   ORDER BY r.id DESC LIMIT 1`
);

const getConvergencePickByTicker = db.prepare(
  `SELECT cp.reason, cp.signal_type, cp.confidence
   FROM convergence_picks cp
   JOIN runs r ON r.id = cp.run_id
   WHERE cp.ticker = ? AND r.status = 'done'
   ORDER BY r.id DESC LIMIT 1`
);

// ── Helpers ───────────────────────────────────────────────────────────────────

function shapeRun(row) {
  if (!row) return null;
  return {
    runId:       row.id,
    runType:     row.run_type,
    startedAt:   row.started_at,
    completedAt: row.completed_at,
    status:      row.status,
    postCount:   row.post_count,
  };
}

function shapeTicker(row) {
  return {
    ticker:         row.ticker,
    mentionCount:   row.mention_count,
    change24h:      row.price_change    ?? null,
    bucket:         row.bucket          ?? null,
    sentiment:      row.sentiment       ?? null,
    summary:        row.ai_summary      ?? null,
    relativeVolume: row.relative_volume ?? null,
    signalType:     row.signal_type     ?? null,
  };
}

function latestRunId() {
  return getLatestDoneRun.get()?.id ?? null;
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

// ── GET /today ────────────────────────────────────────────────────────────────

router.get('/today', (req, res) => {
  const summary = getTodaysSummary();

  const morningRow = summary?.morning_run_id
    ? getRunById.get(summary.morning_run_id)
    : getLatestRun('morning');

  const eveningRow = summary?.evening_run_id
    ? getRunById.get(summary.evening_run_id)
    : getLatestRun('evening');

  const activeRunId = eveningRow?.id ?? morningRow?.id ?? null;
  const tickers = activeRunId
    ? getAllTickersByRun.all(activeRunId).map(shapeTicker)
    : [];

  let watchlist = null;
  try {
    watchlist = summary?.top_tickers ? JSON.parse(summary.top_tickers) : null;
  } catch { /* ignore malformed JSON */ }

  res.json({
    date:     todayISO(),
    morning:  shapeRun(morningRow),
    evening:  shapeRun(eveningRow),
    tickers,
    recap:    summary?.recap_text ?? null,
    watchlist,
  });
});

// ── GET /hot ──────────────────────────────────────────────────────────────────

router.get('/hot', (req, res) => {
  const runId = latestRunId();
  if (!runId) return res.json([]);
  res.json(getTickersByRunAndBucket.all(runId, 'hot').map(shapeTicker));
});

// ── GET /slept-on ─────────────────────────────────────────────────────────────

router.get('/slept-on', (req, res) => {
  const runId = latestRunId();
  if (!runId) return res.json([]);
  res.json(getTickersByRunAndBucket.all(runId, 'slept_on').map(shapeTicker));
});

// ── GET /gems ─────────────────────────────────────────────────────────────────

router.get('/gems', (req, res) => {
  try {
    const runId = latestRunId();
    if (!runId) return res.json([]);

    // Coerce to Number in case better-sqlite3 returns a BigInt
    const results = getTickersByRunAndBucket.all(Number(runId), 'hidden_gem');
    if (!results || results.length === 0) return res.json([]);

    // filter(Boolean) guards against any undefined/null rows
    res.json(results.filter(Boolean).map(shapeTicker));
  } catch (err) {
    console.error('[api] /gems error:', err.message);
    res.json([]);
  }
});

// ── GET /ticker/:symbol ───────────────────────────────────────────────────────

router.get('/ticker/:symbol', (req, res) => {
  const symbol = req.params.symbol.toUpperCase();
  const row = getTickerRow.get(symbol);

  if (!row) {
    // Fallback: ticker exists only in market_signals (Yahoo-only)
    const signal = getMarketSignalByTickerLatest.get(symbol);
    if (!signal) {
      return res.status(404).json({ error: `Ticker ${symbol} not found` });
    }

    const pick = getConvergencePickByTicker.get(symbol);

    return res.json({
      ticker:         symbol,
      source:         'yahoo',
      mentionCount:   0,
      sentiment:      null,
      summary:        null,
      bucket:         null,
      change24h:      signal.change24h      ?? null,
      relativeVolume: signal.relative_volume ?? null,
      signalType:     signal.signal_type    ?? null,
      marketCap:      signal.market_cap     ?? null,
      convergencePick: pick
        ? { reason: pick.reason, signalType: pick.signal_type, confidence: pick.confidence }
        : null,
    });
  }

  const pattern = `%${symbol}%`;
  const posts = getPostsByTicker.all(pattern, pattern, row.run_id).map(p => ({
    redditId:    p.reddit_id,
    subreddit:   p.subreddit,
    title:       p.title,
    url:         p.url,
    upvotes:     p.upvotes,
    numComments: p.num_comments,
    createdUtc:  p.created_utc,
    flair:       p.flair,
  }));

  const signal = getMarketSignalByTicker.get(row.run_id, symbol);
  const pick   = getConvergencePickByTicker.get(symbol);

  res.json({
    ticker:            row.ticker,
    mentionCount:      row.mention_count,
    change24h:         row.price_change ?? null,
    bucket:            row.bucket ?? null,
    sentiment:         row.sentiment ?? null,
    summary:           row.ai_summary ?? null,
    inYahooGainers:    signal ? (signal.signal_type === 'day_gainer' || signal.signal_type === 'both') : false,
    inYahooMostActive: signal ? (signal.signal_type === 'most_active' || signal.signal_type === 'both') : false,
    relativeVolume:    signal?.relative_volume ?? null,
    marketCap:         signal?.market_cap      ?? null,
    convergencePick:   pick
      ? { reason: pick.reason, signalType: pick.signal_type, confidence: pick.confidence }
      : null,
    posts,
  });
});

// ── GET /upcoming ─────────────────────────────────────────────────────────────

router.get('/upcoming', (req, res) => {
  const runId = latestRunId();
  if (!runId) return res.json([]);
  res.json(getTickersByRunAndBucket.all(runId, 'up_and_coming').map(shapeTicker));
});

// ── GET /market-signals ───────────────────────────────────────────────────────

router.get('/market-signals', (req, res) => {
  try {
    const runId = latestRunId();
    if (!runId) return res.json([]);

    const signals = getMarketSignalsByRun(runId);
    res.json(signals.map(s => ({
      ticker:         s.ticker,
      signalType:     s.signal_type,
      price:          s.price          ?? null,
      change24h:      s.change24h      ?? null,
      volume:         s.volume         ?? null,
      avgVolume:      s.avg_volume     ?? null,
      relativeVolume: s.relative_volume ?? null,
      marketCap:      s.market_cap     ?? null,
      fetchedAt:      s.fetched_at,
    })));
  } catch (err) {
    console.error('[api] /market-signals error:', err.message);
    res.json([]);
  }
});

// ── GET /convergence ──────────────────────────────────────────────────────

router.get('/convergence', (req, res) => {
  try {
    const picks = getLatestConvergencePicks();
    res.json(picks.map(p => ({
      ticker:         p.ticker,
      reason:         p.reason,
      signalType:     p.signal_type,
      confidence:     p.confidence,
      createdAt:      p.created_at,
      runCompletedAt: p.run_completed_at,
      mentionCount:   p.mention_count   ?? null,
      change24h:      p.change24h       ?? p.price_change ?? null,
      sentiment:      p.sentiment       ?? null,
      price:          p.price           ?? null,
      relativeVolume: p.relative_volume ?? null,
    })));
  } catch (err) {
    console.error('[api] /convergence error:', err.message);
    res.json([]);
  }
});

// ── GET /runs ─────────────────────────────────────────────────────────────────

router.get('/runs', (req, res) => {
  res.json(getLastNRuns.all(10).map(shapeRun));
});

// ── GET /price/:symbol ────────────────────────────────────────────────────────

router.get('/price/:symbol', async (req, res) => {
  const symbol = req.params.symbol.toUpperCase();
  const data = await getTickerPrice(symbol);
  if (!data) return res.status(404).json({ error: `No price data for ${symbol}` });
  res.json(data);
});

// ── GET /simulations ──────────────────────────────────────────────────────────

router.get('/simulations', async (req, res) => {
  try {
    res.json(await getSimulationsData());
  } catch (err) {
    console.error('[api] /simulations error:', err.message);
    res.json([]);
  }
});

// ── GET /simulations/:id/history ──────────────────────────────────────────────
// Must be registered before /simulations/:id so Express doesn't treat "history" as an id.

router.get('/simulations/:id/history', async (req, res) => {
  try {
    res.json(await getSimulationHistory(Number(req.params.id)));
  } catch (err) {
    console.error('[api] /simulations/:id/history error:', err.message);
    res.json([]);
  }
});

// ── GET /simulations/:id ──────────────────────────────────────────────────────

router.get('/simulations/:id', async (req, res) => {
  try {
    const data = await getSimulationData(Number(req.params.id));
    if (!data) return res.status(404).json({ error: 'Simulation not found' });
    res.json(data);
  } catch (err) {
    console.error('[api] /simulations/:id error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── POST /simulations/backfill ────────────────────────────────────────────────

router.post('/simulations/backfill', async (req, res) => {
  try {
    const daysProcessed = await backfillAllRuns();
    res.json({ ok: true, daysProcessed });
  } catch (err) {
    console.error('[api] /simulations/backfill error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── POST /simulations/snapshot ────────────────────────────────────────────────

router.post('/simulations/snapshot', async (req, res) => {
  try {
    const { runId } = req.body;
    if (!runId) return res.status(400).json({ error: 'runId required' });
    await takeSnapshot(Number(runId));
    res.json({ ok: true });
  } catch (err) {
    console.error('[api] /simulations/snapshot error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── GET /health ───────────────────────────────────────────────────────────────

router.get('/health', (req, res) => {
  const lastRun = getLatestDoneRun.get();
  const tokensUsed = DAILY_TOKEN_LIMIT - getRemainingTokens();

  res.json({
    status:          'ok',
    lastRun:         lastRun?.completed_at ?? null,
    nextMorning:     '8:30 AM EDT',
    nextEvening:     '5:00 PM EDT',
    todayTokensUsed: tokensUsed,
  });
});

module.exports = router;
