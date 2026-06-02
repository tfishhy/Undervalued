const { fetchSubredditPosts } = require('./redditScraper');
const { fetchPostComments } = require('./commentFetcher');

const SUBREDDITS = ['wallstreetbets', 'stocks', 'investing', 'pennystocks'];
const LIMIT = 100;
const DELAY_MS = 2000;

async function runTest() {
  for (const subreddit of SUBREDDITS) {
    console.log(`\n${'='.repeat(50)}`);
    console.log(`r/${subreddit}`);
    console.log('='.repeat(50));

    try {
      const posts = await fetchSubredditPosts(subreddit, LIMIT);
      console.log(`Total posts fetched: ${posts.length}`);

      posts.slice(0, 3).forEach((post, i) => {
        console.log(`\n  #${i + 1}: ${post.title}`);
        console.log(`       Upvotes  : ${post.upvotes.toLocaleString()}`);
        console.log(`       Comments : ${post.numComments}`);
        console.log(`       Flair    : ${post.flair ?? '(none)'}`);
        console.log(`       URL      : ${post.url}`);
      });

      // Fetch comments for the top post in wallstreetbets only
      if (subreddit === 'wallstreetbets' && posts.length > 0) {
        const topPost = posts[0];
        console.log(`\n--- Top 3 comments for: "${topPost.title.substring(0, 60)}" ---`);
        const comments = await fetchPostComments(topPost.id);
        if (comments.length === 0) {
          console.log('  (no comments passed filters)');
        } else {
          comments.slice(0, 3).forEach((c, i) => {
            console.log(`\n  [${i + 1}] score:${c.score} u/${c.author}`);
            console.log(`      ${c.body.substring(0, 200)}`);
          });
        }
      }
    } catch (err) {
      console.error(`  ERROR: ${err.message}`);
    }

    if (subreddit !== SUBREDDITS[SUBREDDITS.length - 1]) {
      await new Promise(resolve => setTimeout(resolve, DELAY_MS));
    }
  }

  console.log('\nDone.');
}

runTest();
