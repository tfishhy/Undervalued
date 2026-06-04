const YahooFinance = require('yahoo-finance2').default;
const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

const BATCH_SIZE = 10;
const BATCH_DELAY_MS = 100;

async function getTickerPrice(ticker) {
  try {
    const quote = await yahooFinance.quote(ticker);
    if (!quote) return null;

    let description = null;
    let sector = null;
    let industry = null;
    let website = null;
    let employees = null;
    try {
      const summary = await yahooFinance.quoteSummary(ticker, { modules: ['assetProfile'] });
      const profile = summary?.assetProfile;
      if (profile) {
        description = profile.longBusinessSummary ?? null;
        sector      = profile.sector ?? null;
        industry    = profile.industry ?? null;
        website     = profile.website ?? null;
        employees   = profile.fullTimeEmployees ?? null;
      }
    } catch { /* profile unavailable — non-critical */ }

    return {
      ticker,
      price: quote.regularMarketPrice ?? null,
      change24h: quote.regularMarketChangePercent ?? null,
      volume: quote.regularMarketVolume ?? null,
      marketCap: quote.marketCap ?? null,
      longName: quote.longName ?? quote.shortName ?? null,
      description,
      sector,
      industry,
      website,
      employees,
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
