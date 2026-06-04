require('dotenv').config({ path: require('path').join(__dirname, '../../../.env') });

const Anthropic = require('@anthropic-ai/sdk');

const MAX_TITLES_PER_CALL = 150;
const CHUNK_SIZE = 25;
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

  // Split into chunks of CHUNK_SIZE and score each chunk in parallel
  const chunks = [];
  for (let i = 0; i < batch.length; i += CHUNK_SIZE) {
    chunks.push(batch.slice(i, i + CHUNK_SIZE));
  }

  function buildPrompt(chunk) {
    const titleList = chunk
      .map(post => `[${post.id}] ${post.title}`)
      .join('\n');

    return (
      `You are a stock market analyst scanning Reddit posts.\n` +
      `Below is a list of post titles from stock subreddits.\n\n` +
      `Score each post title 1-5 for investment research quality:\n` +
      `  5 = Genuine DD with specific thesis, valuation, or undervalued stock argument\n` +
      `  4 = Solid analysis or interesting specific stock idea\n` +
      `  3 = Some substance but lacking depth or too speculative\n` +
      `  2 = Minimal signal — vague thesis or very short idea\n` +
      `  1 = Low quality — meme, gain/loss post, question, or no stock thesis\n\n` +
      `Ignore common mega-caps (NVDA, TSLA, AAPL, MSFT, AMZN, META, GOOGL) unless thesis is very contrarian.\n` +
      `Favour lesser-known companies with fundamental arguments.\n\n` +
      `Post titles:\n${titleList}\n\n` +
      `Return format: [{"id": "postId", "score": 3, "reason": "brief reason"}, ...]\n` +
      `Include ALL posts with a score. Only return the JSON array, no other text.`
    );
  }

  function parseChunkResponse(rawText) {
    const raw = rawText.replace(/```json\n?/gi, '').replace(/```\n?/g, '').trim();

    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      // Fallback: extract individual JSON objects line-by-line so that one
      // malformed or truncated entry does not discard the rest of the chunk.
      const items = [];
      for (const line of raw.split('\n')) {
        const trimmed = line.trim().replace(/,\s*$/, '');
        if (!trimmed.startsWith('{')) continue;
        try {
          const item = JSON.parse(trimmed);
          if (item.id !== undefined && typeof item.score === 'number') {
            items.push(item);
          }
        } catch { /* skip the malformed line */ }
      }
      if (items.length > 0) return items;
      console.warn('[aiFilter] Failed to parse Claude response as JSON:', rawText);
      return [];
    }
  }

  async function scoreChunk(chunk) {
    const response = await client.messages.create({
      model: 'claude-haiku-4-5',
      max_tokens: 2000,
      messages: [{ role: 'user', content: buildPrompt(chunk) }],
    });

    trackTokens(response.usage);

    const rawText = response.content[0]?.text?.trim() ?? '[]';
    return parseChunkResponse(rawText);
  }

  const chunkResults = await Promise.all(chunks.map(scoreChunk));

  // Merge all scored items from every chunk
  const scored = chunkResults.flat();

  // Keep score >= 2, sort best first, then cap at MAX_HIDDEN_GEM_POSTS
  const qualifyingIds = scored
    .filter(item => typeof item.score === 'number' && item.score >= 2)
    .sort((a, b) => b.score - a.score)
    .map(item => String(item.id));

  // Preserve score-sorted order
  const matched = qualifyingIds
    .map(id => batch.find(post => String(post.id) === id))
    .filter(Boolean);

  return matched.slice(0, MAX_HIDDEN_GEM_POSTS);
}

function resetDailyTokens() {
  dailyTokensUsed = 0;
}

module.exports = { filterHiddenGemPosts, getRemainingTokens, trackTokens, resetDailyTokens };
