require('dotenv').config({ path: require('path').join(__dirname, '../../../.env') });

const { fetchSubredditPosts } = require('../scrapers/redditScraper');
const { loadTickers, countTickerMentions } = require('../analysis/tickerExtractor');
const { getPrices } = require('../analysis/priceService');
const { scoreTickers } = require('../scoring/scoringEngine');
const { filterHiddenGemPosts, getRemainingTokens } = require('../analysis/aiFilter');
const { analyzeHiddenGems } = require('../analysis/aiAnalyzer');
const { analyzeSentiment } = require('../analysis/sentimentAnalyzer');
const {
  db,
  createRun,
  completeRun,
  failRun,
  insertPost,
  upsertTickerMention,
} = require('../db/db');

const SUBREDDITS = ['wallstreetbets', 'stocks', 'investing', 'pennystocks'];
const DAILY_TOKEN_LIMIT = 50000;

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

const updateTickerDetails = db.prepare(`
  UPDATE ticker_mentions
  SET price_change = ?,
      bucket       = ?,
      ai_summary   = ?,
      sentiment    = ?
  WHERE run_id = ? AND ticker = ?
`);

async function runEveningPipeline() {
  let runId;

  try {
    // ── Step 1: Create run record ─────────────────────────────────────────────
    await loadTickers();
    runId = createRun('evening');
    console.log(`[evening pipeline] Evening pipeline started — run ID: ${runId}`);

    // ── Step 2: Scrape posts ──────────────────────────────────────────────────
    const allPosts = [];

    for (let i = 0; i < SUBREDDITS.length; i++) {
      const subreddit = SUBREDDITS[i];
      if (i > 0) await sleep(1000);

      let posts = [];
      try {
        posts = await fetchSubredditPosts(subreddit, 100);
      } catch (err) {
        console.warn(`[evening pipeline] Skipping r/${subreddit}: ${err.message}`);
      }

      for (const post of posts) {
        post.subreddit = subreddit;
        insertPost(runId, post);
      }

      allPosts.push(...posts);
    }

    console.log(`[evening pipeline] Scraped ${allPosts.length} posts from ${SUBREDDITS.length} subreddits`);

    // ── Step 3: Extract tickers ───────────────────────────────────────────────
    const mentionCounts = countTickerMentions(allPosts);
    const tickerList = Object.keys(mentionCounts);
    console.log(`[evening pipeline] Found ${tickerList.length} unique tickers`);

    // ── Step 4: Fetch prices ──────────────────────────────────────────────────
    const priceMap = await getPrices(tickerList);
    console.log(`[evening pipeline] Priced ${priceMap.size} tickers`);

    // ── Step 5: Score tickers ─────────────────────────────────────────────────
    const { hot: hotBucket, sleptOn: sleptOnBucket, hiddenGem: hiddenGemBucket } =
      scoreTickers(mentionCounts, priceMap);
    console.log(
      `[evening pipeline] Hot: ${hotBucket.length}, ` +
      `Slept-on: ${sleptOnBucket.length}, ` +
      `Hidden gem candidates: ${hiddenGemBucket.length}`
    );

    // ── Step 6: AI filter (hidden gems) ──────────────────────────────────────
    const flaggedPosts = await filterHiddenGemPosts(allPosts);
    console.log(`[evening pipeline] AI flagged ${flaggedPosts.length} posts for deep analysis`);

    // ── Step 7: Deep analysis ─────────────────────────────────────────────────
    const hiddenGemAnalysis = await analyzeHiddenGems(flaggedPosts);
    console.log(`[evening pipeline] Deep analysis complete (${hiddenGemAnalysis.length} results)`);

    // ── Step 8: Sentiment analysis ────────────────────────────────────────────
    const sentimentResults = await analyzeSentiment(hotBucket, sleptOnBucket, allPosts);
    console.log(`[evening pipeline] Sentiment analysis complete (${sentimentResults.length} results)`);

    // ── Step 9: Save results to DB ────────────────────────────────────────────
    const sentimentByTicker = new Map(sentimentResults.map(r => [r.ticker, r]));
    const hiddenGemByTicker = new Map(hiddenGemAnalysis.map(r => [r.ticker, r]));

    const allScoredTickers = [...hotBucket, ...sleptOnBucket, ...hiddenGemBucket];

    const seen = new Set();
    for (const item of allScoredTickers) {
      if (seen.has(item.ticker)) continue;
      seen.add(item.ticker);

      upsertTickerMention(runId, item.ticker, item.mentionCount);

      const sentiment = sentimentByTicker.get(item.ticker);
      const gem       = hiddenGemByTicker.get(item.ticker);

      updateTickerDetails.run(
        item.change24h ?? null,
        item.bucket,
        gem?.summary ?? sentiment?.summary ?? null,
        gem?.sentiment ?? sentiment?.sentiment ?? null,
        runId,
        item.ticker
      );
    }

    completeRun(runId, allPosts.length);
    console.log(`[evening pipeline] Pipeline complete — run ID: ${runId}`);

    // ── Step 10: Return summary ───────────────────────────────────────────────
    return {
      runId,
      runType: 'evening',
      postCount: allPosts.length,
      tickersFound: tickerList.length,
      hot: hotBucket,
      sleptOn: sleptOnBucket,
      hiddenGems: hiddenGemAnalysis,
      tokensUsed: DAILY_TOKEN_LIMIT - getRemainingTokens(),
    };
  } catch (err) {
    if (runId !== undefined) {
      failRun(runId);
      console.error(`[evening pipeline] Failed — run ID ${runId} marked as failed`);
    }
    throw err;
  }
}

module.exports = { runEveningPipeline };
