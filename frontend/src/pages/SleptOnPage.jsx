import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApi } from '@/hooks/useApi';
import { Skeleton } from '@/components/ui/skeleton';
import EmptyState from '@/components/EmptyState';
import { SentimentBadge, PriceChangePill, MONO_FONT } from '@/lib/ui';

function fmt(val) {
  const n = Number(val);
  return isNaN(n) || val === null || val === undefined ? null : n;
}

function SleptOnRow({ ticker, sentiment, summary, mentionCount, change24h, relativeVolume, maxMentions = 1 }) {
  const navigate = useNavigate();
  const rv       = fmt(relativeVolume);
  const barPct   = mentionCount ? Math.min(100, Math.round((mentionCount / maxMentions) * 100)) : 0;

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
        <span style={{ fontSize: '15px', fontWeight: 700, fontFamily: MONO_FONT, color: 'var(--text-primary)' }}>
          {ticker}
        </span>
        <SentimentBadge sentiment={sentiment} />
      </div>

      {/* MIDDLE — AI summary, 1 line */}
      <div className="min-w-0 flex-1">
        {summary ? (
          <p className="truncate" style={{ fontSize: '12.5px', lineHeight: 1.55, color: 'var(--text-secondary)' }}>
            {summary}
          </p>
        ) : (
          <p style={{ fontSize: '12.5px', color: 'rgba(0,0,0,0.18)' }}>
            No summary
          </p>
        )}
      </div>

      {/* RIGHT — price change, vol badge, mention count + sparkline */}
      <div className="flex w-44 shrink-0 flex-col items-end gap-1.5">
        <div className="flex items-center gap-1.5">
          <PriceChangePill change24h={change24h} />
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

        <div className="flex w-full items-center gap-2">
          <span style={{ fontSize: '11px', color: 'var(--text-secondary)', minWidth: '60px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
            {mentionCount ?? 0} mentions
          </span>
          <div className="flex-1 overflow-hidden" style={{ height: '3px', borderRadius: '999px', background: 'rgba(99,102,241,0.12)' }}>
            <div style={{ height: '100%', width: `${barPct}%`, borderRadius: '999px', background: 'var(--brand)' }} />
          </div>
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

  const hasVolume   = (data ?? []).some(t => t.relativeVolume != null);
  const maxMentions = Math.max(...(data ?? []).map(t => t.mentionCount ?? 0), 1);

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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: '12px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <h1 style={{ fontSize: '22px', fontWeight: 600, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.3px', fontFamily: 'var(--font-heading)' }}>
            Slept-On
          </h1>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', margin: 0 }}>
            Stocks making significant price moves that Reddit hasn't caught on to yet. Low chatter, real action.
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
        <EmptyState title="Nothing slept-on yet" message="No tickers from the latest run. Check back after 8:30 AM or 5:00 PM EDT." />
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
