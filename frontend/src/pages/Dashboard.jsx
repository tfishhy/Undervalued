import { useNavigate } from 'react-router-dom';
import { useApi } from '@/hooks/useApi';
import LoadingSpinner from '@/components/LoadingSpinner';

const SENTIMENT_BORDER = {
  bullish: '#86efac',
  bearish: '#fca5a5',
  neutral: '#fde68a',
  mixed:   '#93c5fd',
};

const SENTIMENT_STYLES = {
  bullish: { bg: '#dcfce7', color: '#166534', label: 'Bullish' },
  bearish: { bg: '#fee2e2', color: '#991b1b', label: 'Bearish' },
  neutral: { bg: '#fef3c7', color: '#92400e', label: 'Neutral' },
  mixed:   { bg: '#dbeafe', color: '#1e3a8a', label: 'Mixed'   },
};

// ── helpers ───────────────────────────────────────────────────────────────────

function fmt(val) {
  if (val === null || val === undefined) return null;
  const n = Number(val);
  return isNaN(n) ? null : n;
}

function fmtTime(iso) {
  if (!iso) return null;
  try { return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }
  catch { return null; }
}

function isToday(iso) {
  if (!iso) return false;
  const d = new Date(iso);
  const n = new Date();
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
}

function changeLabel(change24h) {
  const n = fmt(change24h);
  if (n === null) return null;
  return `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`;
}

// ── sub-components ────────────────────────────────────────────────────────────

const STAT_STYLES = {
  'Hot':      { bg: '#fafafa', border: 'rgba(0,0,0,0.07)', num: '#b91c1c' },
  'Slept-On': { bg: '#fafafa', border: 'rgba(0,0,0,0.07)', num: '#1d4ed8' },
  'Gems':     { bg: '#fafafa', border: 'rgba(0,0,0,0.07)', num: '#92400e' },
  'Last Run': { bg: '#fafafa', border: 'rgba(0,0,0,0.07)', num: '#374151' },
};

function StatPill({ label, value }) {
  const s = STAT_STYLES[label] ?? STAT_STYLES['Last Run'];
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px',
      padding: '14px 24px',
      background: s.bg,
      borderRadius: '12px',
      border: `1px solid ${s.border}`,
      minWidth: '90px',
    }}>
      <span style={{ fontSize: '26px', fontWeight: 800, lineHeight: 1, color: s.num, letterSpacing: '-0.02em' }}>
        {value ?? '—'}
      </span>
      <span style={{ fontSize: '10px', fontWeight: 600, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
        {label}
      </span>
    </div>
  );
}

function SectionTitle({ children, action }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: '14px' }}>
      <h2 style={{ fontSize: '15px', fontWeight: 700, color: '#111827', margin: 0, letterSpacing: '-0.01em' }}>{children}</h2>
      {action}
    </div>
  );
}

function ViewAllLink({ to, navigate }) {
  return (
    <button
      onClick={() => navigate(to)}
        style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '13px', color: 'var(--brand)', fontWeight: 500, padding: 0 }}
      onMouseEnter={(e) => { e.currentTarget.style.textDecoration = 'underline'; }}
      onMouseLeave={(e) => { e.currentTarget.style.textDecoration = 'none'; }}
    >
      View all →
    </button>
  );
}

function WatchlistPill({ sym, change24h, navigate }) {
  const n   = fmt(change24h);
  const pos = n !== null && n >= 0;
  const str = n !== null ? `${pos ? '+' : ''}${n.toFixed(2)}%` : null;
  return (
    <button
      onClick={() => sym && navigate(`/ticker/${sym}`)}
      style={{
        display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0,
        background: '#ffffff', border: '1px solid rgba(0,0,0,0.08)',
        borderRadius: '999px', padding: '7px 16px', cursor: 'pointer',
        transition: 'transform 0.15s ease, box-shadow 0.15s ease',
        transform: 'translateY(0)',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'translateY(-2px)';
        e.currentTarget.style.background = '#eaf0fb';
        e.currentTarget.style.borderColor = 'rgba(99,141,210,0.25)';
        e.currentTarget.style.boxShadow = '0 4px 12px rgba(99,141,210,0.15)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'translateY(0)';
        e.currentTarget.style.background = '#ffffff';
        e.currentTarget.style.borderColor = 'rgba(0,0,0,0.08)';
        e.currentTarget.style.boxShadow = 'none';
      }}
    >
        <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>{sym}</span>
      {str && (
        <span style={{ fontSize: '12px', fontWeight: 500, color: pos ? 'var(--bullish)' : 'var(--bearish)' }}>
          {str}
        </span>
      )}
    </button>
  );
}

