const axios = require('axios');

const TICKER_LIST_URL =
  'https://raw.githubusercontent.com/rreichel3/US-Stock-Symbols/main/all/all_tickers.txt';

const BLACKLIST = new Set([
  'I', 'A', 'AI', 'IT', 'US', 'UK', 'EU', 'IPO', 'CEO',
  'CFO', 'CTO', 'ETF', 'NYSE', 'NATO', 'FDA', 'SEC',
  'ALL', 'ARE', 'FOR', 'THE', 'AND', 'NOT', 'BUT', 'NOW',
  'NEW', 'TOP', 'BIG', 'GOT', 'GET', 'WAY', 'MAY', 'IRS',
  'GDP', 'ATH', 'IMO', 'DCA', 'WSB', 'DD', 'OP', 'OG',
  'YOLO', 'FOMO', 'HODL', 'LMAO', 'TLDR', 'AFAIK', 'EPS',
  'PE', 'VC', 'ML', 'API', 'CPU', 'GPU', 'SAAS',
]);

// Matches $NVDA or plain NVDA (1-5 chars for $-prefixed, 2-5 plain)
const TICKER_REGEX = /\$([A-Z]{1,5})\b|\b([A-Z]{2,5})\b/g;

// Populated by loadTickers(). Null = not yet loaded (fallback mode).
let VALID_TICKERS = null;

async function loadTickers() {
  if (VALID_TICKERS !== null) return; // already cached

  try {
    const response = await axios.get(TICKER_LIST_URL, { timeout: 10000 });
    const lines = response.data.trim().split('\n').map(t => t.trim().toUpperCase()).filter(Boolean);
    VALID_TICKERS = new Set(lines);
    console.log(`[tickerExtractor] Loaded ${VALID_TICKERS.size} valid tickers`);
  } catch (err) {
    console.warn(`[tickerExtractor] Warning: could not load ticker list (${err.message}). Falling back to blacklist-only mode.`);
    VALID_TICKERS = null; // stay in fallback mode
  }
}

function extractTickers(text) {
  if (!text || typeof text !== 'string') return [];

  const found = new Set();
  let match;

  while ((match = TICKER_REGEX.exec(text)) !== null) {
    const ticker = (match[1] ?? match[2]).toUpperCase();

    if (BLACKLIST.has(ticker)) continue;

    // If ticker list loaded, only accept known symbols
    if (VALID_TICKERS !== null && !VALID_TICKERS.has(ticker)) continue;

    found.add(ticker);
  }

  TICKER_REGEX.lastIndex = 0;

  return [...found];
}

function extractTickersFromPost(post) {
  const fromTitle = extractTickers(post.title ?? '');
  const fromBody = extractTickers(post.body ?? '');
  return [...new Set([...fromTitle, ...fromBody])];
}

function countTickerMentions(posts) {
  const counts = {};

  for (const post of posts) {
    for (const ticker of extractTickersFromPost(post)) {
      counts[ticker] = (counts[ticker] ?? 0) + 1;
    }
  }

  return Object.fromEntries(
    Object.entries(counts).sort(([, a], [, b]) => b - a)
  );
}

/**
 * Returns a flat array of one object per ticker per post.
 * Useful when you need the source subreddit to travel with each mention.
 * Does not aggregate — a ticker appearing in 5 posts produces 5 objects.
 */
function buildMentionObjects(posts) {
  const mentions = [];
  for (const post of posts) {
    for (const ticker of extractTickersFromPost(post)) {
      mentions.push({
        ticker,
        postId:    post.id,
        subreddit: post.subreddit ?? null,
      });
    }
  }
  return mentions;
}

module.exports = { loadTickers, extractTickers, extractTickersFromPost, countTickerMentions, buildMentionObjects };
