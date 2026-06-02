const { fetchSubredditPosts } = require('../scrapers/redditScraper');
const { loadTickers, countTickerMentions } = require('../analysis/tickerExtractor');
const { getPrices } = require('../analysis/priceService');
const { scoreTickers } = require('./scoringEngine');

function fmt(value, decimals = 2) {
  if (value === null || value === undefined) return 'N/A';
  return Number(value).toFixed(decimals);
}

function changeStr(change24h) {
  if (change24h === null || change24h === undefined) return 'N/A';
  const sign = change24h >= 0 ? '+' : '';
  return `${sign}${fmt(change24h)}%`;
}

function printBucket(label, items, limit) {
  const display = items.slice(0, limit);
  console.log(`\n${'─'.repeat(60)}`);
  console.log(`  ${label} (${display.length} shown)`);
  console.log('─'.repeat(60));

  if (display.length === 0) {
    console.log('  (none)');
    return;
  }

  for (const item of display) {
    const price = item.price !== null ? `$${fmt(item.price)}` : 'N/A';
    const change = changeStr(item.change24h);
    const hot = fmt(item.hotScore, 1);
    const slept = fmt(item.sleptOnScore, 3);

    console.log(
      `  ${item.ticker.padEnd(7)} ` +
      `mentions: ${String(item.mentionCount).padStart(3)}  ` +
      `price: ${price.padStart(10)}  ` +
      `24h: ${change.padStart(8)}  ` +
      `hotScore: ${hot.padStart(7)}  ` +
      `sleptOnScore: ${slept}`
    );
  }
}

async function main() {
  console.log('Loading ticker list...');
  await loadTickers();

  console.log('Fetching 100 posts from r/wallstreetbets...');
  const posts = await fetchSubredditPosts('wallstreetbets', 100);
  console.log(`  → ${posts.length} posts fetched`);

  const mentionCounts = countTickerMentions(posts);
  const tickers = Object.keys(mentionCounts);
  console.log(`  → ${tickers.length} unique tickers found`);

  console.log(`Fetching prices for ${tickers.length} tickers...`);
  const priceMap = await getPrices(tickers);
  console.log(`  → ${priceMap.size} tickers priced`);

  const { hot, sleptOn, hiddenGem } = scoreTickers(mentionCounts, priceMap);

  printBucket('HOT  — high mentions + high price movement (top 10)', hot, 10);
  printBucket('SLEPT-ON  — big move, few noticed (top 10)', sleptOn, 10);
  printBucket('HIDDEN GEM  — 3–15 mentions, ranked by hotScore', hiddenGem, hiddenGem.length);

  console.log(`\n${'─'.repeat(60)}`);
  console.log(`  Total scored tickers eligible: ${[...new Set([...hot, ...sleptOn, ...hiddenGem].map(i => i.ticker))].length}`);
  console.log('─'.repeat(60));
}

main().catch(console.error);
