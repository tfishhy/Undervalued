const { generateDailyRecap } = require('./recapGenerator');

const FAKE_MERGE = {
  date: new Date().toISOString().slice(0, 10),
  morningRunId: 1,
  eveningRunId: 2,
  confirmedCount: 4,
  emergingCount: 3,
  fadedCount: 2,
  tickers: [
    // Confirmed — appeared in both runs
    { ticker: 'SPCE',  signal: 'confirmed', mentionCount: 26, change24h: -38.96, sentiment: 'bearish', bucket: 'hot'       },
    { ticker: 'MU',    signal: 'confirmed', mentionCount: 14, change24h:   2.84, sentiment: 'bullish', bucket: 'hot'       },
    { ticker: 'LASE',  signal: 'confirmed', mentionCount: 10, change24h: 160.92, sentiment: 'bullish', bucket: 'hot'       },
    { ticker: 'MRVL',  signal: 'confirmed', mentionCount:  8, change24h:  32.52, sentiment: 'bullish', bucket: 'slept_on'  },
    // Emerging — evening only
    { ticker: 'OKLO',  signal: 'emerging',  mentionCount:  5, change24h:   9.84, sentiment: 'bullish', bucket: 'slept_on'  },
    { ticker: 'ZIM',   signal: 'emerging',  mentionCount:  4, change24h:   6.11, sentiment: 'mixed',   bucket: 'slept_on'  },
    { ticker: 'ENLV',  signal: 'emerging',  mentionCount:  3, change24h:  null,  sentiment: 'bullish', bucket: 'hidden_gem'},
    // Faded — morning only
    { ticker: 'NVDA',  signal: 'faded',     mentionCount:  9, change24h:   6.26, sentiment: 'bullish', bucket: 'hot'       },
    { ticker: 'TSLA',  signal: 'faded',     mentionCount:  7, change24h:  -4.57, sentiment: 'bearish', bucket: 'hot'       },
  ],
};

async function main() {
  console.log('Generating daily recap from fake merge data...\n');

  const result = await generateDailyRecap(FAKE_MERGE);

  if (!result) {
    console.log('Recap generation failed or was skipped.');
    return;
  }

  console.log('═'.repeat(65));
  console.log(`  DAILY RECAP — ${result.date}`);
  console.log('═'.repeat(65));
  console.log();
  console.log(result.recap);
  console.log();
  console.log('─'.repeat(65));
  console.log(`  Watchlist parsed: ${result.watchlist.join(', ') || '(none)'}`);
  console.log(`  Tokens used this call: ${result.tokensUsed.toLocaleString()}`);
  console.log('─'.repeat(65));
}

main().catch(console.error);
