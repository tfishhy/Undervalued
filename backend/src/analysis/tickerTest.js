const { fetchSubredditPosts } = require('../scrapers/redditScraper');
const { loadTickers, countTickerMentions } = require('./tickerExtractor');

async function runTest() {
  await loadTickers();
  console.log('Fetching 100 posts from r/wallstreetbets...');

  try {
    const posts = await fetchSubredditPosts('wallstreetbets', 100);
    console.log(`Posts fetched: ${posts.length}`);

    const mentions = countTickerMentions(posts);
    const top20 = Object.entries(mentions).slice(0, 20);

    console.log('\nTop 20 tickers by mention count:\n');
    console.log('  Rank  Ticker    Mentions');
    console.log('  ----  ------    --------');
    top20.forEach(([ticker, count], i) => {
      const rank = String(i + 1).padStart(4);
      const sym = ticker.padEnd(8);
      console.log(`  ${rank}  ${sym}  ${count}`);
    });
  } catch (err) {
    console.error('ERROR:', err.message);
  }
}

runTest();
