require('dotenv').config({ path: require('path').join(__dirname, '../../../.env') });

const { fetchSubredditPosts } = require('../scrapers/redditScraper');
const { loadTickers, countTickerMentions, extractTickersFromPost } = require('../analysis/tickerExtractor');
const { getPrices } = require('../analysis/priceService');
const { runYahooScanner } = require('../scrapers/yahooScanner');
const { enrichTickers } = require('../analysis/tickerEnrichment');
const { scoreTickers } = require('../scoring/scoringEngine');
const { filterHiddenGemPosts, getRemainingTokens, resetDailyTokens } = require('../analysis/aiFilter');
const { analyzeHiddenGems } = require('../analysis/aiAnalyzer');
const { analyzeSentiment } = require('../analysis/sentimentAnalyzer');
const { analyzeConvergence } = require('../analysis/convergenceAnalyzer');
const {
  db,
  createRun,
  completeRun,
  failRun,
  insertPost,
  upsertTickerMention,
  insertMarketSignals,
  insertConvergencePicks,
} = require('../db/db');
const SUBREDDITS = ['wallstreetbets', 'stocks', 'investing', 'pennystocks', 'SecurityAnalysis', 'ValueInvesting'];
const DAILY_TOKEN_LIMIT = 50000;

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

const updateTickerDetails = db.prepare(`
  UPDATE ticker_mentions
  SET price        = ?,
      price_change = ?,
      bucket       = ?,
      ai_summary   = ?,
      sentiment    = ?
  WHERE run_id = ? AND ticker = ?
`);

async function runEveningPipeline() {
  resetDailyTokens();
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

    // ── Step 4b: Yahoo market signals ─────────────────────────────────────────
    const marketSignals = await runYahooScanner();
    console.log(`[evening pipeline] Yahoo scanner returned ${marketSignals.length} signals`);

    if (marketSignals.length > 0) {
      try {
        insertMarketSignals(runId, marketSignals);
      } catch (err) {
        console.error('[evening pipeline] Failed to save market signals:', err.message);
      }
    }

    // ── Step 4c: Enrich tickers ───────────────────────────────────────────────
    const tickerSubredditMap = {};
    for (const post of allPosts) {
      if (!post.subreddit) continue;
      for (const ticker of extractTickersFromPost(post)) {
        if (!(ticker in mentionCounts)) continue;
        if (!tickerSubredditMap[ticker]) tickerSubredditMap[ticker] = new Set();
        tickerSubredditMap[ticker].add(post.subreddit);
      }
    }

    const mentions = Object.entries(mentionCounts).map(([ticker, count]) => {
      const priceData = priceMap.get(ticker);
      return {
        ticker,
        count,
        subreddits: tickerSubredditMap[ticker] ?? new Set(),
        price:     priceData?.price     ?? null,
        change24h: priceData?.change24h ?? null,
        volume:    priceData?.volume    ?? null,
      };
    });

    const enrichedTickers = enrichTickers(mentions, marketSignals);
    console.log(`[evening pipeline] Enriched ${enrichedTickers.length} tickers`);

    // ── Step 5: Score tickers ─────────────────────────────────────────────────
    const {
      hot: hotBucket,
      sleptOn: sleptOnBucket,
      hiddenGem: hiddenGemBucket,
      upAndComing: upAndComingBucket,
    } = scoreTickers(mentionCounts, priceMap, allPosts, enrichedTickers);
    console.log(
      `[evening pipeline] Hot: ${hotBucket.length}, ` +
      `Slept-on: ${sleptOnBucket.length}, ` +
      `Hidden gem candidates: ${hiddenGemBucket.length}, ` +
      `Up-and-coming: ${upAndComingBucket.length}`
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

    const allScoredTickers = [...hotBucket, ...sleptOnBucket];

    const seen = new Set();
    for (const item of allScoredTickers) {
      if (seen.has(item.ticker)) continue;
      seen.add(item.ticker);

      upsertTickerMention(runId, item.ticker, item.mentionCount);

      const sentiment = sentimentByTicker.get(item.ticker);
      const gem       = hiddenGemByTicker.get(item.ticker);

      updateTickerDetails.run(
        item.price     ?? null,
        item.change24h ?? null,
        item.bucket,
        gem?.summary ?? sentiment?.summary ?? null,
        gem?.sentiment ?? sentiment?.sentiment ?? null,
        runId,
        item.ticker
      );
    }

    // Save hidden gem tickers separately
    for (const item of hiddenGemBucket) {
      if (seen.has(item.ticker)) continue;
      seen.add(item.ticker);
      upsertTickerMention(runId, item.ticker, item.mentionCount);
      updateTickerDetails.run(
        item.price     ?? null,
        item.change24h ?? null,
        'hidden_gem',
        null,
        null,
        runId,
        item.ticker,
      );
    }

    // Save up_and_coming tickers (new classifier bucket)
    for (const item of upAndComingBucket) {
      if (seen.has(item.ticker)) continue;
      seen.add(item.ticker);
      upsertTickerMention(runId, item.ticker, item.mentionCount);
      updateTickerDetails.run(
        item.price     ?? null,
        item.change24h ?? null,
        'up_and_coming',
        null,
        null,
        runId,
        item.ticker,
      );
    }

    // ── Step 9b: Convergence analysis ───────────────────────────────────────
    const convergencePicks = await analyzeConvergence(enrichedTickers, hotBucket, sleptOnBucket);
    if (convergencePicks.length > 0) {
      insertConvergencePicks(runId, convergencePicks);
    }
    console.log(`[pipeline] Convergence picks: ${convergencePicks.length} tickers selected`);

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
      upAndComing: upAndComingBucket,
      marketSignals,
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
