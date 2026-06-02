const YahooFinance = require('yahoo-finance2').default;
const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

const BATCH_SIZE = 10;
const BATCH_DELAY_MS = 100;

async function getTickerPrice(ticker) {
  try {
    const quote = await yahooFinance.quote(ticker);
    if (!quote) return null;

    return {
      ticker,
      price: quote.regularMarketPrice ?? null,
      change24h: quote.regularMarketChangePercent ?? null,
      volume: quote.regularMarketVolume ?? null,
      marketCap: quote.marketCap ?? null,
    };
  } catch {
    return null;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function getPrices(tickers) {
  const results = new Map();

  for (let i = 0; i < tickers.length; i += BATCH_SIZE) {
    const batch = tickers.slice(i, i + BATCH_SIZE);

    if (i > 0) {
      await sleep(BATCH_DELAY_MS);
    }

    const fetched = await Promise.all(batch.map(getTickerPrice));

    for (const item of fetched) {
      if (item !== null) {
        results.set(item.ticker, item);
      }
    }
  }

  return results;
}

module.exports = { getTickerPrice, getPrices };
