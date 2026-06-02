require('dotenv').config({ path: require('path').join(__dirname, '../../../.env') });

const {
  db,
  createRun,
  completeRun,
  upsertTickerMention,
} = require('../db/db');
const { mergeDailyRuns } = require('./mergePipeline');

// ── Helpers ──────────────────────────────────────────────────────────────────

const updateTickerDetails = db.prepare(`
  UPDATE ticker_mentions
  SET price_change = ?, bucket = ?, ai_summary = ?, sentiment = ?
  WHERE run_id = ? AND ticker = ?
`);

function seedRun(runType, tickers) {
  const runId = createRun(runType);
  for (const { ticker, mentionCount, priceChange, bucket, sentiment } of tickers) {
    db.prepare(
      `INSERT INTO ticker_mentions (run_id, ticker, mention_count)
       VALUES (?, ?, ?)
       ON CONFLICT(run_id, ticker) DO UPDATE SET mention_count = excluded.mention_count`
    ).run(runId, ticker, mentionCount);
    updateTickerDetails.run(priceChange ?? null, bucket ?? null, null, sentiment ?? null, runId, ticker);
  }
  completeRun(runId, 0);
  return runId;
}

function getLastTwoRuns() {
  const rows = db.prepare(
    `SELECT id, run_type FROM runs WHERE status = 'done' ORDER BY id DESC LIMIT 2`
  ).all();
  return rows;
}

function printSection(label, tickers) {
  const padding = Math.max(0, 50 - label.length - tickers.length.toString().length - 4);
  console.log(`\n── ${label} (${tickers.length}) ${'─'.repeat(padding)}`);
  if (tickers.length === 0) {
    console.log('  (none)');
    return;
  }
  for (const t of tickers) {
    const change = t.change24h !== null
      ? `${t.change24h >= 0 ? '+' : ''}${Number(t.change24h).toFixed(2)}%`
      : 'N/A';
    console.log(
      `  ${t.ticker.padEnd(8)} ` +
      `mentions: ${String(t.mentionCount).padStart(3)}  ` +
      `24h: ${change.padStart(7)}  ` +
      `bucket: ${(t.bucket ?? 'N/A').padEnd(10)}  ` +
      `sentiment: ${t.sentiment ?? 'N/A'}`
    );
  }
}

async function main() {
  let morningRunId, eveningRunId;

  const lastRuns = getLastTwoRuns();

  if (lastRuns.length >= 2) {
    // Use the two most recent completed runs (regardless of type)
    eveningRunId  = lastRuns[0].id;
    morningRunId  = lastRuns[1].id;
    console.log(
      `Using existing runs — ` +
      `"morning" run ID: ${morningRunId} (${lastRuns[1].run_type}), ` +
      `"evening" run ID: ${eveningRunId} (${lastRuns[0].run_type})`
    );
  } else {
    console.log('No completed runs found — seeding test data...');

    const MORNING_TICKERS = [
      { ticker: 'NVDA',  mentionCount: 12, priceChange:  6.26, bucket: 'hot',      sentiment: 'bullish' },
      { ticker: 'TSLA',  mentionCount:  8, priceChange: -4.57, bucket: 'hot',      sentiment: 'bearish' },
      { ticker: 'AAPL',  mentionCount:  5, priceChange: -1.84, bucket: 'hot',      sentiment: 'neutral' },
      { ticker: 'SPCE',  mentionCount: 10, priceChange: 21.68, bucket: 'hot',      sentiment: 'bullish' },
      { ticker: 'PLTR',  mentionCount:  4, priceChange:  2.63, bucket: 'slept_on', sentiment: 'bullish' },
      { ticker: 'GME',   mentionCount:  3, priceChange:  0.85, bucket: 'slept_on', sentiment: 'mixed'   },
    ];

    const EVENING_TICKERS = [
      { ticker: 'NVDA',  mentionCount:  9, priceChange:  7.10, bucket: 'hot',      sentiment: 'bullish' },
      { ticker: 'TSLA',  mentionCount:  6, priceChange: -3.20, bucket: 'hot',      sentiment: 'bearish' },
      { ticker: 'MSTR',  mentionCount:  5, priceChange: -9.15, bucket: 'hot',      sentiment: 'bearish' },
      { ticker: 'OKLO',  mentionCount:  4, priceChange:  9.84, bucket: 'slept_on', sentiment: 'bullish' },
      { ticker: 'PLTR',  mentionCount:  3, priceChange:  3.10, bucket: 'slept_on', sentiment: 'bullish' },
      { ticker: 'LASE',  mentionCount:  4, priceChange:160.92, bucket: 'hot',      sentiment: 'bullish' },
    ];

    morningRunId = seedRun('morning', MORNING_TICKERS);
    eveningRunId = seedRun('evening', EVENING_TICKERS);
    console.log(`Seeded morning run ID: ${morningRunId}, evening run ID: ${eveningRunId}`);
  }

  const result = mergeDailyRuns(morningRunId, eveningRunId);

  const confirmed = result.tickers.filter(t => t.signal === 'confirmed');
  const emerging  = result.tickers.filter(t => t.signal === 'emerging');
  const faded     = result.tickers.filter(t => t.signal === 'faded');

  console.log(`\n${'═'.repeat(60)}`);
  console.log(`  Daily Merge — ${result.date}`);
  console.log(`  Morning run: ${result.morningRunId}  |  Evening run: ${result.eveningRunId}`);
  console.log('═'.repeat(60));

  printSection('CONFIRMED — appeared in both runs', confirmed);
  printSection('EMERGING  — evening only (new since morning)', emerging);
  printSection('FADED     — morning only (cooled off by evening)', faded);

  console.log(`\n${'─'.repeat(60)}`);
  console.log(`  Confirmed: ${result.confirmedCount}  |  Emerging: ${result.emergingCount}  |  Faded: ${result.fadedCount}`);
  console.log('─'.repeat(60));
}

main().catch(console.error);
