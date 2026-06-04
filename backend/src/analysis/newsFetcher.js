const YahooFinance = require('yahoo-finance2').default;
const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

async function fetchNewsForTickers(tickers) {
  const capped = tickers.slice(0, 10);

  const results = await Promise.allSettled(
    capped.map(async (ticker) => {
      const res = await yahooFinance.search(ticker, { newsCount: 3 });
      const items = (res.news || []).slice(0, 3).map(n => ({
        title: n.title,
        publisher: n.publisher || 'Unknown',
        publishedAt: n.providerPublishTime
          ? new Date(n.providerPublishTime * 1000).toISOString().slice(0, 10)
          : null,
      }));
      return { ticker, items };
    })
  );

  const newsMap = {};
  for (const r of results) {
    if (r.status === 'fulfilled') {
      newsMap[r.value.ticker] = r.value.items;
    } else {
      // ticker that errored — leave as empty array below
    }
  }

  for (const t of capped) {
    if (!newsMap[t]) newsMap[t] = [];
  }

  console.log(`[newsFetcher] Fetched news for ${Object.keys(newsMap).length} tickers`);
  return newsMap;
}

module.exports = { fetchNewsForTickers };
