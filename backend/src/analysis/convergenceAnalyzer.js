require('dotenv').config({ path: require('path').join(__dirname, '../../../.env') });

const Anthropic = require('@anthropic-ai/sdk');
const { trackTokens, getRemainingTokens } = require('./aiFilter');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

async function analyzeConvergence(enrichedTickers, redditBucket, yahooBucket) {
  if (getRemainingTokens() < 3000) {
    console.log('[convergenceAnalyzer] Not enough tokens remaining, skipping');
    return [];
  }

  const redditSet = new Set(redditBucket.map(t => t.ticker));
  const yahooSet  = new Set(yahooBucket.map(t => t.ticker));

  const redditLookup = new Map(redditBucket.map(t => [t.ticker, t]));

  const tickerSummaries = enrichedTickers.map(t => {
    const subs = t.subreddits instanceof Set
      ? [...t.subreddits].join(', ')
      : '';
    const inReddit = redditSet.has(t.ticker);
    const inYahoo  = yahooSet.has(t.ticker);

    let signalType = 'reddit_only';
    if (inYahoo && !inReddit) signalType = t.inYahooGainers && t.inYahooMostActive ? 'both' : t.inYahooGainers ? 'top_gainer' : 'most_active';
    if (inReddit && inYahoo)  signalType = 'convergence';

    const redditItem = redditLookup.get(t.ticker);

    return {
      ticker:         t.ticker,
      mentionCount:   t.mentionCount,
      subreddits:     subs || null,
      sentiment:      redditItem?.sentiment ?? null,
      ddQuality:      t.ddQuality ?? null,
      change24h:      t.change24h,
      relativeVolume: t.relativeVolume,
      signalType,
      convergence:    inReddit && inYahoo,
    };
  });

  const tickerBlock = tickerSummaries
    .map(t => JSON.stringify(t))
    .join('\n');

  const prompt =
    `You are a sharp stock market analyst reviewing today's social and market signals.\n\n` +
    `Below is a list of tickers with their Reddit discussion data and Yahoo Finance market data for today.\n\n` +
    `Your job: identify the 8 most interesting tickers worth paying attention to today.\n\n` +
    `Interesting means one or more of:\n` +
    `- Strong convergence: Reddit is talking about it AND the market is moving\n` +
    `- Contrarian signal: heavy Reddit discussion but price moving against sentiment\n` +
    `- Hidden momentum: low Reddit mentions but unusual volume and strong price action\n` +
    `- Genuine DD: high ddQuality score with supporting price move\n` +
    `- Early signal: moderate mentions but appearing in less-covered subreddits like SecurityAnalysis or ValueInvesting\n\n` +
    `For each pick return:\n` +
    `- ticker symbol\n` +
    `- one sharp sentence (max 20 words) explaining exactly why it's interesting today\n` +
    `- a signal type from: "Convergence" | "Contrarian" | "Hidden Momentum" | "Genuine DD" | "Early Signal"\n` +
    `- a confidence score 1-3 (1=speculative, 2=moderate, 3=high conviction)\n\n` +
    `Ignore pure meme stocks, stocks with no volume data, and anything with mentionCount > 15 unless the DD quality is exceptional.\n\n` +
    `Return ONLY a JSON array, no other text:\n` +
    `[{"ticker": "AAPL", "reason": "one sentence here", "signalType": "Convergence", "confidence": 2}, ...]\n\n` +
    `Today's tickers:\n${tickerBlock}`;

  let response;
  try {
    response = await client.messages.create({
      model: 'claude-haiku-4-5',
      max_tokens: 800,
      messages: [{ role: 'user', content: prompt }],
    });
  } catch (err) {
    console.error('[convergenceAnalyzer] Claude API error:', err.message);
    return [];
  }

  trackTokens(response.usage);

  const rawText = response.content[0]?.text?.trim() ?? '[]';
  const raw = rawText.replace(/```json\n?/gi, '').replace(/```\n?/g, '').trim();

  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    console.warn('[convergenceAnalyzer] Failed to parse:', rawText);
    return [];
  }
}

module.exports = { analyzeConvergence };
