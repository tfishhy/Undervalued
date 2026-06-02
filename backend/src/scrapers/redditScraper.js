const axios = require('axios');

const ARCTIC_SHIFT_BASE = 'https://arctic-shift.photon-reddit.com/api/posts/search';
const REDDIT_BASE = 'https://www.reddit.com';
const BLOCKED_AUTHORS = new Set(['AutoModerator', 'VisualMod']);

async function fetchSubredditPosts(subreddit, limit = 100) {
  const url = `${ARCTIC_SHIFT_BASE}?subreddit=${subreddit}&limit=${limit}&sort=desc&after=2d`;

  try {
    const response = await axios.get(url, {
      headers: { 'User-Agent': 'redditstocks/1.0' },
      timeout: 10000,
    });

    const posts = response.data?.data ?? [];

    return posts
      .filter(post => {
        if (post.stickied) return false;
        if (BLOCKED_AUTHORS.has(post.author)) return false;
        if (post.selftext === '[removed]') return false;
        return true;
      })
      .map(post => ({
        id: post.id,
        title: post.title,
        body: post.selftext,
        upvotes: post.score,
        numComments: post.num_comments,
        author: post.author,
        created: post.created_utc,
        url: `${REDDIT_BASE}${post.permalink}`,
        flair: post.link_flair_text ?? null,
      }))
      .sort((a, b) => b.numComments - a.numComments);
  } catch (err) {
    const status = err.response?.status;
    const detail = err.response?.data?.error ?? err.message;
    console.error(`[redditScraper] Error fetching r/${subreddit} (${status ?? 'network'}): ${detail}`);
    throw new Error(`Failed to fetch r/${subreddit}: ${detail}`);
  }
}

module.exports = { fetchSubredditPosts };
