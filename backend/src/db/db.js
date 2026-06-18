const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const DB_PATH = process.env.DATABASE_URL || path.join(__dirname, '../../data/redditstocks.db');
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

// Ensure the data directory exists
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(DB_PATH);

// Performance pragmas
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Run schema on startup
const schema = fs.readFileSync(SCHEMA_PATH, 'utf8');
db.exec(schema);

// Idempotent migrations for columns added after initial release
try { db.exec(`ALTER TABLE ticker_mentions ADD COLUMN mentionedAt TEXT`); } catch { /* already exists */ }
try { db.exec(`ALTER TABLE ticker_mentions ADD COLUMN price REAL`);       } catch { /* already exists */ }

// --- Runs ----------------------------------------------------------------

function createRun(runType) {
  const stmt = db.prepare(
    `INSERT INTO runs (run_type, started_at, status)
     VALUES (?, datetime('now'), 'running')`
  );
  return stmt.run(runType).lastInsertRowid;
}

function completeRun(runId, postCount) {
  db.prepare(
    `UPDATE runs
     SET status = 'done', completed_at = datetime('now'), post_count = ?
     WHERE id = ?`
  ).run(postCount, runId);
}

function failRun(runId) {
  db.prepare(
    `UPDATE runs
     SET status = 'failed', completed_at = datetime('now')
     WHERE id = ?`
  ).run(runId);
}

function getLatestRun(runType) {
  return db.prepare(
    `SELECT * FROM runs WHERE run_type = ? ORDER BY id DESC LIMIT 1`
  ).get(runType);
}

// --- Posts ----------------------------------------------------------------

function insertPost(runId, post) {
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO posts
       (run_id, reddit_id, subreddit, title, body, author,
        upvotes, num_comments, created_utc, url, flair)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  return stmt.run(
    runId,
    post.id,
    post.subreddit,
    post.title,
    post.body ?? null,
    post.author ?? null,
    post.upvotes ?? 0,
    post.numComments ?? 0,
    post.created ?? null,
    post.url ?? null,
    post.flair ?? null,
  ).lastInsertRowid;
}

// --- Ticker mentions -----------------------------------------------------

function upsertTickerMention(runId, ticker, mentionCount) {
  db.prepare(
    `INSERT INTO ticker_mentions (run_id, ticker, mention_count)
     VALUES (?, ?, ?)
     ON CONFLICT(run_id, ticker) DO UPDATE SET mention_count = excluded.mention_count`
  ).run(runId, ticker, mentionCount);
}

function getTickersByRun(runId) {
  return db.prepare(
    `SELECT * FROM ticker_mentions WHERE run_id = ? ORDER BY mention_count DESC`
  ).all(runId);
}

// --- Market signals ------------------------------------------------------

const insertMarketSignalStmt = db.prepare(`
  INSERT INTO market_signals
    (run_id, ticker, signal_type, price, change24h, volume, avg_volume, relative_volume, market_cap)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

function insertMarketSignals(runId, signals) {
  const insertMany = db.transaction((rows) => {
    for (const s of rows) {
      insertMarketSignalStmt.run(
        runId,
        s.ticker,
        s.signalType,
        s.price ?? null,
        s.change24h ?? null,
        s.volume ?? null,
        s.avgVolume ?? null,
        s.relativeVolume ?? null,
        s.marketCap ?? null,
      );
    }
  });
  insertMany(signals);
}

function getMarketSignalsByRun(runId) {
  return db.prepare(
    `SELECT ticker, signal_type, price, change24h, volume, avg_volume,
            relative_volume, market_cap, fetched_at
     FROM market_signals
     WHERE run_id = ?
     ORDER BY COALESCE(relative_volume, 0) DESC`
  ).all(runId);
}

// --- Convergence picks ---------------------------------------------------

const insertConvergencePickStmt = db.prepare(`
  INSERT INTO convergence_picks (run_id, ticker, reason, signal_type, confidence)
  VALUES (?, ?, ?, ?, ?)
`);

function insertConvergencePicks(runId, picks) {
  const insertMany = db.transaction((rows) => {
    for (const p of rows) {
      insertConvergencePickStmt.run(
        runId,
        p.ticker,
        p.reason ?? null,
        p.signalType ?? null,
        p.confidence ?? null,
      );
    }
  });
  insertMany(picks);
}

function getConvergencePicksByRun(runId) {
  return db.prepare(
    `SELECT ticker, reason, signal_type, confidence, created_at
     FROM convergence_picks
     WHERE run_id = ?
     ORDER BY confidence DESC`
  ).all(runId);
}

function getLatestConvergencePicks() {
  return db.prepare(
    `SELECT cp.ticker, cp.reason, cp.signal_type, cp.confidence, cp.created_at,
            r.completed_at AS run_completed_at,
            tm.mention_count, tm.price_change, tm.sentiment,
            ms.price, ms.change24h, ms.relative_volume
     FROM convergence_picks cp
     JOIN runs r ON r.id = cp.run_id
     LEFT JOIN ticker_mentions tm ON tm.run_id = cp.run_id AND tm.ticker = cp.ticker
     LEFT JOIN market_signals ms ON ms.run_id = cp.run_id AND ms.ticker = cp.ticker
     WHERE r.id = (SELECT id FROM runs WHERE status = 'done' ORDER BY id DESC LIMIT 1)
     ORDER BY cp.confidence DESC`
  ).all();
}

// --- Simulations ---------------------------------------------------------

const SIM_SEEDS = [
  { name: 'Reddit Hot', config: JSON.stringify({ type: 'hot',         pickCount: 3 }) },
  { name: 'AI Picks',   config: JSON.stringify({ type: 'convergence', pickCount: 3 }) },
  { name: 'Slept-On',   config: JSON.stringify({ type: 'slept_on',    pickCount: 3 }) },
  { name: 'Gems First', config: JSON.stringify({ type: 'gems_first',  pickCount: 3 }) },
  { name: 'Blended',    config: JSON.stringify({ type: 'blended',     pickCount: 4 }) },
];

function seedSimulations() {
  const { n } = db.prepare(`SELECT COUNT(*) as n FROM simulations`).get();
  if (n > 0) return;
  const insert = db.prepare(`INSERT INTO simulations (name, config) VALUES (?, ?)`);
  db.transaction(() => { for (const s of SIM_SEEDS) insert.run(s.name, s.config); })();
  console.log('[db] Seeded 5 simulations');
}
seedSimulations();

// --- Daily summaries -----------------------------------------------------

function getTodaysSummary() {
  return db.prepare(
    `SELECT * FROM daily_summaries WHERE date = date('now')`
  ).get();
}

module.exports = {
  db,
  seedSimulations,
  createRun,
  completeRun,
  failRun,
  insertPost,
  upsertTickerMention,
  getLatestRun,
  getTickersByRun,
  getTodaysSummary,
  insertMarketSignals,
  getMarketSignalsByRun,
  insertConvergencePicks,
  getConvergencePicksByRun,
  getLatestConvergencePicks,
};
