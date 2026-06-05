import { useNavigate } from 'react-router-dom';

const SENTIMENT_STYLES = {
  bullish: { bg: '#dcfce7', color: '#166534', label: 'Bullish' },
  bearish: { bg: '#fee2e2', color: '#991b1b', label: 'Bearish' },
  neutral: { bg: '#fef3c7', color: '#92400e', label: 'Neutral' },
  mixed:   { bg: '#dbeafe', color: '#1e3a8a', label: 'Mixed'   },
};

const SIGNAL_CONFIG = {
  confirmed: { icon: '✓', label: 'confirmed', color: '#22c55e' },
  emerging:  { icon: '↑', label: 'emerging',  color: '#2563eb' },
  faded:     { icon: '↓', label: 'faded',      color: '#9ca3af' },
};

function fmt(val) {
  if (val === null || val === undefined) return null;
  const n = Number(val);
  return isNaN(n) ? null : n;
}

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

  const changeNum  = fmt(change24h);
  const isPositive = changeNum !== null && changeNum >= 0;
  const changeStr  = changeNum !== null
    ? `${isPositive ? '+' : ''}${changeNum.toFixed(2)}%`
    : null;

  const barPct = mentionCount && maxMentions
    ? Math.min(100, Math.round((mentionCount / maxMentions) * 100))
    : 0;

  const sentimentStyle = SENTIMENT_STYLES[sentiment?.toLowerCase()] ?? null;
  const signalCfg      = SIGNAL_CONFIG[signal?.toLowerCase()] ?? null;

  return (
    <div
      className="flex w-full cursor-pointer items-center gap-8 rounded-xl px-6 py-5 transition-all duration-150"
      style={{
        background: 'rgba(255,255,255,0.85)',
        border:     '1px solid rgba(0,0,0,0.06)',
        boxShadow:  '0 1px 2px rgba(0,0,0,0.04)',
      }}
      onClick={() => navigate(`/ticker/${ticker}`)}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = 'rgba(248,248,250,0.98)';
        e.currentTarget.style.boxShadow  = '0 2px 10px rgba(0,0,0,0.08)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'rgba(255,255,255,0.85)';
        e.currentTarget.style.boxShadow  = '0 1px 2px rgba(0,0,0,0.04)';
      }}
    >
      {/* LEFT — ticker identity */}
      <div className="flex w-32 shrink-0 flex-col gap-1.5">
        <span
          className="text-base font-bold leading-tight"
          style={{ color: 'var(--text-primary)' }}
        >
          {ticker}
        </span>

        {sentimentStyle && (
          <span
            className="w-fit rounded-full px-2 py-0.5 text-[11px] font-medium"
            style={{ background: sentimentStyle.bg, color: sentimentStyle.color }}
          >
            {sentimentStyle.label}
          </span>
        )}

        {keyTheme && (
          <span
            className="line-clamp-2 text-[11px] leading-snug"
            style={{ color: 'var(--text-secondary)' }}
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
            className="line-clamp-2 text-[13px] italic leading-relaxed"
            style={{ color: 'var(--text-secondary)' }}
          >
            {summary}
          </p>
        ) : (
          <p className="text-[13px]" style={{ color: 'rgba(0,0,0,0.18)' }}>
            No summary available
          </p>
        )}
      </div>

      {/* RIGHT — stats */}
      <div className="flex w-36 shrink-0 flex-col items-end gap-2">
        {changeStr && (
          <span
            className="rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums"
            style={{
              background: isPositive ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)',
              color:      isPositive ? 'var(--bullish)' : 'var(--bearish)',
            }}
          >
            {changeStr}
          </span>
        )}

        <span className="text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
          {mentionCount ?? 0} mentions
        </span>

        <div
          className="h-1 w-full overflow-hidden rounded-full"
          style={{ background: '#f0f0f5' }}
        >
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${barPct}%`, background: 'var(--accent)' }}
          />
        </div>
      </div>
    </div>
  );
}
