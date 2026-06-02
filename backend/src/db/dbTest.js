const {
  createRun,
  completeRun,
  insertPost,
  upsertTickerMention,
  getLatestRun,
  getTickersByRun,
} = require('./db');

function runTest() {
  console.log('='.repeat(50));
  console.log('DB Test');
  console.log('='.repeat(50));

  // 1. Create a morning run
  const runId = createRun('morning');
  console.log(`\nCreated run — id: ${runId}`);

  // 2. Insert 3 fake posts
  const fakePosts = [
    {
      id: 'abc123',
      subreddit: 'wallstreetbets',
      title: 'NVDA to the moon 🚀',
      body: 'Bought 100 calls on NVDA. We are so back.',
      author: 'stonksguy',
      upvotes: 420,
      numComments: 88,
      created: 1717200000,
      url: 'https://www.reddit.com/r/wallstreetbets/comments/abc123/',
      flair: 'DD',
    },
    {
      id: 'def456',
      subreddit: 'stocks',
      title: 'TSLA earnings breakdown',
      body: 'Tesla missed estimates but guidance was solid.',
      author: 'earningsnerd',
      upvotes: 211,
      numComments: 34,
      created: 1717203600,
      url: 'https://www.reddit.com/r/stocks/comments/def456/',
      flair: 'Earnings',
    },
    {
      id: 'ghi789',
      subreddit: 'investing',
      title: 'GME short squeeze incoming?',
      body: '',
      author: 'roaringkitty2',
      upvotes: 57,
      numComments: 120,
      created: 1717207200,
      url: 'https://www.reddit.com/r/investing/comments/ghi789/',
      flair: null,
    },
  ];

  for (const post of fakePosts) {
    insertPost(runId, post);
  }
  console.log(`Inserted ${fakePosts.length} posts`);

  // 3. Upsert 3 ticker mentions
  upsertTickerMention(runId, 'NVDA', 5);
  upsertTickerMention(runId, 'TSLA', 3);
  upsertTickerMention(runId, 'GME', 2);
  // Upsert NVDA again to confirm ON CONFLICT works
  upsertTickerMention(runId, 'NVDA', 7);
  console.log('Upserted ticker mentions (NVDA updated from 5 → 7)');

  // 4. Mark run complete
  completeRun(runId, fakePosts.length);

  // 5. Read back and log
  const run = getLatestRun('morning');
  const tickers = getTickersByRun(runId);

  console.log('\n--- Run record ---');
  console.log(JSON.stringify(run, null, 2));

  console.log('\n--- Ticker mentions ---');
  tickers.forEach(t => {
    console.log(`  ${t.ticker.padEnd(6)} mentions: ${t.mention_count}`);
  });

  console.log('\nDone.');
}

runTest();
