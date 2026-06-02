const MIN_MENTIONS = 2;
const HOT_LIMIT = 20;
const SLEPT_ON_LIMIT = 15;
const SLEPT_ON_MAX_MENTIONS = 20;
const HIDDEN_GEM_LIMIT = 10;
const HIDDEN_GEM_MIN_MENTIONS = 3;
const HIDDEN_GEM_MAX_MENTIONS = 15;

function scoreTickers(mentionCounts, priceMap) {
  const scored = [];

  for (const [ticker, mentionCount] of Object.entries(mentionCounts)) {
    if (mentionCount < MIN_MENTIONS) continue;
    if (!priceMap.has(ticker)) continue;

    const { price, change24h, volume } = priceMap.get(ticker);

    if (change24h === null) continue;

    const absChange = Math.abs(change24h);
    const hotScore = mentionCount * absChange;
    const sleptOnScore = absChange / mentionCount;

    scored.push({
      ticker,
      mentionCount,
      price,
      change24h,
      volume,
      hotScore,
      sleptOnScore,
    });
  }

  const hot = scored
    .slice()
    .sort((a, b) => b.hotScore - a.hotScore)
    .slice(0, HOT_LIMIT)
    .map(item => ({ ...item, bucket: 'hot' }));

  const sleptOn = scored
    .filter(item => item.mentionCount < SLEPT_ON_MAX_MENTIONS)
    .sort((a, b) => b.sleptOnScore - a.sleptOnScore)
    .slice(0, SLEPT_ON_LIMIT)
    .map(item => ({ ...item, bucket: 'slept_on' }));

  const hiddenGem = scored
    .filter(
      item =>
        item.mentionCount >= HIDDEN_GEM_MIN_MENTIONS &&
        item.mentionCount <= HIDDEN_GEM_MAX_MENTIONS
    )
    .sort((a, b) => b.hotScore - a.hotScore)
    .slice(0, HIDDEN_GEM_LIMIT)
    .map(item => ({ ...item, bucket: 'hidden_gem' }));

  return { hot, sleptOn, hiddenGem };
}

module.exports = { scoreTickers };
