const { classifyTickers } = require('./categoryClassifier');

const MIN_MENTIONS = 2;
const HOT_LIMIT = 20;
const SLEPT_ON_LIMIT = 15;
const SLEPT_ON_MAX_MENTIONS = 20;
const HIDDEN_GEM_LIMIT = 10;
const HIDDEN_GEM_MIN_MENTIONS = 2;
const HIDDEN_GEM_MAX_MENTIONS = 10;
const HIDDEN_GEM_MIN_ABS_CHANGE = 5;
const HIDDEN_GEM_MAX_ABS_CHANGE = 50;

const QUALITY_SUBREDDITS = new Set(['SecurityAnalysis', 'ValueInvesting']);

// Build a map of ticker -> Set<subreddit> from posts
function buildTickerSubredditMap(posts = []) {
  const map = {};
  for (const post of posts) {
    if (!post.subreddit || !post.tickers) continue;
    for (const ticker of post.tickers) {
      if (!map[ticker]) map[ticker] = new Set();
      map[ticker].add(post.subreddit);
    }
  }
  return map;
}

/**
 * Scores tickers using the original sleptOn/hot/hiddenGem algorithm and,
 * when enriched ticker data is available, also runs the new category classifier.
 *
 * @param {Object}              mentionCounts    { ticker: count } from tickerExtractor
 * @param {Map}                 priceMap         ticker → { price, change24h, volume }
 * @param {Array}               posts            raw post objects (for subreddit bonus)
 * @param {Array|null}          enrichedTickers  output of enrichTickers(); enables new buckets
 */
function scoreTickers(mentionCounts, priceMap, posts = [], enrichedTickers = null) {
  const tickerSubreddits = buildTickerSubredditMap(posts);
  const scored = [];

  for (const [ticker, mentionCount] of Object.entries(mentionCounts)) {
    if (mentionCount < MIN_MENTIONS) continue;
    if (!priceMap.has(ticker)) continue;

    const { price, change24h, volume } = priceMap.get(ticker);

    if (change24h === null) continue;

    const absChange = Math.abs(change24h);

    // 2x score bonus if the ticker appeared in quality subreddits
    const subreddits = tickerSubreddits[ticker] ?? new Set();
    const qualityBonus = [...subreddits].some(s => QUALITY_SUBREDDITS.has(s)) ? 2 : 1;

    const hotScore     = mentionCount * absChange;
    const sleptOnScore = (absChange / mentionCount) * qualityBonus;

    scored.push({
      ticker,
      mentionCount,
      price,
      change24h,
      volume,
      hotScore,
      sleptOnScore,
      qualityBonus,
    });
  }

  const hot = scored
    .slice()
    .sort((a, b) => b.hotScore - a.hotScore)
    .slice(0, HOT_LIMIT)
    .map(item => ({ ...item, bucket: 'hot' }));

  const sleptOn = scored
    .filter(item => item.mentionCount < SLEPT_ON_MAX_MENTIONS)
    .sort((a, b) => b.sleptOnScore - a.sleptOnScore)
    .slice(0, SLEPT_ON_LIMIT)
    .map(item => ({ ...item, bucket: 'slept_on' }));

  const hiddenGem = scored
    .filter(item =>
      item.mentionCount >= HIDDEN_GEM_MIN_MENTIONS &&
      item.mentionCount <= HIDDEN_GEM_MAX_MENTIONS &&
      Math.abs(item.change24h) > HIDDEN_GEM_MIN_ABS_CHANGE &&
      Math.abs(item.change24h) < HIDDEN_GEM_MAX_ABS_CHANGE
    )
    .sort((a, b) => b.sleptOnScore - a.sleptOnScore)
    .slice(0, HIDDEN_GEM_LIMIT)
    .map(item => ({ ...item, bucket: 'hidden_gem' }));

  // New category-based classification (requires enriched tickers with Yahoo data)
  const { hot: catHot, upAndComing, hiddenGems: catGems } =
    enrichedTickers && enrichedTickers.length > 0
      ? classifyTickers(enrichedTickers)
      : { hot: [], upAndComing: [], hiddenGems: [] };

  return { hot, sleptOn, hiddenGem, upAndComing, catHot, catGems };
}

module.exports = { scoreTickers };
