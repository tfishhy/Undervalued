const YahooFinance = require('yahoo-finance2').default;

const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

const MAX_RESULTS = 40;
const SCREENER_COUNT = 30;

/**
 * Maps a raw Yahoo Finance quote object to the normalised signal shape.
 * Relative volume is computed manually: current volume / avg 3-month volume.
 */
function mapQuote(quote, signalType) {
  const vol    = quote.regularMarketVolume ?? null;
  const avgVol = quote.averageDailyVolume3Month ?? quote.averageDailyVolume10Day ?? null;

  return {
    ticker:         quote.symbol,
    signalType,
    price:          quote.regularMarketPrice ?? null,
    change24h:      quote.regularMarketChangePercent ?? null,
    volume:         vol,
    avgVolume:      avgVol,
    relativeVolume: vol != null && avgVol ? vol / avgVol : null,
    marketCap:      quote.marketCap ?? null,
    inYahooGainers:   signalType === 'day_gainer',
    inYahooMostActive: signalType === 'most_active',
  };
}

/**
 * Fetches day_gainers and most_actives screeners from Yahoo Finance,
 * deduplicates tickers that appear in both (keeping the higher-signal entry),
 * and returns up to MAX_RESULTS tickers.
 *
 * If Yahoo Finance is unavailable, logs the error and returns [] so the
 * pipeline continues gracefully.
 *
 * @returns {Promise<Array<{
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
 * }>>}
 */
async function runYahooScanner() {
  let gainers = [];
  let actives = [];

  const [gainersResult, activesResult] = await Promise.allSettled([
    yahooFinance.screener({ scrIds: 'day_gainers',  count: SCREENER_COUNT }),
    yahooFinance.screener({ scrIds: 'most_actives', count: SCREENER_COUNT }),
  ]);

  if (gainersResult.status === 'fulfilled') {
    gainers = gainersResult.value?.quotes ?? [];
  } else {
    console.error('[yahooScanner] day_gainers fetch failed:', gainersResult.reason?.message);
  }

  if (activesResult.status === 'fulfilled') {
    actives = activesResult.value?.quotes ?? [];
  } else {
    console.error('[yahooScanner] most_actives fetch failed:', activesResult.reason?.message);
  }

  if (gainers.length === 0 && actives.length === 0) {
    return [];
  }

  // Deduplicate: for tickers in both screeners, merge flags and keep higher-signal data
  const tickerMap = new Map();

  for (const q of gainers) {
    if (!q?.symbol) continue;
    tickerMap.set(q.symbol, mapQuote(q, 'day_gainer'));
  }

  for (const q of actives) {
    if (!q?.symbol) continue;
    const entry = mapQuote(q, 'most_active');

    if (tickerMap.has(q.symbol)) {
      const existing = tickerMap.get(q.symbol);
      // Determine which entry carries a stronger signal
      const scoreOf = e => (e.relativeVolume ?? 0) + Math.abs(e.change24h ?? 0);
      const winner  = scoreOf(entry) > scoreOf(existing) ? entry : existing;
      tickerMap.set(q.symbol, {
        ...winner,
        signalType:        'both',
        inYahooGainers:    true,
        inYahooMostActive: true,
      });
    } else {
      tickerMap.set(q.symbol, entry);
    }
  }

  return [...tickerMap.values()].slice(0, MAX_RESULTS);
}

module.exports = { runYahooScanner };
