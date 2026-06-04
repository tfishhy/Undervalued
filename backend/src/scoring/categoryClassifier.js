// ─── Configurable weight constants ───────────────────────────────────────────
// HOT score weights
const W_HOT_SOCIAL_MENTION  = 0.4;
const W_HOT_SOCIAL_VELOCITY = 0.3;
const W_HOT_MARKET_RELVOL   = 0.2;
const W_HOT_MARKET_CHANGE   = 0.1;

// UP_AND_COMING score weights
const W_UPCOMING_VELOCITY   = 0.5;
const W_UPCOMING_RELVOL     = 0.3;
const W_UPCOMING_CHANGE     = 0.2;

// HIDDEN_GEM score weights
const W_GEM_RELVOL          = 0.4;
const W_GEM_DD_QUALITY      = 0.4;
const W_GEM_CHANGE          = 0.2;

// Score normalization denominators
const NORM_MENTION          = 20;
const NORM_VELOCITY         = 10;
const NORM_RELVOL           = 3;
const NORM_CHANGE           = 10;
const NORM_DD_QUALITY       = 5;

// Convergence bonus multiplier (applied in scoreHot when ticker is in both Reddit + Yahoo)
const CONVERGENCE_BONUS     = 1.3;

// Category qualification thresholds
const T_HOT_MIN_MENTIONS    = 10;
const T_HOT_MIN_RELVOL      = 2;

const T_UP_MIN_MENTIONS     = 3;
const T_UP_MAX_MENTIONS     = 10;
const T_UP_MIN_VELOCITY     = 1.5;
const T_UP_MIN_RELVOL       = 1.3;
const T_UP_MAX_RELVOL       = 2;

const T_GEM_MIN_MENTIONS    = 1;
const T_GEM_MAX_MENTIONS    = 5;
const T_GEM_MIN_RELVOL      = 1.5;
const T_GEM_MAX_MARKET_CAP  = 2_000_000_000;
const T_GEM_MIN_ABS_CHANGE  = 3;
const T_GEM_MAX_ABS_CHANGE  = 50;

// Output bucket size limits
const HOT_LIMIT             = 20;
const UPCOMING_LIMIT        = 15;
const GEM_LIMIT             = 10;

// ─── Scoring functions ────────────────────────────────────────────────────────

/**
 * Computes the HOT score for an enriched ticker.
 * Combines social (mention count + velocity) and market (relVol + change) signals,
 * then multiplies by convergenceBonus if the ticker appeared in both Reddit and Yahoo.
 */
function scoreHot(ticker) {
  const social = (ticker.mentionCount / NORM_MENTION) * W_HOT_SOCIAL_MENTION
               + (ticker.mentionVelocity / NORM_VELOCITY) * W_HOT_SOCIAL_VELOCITY;
  const market = ((ticker.relativeVolume ?? 0) / NORM_RELVOL) * W_HOT_MARKET_RELVOL
               + (Math.abs(ticker.change24h ?? 0) / NORM_CHANGE) * W_HOT_MARKET_CHANGE;
  return (social + market) * (ticker.convergenceBonus ?? 1.0);
}

/**
 * Computes the UP_AND_COMING score — emphasises momentum (velocity + relVol).
 */
function scoreUpcoming(ticker) {
  return (ticker.mentionVelocity / NORM_VELOCITY) * W_UPCOMING_VELOCITY
       + ((ticker.relativeVolume ?? 0) / NORM_RELVOL) * W_UPCOMING_RELVOL
       + (Math.abs(ticker.change24h ?? 0) / NORM_CHANGE) * W_UPCOMING_CHANGE;
}

/**
 * Computes the HIDDEN_GEM score — emphasises unusual volume + due-diligence quality.
 */
function scoreGem(ticker) {
  return ((ticker.relativeVolume ?? 0) / NORM_RELVOL) * W_GEM_RELVOL
       + ((ticker.ddQuality ?? 0) / NORM_DD_QUALITY) * W_GEM_DD_QUALITY
       + (Math.abs(ticker.change24h ?? 0) / NORM_CHANGE) * W_GEM_CHANGE;
}

