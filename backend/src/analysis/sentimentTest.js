const { fetchSubredditPosts } = require('../scrapers/redditScraper');
const { loadTickers, countTickerMentions } = require('./tickerExtractor');
const { getPrices } = require('./priceService');
const { scoreTickers } = require('../scoring/scoringEngine');
const { analyzeSentiment } = require('./sentimentAnalyzer');
const { getRemainingTokens } = require('./aiFilter');

const DAILY_TOKEN_LIMIT = 50000;

const SUBREDDITS = ['wallstreetbets', 'stocks', 'investing', 'pennystocks'];

const SENTIMENT_ICON = {
  bullish: '↑',
  bearish: '↓',
  neutral: '─',
  mixed:   '↕',
};

const MOMENTUM_ICON = {
  rising:  '▲',
  falling: '▼',
  stable:  '■',
};

function fmt(num, decimals = 2) {
  return num !== null && num !== undefined ? Number(num).toFixed(decimals) : 'N/A';
}

function changeStr(change24h) {
  if (change24h === null || change24h === undefined) return '    N/A';
  const sign = change24h >= 0 ? '+' : '';
  return `${sign}${fmt(change24h)}%`.padStart(8);
}

function printBucketResults(label, items) {
  console.log(`\n${'═'.repeat(72)}`);
  console.log(`  ${label}`);
  console.log('═'.repeat(72));

  if (items.length === 0) {
    console.log('  (no results)');
    return;
  }

  for (const r of items) {
    const sentIcon = SENTIMENT_ICON[r.sentiment] ?? '?';
    const momIcon  = MOMENTUM_ICON[r.momentum]  ?? '?';
    const price    = r.price !== null ? `$${fmt(r.price)}` : 'N/A';

    console.log(
      `\n  ${r.ticker.padEnd(7)} ` +
      `price: ${price.padStart(10)}  ` +
      `24h: ${changeStr(r.change24h)}  ` +
      `mentions: ${String(r.mentionCount).padStart(3)}  ` +
      `${sentIcon} ${(r.sentiment ?? 'N/A').padEnd(8)} ` +
      `${momIcon} ${(r.momentum ?? 'N/A').padEnd(8)} ` +
      `| ${r.keyTheme ?? 'N/A'}`
    );
    if (r.summary) {
      console.log(`  ${'─'.repeat(68)}`);
      console.log(`  ${r.summary}`);
    }
  }
}

async function main() {
  console.log(`Loading ticker list...`);
  await loadTickers();

  console.log(`Fetching posts from ${SUBREDDITS.map(s => `r/${s}`).join(', ')}...`);
  const allPostsArrays = await Promise.all(
    SUBREDDITS.map(sub => fetchSubredditPosts(sub, 100).catch(() => []))
  );

  const allPosts = allPostsArrays.flat();
  SUBREDDITS.forEach((sub, i) =>
    console.log(`  → ${allPostsArrays[i].length} posts from r/${sub}`)
  );
  console.log(`  → ${allPosts.length} total posts`);

  const mentionCounts = countTickerMentions(allPosts);
  const tickers = Object.keys(mentionCounts);
  console.log(`\n${tickers.length} unique tickers found — fetching prices...`);

  const priceMap = await getPrices(tickers);
  console.log(`  → ${priceMap.size} tickers priced`);

  const { hot, sleptOn } = scoreTickers(mentionCounts, priceMap);
  console.log(`\nScoring complete — hot: ${hot.length}, slept-on: ${sleptOn.length}`);

  if (hot.length === 0 && sleptOn.length === 0) {
    console.log('No tickers to analyze.');
    return;
  }

  console.log(`\nRunning sentiment analysis (Haiku)...`);
  const results = await analyzeSentiment(hot, sleptOn, allPosts);

  const tokensUsed = DAILY_TOKEN_LIMIT - getRemainingTokens();

  const hotResults    = results.filter(r => r.bucket === 'hot');
  const sleptResults  = results.filter(r => r.bucket === 'slept_on');

  printBucketResults('HOT TICKERS — high mentions + high price movement', hotResults);
  printBucketResults('SLEPT-ON TICKERS — big move, few noticed', sleptResults);

  console.log(`\n${'═'.repeat(72)}`);
  console.log(`  Tokens used: ${tokensUsed.toLocaleString()} / ${DAILY_TOKEN_LIMIT.toLocaleString()}`);
  console.log('═'.repeat(72));
}

main().catch(console.error);
