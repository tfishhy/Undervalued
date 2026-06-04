require('dotenv').config({ path: require('path').join(__dirname, '../../../.env') });

const { filterHiddenGemPosts } = require('../analysis/aiFilter');
const { db }                   = require('../db/db');
const { scoreTickers }         = require('../scoring/scoringEngine');

// ─── Helpers ─────────────────────────────────────────────────────────────────

function hr(title) {
  const line = '─'.repeat(60);
  console.log(`\n${line}`);
  console.log(`  ${title}`);
  console.log(line);
}

function pct(n) {
  if (n === null || n === undefined) return '  N/A   ';
  const str = `${n >= 0 ? '+' : ''}${Number(n).toFixed(2)}%`;
  return str.padStart(8);
}

function col(val, width, right = false) {
  const s = String(val ?? '—');
  return right ? s.padStart(width) : s.padEnd(width);
}

// ─── Check 1 — Score Distribution ────────────────────────────────────────────

async function analyzeScoreDistribution(posts) {
  hr('CHECK 1 — Score Distribution');

  if (!posts || posts.length === 0) {
    console.log('  No posts provided — skipping.');
    return;
  }

  console.log(`\n  Total posts scanned: ${posts.length}\n`);

  let passed;
  try {
    passed = await filterHiddenGemPosts(posts);
  } catch (err) {
    console.error('  filterHiddenGemPosts failed:', err.message);
    return;
  }

  const dropped = posts.filter(p => !passed.find(q => String(q.id) === String(p.id)));

  console.log(`  Passed (score >= 2): ${passed.length}`);
  for (const post of passed) {
    console.log(`    ${(post.title ?? post.id).slice(0, 70)}`);
  }

  console.log(`\n  Dropped (score < 2): ${dropped.length}`);
  for (const post of dropped) {
    console.log(`    ${(post.title ?? post.id).slice(0, 70)}`);
  }
}

// ─── Check 2 — Backtest ───────────────────────────────────────────────────────

function backtestScoring() {
  hr('CHECK 2 — Backtest Against Latest Run');

  const latestRun = db.prepare(
    `SELECT * FROM runs WHERE status = 'done' ORDER BY id DESC LIMIT 1`
  ).get();

  if (!latestRun) {
    console.log('\n  No completed run found in DB — nothing to backtest.');
    return;
  }

  console.log(`\n  Run #${latestRun.id}  type=${latestRun.run_type}  completed=${latestRun.completed_at}`);
  console.log(`  Post count: ${latestRun.post_count ?? 'N/A'}\n`);

  const rows = db.prepare(
    `SELECT ticker, mention_count, price_change, bucket
     FROM ticker_mentions WHERE run_id = ?`
  ).all(latestRun.id);

  if (rows.length === 0) {
    console.log('  No ticker_mentions for this run.');
    return;
  }

  // Old bucket sizes from DB
  const oldBuckets = {};
  for (const r of rows) {
    if (r.bucket) oldBuckets[r.bucket] = (oldBuckets[r.bucket] ?? 0) + 1;
  }

  console.log('  Old bucket sizes (stored in DB):');
  for (const [b, n] of Object.entries(oldBuckets)) {
    console.log(`    ${b.padEnd(15)} ${n}`);
  }

  // Reconstruct mentionCounts + priceMap from DB rows
  const mentionCounts = {};
  const priceMap      = new Map();
  for (const r of rows) {
    mentionCounts[r.ticker] = r.mention_count;
    if (r.price_change !== null) {
      priceMap.set(r.ticker, { price: null, change24h: r.price_change, volume: null });
    }
  }

  const { hot, sleptOn, hiddenGem } = scoreTickers(mentionCounts, priceMap);

  console.log('\n  New bucket sizes (re-scored with updated engine):');
  console.log(`    hot            ${hot.length}`);
  console.log(`    slept_on       ${sleptOn.length}`);
  console.log(`    hidden_gem     ${hiddenGem.length}`);

  console.log('\n  Top 10 hidden gems by sleptOnScore:');
  console.log(`  ${'Ticker'.padEnd(8)} ${'Mentions'.padStart(8)} ${'change24h'.padStart(10)} ${'sleptOnScore'.padStart(13)}`);
  console.log(`  ${'-'.repeat(42)}`);
  for (const g of hiddenGem.slice(0, 10)) {
    console.log(
      `  ${col(g.ticker, 8)}` +
      `${col(g.mentionCount, 8, true)}` +
      `${pct(g.change24h).padStart(10)}` +
      `${Number(g.sleptOnScore).toFixed(3).padStart(13)}`
    );
  }
}

