// Shared UI primitives — standardized sentiment badges and price-change pills.
// Inline-style based, matching the existing per-page pattern but centralized so
// the badge/pill treatment stays consistent across every page.

export const MONO_FONT = "'IBM Plex Sans Variable', 'IBM Plex Sans', monospace";

// Sentiment badge palette. `border` is the 2px left-accent color (item 3).
export const SENTIMENT_STYLES = {
  bullish: { bg: '#dcfce7', color: '#166534', border: '#16a34a', label: 'Bullish' },
  bearish: { bg: '#fee2e2', color: '#991b1b', border: '#dc2626', label: 'Bearish' },
  neutral: { bg: '#fef3c7', color: '#92400e', border: '#ca8a04', label: 'Neutral' },
  mixed:   { bg: '#dbeafe', color: '#1e3a8a', border: '#2563eb', label: 'Mixed'   },
};

// Left-accent border color for rows/cards, keyed by sentiment (item 5).
export const SENTIMENT_ROW_BORDER = {
  bullish: '#16a34a',
  bearish: '#dc2626',
  neutral: '#ca8a04',
  mixed:   '#2563eb',
};

export function fmtNum(val) {
  if (val === null || val === undefined) return null;
  const n = Number(val);
  return isNaN(n) ? null : n;
}

// Standardized sentiment badge — 11px, tight padding, 2px colored left border,
// subtle hover micro-interaction.
export function SentimentBadge({ sentiment, style }) {
  const s = SENTIMENT_STYLES[sentiment?.toLowerCase()];
  if (!s) return null;
  return (
    <span
      style={{
        display:       'inline-block',
        width:         'fit-content',
        padding:       '2px 7px',
        borderRadius:  '6px',
        borderLeft:    `2px solid ${s.border}`,
        fontSize:      '11px',
        fontWeight:    500,
        background:    s.bg,
        color:         s.color,
        transition:    'background 0.15s ease, filter 0.15s ease',
        ...style,
      }}
      onMouseEnter={(e) => { e.currentTarget.style.filter = 'brightness(0.96)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.filter = 'none'; }}
    >
      {s.label}
    </span>
  );
}

// Standardized price-change pill — tabular monospace numerals, fixed min-width
// to prevent layout shift, subtle scale on hover.
export function PriceChangePill({ change24h, style }) {
  const n = fmtNum(change24h);
  if (n === null) return null;
  const pos = n >= 0;
  return (
    <span
      style={{
        display:            'inline-block',
        minWidth:           '64px',
        textAlign:          'right',
        fontFamily:         MONO_FONT,
        fontVariantNumeric: 'tabular-nums',
        borderRadius:       '999px',
        padding:            '3px 10px',
        fontSize:           '12px',
        fontWeight:         600,
        background:         pos ? 'rgba(34,197,94,0.10)' : 'rgba(239,68,68,0.10)',
        color:              pos ? '#15803d' : '#b91c1c',
        transition:         'transform 0.1s ease',
        ...style,
      }}
      onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.02)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
    >
      {pos ? '+' : ''}{n.toFixed(2)}%
    </span>
  );
}
