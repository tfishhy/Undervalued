import { useState } from 'react';
import { useApi } from '@/hooks/useApi';
import { Skeleton } from '@/components/ui/skeleton';
import { useNavigate } from 'react-router-dom';

// --- Shared style constants -------------------------------------------------

const SENTIMENT_STYLES = {
  bullish: { bg: '#dcfce7', color: '#166534', label: 'Bullish' },
  bearish: { bg: '#fee2e2', color: '#991b1b', label: 'Bearish' },
  neutral: { bg: '#fef3c7', color: '#92400e', label: 'Neutral' },
  mixed:   { bg: '#dbeafe', color: '#1e3a8a', label: 'Mixed'   },
};

const SIGNAL_TYPE_LABELS = {
  top_gainer:  'Top Gainer',
  day_gainer:  'Top Gainer',
  most_active: 'Most Active',
  both:        'Both',
};

const SIGNAL_TYPE_STYLES = {
  top_gainer:  { bg: '#dcfce7', color: '#166534' },
  day_gainer:  { bg: '#dcfce7', color: '#166534' },
  most_active: { bg: '#dbeafe', color: '#1e40af' },
  both:        { bg: '#ede9fe', color: '#6d28d9' },
};

const PICK_SIGNAL_STYLES = {
  convergence:        { bg: '#fef3c7', color: '#92400e', border: '#f59e0b' },
  contrarian:         { bg: '#fee2e2', color: '#991b1b', border: '#ef4444' },
  'hidden momentum':  { bg: '#ede9fe', color: '#6d28d9', border: '#8b5cf6' },
  'genuine dd':       { bg: '#dcfce7', color: '#166534', border: '#22c55e' },
  'early signal':     { bg: '#e0f2fe', color: '#0c4a6e', border: '#0ea5e9' },
};

function fmt(val) {
  const n = Number(val);
  return isNaN(n) || val === null || val === undefined ? null : n;
}

// --- Shared micro-components ------------------------------------------------

function PriceChangePill({ change24h }) {
  const n = fmt(change24h);
  if (n === null) return null;
  const pos = n >= 0;
  return (
    <span
      className="rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums"
      style={{
        background: pos ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)',
        color:      pos ? 'var(--bullish)' : 'var(--bearish)',
      }}
    >
      {pos ? '+' : ''}{n.toFixed(2)}%
    </span>
  );
}

function SentimentBadge({ sentiment }) {
  const s = SENTIMENT_STYLES[sentiment?.toLowerCase()];
  if (!s) return null;
  return (
    <span
      className="w-fit rounded-full px-2 py-0.5 text-[11px] font-medium"
      style={{ background: s.bg, color: s.color }}
    >
      {s.label}
    </span>
  );
}

function SignalTypeBadge({ signalType }) {
  const key = signalType?.toLowerCase();
  const style = SIGNAL_TYPE_STYLES[key] ?? { bg: 'rgba(0,0,0,0.06)', color: 'var(--text-secondary)' };
  const label = SIGNAL_TYPE_LABELS[key] ?? signalType ?? '-';
  return (
    <span
      className="w-fit rounded-full px-2 py-0.5 text-[11px] font-medium"
      style={{ background: style.bg, color: style.color }}
    >
      {label}
    </span>
  );
}

function ConfidenceDots({ level, color }) {
  return (
    <span className="ml-1 inline-flex gap-0.5">
      {[1, 2, 3].map(n => (
        <span
          key={n}
          className="inline-block h-1.5 w-1.5 rounded-full"
          style={{ background: n <= level ? color : 'rgba(0,0,0,0.12)' }}
        />
      ))}
    </span>
  );
}

// --- Sort control -----------------------------------------------------------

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

// --- Panel shell ------------------------------------------------------------

function Panel({ label, subLabel, headerRight, children, scrollable = false }) {
  return (
    <div
      className="flex flex-col rounded-2xl p-4"
      style={{ background: 'rgba(0,0,0,0.02)', border: '1px solid rgba(0,0,0,0.06)' }}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            {label}
          </span>
          {subLabel && (
            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {subLabel}
            </span>
          )}
        </div>
        {headerRight && <div>{headerRight}</div>}
      </div>
      {scrollable ? (
        <div className="relative">
          <div className="overflow-y-auto pr-0.5" style={{ maxHeight: '520px' }}>
            {children}
          </div>
          <div
            className="pointer-events-none absolute bottom-0 left-0 right-0 h-10 rounded-b-xl"
            style={{ background: 'linear-gradient(to bottom, transparent, rgba(0,0,0,0.05))' }}
          />
        </div>
      ) : (
        children
      )}
    </div>
  );
}