// ─── Check 3 — Spot Check ─────────────────────────────────────────────────────

function spotCheckBuckets() {
  hr('CHECK 3 — Today\'s Bucket Spot Check');

  const todayISO = new Date().toISOString().slice(0, 10);

  // Most recent done run from today or yesterday
  const run = db.prepare(
    `SELECT * FROM runs WHERE status = 'done' AND date(completed_at) >= date('now', '-1 day')
     ORDER BY id DESC LIMIT 1`
  ).get();

  if (!run) {
    console.log('\n  No run completed in the last 24 hours.');
    return;
  }

  console.log(`\n  Using run #${run.id} (${run.run_type}, ${run.completed_at})\n`);

  const rows = db.prepare(
    `SELECT tm.ticker, tm.mention_count, tm.price_change, tm.bucket,
            GROUP_CONCAT(DISTINCT p.subreddit) AS subreddits
     FROM ticker_mentions tm
     LEFT JOIN posts p
       ON p.run_id = tm.run_id
      AND (p.title LIKE '%' || tm.ticker || '%' OR p.body LIKE '%' || tm.ticker || '%')
     WHERE tm.run_id = ?
     GROUP BY tm.ticker
     ORDER BY tm.mention_count DESC`
  ).all(run.id);

  const BUCKETS = ['hot', 'slept_on', 'hidden_gem'];
  const header = `  ${'Ticker'.padEnd(8)} ${'Mentions'.padStart(8)} ${'change24h'.padStart(10)} ${'sleptOnScore'.padStart(13)}  Subreddits`;
  const divider = `  ${'-'.repeat(70)}`;

  for (const bucket of BUCKETS) {
    const items = rows.filter(r => r.bucket === bucket);
    console.log(`  [${bucket.toUpperCase()}]  ${items.length} tickers`);
    if (items.length === 0) { console.log('  (empty)\n'); continue; }

    console.log(header);
    console.log(divider);
    for (const r of items) {
      const sleptOnScore = r.price_change !== null && r.mention_count > 0
        ? (Math.abs(r.price_change) / r.mention_count).toFixed(3)
        : '—';
      const subs = (r.subreddits ?? '').split(',').filter(Boolean)
        .map(s => s.trim()).filter((v, i, a) => a.indexOf(v) === i).join(', ') || '—';
      console.log(
        `  ${col(r.ticker, 8)}` +
        `${col(r.mention_count, 8, true)}` +
        `${pct(r.price_change).padStart(10)}` +
        `${String(sleptOnScore).padStart(13)}  ${subs}`
      );
    }
    console.log();
  }
}

// ─── Runner ───────────────────────────────────────────────────────────────────

async function main() {
  console.log('\n╔══════════════════════════════════════════════════════════════╗');
  console.log('║            Undervalued Pipeline Test Utility                 ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');

  // For Check 1 we need sample posts — pull the last batch from DB
  const samplePosts = db.prepare(
    `SELECT reddit_id AS id, title, subreddit
     FROM posts
     WHERE run_id = (SELECT id FROM runs WHERE status = 'done' ORDER BY id DESC LIMIT 1)
     ORDER BY num_comments DESC
     LIMIT 50`
  ).all();

  await analyzeScoreDistribution(samplePosts);
  backtestScoring();
  spotCheckBuckets();

  console.log('\n' + '═'.repeat(62));
  console.log('  All checks complete.');
  console.log('═'.repeat(62) + '\n');
}

main().catch(err => {
  console.error('\n[testPipeline] Fatal error:', err.message);
  process.exit(1);
});
