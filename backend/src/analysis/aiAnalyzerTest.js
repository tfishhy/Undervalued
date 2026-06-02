const { fetchSubredditPosts } = require('../scrapers/redditScraper');
const { filterHiddenGemPosts, getRemainingTokens } = require('./aiFilter');
const { analyzeHiddenGems } = require('./aiAnalyzer');

const DAILY_TOKEN_LIMIT = 50000;

function label(val, width = 10) {
  return String(val ?? 'N/A').padEnd(width);
}

async function main() {
  console.log('Fetching posts from r/wallstreetbets and r/stocks...');
  const [wsbPosts, stocksPosts] = await Promise.all([
    fetchSubredditPosts('wallstreetbets', 100),
    fetchSubredditPosts('stocks', 100),
  ]);
  console.log(`  → ${wsbPosts.length} from r/wallstreetbets, ${stocksPosts.length} from r/stocks`);

  const combined = [...wsbPosts, ...stocksPosts];

  console.log(`\nPass 1 — AI filter (Haiku) on ${combined.length} posts...`);
  const flagged = await filterHiddenGemPosts(combined);
  const tokensAfterFilter = DAILY_TOKEN_LIMIT - getRemainingTokens();
  console.log(`  → ${flagged.length} posts flagged  |  tokens used so far: ${tokensAfterFilter.toLocaleString()}`);

  if (flagged.length === 0) {
    console.log('\nNo posts passed the filter — nothing to analyze.');
    return;
  }

  console.log(`\nPass 2 — Deep analysis (Sonnet) on ${flagged.length} posts...`);
  const results = await analyzeHiddenGems(flagged);
  const tokensTotal = DAILY_TOKEN_LIMIT - getRemainingTokens();
  const tokensPass2 = tokensTotal - tokensAfterFilter;

  console.log(`  → ${results.length} posts analyzed  |  tokens this pass: ${tokensPass2.toLocaleString()}  |  total: ${tokensTotal.toLocaleString()}`);

  console.log(`\n${'═'.repeat(70)}`);
  console.log('  DEEP ANALYSIS RESULTS');
  console.log('═'.repeat(70));

  for (const r of results) {
    const genuineTag = r.isGenuineDD ? '✓ GENUINE DD' : '✗ not DD';
    console.log(`\n  [${r.ticker ?? 'NO TICKER'}]  ${r.title}`);
    console.log(`  ${label('Sentiment:')} ${r.sentiment ?? 'N/A'}  |  Confidence: ${r.confidence ?? 'N/A'}  |  ${genuineTag}`);
    if (r.summary) {
      console.log(`  Summary:  ${r.summary}`);
    }
    if (r.redFlags && r.redFlags.length > 0) {
      console.log(`  Red flags: ${r.redFlags.join(' · ')}`);
    }
    if (r.url) {
      console.log(`  ${r.url}`);
    }
    console.log(`  ${'─'.repeat(66)}`);
  }

  console.log(`\n  Tokens used — Pass 1 (Haiku): ${tokensAfterFilter.toLocaleString()}`);
  console.log(`  Tokens used — Pass 2 (Sonnet): ${tokensPass2.toLocaleString()}`);
  console.log(`  Total tokens used: ${tokensTotal.toLocaleString()} / ${DAILY_TOKEN_LIMIT.toLocaleString()}`);
  console.log('═'.repeat(70));
}

main().catch(console.error);
