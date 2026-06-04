-- One row per scrape run (morning or evening)
CREATE TABLE IF NOT EXISTS runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_type TEXT NOT NULL,        -- 'morning' or 'evening'
  started_at TEXT NOT NULL,
  completed_at TEXT,
  status TEXT DEFAULT 'running', -- 'running', 'done', 'failed'
  post_count INTEGER DEFAULT 0
);

-- One row per ticker per run
CREATE TABLE IF NOT EXISTS ticker_mentions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id INTEGER NOT NULL,
  ticker TEXT NOT NULL,
  mention_count INTEGER DEFAULT 0,
  price_change REAL,             -- 24hr % change, added later
  bucket TEXT,                   -- 'hot', 'slept_on', 'hidden_gem', 'up_and_coming'
  ai_summary TEXT,               -- Claude's analysis
  sentiment TEXT,                -- 'bullish', 'bearish', 'neutral'
  mentionedAt TEXT,              -- ISO timestamp of first mention in run (for velocity)
  FOREIGN KEY (run_id) REFERENCES runs(id),
  UNIQUE (run_id, ticker)
);

-- One row per post we scraped
CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id INTEGER NOT NULL,
  reddit_id TEXT UNIQUE NOT NULL,
  subreddit TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  author TEXT,
  upvotes INTEGER DEFAULT 0,
  num_comments INTEGER DEFAULT 0,
  created_utc INTEGER,
  url TEXT,
  flair TEXT,
  FOREIGN KEY (run_id) REFERENCES runs(id)
);

-- Market signals from Yahoo Finance screeners (day_gainers, most_actives)
CREATE TABLE IF NOT EXISTS market_signals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id INTEGER NOT NULL,
  ticker TEXT NOT NULL,
  signal_type TEXT NOT NULL,     -- 'day_gainer', 'most_active', 'both'
  price REAL,
  change24h REAL,
  volume INTEGER,
  avg_volume INTEGER,
  relative_volume REAL,
  market_cap REAL,
  fetched_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (run_id) REFERENCES runs(id)
);

-- Claude convergence picks per run
CREATE TABLE IF NOT EXISTS convergence_picks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id INTEGER NOT NULL,
  ticker TEXT NOT NULL,
  reason TEXT,
  signal_type TEXT,
  confidence INTEGER,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (run_id) REFERENCES runs(id)
);

-- Daily combined recap
CREATE TABLE IF NOT EXISTS daily_summaries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT UNIQUE NOT NULL,     -- YYYY-MM-DD
  morning_run_id INTEGER,
  evening_run_id INTEGER,
  recap_text TEXT,               -- Claude's end of day summary
  top_tickers TEXT,              -- JSON array
  created_at TEXT NOT NULL
);
