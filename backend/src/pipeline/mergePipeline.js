require('dotenv').config({ path: require('path').join(__dirname, '../../../.env') });

const {
  db,
  getTickersByRun,
  getTodaysSummary,
} = require('../db/db');

const insertDailySummary = db.prepare(`
  INSERT INTO daily_summaries
    (date, morning_run_id, evening_run_id, top_tickers, created_at)
  VALUES (date('now'), ?, ?, ?, datetime('now'))
`);

const updateDailySummary = db.prepare(`
  UPDATE daily_summaries
  SET morning_run_id = ?,
      evening_run_id = ?,
      top_tickers    = ?
  WHERE date = date('now')
`);

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function mergeDailyRuns(runIdA, runIdB) {
  // Lower ID = earlier run (morning), higher ID = later run (evening)
  const morningRunId = Math.min(runIdA, runIdB);
  const eveningRunId = Math.max(runIdA, runIdB);

  // ── Step 1: Fetch both runs' tickers ───────────────────────────────────────
  const morningTickers = getTickersByRun(morningRunId);
  const eveningTickers = getTickersByRun(eveningRunId);

  // ── Step 2: Build merged ticker map ────────────────────────────────────────
  const morningMap = new Map(morningTickers.map(t => [t.ticker, t]));
  const eveningMap = new Map(eveningTickers.map(t => [t.ticker, t]));

  const allTickers = new Set([...morningMap.keys(), ...eveningMap.keys()]);

  const merged = [];

  for (const ticker of allTickers) {
    const morning = morningMap.get(ticker);
    const evening = eveningMap.get(ticker);

    if (morning && evening) {
      merged.push({
        ticker,
        appearedBoth: true,
        mentionCount: (morning.mention_count ?? 0) + (evening.mention_count ?? 0),
        change24h: evening.price_change ?? null,
        sentiment: evening.sentiment ?? morning.sentiment ?? null,
        summary: evening.ai_summary ?? morning.ai_summary ?? null,
        bucket: evening.bucket ?? morning.bucket ?? null,
        signal: 'confirmed',
      });
    } else if (morning && !evening) {
      merged.push({
        ticker,
        appearedBoth: false,
        mentionCount: morning.mention_count ?? 0,
        change24h: morning.price_change ?? null,
        sentiment: morning.sentiment ?? null,
        summary: morning.ai_summary ?? null,
        bucket: morning.bucket ?? null,
        signal: 'faded',
      });
    } else {
      merged.push({
        ticker,
        appearedBoth: false,
        mentionCount: evening.mention_count ?? 0,
        change24h: evening.price_change ?? null,
        sentiment: evening.sentiment ?? null,
        summary: evening.ai_summary ?? null,
        bucket: evening.bucket ?? null,
        signal: 'emerging',
      });
    }
  }

  // ── Step 3: Sort — confirmed → emerging → faded, then by mentionCount desc ─
  const SIGNAL_ORDER = { confirmed: 0, emerging: 1, faded: 2 };

  merged.sort((a, b) => {
    const sigDiff = SIGNAL_ORDER[a.signal] - SIGNAL_ORDER[b.signal];
    if (sigDiff !== 0) return sigDiff;
    return b.mentionCount - a.mentionCount;
  });

  // ── Step 4: Return merged object ───────────────────────────────────────────
  return {
    date: todayISO(),
    morningRunId,
    eveningRunId,
    tickers: merged,
    confirmedCount: merged.filter(t => t.signal === 'confirmed').length,
    emergingCount:  merged.filter(t => t.signal === 'emerging').length,
    fadedCount:     merged.filter(t => t.signal === 'faded').length,
  };
}

function saveDailyMerge(mergeResult) {
  const top10 = JSON.stringify(
    mergeResult.tickers.slice(0, 10).map(t => t.ticker)
  );

  const existing = getTodaysSummary();

  if (existing) {
    updateDailySummary.run(
      mergeResult.morningRunId,
      mergeResult.eveningRunId,
      top10
    );
  } else {
    insertDailySummary.run(
      mergeResult.morningRunId,
      mergeResult.eveningRunId,
      top10
    );
  }
}

module.exports = { mergeDailyRuns, saveDailyMerge };
