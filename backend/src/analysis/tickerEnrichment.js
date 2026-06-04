const CONVERGENCE_BONUS = 1.3;

/**
 * Merges Reddit mention data with Yahoo Finance market signals into a single
 * enriched ticker object used for the new category-based scoring pass.
 *
 * @param {Array<{
 *   ticker: string,
 *   count: number,
 *   subreddits?: Set<string>,
 *   mentionVelocity?: number,
 *   ddQuality?: number|null,
 *   price?: number|null,
 *   change24h?: number|null,
 *   volume?: number|null,
 * }>} mentions  Reddit mention objects built in the pipeline.
 *
 * @param {Array<{
 *   ticker: string,
 *   signalType: string,
 *   price: number|null,
 *   change24h: number|null,
 *   volume: number|null,
 *   avgVolume: number|null,
 *   relativeVolume: number|null,
 *   marketCap: number|null,
 *   inYahooGainers: boolean,
 *   inYahooMostActive: boolean,
 * }>} marketSignals  Output from runYahooScanner().
 *
 * @returns {Array<EnrichedTicker>}
 */
function enrichTickers(mentions, marketSignals) {
  // Build lookup maps
  const mentionMap = new Map();
  for (const m of mentions) {
    mentionMap.set(m.ticker, m);
  }

  const signalMap = new Map();
  for (const s of marketSignals) {
    signalMap.set(s.ticker, s);
  }

  // Union of all tickers from both sources
  const allTickers = new Set([...mentionMap.keys(), ...signalMap.keys()]);

  const enriched = [];

  for (const ticker of allTickers) {
    const mention = mentionMap.get(ticker) ?? null;
    const signal  = signalMap.get(ticker)  ?? null;

    const mentionCount    = mention?.count ?? 0;
    // mentionVelocity: ratio of last-12h mentions to prior-12h mentions.
    // Defaults to 1.0 when no temporal data is available.
    const mentionVelocity = mention?.mentionVelocity ?? 1.0;
    const subreddits      = mention?.subreddits ?? new Set();
    const ddQuality       = mention?.ddQuality  ?? null;

    // Prefer Yahoo signal price data; fall back to Reddit-sourced price lookup
    const price          = signal?.price     ?? mention?.price     ?? null;
    const change24h      = signal?.change24h ?? mention?.change24h ?? null;
    const volume         = signal?.volume    ?? mention?.volume    ?? null;
    const avgVolume      = signal?.avgVolume ?? null;
    const relativeVolume = signal?.relativeVolume ?? null;
    const marketCap      = signal?.marketCap ?? null;

    const inYahooGainers    = signal?.inYahooGainers    ?? false;
    const inYahooMostActive = signal?.inYahooMostActive ?? false;

    // Convergence bonus applies when a ticker appears in BOTH Reddit and Yahoo
    const convergenceBonus = (mentionCount > 0 && signal != null) ? CONVERGENCE_BONUS : 1.0;

    enriched.push({
      ticker,
      mentionCount,
      mentionVelocity,
      ddQuality,
      price,
      change24h,
      volume,
      avgVolume,
      relativeVolume,
      marketCap,
      subreddits,
      inYahooGainers,
      inYahooMostActive,
      convergenceBonus,
    });
  }

  return enriched;
}

module.exports = { enrichTickers };
