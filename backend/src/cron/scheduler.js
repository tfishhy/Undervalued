const cron = require('node-cron');
const { runMorningPipeline } = require('../pipeline/morningPipeline');
const { runFullEveningCycle } = require('../pipeline/recapGenerator');

// 8:30 AM EDT (UTC-4) — change to '30 13 * * 1-5' in November (EST/UTC-5)
const MORNING_CRON = '30 12 * * 1-5';

// 5:00 PM EDT (UTC-4) — change to '0 22 * * 1-5' in November (EST/UTC-5)
const EVENING_CRON = '0 21 * * 1-5';

let morningJob = null;
let eveningJob = null;

async function runMorning() {
  console.log('[scheduler] Starting scheduled morning pipeline...');
  try {
    await runMorningPipeline();
    console.log('[scheduler] Morning pipeline complete');
  } catch (err) {
    console.error('[scheduler] Morning pipeline error:', err.message);
  }
}

async function runEvening() {
  console.log('[scheduler] Starting scheduled evening pipeline...');
  try {
    await runFullEveningCycle();
    console.log('[scheduler] Evening pipeline complete');
  } catch (err) {
    console.error('[scheduler] Evening pipeline error:', err.message);
  }
}

function nextRunLabel(cronExpr) {
  // node-cron doesn't expose next-run natively; compute a simple label
  const [minute, hour, , , days] = cronExpr.split(' ');
  const dayMap = { '1-5': 'Mon–Fri' };
  return `${hour.padStart(2, '0')}:${minute.padStart(2, '0')} UTC on ${dayMap[days] ?? days}`;
}

function startScheduler() {
  morningJob = cron.schedule(MORNING_CRON, runMorning, { timezone: 'UTC' });
  eveningJob = cron.schedule(EVENING_CRON, runEvening, { timezone: 'UTC' });

  console.log('[scheduler] Scheduler started');
  console.log(`[scheduler] Morning job: ${nextRunLabel(MORNING_CRON)}`);
  console.log(`[scheduler] Evening job: ${nextRunLabel(EVENING_CRON)}`);

  return { morningJob, eveningJob };
}

function stopScheduler() {
  morningJob?.stop();
  eveningJob?.stop();
  console.log('[scheduler] Scheduler stopped');
}

module.exports = { startScheduler, stopScheduler, runMorning, runEvening };