function TickerRow({ t, navigate }) {
  const sentiment   = SENTIMENT_STYLES[t.sentiment?.toLowerCase()];
  const borderColor = SENTIMENT_BORDER[t.sentiment?.toLowerCase()] ?? 'transparent';
  const n           = fmt(t.change24h);
  const isPos       = n !== null && n >= 0;
  const changeStr   = n !== null ? `${isPos ? '+' : ''}${n.toFixed(2)}%` : null;

  return (
    <div
      onClick={() => navigate(`/ticker/${t.ticker}`)}
      style={{
        display: 'flex', alignItems: 'center', gap: '10px',
        padding: '9px 12px',
        borderRadius: '10px',
        background: 'transparent',
        border: '1px solid transparent',
        borderLeft: `3px solid ${borderColor}`,
        cursor: 'pointer',
        transition: 'background 0.12s, transform 0.12s ease',
        overflow: 'hidden',
        minWidth: 0,
        transform: 'translateX(0)',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = '#f7f7f5';
        e.currentTarget.style.border = '1px solid rgba(0,0,0,0.08)';
        e.currentTarget.style.borderLeft = `3px solid ${borderColor}`;
        e.currentTarget.style.transform = 'translateX(3px)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'transparent';
        e.currentTarget.style.border = '1px solid transparent';
        e.currentTarget.style.borderLeft = `3px solid ${borderColor}`;
        e.currentTarget.style.transform = 'translateX(0)';
      }}
    >
      <span style={{ fontSize: '14px', fontWeight: 700, color: '#1d1d1f', width: '64px', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
        {t.ticker}
      </span>
      <span style={{ width: '72px', flexShrink: 0 }}>
        {sentiment && (
          <span style={{ background: sentiment.bg, color: sentiment.color, borderRadius: '999px', padding: '2px 10px', fontSize: '11px', fontWeight: 500 }}>
            {sentiment.label}
          </span>
        )}
      </span>
      <span style={{ flex: 1, minWidth: 0 }} />
      <span style={{ fontSize: '11px', color: '#c0c0c8', flexShrink: 0, width: '90px', textAlign: 'right' }}>
        click to explore
      </span>
      <span style={{ width: '80px', flexShrink: 0, display: 'flex', justifyContent: 'flex-end' }}>
        {changeStr && (
          <span style={{
            borderRadius: '999px', padding: '3px 10px',
            fontSize: '12px', fontWeight: 600,
            background: isPos ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)',
            color:      isPos ? 'var(--bullish)' : 'var(--bearish)',
          }}>
            {changeStr}
          </span>
        )}
      </span>
    </div>
  );
}

function RunStatusRow({ label, run, noBorder }) {
  const done = run?.status === 'done';
  const time = fmtTime(run?.completedAt ?? run?.startedAt);
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '14px 0',
      borderBottom: noBorder ? 'none' : '1px solid rgba(0,0,0,0.06)',
    }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
        <span style={{ fontSize: '14px', fontWeight: 500, color: '#1d1d1f' }}>{label}</span>
        {time && (
          <span style={{ fontSize: '12px', color: '#6e6e73' }}>
            {time}{run?.postCount ? ` · ${run.postCount} posts` : ''}
          </span>
        )}
      </div>
      <span style={{
        borderRadius: '999px', padding: '3px 12px', fontSize: '12px', fontWeight: 500,
        background: done ? 'rgba(22,163,74,0.10)' : 'rgba(0,0,0,0.05)',
        color:      done ? '#16a34a'               : '#6e6e73',
      }}>
        {run ? (done ? 'Done' : run.status) : 'Not run yet'}
      </span>
    </div>
  );
}

// ── page ──────────────────────────────────────────────────────────────────────

