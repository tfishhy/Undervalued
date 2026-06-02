require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { startScheduler, runMorning, runEvening } = require('./cron/scheduler');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// ── Health check ──────────────────────────────────────────────────────────────

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date() });
});

// ── Manual pipeline triggers (fire-and-forget, return 202 immediately) ────────

app.post('/api/run/morning', (req, res) => {
  res.status(202).json({ accepted: true, message: 'Morning pipeline started' });
  runMorning();
});

app.post('/api/run/evening', (req, res) => {
  res.status(202).json({ accepted: true, message: 'Evening pipeline started' });
  runEvening();
});

// ── Start server ──────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`RedditStocks backend running on http://localhost:${PORT}`);
  startScheduler();
  console.log(`Server running, scheduler active`);
});
