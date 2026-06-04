require('dotenv').config({ path: require('path').join(__dirname, '../../../.env') });

const Anthropic = require('@anthropic-ai/sdk');
const { fetchPostComments } = require('../scrapers/commentFetcher');
const { trackTokens, getRemainingTokens } = require('./aiFilter');

const MAX_COMMENTS_PER_POST = 15;
const MAX_COMMENT_LENGTH = 300;
const MAX_POSTS_PER_BATCH = 12;

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

function stripCodeFences(text) {
  return text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
}

function truncate(str, maxLen) {
  if (!str) return '';
  return str.length <= maxLen ? str : str.slice(0, maxLen) + '…';
}

async function fetchCommentsForPost(post) {
  try {
    const comments = await fetchPostComments(post.id, 20);
    return comments
      .slice(0, MAX_COMMENTS_PER_POST)
      .map(c => truncate(c.body, MAX_COMMENT_LENGTH));
  } catch {
    return [];
  }
}

async function analyzeHiddenGems(posts) {
  if (getRemainingTokens() < 5000) {
    console.log('Not enough tokens remaining, skipping deep analysis');
    return [];
  }

  const batch = posts.slice(0, MAX_POSTS_PER_BATCH);

  console.log(`  Fetching comments for ${batch.length} posts...`);
  const commentsByPost = await Promise.all(batch.map(fetchCommentsForPost));

  const postBlocks = batch.map((post, i) => {
    const comments = commentsByPost[i];
    const commentText = comments.length
      ? comments.map((c, n) => `  ${n + 1}. ${c}`).join('\n')
      : '  (no comments)';

    return (
      `--- POST [${post.id}] ---\n` +
      `Title: ${post.title}\n` +
      `Body: ${truncate(post.body ?? '', 500)}\n` +
      `Top comments:\n${commentText}`
    );
  });

  const prompt =
    `You are a stock market analyst. Analyze each Reddit post below and determine ` +
    `if it contains a genuine investment thesis for an undervalued or overlooked stock.\n\n` +
    `For each post return a JSON object in this array:\n` +
    `[\n` +
    `  {\n` +
    `    "ticker": "PRIMARY_TICKER or null",\n` +
    `    "summary": "2 sentence bull/bear summary",\n` +
    `    "sentiment": "bullish|bearish|neutral|mixed",\n` +
    `    "isGenuineDD": true|false,\n` +
    `    "confidence": "high|medium|low",\n` +
    `    "redFlags": ["flag1", "flag2"]\n` +
    `  }\n` +
    `]\n\n` +
    `Red flags to watch for: pump and dump language, no sources, ` +
    `unrealistic price targets, bag holder bias.\n\n` +
    `Posts to analyze:\n\n` +
    postBlocks.join('\n\n') +
    `\n\nReturn only the JSON array, no other text.`;

  let response;
  try {
    response = await client.messages.create({
      model: 'claude-sonnet-4-5',
      max_tokens: 2000,
      messages: [{ role: 'user', content: prompt }],
    });
  } catch (err) {
    console.error('[aiAnalyzer] Claude API error:', err.message);
    return [];
  }

  trackTokens(response.usage);

  const rawText = response.content[0]?.text?.trim() ?? '[]';
  const raw = rawText.replace(/```json\n?/gi, '').replace(/```\n?/g, '').trim();

  let analyses;
  try {
    analyses = JSON.parse(raw);
    if (!Array.isArray(analyses)) analyses = [];
  } catch {
    console.warn('[aiAnalyzer] Failed to parse Claude response as JSON:', rawText);
    return [];
  }

  return batch.map((post, i) => {
    const analysis = analyses[i] ?? {};
    return {
      postId: post.id,
      title: post.title,
      url: post.url ?? null,
      subreddit: post.subreddit ?? null,
      ticker: analysis.ticker ?? null,
      summary: analysis.summary ?? null,
      sentiment: analysis.sentiment ?? null,
      isGenuineDD: analysis.isGenuineDD ?? false,
      confidence: analysis.confidence ?? null,
      redFlags: Array.isArray(analysis.redFlags) ? analysis.redFlags : [],
    };
  });
}

module.exports = { analyzeHiddenGems };
