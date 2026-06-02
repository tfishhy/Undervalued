const { runMorningPipeline } = require('./morningPipeline');

async function main() {
  const start = Date.now();

  console.log('Starting morning pipeline...\n');

  const summary = await runMorningPipeline();
  const elapsed = ((Date.now() - start) / 1000).toFixed(1);

  console.log('\n── Pipeline Summary ──────────────────────────────────');
  console.log(JSON.stringify(summary, null, 2));
  console.log(`\nTotal time: ${elapsed}s`);
}

main().catch(err => {
  console.error('Pipeline failed:', err.message);
  process.exit(1);
});
