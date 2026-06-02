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

function StatPill({ label, value }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px',
      padding: '14px 28px',
      background: '#ffffff',
      borderRadius: '14px',
      border: '1px solid rgba(0,0,0,0.07)',
      minWidth: '100px',
    }}>
      <span style={{ fontSize: '28px', fontWeight: 700, lineHeight: 1, color: '#1d1d1f' }}>
        {value ?? '—'}
      </span>
      <span style={{ fontSize: '11px', fontWeight: 500, color: '#6e6e73', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        {label}
      </span>
    </div>
  );
}

function SectionTitle({ children, action }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: '14px' }}>
      <h2 style={{ fontSize: '18px', fontWeight: 600, color: '#1d1d1f', margin: 0 }}>{children}</h2>
      {action}
    </div>
  );
}

function ViewAllLink({ to, navigate }) {
  return (
    <button
      onClick={() => navigate(to)}
      style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '13px', color: '#6366f1', fontWeight: 500, padding: 0 }}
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
        background: '#ffffff', border: '1px solid rgba(0,0,0,0.07)',
        borderRadius: '999px', padding: '8px 18px', cursor: 'pointer',
        transition: 'box-shadow 0.12s',
      }}
      onMouseEnter={(e) => { e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.08)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.boxShadow = 'none'; }}
    >
      <span style={{ fontSize: '14px', fontWeight: 700, color: '#1d1d1f' }}>{sym}</span>
      {str && (
        <span style={{ fontSize: '12px', fontWeight: 500, color: pos ? '#16a34a' : '#dc2626' }}>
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
        display: 'flex', alignItems: 'center', gap: '12px',
        padding: '14px 16px',
        borderRadius: '12px',
        background: '#ffffff',
        border: '1px solid rgba(0,0,0,0.06)',
        borderLeft: `3px solid ${borderColor}`,
        cursor: 'pointer',
        transition: 'box-shadow 0.12s',
      }}
      onMouseEnter={(e) => { e.currentTarget.style.boxShadow = '0 2px 10px rgba(0,0,0,0.08)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.boxShadow = 'none'; }}
    >
      <span style={{ fontSize: '15px', fontWeight: 700, color: '#1d1d1f', width: '60px', flexShrink: 0 }}>
        {t.ticker}
      </span>
      {sentiment && (
        <span style={{ background: sentiment.bg, color: sentiment.color, borderRadius: '999px', padding: '2px 10px', fontSize: '11px', fontWeight: 500, flexShrink: 0 }}>
          {sentiment.label}
        </span>
      )}
      <span style={{ flex: 1, fontSize: '13px', color: '#6e6e73', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
        {t.summary ?? 'No summary available'}
      </span>
      {changeStr && (
        <span style={{
          flexShrink: 0, borderRadius: '999px', padding: '3px 10px',
          fontSize: '12px', fontWeight: 600,
          background: isPos ? 'rgba(22,163,74,0.10)' : 'rgba(220,38,38,0.10)',
          color:      isPos ? '#16a34a' : '#dc2626',
        }}>
          {changeStr}
        </span>
      )}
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '48px' }}>

      {/* ── SECTION 1+2: Header with inline stats ── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <h1 style={{ fontSize: '26px', fontWeight: 700, color: '#1d1d1f', margin: 0, letterSpacing: '-0.02em' }}>
            What Reddit Is Watching
          </h1>
          <p style={{ fontSize: '14px', color: '#6e6e73', margin: 0 }}>
            {today}{lastRunTime ? ` · Last run at ${lastRunTime}` : ''}
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
          <StatPill label="Hot"       value={hotCount} />
          <StatPill label="Slept-On"  value={sleptCount} />
          <StatPill label="Gems"      value={gemCount} />
          <StatPill label="Last Run"  value={lastRunTime ?? '—'} />
        </div>
      </div>

      {/* ── SECTION 3: Watchlist ── */}
      {watchlistItems.length > 0 && (
        <div>
          <SectionTitle>Watchlist</SectionTitle>
          <p style={{ fontSize: '13px', color: '#6e6e73', marginTop: '-8px', marginBottom: '14px' }}>
            Tickers worth watching based on today's activity
          </p>
          <div style={{ display: 'flex', gap: '10px', overflowX: 'auto', paddingBottom: '8px' }}>
            {watchlistItems.map((item, i) => {
              const sym     = typeof item === 'string' ? item : (item.ticker ?? item.symbol);
              const change  = typeof item === 'object' ? item.change24h : null;
              return <WatchlistPill key={sym ?? i} sym={sym} change24h={change} navigate={navigate} />;
            })}
          </div>
        </div>
      )}

      {/* ── SECTION 4: Hot preview ── */}
      <div>
        <SectionTitle action={<ViewAllLink to="/hot" navigate={navigate} />}>
          Hot Right Now
        </SectionTitle>
        {hotL ? <LoadingSpinner /> : (
          hot && hot.length > 0
            ? <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {hot.slice(0, 5).map(t => <TickerRow key={t.ticker} t={t} navigate={navigate} />)}
              </div>
            : <p style={{ fontSize: '14px', color: '#6e6e73' }}>No hot tickers from the latest run yet.</p>
        )}
      </div>

      {/* ── DIVIDER ── */}
      <div style={{ height: '1px', background: 'rgba(0,0,0,0.06)' }} />

      {/* ── SECTION 5: Slept-On preview ── */}
      <div>
        <SectionTitle action={<ViewAllLink to="/slept-on" navigate={navigate} />}>
          Flying Under the Radar
        </SectionTitle>
        {sleptL ? <LoadingSpinner /> : (
          slept && slept.length > 0
            ? <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {slept.slice(0, 5).map(t => <TickerRow key={t.ticker} t={t} navigate={navigate} />)}
              </div>
            : <p style={{ fontSize: '14px', color: '#6e6e73' }}>No slept-on tickers from the latest run yet.</p>
        )}
      </div>

      {/* ── SECTION 6: Pipeline status ── */}
      <div>
        <SectionTitle>Pipeline Status</SectionTitle>
        <div style={{ background: '#ffffff', border: '1px solid rgba(0,0,0,0.07)', borderRadius: '16px', padding: '0 20px' }}>
          <RunStatusRow label="Morning Run" run={data?.morning} />
          <RunStatusRow label="Evening Run" run={data?.evening} noBorder />
        </div>
      </div>

      {/* ── FOOTER ── */}
      <div style={{ paddingBottom: '32px', borderTop: '1px solid rgba(0,0,0,0.06)', paddingTop: '24px' }}>
        <p style={{ fontSize: '12px', color: '#9ca3af', margin: 0, textAlign: 'center' }}>
          Data sourced from Reddit · Powered by Claude AI · Updates at 8:30 AM and 5:00 PM EDT
        </p>
      </div>

    </div>
  );
}
