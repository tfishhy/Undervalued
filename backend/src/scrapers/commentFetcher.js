const axios = require('axios');

const ARCTIC_SHIFT_COMMENTS = 'https://arctic-shift.photon-reddit.com/api/comments/search';
const BLOCKED_AUTHORS = new Set(['AutoModerator', 'VisualMod']);

async function fetchPostComments(postId, limit = 20) {
  const url = `${ARCTIC_SHIFT_COMMENTS}?link_id=${postId}&limit=${limit}&sort=desc`;

  try {
    const response = await axios.get(url, {
      headers: { 'User-Agent': 'redditstocks/1.0' },
      timeout: 10000,
    });

    const comments = response.data?.data ?? [];

    return comments
      .filter(comment => {
        if (BLOCKED_AUTHORS.has(comment.author)) return false;
        if (comment.body === '[removed]' || comment.body === '[deleted]') return false;
        if (comment.body.trim().split(/\s+/).length < 10) return false;
        return true;
      })
      .map(comment => ({
        id: comment.id,
        body: comment.body,
        score: comment.score,
        author: comment.author,
        created: comment.created_utc,
      }))
      .sort((a, b) => b.score - a.score);
  } catch (err) {
    const status = err.response?.status;
    const detail = err.response?.data?.error ?? err.message;
    console.error(`[commentFetcher] Error fetching comments for ${postId} (${status ?? 'network'}): ${detail}`);
    throw new Error(`Failed to fetch comments for ${postId}: ${detail}`);
  }
}

module.exports = { fetchPostComments };
