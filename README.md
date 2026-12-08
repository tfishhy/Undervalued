# Undervalued

A Reddit stock sentiment scanner that scrapes finance subreddits twice daily, enriches tickers with Yahoo Finance market data, and uses Claude AI to surface the stocks worth paying attention to — before the crowd does.

---

## What It Does

Twice a day (8:30 AM and 5:00 PM EDT, weekdays) the pipeline:

1. **Scrapes** 6 finance subreddits for the most-discussed posts
2. **Extracts** every ticker symbol mentioned, counts mentions per ticker
3. **Enriches** with live Yahoo Finance prices, relative volume, and screener signals
4. **Scores** each ticker into one of four buckets: Hot, Slept-On, Hidden Gem, Up & Coming
5. **Analyzes** with Claude — sentiment, thesis summaries, convergence picks, and a daily recap
6. **Serves** everything through a REST API to a React dashboard

---

## Screenshots

| Hot Tickers | Ticker Detail |
|---|---|
| Reddit + Yahoo signals side-by-side, Claude's Picks below | AI summary, TradingView chart, company profile |

---

## Tech Stack

| Layer | Tech |
|---|---|
| Backend | Node.js, Express |
| Database | SQLite (`better-sqlite3`) |
| AI | Anthropic Claude (`claude-haiku-4-5`) |
| Market data | `yahoo-finance2` |
| Reddit data | Arctic Shift public API (no credentials needed) |
| Scheduling | `node-cron` |
| Frontend | React 18, Vite, React Router v7 |
| Styling | Plain CSS design system (`src/styles.css`), Archivo + Geist Mono |
| Charts | Recharts (simulation), TradingView embed (ticker detail) |

---

## Project Structure

```
Undervalued/
├── .env.example
├── backend/
│   └── src/
│       ├── index.js                  # Express entry point + manual triggers
│       ├── cron/
│       │   └── scheduler.js          # Weekday cron jobs
│       ├── db/
│       │   ├── db.js                 # DB connection + CRUD helpers
│       │   └── schema.sql            # Table definitions
│       ├── routes/
│       │   └── api.js                # All REST endpoints
│       ├── pipeline/
│       │   ├── morningPipeline.js    # Full morning run
│       │   ├── eveningPipeline.js    # Full evening run
│       │   ├── mergePipeline.js      # Merge morning + evening signals
│       │   └── recapGenerator.js     # Claude end-of-day recap
│       ├── scrapers/
│       │   ├── redditScraper.js      # Arctic Shift API scraper
│       │   ├── yahooScanner.js       # Day gainers + most actives screeners
│       │   └── commentFetcher.js     # Post comment fetcher
│       ├── analysis/
│       │   ├── tickerExtractor.js    # Regex extraction + US ticker validation
│       │   ├── tickerEnrichment.js   # Merge Reddit + Yahoo into enriched objects
│       │   ├── priceService.js       # Yahoo quote + company profile
│       │   ├── aiFilter.js           # Claude post scoring + token budget
│       │   ├── aiAnalyzer.js         # Deep Claude post + comment analysis
│       │   ├── sentimentAnalyzer.js  # Claude sentiment per ticker
│       │   ├── convergenceAnalyzer.js# Claude convergence picks with news context
│       │   └── newsFetcher.js        # Yahoo Finance news headlines
│       └── scoring/
│           ├── scoringEngine.js      # Bucket assignment logic
│           └── categoryClassifier.js # Weighted scoring (velocity, volume, DD)
└── frontend/
    └── src/
        ├── App.jsx                   # Route definitions
        ├── styles.css                # Design tokens + every component style
        ├── hooks/useApi.js           # Fetch hook with a per-session cache
        ├── lib/                      # Formatting helpers + shared UI pieces
        ├── components/               # Layout (top bar, ticker tape, footer), tables
        └── pages/
            ├── Dashboard.jsx         # Overview: runs, stats, top tickers
            ├── HotPage.jsx           # Reddit Hot + Yahoo Finance + Claude's Picks
            ├── SleptOnPage.jsx       # Under-the-radar tickers
            ├── GemsPage.jsx          # Hidden gem candidates
            ├── RecapPage.jsx         # Daily AI recap + watchlist
            └── TickerPage.jsx        # Ticker detail: chart, posts, AI analysis
```

---

## Getting Started

### Prerequisites