export default function Dashboard() {
  const navigate = useNavigate();

  const { data,        loading        } = useApi('/today');
  const { data: hot,   loading: hotL  } = useApi('/hot');
  const { data: slept, loading: sleptL } = useApi('/slept-on');

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });

  const tickers    = data?.tickers ?? [];
  const hotCount   = hot?.length   ?? tickers.filter(t => t.bucket === 'hot').length;
  const sleptCount = slept?.length  ?? tickers.filter(t => t.bucket === 'slept_on').length;
  const gemCount   = tickers.filter(t => t.bucket === 'hidden_gem').length;

  const lastRun    = data?.evening?.status === 'done' ? data.evening
                   : data?.morning?.status === 'done' ? data.morning
                   : null;
  const isLive     = isToday(lastRun?.completedAt);
  const lastRunTime = fmtTime(lastRun?.completedAt);

  // Watchlist: use data.watchlist if present, fall back to top 5 hot tickers
  const watchlistItems = (() => {
    if (data?.watchlist?.length) return data.watchlist;
    if (hot?.length) return hot.slice(0, 5).map(t => ({ ticker: t.ticker, change24h: t.change24h }));
    return [];
  })();

  if (loading) return <LoadingSpinner />;

  const morningDone = data?.morning?.status === 'done';
  const eveningDone = data?.evening?.status === 'done';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

      {/* ── HEADER — stats + watchlist merged ── */}
      <div style={{
        background: '#ffffff', border: '1px solid rgba(0,0,0,0.07)',
        borderRadius: '16px', padding: '24px 28px',
        display: 'flex', flexDirection: 'column', gap: '18px',
      }}>
        {/* Title row */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <div>
            <h1 style={{ fontSize: '20px', fontWeight: 800, color: '#111827', margin: 0, letterSpacing: '-0.03em' }}>
              What Reddit Is Watching
            </h1>
            <p style={{ fontSize: '12px', color: '#9ca3af', margin: '2px 0 0' }}>
              {today}{lastRunTime ? ` · Last run ${lastRunTime}` : ''}
            </p>
          </div>
          {/* Pipeline badges inline */}
          <div style={{ display: 'flex', gap: '6px' }}>
            {[
              { label: 'Morning', done: morningDone, run: data?.morning },
              { label: 'Evening', done: eveningDone, run: data?.evening },
            ].map(({ label, done, run }) => (
              <span key={label} style={{
                fontSize: '11px', fontWeight: 500, padding: '3px 10px', borderRadius: '999px',
                background: done ? 'rgba(22,163,74,0.08)' : 'rgba(0,0,0,0.05)',
                color:      done ? '#16a34a'               : '#9ca3af',
              }}>
                {label} {done ? '✓' : run ? run.status : '–'}
              </span>
            ))}
          </div>
        </div>

        {/* Stats + watchlist on same row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <StatPill label="Hot"      value={hotCount} />
          <StatPill label="Slept-On" value={sleptCount} />
          <StatPill label="Gems"     value={gemCount} />
          <StatPill label="Last Run" value={lastRunTime ?? '—'} />

          {watchlistItems.length > 0 && (
            <>
              <div style={{ width: '1px', height: '36px', background: 'rgba(0,0,0,0.08)', margin: '0 4px' }} />
              {watchlistItems.map((item, i) => {
                const sym    = typeof item === 'string' ? item : (item.ticker ?? item.symbol);
                const change = typeof item === 'object' ? item.change24h : null;
                return <WatchlistPill key={sym ?? i} sym={sym} change24h={change} navigate={navigate} />;
              })}
            </>
          )}
        </div>
      </div>

      {/* ── HOT + SLEPT-ON side by side ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '20px' }}>

        <div style={{
          background: '#ffffff', border: '1px solid rgba(0,0,0,0.07)',
          borderRadius: '16px', padding: '20px 22px',
        }}>
          <SectionTitle action={<ViewAllLink to="/hot" navigate={navigate} />}>
            Hot Right Now
          </SectionTitle>
          {hotL ? <LoadingSpinner /> : (
            hot && hot.length > 0
              ? <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {hot.slice(0, 5).map(t => <TickerRow key={t.ticker} t={t} navigate={navigate} />)}
                </div>
              : <p style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>No hot tickers yet.</p>
          )}
        </div>

        <div style={{
          background: '#ffffff', border: '1px solid rgba(0,0,0,0.07)',
          borderRadius: '16px', padding: '20px 22px',
        }}>
          <SectionTitle action={<ViewAllLink to="/slept-on" navigate={navigate} />}>
            Flying Under the Radar
          </SectionTitle>
          {sleptL ? <LoadingSpinner /> : (
            slept && slept.length > 0
              ? <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {slept.slice(0, 5).map(t => <TickerRow key={t.ticker} t={t} navigate={navigate} />)}
                </div>
              : <p style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>No slept-on tickers yet.</p>
          )}
        </div>

      </div>

      {/* ── FOOTER ── */}
      <p style={{ fontSize: '11px', color: '#d1d5db', margin: '4px 0 0', textAlign: 'center' }}>
        Data sourced from Reddit · Powered by Claude AI · Updates at 8:30 AM and 5:00 PM EDT
      </p>

    </div>
  );
}
