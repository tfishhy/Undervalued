import { useNavigate } from 'react-router-dom';
import { SentimentBadge, PriceChangePill, SENTIMENT_ROW_BORDER, MONO_FONT } from '@/lib/ui';

const SIGNAL_CONFIG = {
  confirmed: { icon: '✓', label: 'confirmed', color: '#22c55e' },
  emerging:  { icon: '↑', label: 'emerging',  color: '#2563eb' },
  faded:     { icon: '↓', label: 'faded',      color: '#9ca3af' },
};

export default function TickerCard({
  ticker,
  mentionCount,
  price,
  change24h,
  sentiment,
  summary,
  keyTheme,
  bucket,
  signal,
  maxMentions = 100,
}) {
  const navigate = useNavigate();

  const barPct = mentionCount && maxMentions
    ? Math.min(100, Math.round((mentionCount / maxMentions) * 100))
    : 0;

  const rowBorder = SENTIMENT_ROW_BORDER[sentiment?.toLowerCase()] ?? 'transparent';
  const signalCfg = SIGNAL_CONFIG[signal?.toLowerCase()] ?? null;

  return (
    <div
      className="flex w-full cursor-pointer items-center gap-8 rounded-xl px-6 py-5"
      style={{
        background:  'rgba(255,255,255,0.85)',
        border:      '1px solid rgba(0,0,0,0.06)',
        borderLeft:  `3px solid ${rowBorder}`,
        boxShadow:   '0 1px 2px rgba(0,0,0,0.04)',
        transition:  'background 0.12s ease, box-shadow 0.12s ease',
      }}
      onClick={() => navigate(`/ticker/${ticker}`)}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = 'rgba(99,102,241,0.03)';
        e.currentTarget.style.boxShadow  = '0 2px 10px rgba(0,0,0,0.08)';
        e.currentTarget.querySelector('[data-arrow]').style.opacity = '1';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'rgba(255,255,255,0.85)';
        e.currentTarget.style.boxShadow  = '0 1px 2px rgba(0,0,0,0.04)';
        e.currentTarget.querySelector('[data-arrow]').style.opacity = '0';
      }}
    >
      {/* LEFT — ticker identity */}
      <div className="flex w-32 shrink-0 flex-col gap-1.5">
        <span
          className="leading-tight"
          style={{ fontSize: '15px', fontWeight: 700, fontFamily: MONO_FONT, color: 'var(--text-primary)' }}
        >
          {ticker}
        </span>

        <SentimentBadge sentiment={sentiment} />

        {keyTheme && (
          <span
            className="line-clamp-2 leading-snug"
            style={{ fontSize: '11px', color: 'var(--text-secondary)' }}
          >
            {keyTheme}
          </span>
        )}

        {signalCfg && (
          <span className="text-[11px] font-medium" style={{ color: signalCfg.color }}>
            {signalCfg.icon} {signalCfg.label}
          </span>
        )}
      </div>

      {/* MIDDLE — AI summary */}
      <div className="min-w-0 flex-1 py-1">
        {summary ? (
          <p
            className="line-clamp-2"
            style={{ fontSize: '12.5px', lineHeight: 1.55, color: 'var(--text-secondary)' }}
          >
            {summary}
          </p>
        ) : (
          <p style={{ fontSize: '12.5px', color: 'rgba(0,0,0,0.18)' }}>
            No summary available
          </p>
        )}
      </div>

      {/* RIGHT — stats */}
      <div className="flex w-40 shrink-0 flex-col items-end gap-2">
        <PriceChangePill change24h={change24h} />

        {/* Mention count label + sparkline pill */}
        <div className="flex w-full items-center gap-2">
          <span
            style={{ fontSize: '11px', color: 'var(--text-secondary)', minWidth: '60px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}
          >
            {mentionCount ?? 0} mentions
          </span>
          <div
            className="flex-1 overflow-hidden"
            style={{ height: '3px', borderRadius: '999px', background: 'rgba(99,102,241,0.12)' }}
          >
            <div
              className="h-full transition-all duration-500"
              style={{ width: `${barPct}%`, borderRadius: '999px', background: 'var(--brand)' }}
            />
          </div>
        </div>
      </div>

      {/* Hover affordance */}
      <span
        data-arrow
        style={{ fontSize: '11px', color: 'var(--brand)', opacity: 0, transition: 'opacity 0.15s ease', flexShrink: 0 }}
      >
        →
      </span>
    </div>
  );
}
