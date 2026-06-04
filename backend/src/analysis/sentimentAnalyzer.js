require('dotenv').config({ path: require('path').join(__dirname, '../../../.env') });

const Anthropic = require('@anthropic-ai/sdk');
const { fetchPostComments } = require('../scrapers/commentFetcher');
const { trackTokens, getRemainingTokens } = require('./aiFilter');

const MAX_TICKERS_PER_BATCH = 35;
const MAX_POSTS_PER_TICKER = 3;
const MAX_COMMENTS_PER_POST = 8;
const MAX_COMMENT_LENGTH = 200;

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

function stripCodeFences(text) {
  return text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
}

function truncate(str, maxLen) {
  if (!str) return '';
  return str.length <= maxLen ? str : str.slice(0, maxLen) + '…';
}

function postMentionsTicker(post, ticker) {
  const needle = ticker.toUpperCase();
  const text = `${post.title ?? ''} ${post.body ?? ''}`.toUpperCase();
  return text.includes(`$${needle}`) || new RegExp(`\\b${needle}\\b`).test(text);
}

async function fetchCommentsForPost(postId) {
  try {
    const comments = await fetchPostComments(postId, MAX_COMMENTS_PER_POST + 5);
    return comments
      .slice(0, MAX_COMMENTS_PER_POST)
      .map(c => truncate(c.body, MAX_COMMENT_LENGTH));
  } catch {
    return [];
  }
}

async function buildTickerContext(ticker, posts) {
  const mentioningPosts = posts
    .filter(post => postMentionsTicker(post, ticker))
    .sort((a, b) => (b.numComments ?? 0) - (a.numComments ?? 0))
    .slice(0, MAX_POSTS_PER_TICKER);

  const commentResults = await Promise.all(
    mentioningPosts.map(post => fetchCommentsForPost(post.id))
  );

  const lines = [`TICKER: ${ticker} (${mentioningPosts.length} post${mentioningPosts.length !== 1 ? 's' : ''} found)`];

  mentioningPosts.forEach((post, i) => {
    lines.push(`Post ${i + 1}: ${post.title}`);
    const comments = commentResults[i];
    if (comments.length > 0) {
      lines.push(`Comments: ${comments.join(' | ')}`);
    } else {
      lines.push('Comments: (none)');
    }
  });

  return lines.join('\n');
}

const SPLIT_THRESHOLD = 20;

function buildPrompt(tickerContextBlock) {
  return (
    `You are a stock market sentiment analyst reading Reddit.\n\n` +
    `For each ticker below, read the Reddit posts and comments ` +
    `and write a structured sentiment summary.\n\n` +
    `Return a JSON array with one object per ticker:\n` +
    `[\n` +
    `  {\n` +
    `    "ticker": string,\n` +
    `    "summary": "2 sentences max, bull/bear case",\n` +
    `    "sentiment": "bullish|bearish|neutral|mixed",\n` +
    `    "momentum": "rising|falling|stable",\n` +
    `    "keyTheme": "main topic in 5 words or less"\n` +
    `  }\n` +
    `]\n\n` +
    `${tickerContextBlock}\n\n` +
    `Return only the JSON array, no other text.`
  );
}

async function callClaude(items, contexts) {
  const tickerContextBlock = contexts.join('\n\n---\n\n');

  let response;
  try {
    response = await client.messages.create({
      model: 'claude-haiku-4-5',
      max_tokens: 4500,
      messages: [{ role: 'user', content: buildPrompt(tickerContextBlock) }],
    });
  } catch (err) {
    console.error('[sentimentAnalyzer] Claude API error:', err.message);
    return items.map(item => toResult(item, {}));
  }

  trackTokens(response.usage);

  const rawText = response.content[0]?.text?.trim() ?? '[]';
  const raw = rawText.replace(/```json\n?/gi, '').replace(/```\n?/g, '').trim();

  let analyses;
  try {
    analyses = JSON.parse(raw);
    if (!Array.isArray(analyses)) analyses = [];
  } catch {
    console.warn('[sentimentAnalyzer] Failed to parse Claude response as JSON:', rawText);
    analyses = [];
  }

  return items.map((item, i) => toResult(item, analyses[i] ?? {}));
}

function toResult(item, analysis) {
  return {
    ticker: item.ticker,
    mentionCount: item.mentionCount,
    price: item.price,
    change24h: item.change24h,
    bucket: item.bucket,
    summary: analysis.summary ?? null,
    sentiment: analysis.sentiment ?? null,
    momentum: analysis.momentum ?? null,
    keyTheme: analysis.keyTheme ?? null,
  };
}

async function analyzeSentiment(hotBucket, sleptOnBucket, posts) {
  if (getRemainingTokens() < 10000) {
    console.log('Not enough tokens remaining, skipping sentiment');
    return [];
  }

  const hotBatch    = hotBucket.slice(0, MAX_TICKERS_PER_BATCH);
  const sleptBatch  = sleptOnBucket.slice(0, MAX_TICKERS_PER_BATCH);
  const combined    = [...hotBatch, ...sleptBatch];
  const useSplit    = combined.length > SPLIT_THRESHOLD;

  console.log(`  Building context for ${combined.length} tickers (fetching comments)...`);
  const contexts = await Promise.all(
    combined.map(item => buildTickerContext(item.ticker, posts))
  );

  if (useSplit) {
    console.log(`  Splitting into 2 API calls (hot: ${hotBatch.length}, slept-on: ${sleptBatch.length})...`);
    const hotContexts   = contexts.slice(0, hotBatch.length);
    const sleptContexts = contexts.slice(hotBatch.length);

    const [hotResults, sleptResults] = await Promise.all([
      callClaude(hotBatch, hotContexts),
      callClaude(sleptBatch, sleptContexts),
    ]);

    return [...hotResults, ...sleptResults];
  }

  return callClaude(combined, contexts);
}

module.exports = { analyzeSentiment, buildTickerContext };