// ─── Qualification predicates ─────────────────────────────────────────────────

function isHot(t) {
  return t.mentionCount > T_HOT_MIN_MENTIONS
      || (t.relativeVolume ?? 0) > T_HOT_MIN_RELVOL
      || t.inYahooGainers === true;
}

function isUpcoming(t) {
  return t.mentionCount >= T_UP_MIN_MENTIONS
      && t.mentionCount <= T_UP_MAX_MENTIONS
      && t.mentionVelocity > T_UP_MIN_VELOCITY
      && (t.relativeVolume ?? 0) >= T_UP_MIN_RELVOL
      && (t.relativeVolume ?? 0) <= T_UP_MAX_RELVOL;
}

function isHiddenGem(t) {
  const abs = Math.abs(t.change24h ?? 0);
  return t.mentionCount >= T_GEM_MIN_MENTIONS
      && t.mentionCount <= T_GEM_MAX_MENTIONS
      && (t.relativeVolume ?? 0) > T_GEM_MIN_RELVOL
      && (t.marketCap ?? Infinity) < T_GEM_MAX_MARKET_CAP
      && abs > T_GEM_MIN_ABS_CHANGE
      && abs < T_GEM_MAX_ABS_CHANGE;
}

// ─── Classifier ───────────────────────────────────────────────────────────────

/**
 * Classifies an array of enriched tickers into three mutually exclusive buckets.
 * Tickers that qualify for multiple categories are assigned to the one whose
 * scoring function returns the highest value (tiebreaker).
 *
 * @param {Array<EnrichedTicker>} enrichedTickers
 * @returns {{ hot: EnrichedTicker[], upAndComing: EnrichedTicker[], hiddenGems: EnrichedTicker[] }}
 */
function classifyTickers(enrichedTickers) {
  const hot        = [];
  const upAndComing = [];
  const hiddenGems  = [];

  for (const ticker of enrichedTickers) {
    const qualifies = {
      hot:        isHot(ticker),
      upAndComing: isUpcoming(ticker),
      hiddenGem:  isHiddenGem(ticker),
    };

    const categories = Object.entries(qualifies).filter(([, v]) => v).map(([k]) => k);

    if (categories.length === 0) continue;

    let assigned = categories[0];

    if (categories.length > 1) {
      // Tiebreaker: assign to the highest-scoring category
      const scores = {
        hot:        scoreHot(ticker),
        upAndComing: scoreUpcoming(ticker),
        hiddenGem:  scoreGem(ticker),
      };
      assigned = categories.reduce((best, cat) => scores[cat] > scores[best] ? cat : best);
    }

    if (assigned === 'hot')         hot.push({ ...ticker, hotScore: scoreHot(ticker) });
    else if (assigned === 'upAndComing') upAndComing.push({ ...ticker, upcomingScore: scoreUpcoming(ticker) });
    else if (assigned === 'hiddenGem')   hiddenGems.push({ ...ticker,  gemScore: scoreGem(ticker) });
  }

  hot.sort((a, b) => b.hotScore - a.hotScore);
  upAndComing.sort((a, b) => b.upcomingScore - a.upcomingScore);
  hiddenGems.sort((a, b) => b.gemScore - a.gemScore);

  return {
    hot:        hot.slice(0, HOT_LIMIT),
    upAndComing: upAndComing.slice(0, UPCOMING_LIMIT),
    hiddenGems:  hiddenGems.slice(0, GEM_LIMIT),
  };
}

module.exports = {
  scoreHot,
  scoreUpcoming,
  scoreGem,
  classifyTickers,
  // Export constants so tests / tuning scripts can inspect them
  WEIGHTS: {
    W_HOT_SOCIAL_MENTION, W_HOT_SOCIAL_VELOCITY, W_HOT_MARKET_RELVOL, W_HOT_MARKET_CHANGE,
    W_UPCOMING_VELOCITY, W_UPCOMING_RELVOL, W_UPCOMING_CHANGE,
    W_GEM_RELVOL, W_GEM_DD_QUALITY, W_GEM_CHANGE,
  },
  CONVERGENCE_BONUS,
};
