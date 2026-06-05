import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApi } from '@/hooks/useApi';
import { Skeleton } from '@/components/ui/skeleton';

const SENTIMENT_STYLES = {
  bullish: { bg: '#dcfce7', color: '#166534', label: 'Bullish' },
  bearish: { bg: '#fee2e2', color: '#991b1b', label: 'Bearish' },
  neutral: { bg: '#fef3c7', color: '#92400e', label: 'Neutral' },
  mixed:   { bg: '#dbeafe', color: '#1e3a8a', label: 'Mixed'   },
};

function fmt(val) {
  const n = Number(val);
  return isNaN(n) || val === null || val === undefined ? null : n;
}

function SleptOnRow({ ticker, sentiment, summary, mentionCount, change24h, relativeVolume, maxMentions }) {
  const navigate   = useNavigate();
  const changeNum  = fmt(change24h);
  const rv         = fmt(relativeVolume);
  const isPositive = changeNum !== null && changeNum >= 0;
  const barPct     = mentionCount && maxMentions
    ? Math.min(100, Math.round((mentionCount / maxMentions) * 100))
    : 0;
  const sentimentStyle = SENTIMENT_STYLES[sentiment?.toLowerCase()] ?? null;

  return (
    <div
      className="flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 transition-all duration-150"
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
      {/* LEFT — ticker + sentiment */}
      <div className="flex w-24 shrink-0 flex-col gap-1">
        <span className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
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
      </div>

      {/* MIDDLE — AI summary, 1 line */}
      <div className="min-w-0 flex-1">
        {summary ? (
          <p className="truncate text-[12px] italic" style={{ color: 'var(--text-secondary)' }}>
            {summary}
          </p>
        ) : (
          <p className="text-[12px]" style={{ color: 'rgba(0,0,0,0.18)' }}>
            No summary
          </p>
        )}
      </div>

      {/* RIGHT — price change, vol badge, mention count + bar */}
      <div className="flex w-36 shrink-0 flex-col items-end gap-1.5">
        <div className="flex items-center gap-1.5">
          {changeNum !== null && (
            <span
              className="rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums"
              style={{
                background: isPositive ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)',
                color:      isPositive ? 'var(--bullish)' : 'var(--bearish)',
              }}
            >
              {isPositive ? '+' : ''}{changeNum.toFixed(2)}%
            </span>
          )}
          {rv !== null ? (
            <span
              className="rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums"
              style={{ background: 'rgba(109,40,217,0.08)', color: '#6d28d9' }}
            >
              {rv.toFixed(1)}x vol
            </span>
          ) : (
            <span
              className="rounded-full px-2 py-0.5 text-[11px] font-medium"
              style={{ background: 'rgba(0,0,0,0.05)', color: 'var(--text-secondary)' }}
            >
              Reddit only
            </span>
          )}
        </div>

        <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
          {mentionCount ?? 0} mentions
        </span>

        <div className="h-1 w-full overflow-hidden rounded-full" style={{ background: '#f0f0f5' }}>
          <div
            className="h-full rounded-full"
            style={{ width: `${barPct}%`, background: 'var(--accent)' }}
          />
        </div>
      </div>
    </div>
  );
}

function SortControl({ options, value, onChange }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
      {options.map((opt) => {
        const isActive = opt.value === value;
        return (
          <button
            key={opt.value}
            onClick={() => onChange(opt.value)}
            style={{
              fontSize: '12px',
              fontWeight: 400,
              background: 'none',
              border: 'none',
              borderBottom: isActive ? '1.5px solid var(--text-primary)' : '1.5px solid transparent',
              color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
              cursor: 'pointer',
              padding: '0 0 2px 0',
              transition: 'color 0.1s',
              whiteSpace: 'nowrap',
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export default function SleptOnPage() {
  const { data, loading } = useApi('/slept-on');
  const [sortBy, setSortBy] = useState('mentions');

  const hasVolume = (data ?? []).some(t => t.relativeVolume != null);

  const sortOptions = [
    { value: 'mentions',    label: 'Most mentioned' },
    { value: 'change_desc', label: 'Price: high' },
    { value: 'change_asc',  label: 'Price: low' },
    ...(hasVolume ? [{ value: 'volume', label: 'Volume' }] : []),
  ];

  const sorted = [...(data ?? [])].sort((a, b) => {
    if (sortBy === 'mentions')    return (b.mentionCount ?? 0) - (a.mentionCount ?? 0);
    if (sortBy === 'change_desc') return (b.change24h ?? -Infinity) - (a.change24h ?? -Infinity);
    if (sortBy === 'change_asc')  return (a.change24h ?? Infinity)  - (b.change24h ?? Infinity);
    if (sortBy === 'volume')      return (b.relativeVolume ?? 0)    - (a.relativeVolume ?? 0);
    return 0;
  });

  const maxMentions = Math.max(...(data ?? []).map(t => t.mentionCount ?? 0), 1);

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>
            Slept-On
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Stocks making significant price moves that Reddit hasn't caught on to yet. Low chatter, real action. These are the ones flying under the radar.
          </p>
        </div>
        {!loading && data && data.length > 0 && (
          <SortControl options={sortOptions} value={sortBy} onChange={setSortBy} />
        )}
      </div>

      {loading ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      ) : !data || data.length === 0 ? (
        <p className="py-6 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
          No slept-on tickers from the latest run yet.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {sorted.map(t => (
            <SleptOnRow key={t.ticker} {...t} maxMentions={maxMentions} />
          ))}
        </div>
      )}
    </div>
  );
}
