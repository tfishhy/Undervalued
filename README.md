# RedditStocks

A Reddit stock sentiment scanner that scrapes subreddits twice daily, scores tickers across hot/slept-on/hidden-gem buckets, and generates AI-powered summaries using Claude Haiku.

## Install & Run

### 1. Setup environment

```bash
cp .env.example .env
# Fill in your credentials in .env
```

### 2. Install dependencies

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 3. Run the backend server

```bash
cd backend
npm run dev
```

### 4. Run the frontend dev server

```bash
cd frontend
npm run dev
```

### 5. Confirm the health endpoint

```bash
curl http://localhost:3001/health
```

Expected response: `{"status":"ok","timestamp":"<ISO timestamp>"}`
