require('dotenv').config({ path: require('path').join(__dirname, '../../../.env') });

const Anthropic = require('@anthropic-ai/sdk');
const { trackTokens, getRemainingTokens } = require('../analysis/aiFilter');
const { runEveningPipeline } = require('./eveningPipeline');
const { mergeDailyRuns, saveDailyMerge } = require('./mergePipeline');
const { db, getTodaysSummary } = require('../db/db');

const MAX_TICKERS_IN_RECAP = 20;

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const saveRecapText = db.prepare(`
  UPDATE daily_summaries
  SET recap_text = ?
  WHERE date = date('now')
`);

function formatTicker(t) {
  const change = t.change24h !== null
    ? `${t.change24h >= 0 ? '+' : ''}${Number(t.change24h).toFixed(2)}%`
    : 'N/A';
  return `${t.ticker} (mentions: ${t.mentionCount}, 24h: ${change}, sentiment: ${t.sentiment ?? 'N/A'})`;
}

function buildPrompt(mergeResult) {
  const confirmed = mergeResult.tickers
    .filter(t => t.signal === 'confirmed')
    .slice(0, MAX_TICKERS_IN_RECAP)
    .map(formatTicker)
    .join('\n');

  const emerging = mergeResult.tickers
    .filter(t => t.signal === 'emerging')
    .slice(0, 10)
    .map(formatTicker)
    .join('\n');

  const faded = mergeResult.tickers
    .filter(t => t.signal === 'faded')
    .map(formatTicker)
    .join('\n');

  return (
    `You are a stock market analyst writing an end-of-day Reddit sentiment recap.\n\n` +
    `Below is today's data from two Reddit scrape runs (morning + evening). ` +
    `Write a concise end-of-day recap.\n\n` +
    `Date: ${mergeResult.date}\n\n` +
    `CONFIRMED tickers (appeared in both runs — strong signal):\n` +
    `${confirmed || '(none)'}\n\n` +
    `EMERGING tickers (appeared only in evening — new today):\n` +
    `${emerging || '(none)'}\n\n` +
    `FADED tickers (appeared only in morning — cooled off):\n` +
    `${faded || '(none)'}\n\n` +
    `Write a recap with these sections:\n` +
    `1. TOP MOVERS — 2-3 sentences on the most significant tickers today with price context\n` +
    `2. SENTIMENT SHIFT — what changed between morning and evening, any notable conviction changes\n` +
    `3. HIDDEN SIGNALS — any slept-on or hidden gem tickers worth watching tomorrow\n` +
    `4. TOMORROW WATCHLIST — 3-5 tickers to monitor based on today's Reddit activity\n\n` +
    `Keep it under 300 words. Write like a sharp analyst, not a bot. No bullet points, flowing prose.`
  );
}

function extractWatchlist(recapText) {
  // Find the index where the TOMORROW WATCHLIST section starts
  const idx = recapText.search(/TOMORROW WATCHLIST/i);
  if (idx === -1) return [];

  // Grab everything from that point to end of text
  const section = recapText.slice(idx);

  const GENERIC = new Set([
    'TOMORROW', 'WATCHLIST', 'THE', 'AND', 'FOR', 'WITH',
    'KEEP', 'TRACK', 'MONITOR', 'FINALLY', 'ALSO', 'INTO',
  ]);

  const matches = [...section.matchAll(/\b([A-Z]{2,5})\b/g)].map(m => m[1]);
  const unique = [...new Set(matches.filter(t => !GENERIC.has(t)))];
  return unique.slice(0, 5);
}

async function generateDailyRecap(mergeResult) {
  if (getRemainingTokens() < 3000) {
    console.log('Not enough tokens for recap');
    return null;
  }

  const prompt = buildPrompt(mergeResult);

  let response;
  try {
    response = await client.messages.create({
      model: 'claude-haiku-4-5',
      max_tokens: 1000,
      messages: [{ role: 'user', content: prompt }],
    });
  } catch (err) {
    console.error('[recapGenerator] Claude API error:', err.message);
    return null;
  }

  trackTokens(response.usage);

  const recap = response.content[0]?.text?.trim() ?? '';
  const tokensUsed = response.usage.input_tokens + response.usage.output_tokens;
  const watchlist = extractWatchlist(recap);

  return {
    date: mergeResult.date,
    recap,
    tokensUsed,
    watchlist,
  };
}

async function runFullEveningCycle() {
  const eveningSummary = await runEveningPipeline();
  const eveningRunId = eveningSummary.runId;

  const todaySummary = getTodaysSummary();
  const morningRunId = todaySummary?.morning_run_id ?? eveningRunId;

  const mergeResult = mergeDailyRuns(morningRunId, eveningRunId);
  saveDailyMerge(mergeResult);

  const recapResult = await generateDailyRecap(mergeResult);

  if (recapResult?.recap) {
    saveRecapText.run(recapResult.recap);
  }

  return { mergeResult, recap: recapResult };
}

module.exports = { generateDailyRecap, runFullEveningCycle };
