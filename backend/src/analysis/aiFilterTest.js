const { fetchSubredditPosts } = require('../scrapers/redditScraper');
const { filterHiddenGemPosts, getRemainingTokens } = require('./aiFilter');

async function main() {
  console.log('Fetching 100 posts from r/wallstreetbets...');
  const wsbPosts = await fetchSubredditPosts('wallstreetbets', 100);
  console.log(`  → ${wsbPosts.length} posts from r/wallstreetbets`);

  console.log('Fetching 100 posts from r/stocks...');
  const stocksPosts = await fetchSubredditPosts('stocks', 100);
  console.log(`  → ${stocksPosts.length} posts from r/stocks`);

  const combined = [...wsbPosts, ...stocksPosts];
  console.log(`\nTotal posts to scan: ${combined.length}`);
  console.log('Running AI filter (Claude Haiku)...\n');

  const passed = await filterHiddenGemPosts(combined);

  const tokensUsed = 50000 - getRemainingTokens();

  console.log(`Posts scanned : ${Math.min(combined.length, 150)}`);
  console.log(`Posts passed  : ${passed.length}`);
  console.log(`Tokens used   : ${tokensUsed.toLocaleString()}`);

  if (passed.length === 0) {
    console.log('\nNo posts passed the filter.');
    return;
  }

  console.log('\n── Titles that passed the AI filter ──────────────────────────');
  for (const post of passed) {
    console.log(`  [${post.subreddit ?? 'unknown'}] ${post.title}`);
  }
  console.log('──────────────────────────────────────────────────────────────');
}

main().catch(console.error);