// --- Skeletons --------------------------------------------------------------

function PanelSkeleton({ rows = 5 }) {
  return (
    <div className="flex flex-col gap-2">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-14 w-full rounded-xl" />
      ))}
    </div>
  );
}

function PickGridSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {Array.from({ length: 8 }).map((_, i) => (
        <Skeleton key={i} className="h-28 w-full rounded-xl" />
      ))}
    </div>
  );
}

// --- Reddit Hot row ---------------------------------------------------------

function RedditRow({ ticker, sentiment, summary, mentionCount, change24h, maxMentions }) {
  const navigate = useNavigate();
  const barPct = mentionCount && maxMentions
    ? Math.min(100, Math.round((mentionCount / maxMentions) * 100))
    : 0;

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
      <div className="flex w-24 shrink-0 flex-col gap-1">
        <span className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
          {ticker}
        </span>
        <SentimentBadge sentiment={sentiment} />
      </div>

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

      <div className="flex w-28 shrink-0 flex-col items-end gap-1.5">
        <PriceChangePill change24h={change24h} />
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

// --- Yahoo Hot row ----------------------------------------------------------

function YahooRow({ ticker, change24h, relativeVolume, signalType }) {
  const navigate = useNavigate();
  const rv = fmt(relativeVolume);
  const volBarPct = rv !== null ? Math.min(100, Math.round((rv / 5) * 100)) : 0;

  return (
    <div
      className="relative flex cursor-pointer items-center gap-3 overflow-hidden rounded-xl px-4 py-3 transition-all duration-150"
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
      <div className="flex w-24 shrink-0 flex-col gap-1">
        <span className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
          {ticker}
        </span>
        <SignalTypeBadge signalType={signalType} />
      </div>

      <div className="flex-1" />

      <div className="flex shrink-0 items-center gap-2">
        <PriceChangePill change24h={change24h} />
        {rv !== null && (
          <span
            className="rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums"
            style={{ background: 'rgba(109,40,217,0.08)', color: '#6d28d9' }}
          >
            {rv.toFixed(1)}x vol
          </span>
        )}
      </div>

      <div
        className="absolute bottom-0 left-0 right-0"
        style={{ height: '3px', background: 'rgba(109,40,217,0.07)' }}
      >
        <div
          style={{
            width: `${volBarPct}%`,
            height: '100%',
            background: 'rgba(109,40,217,0.30)',
            borderRadius: '0 2px 2px 0',
            transition: 'width 0.5s',
          }}
        />
      </div>
    </div>
  );
}

// --- Claude's Pick card -----------------------------------------------------

function PickCard({ ticker, reason, signalType, confidence, change24h, relativeVolume, mentionCount }) {
  const navigate = useNavigate();
  const key = signalType?.toLowerCase() ?? '';
  const style = PICK_SIGNAL_STYLES[key] ?? { bg: 'rgba(0,0,0,0.06)', color: 'var(--text-secondary)', border: '#d1d5db' };
  const rv = fmt(relativeVolume);
  const mc = fmt(mentionCount);

  return (
    <div
      className="flex cursor-pointer flex-col gap-2.5 rounded-xl px-5 py-4 transition-all duration-150"
      style={{
        background: 'rgba(255,255,255,0.90)',
        border: '1px solid rgba(0,0,0,0.06)',
        borderLeft: `3px solid ${style.border}`,
        boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
      }}
      onClick={() => navigate(`/ticker/${ticker}`)}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = 'rgba(248,248,250,0.98)';
        e.currentTarget.style.boxShadow  = '0 3px 12px rgba(0,0,0,0.10)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'rgba(255,255,255,0.90)';
        e.currentTarget.style.boxShadow  = '0 1px 3px rgba(0,0,0,0.06)';
      }}
    >
      {/* Top row: ticker + signal badge */}
      <div className="flex items-center justify-between">
        <span className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
          {ticker}
        </span>
        <span
          className="flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium"
          style={{ background: style.bg, color: style.color }}
        >
          {signalType}
          <ConfidenceDots level={confidence ?? 1} color={style.color} />
        </span>
      </div>

      {/* Reason */}
      <p className="text-sm leading-snug" style={{ color: 'var(--text-secondary)' }}>
        {reason}
      </p>

      {/* Bottom row: stats */}
      <div className="flex items-center gap-2">
        <PriceChangePill change24h={change24h} />
        {rv !== null && (
          <span
            className="rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums"
            style={{ background: 'rgba(109,40,217,0.08)', color: '#6d28d9' }}
          >
            {rv.toFixed(1)}x vol
          </span>
        )}
        {mc !== null && mc > 0 && (
          <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
            {mc} mentions
          </span>
        )}
      </div>
    </div>
  );
}

