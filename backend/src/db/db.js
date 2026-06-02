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

// ─── Runs ────────────────────────────────────────────────────────────────────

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

// ─── Posts ───────────────────────────────────────────────────────────────────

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

// ─── Ticker mentions ─────────────────────────────────────────────────────────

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

// ─── Daily summaries ─────────────────────────────────────────────────────────

function getTodaysSummary() {
  return db.prepare(
    `SELECT * FROM daily_summaries WHERE date = date('now')`
  ).get();
}

module.exports = {
  db,
  createRun,
  completeRun,
  failRun,
  insertPost,
  upsertTickerMention,
  getLatestRun,
  getTickersByRun,
  getTodaysSummary,
};
