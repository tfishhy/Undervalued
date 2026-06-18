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
const { takeSnapshot } = require('../analysis/simulationService');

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

async function runMorningPipeline() {
  resetDailyTokens();
  let runId;

  try {
    // ── Step 1: Create run record ─────────────────────────────────────────────
    await loadTickers();
    runId = createRun('morning');
    console.log(`[pipeline] Morning pipeline started — run ID: ${runId}`);

    // ── Step 2: Scrape posts ──────────────────────────────────────────────────
    const allPosts = [];

    for (let i = 0; i < SUBREDDITS.length; i++) {
      const subreddit = SUBREDDITS[i];
      if (i > 0) await sleep(1000);

      let posts = [];
      try {
        posts = await fetchSubredditPosts(subreddit, 100);
      } catch (err) {
        console.warn(`[pipeline] Skipping r/${subreddit}: ${err.message}`);
      }

      // Tag each post with its subreddit before inserting
      for (const post of posts) {
        post.subreddit = subreddit;
        insertPost(runId, post);
      }

      allPosts.push(...posts);
    }

    console.log(`[pipeline] Scraped ${allPosts.length} posts from ${SUBREDDITS.length} subreddits`);

    // ── Step 3: Extract tickers ───────────────────────────────────────────────
    const mentionCounts = countTickerMentions(allPosts);
    const tickerList = Object.keys(mentionCounts);
    console.log(`[pipeline] Found ${tickerList.length} unique tickers`);

    // ── Step 4: Fetch prices ──────────────────────────────────────────────────
    const priceMap = await getPrices(tickerList);
    console.log(`[pipeline] Priced ${priceMap.size} tickers`);

    // ── Step 4b: Yahoo market signals ─────────────────────────────────────────
    const marketSignals = await runYahooScanner();
    console.log(`[pipeline] Yahoo scanner returned ${marketSignals.length} signals`);

    if (marketSignals.length > 0) {
      try {
        insertMarketSignals(runId, marketSignals);
      } catch (err) {
        console.error('[pipeline] Failed to save market signals:', err.message);
      }
    }

    // ── Step 4c: Enrich tickers ───────────────────────────────────────────────
    // Build subreddit map and price-enriched mention objects for the classifier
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
    console.log(`[pipeline] Enriched ${enrichedTickers.length} tickers`);

    // ── Step 5: Score tickers ─────────────────────────────────────────────────
    const {
      hot: hotBucket,
      sleptOn: sleptOnBucket,
      hiddenGem: hiddenGemBucket,
      upAndComing: upAndComingBucket,
    } = scoreTickers(mentionCounts, priceMap, allPosts, enrichedTickers);
    console.log(
      `[pipeline] Hot: ${hotBucket.length}, ` +
      `Slept-on: ${sleptOnBucket.length}, ` +
      `Hidden gem candidates: ${hiddenGemBucket.length}, ` +
      `Up-and-coming: ${upAndComingBucket.length}`
    );

    // ── Step 6: AI filter (hidden gems) ──────────────────────────────────────
    const flaggedPosts = await filterHiddenGemPosts(allPosts);
    console.log(`[pipeline] AI flagged ${flaggedPosts.length} posts for deep analysis`);

    // ── Step 7: Deep analysis ─────────────────────────────────────────────────
    const hiddenGemAnalysis = await analyzeHiddenGems(flaggedPosts);
    console.log(`[pipeline] Deep analysis complete (${hiddenGemAnalysis.length} results)`);

    // ── Step 8: Sentiment analysis ────────────────────────────────────────────
    const sentimentResults = await analyzeSentiment(hotBucket, sleptOnBucket, allPosts);
    console.log(`[pipeline] Sentiment analysis complete (${sentimentResults.length} results)`);

    // ── Step 9: Save results to DB ────────────────────────────────────────────
    // Build lookup maps for enriched data
    const sentimentByTicker = new Map(sentimentResults.map(r => [r.ticker, r]));

    const hiddenGemByTicker = new Map(
      hiddenGemAnalysis.map(r => [r.ticker, r])
    );

    // Hot and slept-on tickers
    const allScoredTickers = [
      ...hotBucket,
      ...sleptOnBucket,
    ];

    // Deduplicate — a ticker can appear in multiple buckets; keep first occurrence
    const seen = new Set();
    for (const item of allScoredTickers) {
      if (seen.has(item.ticker)) continue;
      seen.add(item.ticker);

      upsertTickerMention(runId, item.ticker, item.mentionCount);

      const sentiment = sentimentByTicker.get(item.ticker);
      const gem       = hiddenGemByTicker.get(item.ticker);

      const aiSummary =
        gem?.summary ?? sentiment?.summary ?? null;
      const sentimentVal =
        gem?.sentiment ?? sentiment?.sentiment ?? null;

      updateTickerDetails.run(
        item.price     ?? null,
        item.change24h ?? null,
        item.bucket,
        aiSummary,
        sentimentVal,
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

    // Save up_and_coming tickers (new classifier bucket) for tickers not
    // already persisted by the legacy scoring pass above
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

    // ── Step 9c: Simulation snapshot (morning only — buy near market open) ─────
    try {
      await takeSnapshot(runId);
      console.log(`[pipeline] Simulation snapshot saved for run ${runId}`);
    } catch (err) {
      console.error('[pipeline] Simulation snapshot failed (non-fatal):', err.message);
    }

    completeRun(runId, allPosts.length);
    console.log(`[pipeline] Pipeline complete — run ID: ${runId}`);

    // ── Step 10: Return summary ───────────────────────────────────────────────
    return {
      runId,
      runType: 'morning',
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
      console.error(`[pipeline] Failed — run ID ${runId} marked as failed`);
    }
    throw err;
  }
}

module.exports = { runMorningPipeline };
