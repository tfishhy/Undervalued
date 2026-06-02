const { getPrices } = require('./priceService');

const tickers = ['NVDA', 'TSLA', 'AAPL', 'GME', 'PLTR', 'FAKEXYZ'];

async function main() {
  console.log(`Fetching prices for: ${tickers.join(', ')}\n`);

  const prices = await getPrices(tickers);

  for (const ticker of tickers) {
    if (!prices.has(ticker)) {
      console.log(`${ticker}: null (not found or fetch failed)`);
      continue;
    }

    const { price, change24h } = prices.get(ticker);
    const changeStr =
      change24h !== null ? `${change24h >= 0 ? '+' : ''}${change24h.toFixed(2)}%` : 'N/A';
    const priceStr = price !== null ? `$${price.toFixed(2)}` : 'N/A';

    console.log(`${ticker.padEnd(8)} price: ${priceStr.padStart(10)}   24h change: ${changeStr}`);
  }
}

main().catch(console.error);