// --- Page -------------------------------------------------------------------

function formatRunTime(isoStr) {
  if (!isoStr) return null;
  try {
    const d = new Date(isoStr + 'Z');
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return null;
  }
}

const REDDIT_SORT_OPTIONS = [
  { value: 'mentions',    label: 'Most mentioned' },
  { value: 'change_desc', label: 'Price: high' },
  { value: 'change_asc',  label: 'Price: low' },
];

export default function HotPage() {
  const { data: redditData, loading: redditLoading } = useApi('/hot');
  const { data: yahooRaw,   loading: yahooLoading  } = useApi('/market-signals');
  const { data: picksData,  loading: picksLoading  } = useApi('/convergence');
  const [redditSort, setRedditSort] = useState('mentions');

  const yahooData = (yahooRaw ?? [])
    .filter(s => s.relativeVolume != null)
    .sort((a, b) => (b.relativeVolume ?? 0) - (a.relativeVolume ?? 0))
    .slice(0, 20);

  const sortedReddit = [...(redditData ?? [])].sort((a, b) => {
    if (redditSort === 'mentions')    return (b.mentionCount ?? 0) - (a.mentionCount ?? 0);
    if (redditSort === 'change_desc') return (b.change24h ?? -Infinity) - (a.change24h ?? -Infinity);
    if (redditSort === 'change_asc')  return (a.change24h ?? Infinity)  - (b.change24h ?? Infinity);
    return 0;
  });

  const maxMentions = Math.max(...(redditData ?? []).map(t => t.mentionCount ?? 0), 1);

  const picks = picksData ?? [];
  const runTime = picks.length > 0 ? formatRunTime(picks[0].runCompletedAt) : null;

  return (
    <div>
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>
          Hot Tickers
        </h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
          Stocks that Reddit is talking about and Yahoo Finance is flagging - combined into one view.
        </p>
      </div>

      {/* Top two panels */}
      <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2">

        {/* Panel 1 - Reddit Hot */}
        <Panel
          label="Reddit Hot"
          subLabel="r/ most mentioned"
          scrollable
          headerRight={
            <SortControl
              options={REDDIT_SORT_OPTIONS}
              value={redditSort}
              onChange={setRedditSort}
            />
          }
        >
          {redditLoading ? (
            <PanelSkeleton rows={6} />
          ) : !redditData || redditData.length === 0 ? (
            <p className="py-6 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
              No Reddit data yet.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {sortedReddit.map(t => (
                <RedditRow key={t.ticker} {...t} maxMentions={maxMentions} />
              ))}
            </div>
          )}
        </Panel>

        {/* Panel 2 - Yahoo Hot */}
        <Panel label="Yahoo Finance" subLabel="top 20 by relative volume" scrollable>
          {yahooLoading ? (
            <PanelSkeleton rows={6} />
          ) : yahooData.length === 0 ? (
            <p className="py-6 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
              No Yahoo signals yet.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {yahooData.map(s => (
                <YahooRow
                  key={s.ticker}
                  ticker={s.ticker}
                  change24h={s.change24h}
                  relativeVolume={s.relativeVolume}
                  signalType={s.signalType}
                />
              ))}
            </div>
          )}
        </Panel>
      </div>

      {/* Claude's Picks */}
      <div
        className="rounded-2xl p-5"
        style={{ background: 'rgba(0,0,0,0.02)', border: '1px solid rgba(0,0,0,0.06)' }}
      >
        <div className="mb-4 flex flex-wrap items-baseline gap-2">
          <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            Claude's Picks
          </span>
          {runTime && (
            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              updated {runTime}
            </span>
          )}
          <span className="text-xs italic" style={{ color: 'var(--text-secondary)' }}>
            "{picks.length > 0 ? `${picks.length} tickers worth watching today` : 'AI-curated picks'}"
          </span>
        </div>

        {picksLoading ? (
          <PickGridSkeleton />
        ) : picks.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center gap-2 rounded-xl py-12"
            style={{ background: 'rgba(255,255,255,0.6)', border: '1px dashed rgba(0,0,0,0.10)' }}
          >
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Analysis runs at 8:30 AM and 5:00 PM EDT
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {picks.map(p => (
              <PickCard key={p.ticker} {...p} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
