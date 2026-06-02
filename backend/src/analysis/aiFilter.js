require('dotenv').config({ path: require('path').join(__dirname, '../../../.env') });

const Anthropic = require('@anthropic-ai/sdk');

const MAX_TITLES_PER_CALL = 150;
const MAX_HIDDEN_GEM_POSTS = 12;
const DAILY_TOKEN_LIMIT = 75000;

let dailyTokensUsed = 0;

function getRemainingTokens() {
  return DAILY_TOKEN_LIMIT - dailyTokensUsed;
}

function trackTokens(usage) {
  dailyTokensUsed += usage.input_tokens + usage.output_tokens;
}

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

async function filterHiddenGemPosts(posts) {
  if (dailyTokensUsed >= DAILY_TOKEN_LIMIT) {
    console.log('Daily token limit reached, skipping AI filter');
    return [];
  }

  const batch = posts.slice(0, MAX_TITLES_PER_CALL);

  const titleList = batch
    .map(post => `[${post.id}] ${post.title}`)
    .join('\n');

  const prompt =
    `You are a stock market analyst scanning Reddit posts.\n` +
    `Below is a list of post titles from stock subreddits.\n\n` +
    `Return ONLY a JSON array of post IDs where the title ` +
    `suggests genuine fundamental analysis, due diligence, ` +
    `or an undervalued stock thesis on a lesser-known company.\n\n` +
    `Ignore: memes, gain/loss posts, daily discussion threads, ` +
    `questions about common stocks (NVDA, TSLA, AAPL, MSFT), ` +
    `and posts without a specific stock thesis.\n\n` +
    `Post titles:\n${titleList}\n\n` +
    `Return format: ["id1", "id2", ...] \n` +
    `Return empty array [] if nothing qualifies.\n` +
    `Only return the JSON array, no other text.`;

  const response = await client.messages.create({
    model: 'claude-haiku-4-5',
    max_tokens: 500,
    messages: [{ role: 'user', content: prompt }],
  });

  trackTokens(response.usage);

  const rawText = response.content[0]?.text?.trim() ?? '[]';
  // Strip markdown code fences if Claude wraps the response
  const raw = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();

  let ids;
  try {
    ids = JSON.parse(raw);
    if (!Array.isArray(ids)) ids = [];
  } catch {
    console.warn('[aiFilter] Failed to parse Claude response as JSON:', rawText);
    ids = [];
  }

  const idSet = new Set(ids.map(String));
  const matched = batch.filter(post => idSet.has(String(post.id)));

  return matched.slice(0, MAX_HIDDEN_GEM_POSTS);
}

module.exports = { filterHiddenGemPosts, getRemainingTokens, trackTokens };