- Node.js 18+
- An [Anthropic API key](https://console.anthropic.com/)

### Install

```bash
# Clone and set up env
git clone <repo-url>
cd Undervalued
cp .env.example .env
# Open .env and add your ANTHROPIC_API_KEY

# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### Run

Open two terminals:

```bash
# Terminal 1 — Backend (port 3001)
cd backend
npm run dev

# Terminal 2 — Frontend (port 5173)
cd frontend
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The dev server passes `/api` through to the backend on port 3001; set `VITE_API_URL` to point the frontend somewhere else.

The scheduler starts automatically with the backend. Pipelines fire at 8:30 AM and 5:00 PM EDT on weekdays. To trigger a run immediately, use the manual endpoints below.

---

## Environment Variables

Create a `.env` file at the **repo root** (`Undervalued/.env`):

```env
# Required
ANTHROPIC_API_KEY=sk-ant-...

# Optional
PORT=3001                           # Backend port (default: 3001)
DATABASE_URL=./data/redditstocks.db # SQLite path (default: backend/data/)
```

No Reddit API key is needed — scraping uses the public [Arctic Shift](https://arctic-shift.photon-reddit.com) proxy. No Yahoo Finance key needed either.

---

## How the Pipeline Works

```
Reddit (6 subreddits)
        │
        ▼
  redditScraper        ← up to 100 posts per subreddit
        │
        ▼
  tickerExtractor      ← regex + US ticker validation
        │
        ├─────────────────────────┐
        ▼                         ▼
  priceService           yahooScanner
  (Yahoo quotes)      (day gainers + most actives)
        │                         │
        └──────────┬──────────────┘
                   ▼
           tickerEnrichment      ← merge Reddit + Yahoo
                   │
                   ▼
            scoringEngine        ← assign hot / slept_on / hidden_gem / up_and_coming
                   │
                   ▼
             aiFilter            ← Claude scores DD quality; tracks token budget
                   │
                   ▼
            aiAnalyzer           ← deep analysis of flagged posts + comments
                   │
                   ▼
         sentimentAnalyzer       ← Claude sentiment per ticker
                   │
                   ▼
               SQLite            ← ticker_mentions, market_signals, posts
                   │
                   ▼
       convergenceAnalyzer       ← fetches news, Claude picks top convergence tickers
                   │
                   ▼
         convergence_picks       ← stored in DB


Evening only:
  mergePipeline  → classify confirmed / emerging / faded signals
  recapGenerator → Claude daily recap prose + watchlist → daily_summaries
```

### Subreddits Scraped

`r/wallstreetbets` · `r/stocks` · `r/investing` · `r/pennystocks` · `r/SecurityAnalysis` · `r/ValueInvesting`

### Ticker Buckets

| Bucket | Meaning |
|---|---|
| **Hot** | High Reddit mentions + supporting price/volume action |
| **Slept-On** | Significant price move but low Reddit coverage |
| **Hidden Gem** | Low mentions, flagged as high-quality DD by Claude |
| **Up & Coming** | Moderate velocity, growing chatter |

---

## API Reference

Base URL: `http://localhost:3001/api`

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/today` | Today's summary: run status, tickers, recap, watchlist |
| `GET` | `/hot` | Hot tickers from latest run |
| `GET` | `/slept-on` | Slept-on tickers from latest run |
| `GET` | `/gems` | Hidden gem tickers from latest run |
| `GET` | `/upcoming` | Up-and-coming tickers from latest run |
| `GET` | `/market-signals` | Yahoo Finance screener signals for latest run |
| `GET` | `/convergence` | Claude's convergence picks from latest run |
| `GET` | `/ticker/:symbol` | Ticker detail + Reddit posts + market signals |
| `GET` | `/price/:symbol` | Live price, volume, market cap, company profile |
| `GET` | `/runs` | Last 10 pipeline runs |
| `GET` | `/health` | Server health + daily token usage |
| `POST` | `/run/morning` | Manually trigger a morning pipeline run |
| `POST` | `/run/evening` | Manually trigger a full evening cycle |

---

## Database Schema

SQLite with WAL mode. Six tables:

| Table | Description |
|---|---|
| `runs` | One row per pipeline execution (type, status, timestamps) |
| `ticker_mentions` | One row per ticker per run — bucket, sentiment, AI summary, price change |
| `posts` | All scraped Reddit posts for the run |
| `market_signals` | Yahoo Finance screener data — relative volume, signal type, market cap |
| `convergence_picks` | Claude-selected convergence opportunities with reason and confidence |
| `daily_summaries` | End-of-day Claude recap prose + top-10 watchlist JSON |

---

## Scheduling

Runs Monday–Friday, automatically adjusting for DST:

| Run | Time (EDT / UTC-4) | Cron |
|---|---|---|
| Morning | 8:30 AM | `30 12 * * 1-5` |
| Evening | 5:00 PM | `0 21 * * 1-5` |

> In November (EST / UTC-5), update to `30 13` and `0 22`.

The evening job runs the full cycle: pipeline → merge → recap.

---

## Token Budget

Claude usage is capped at **75,000 tokens per day** across all analysis steps (filtering, deep analysis, sentiment, convergence). The budget resets at the start of each pipeline run. If the budget is exhausted mid-run, remaining AI steps are skipped gracefully.

---

## Frontend Pages

| Route | Page | What It Shows |
|---|---|---|
| `/` | Dashboard | Run status, token usage, top tickers from each bucket |
| `/hot` | Hot Tickers | Reddit Hot panel (sortable) + Yahoo Finance panel + Claude's Picks grid |
| `/slept-on` | Slept-On | Under-the-radar tickers with "Reddit only" or volume badges (sortable) |
| `/gems` | Gems | Hidden gem candidates |
| `/recap` | Recap | Claude's daily recap sections + tomorrow's watchlist |
| `/ticker/:symbol` | Ticker Detail | TradingView chart, AI analysis, Reddit posts, company description |
