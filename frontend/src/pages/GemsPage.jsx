import { useNavigate } from 'react-router-dom';
import { useApi } from '@/hooks/useApi';
import LoadingSpinner from '@/components/LoadingSpinner';
import EmptyState from '@/components/EmptyState';

const SENTIMENT_STYLES = {
  bullish: { bg: '#dcfce7', color: '#166534', label: 'Bullish' },
  bearish: { bg: '#fee2e2', color: '#991b1b', label: 'Bearish' },
  neutral: { bg: '#fef3c7', color: '#92400e', label: 'Neutral' },
  mixed:   { bg: '#dbeafe', color: '#1e3a8a', label: 'Mixed'   },
};

function fmt(val) {
  if (val === null || val === undefined) return null;
  const n = Number(val);
  return isNaN(n) ? null : n;
}

function GemCard({ gem, navigate }) {
  const sentiment = SENTIMENT_STYLES[gem.sentiment?.toLowerCase()];
  const changeNum = fmt(gem.change24h);
  const isPos     = changeNum !== null && changeNum >= 0;
  const changeStr = changeNum !== null
    ? `${isPos ? '+' : ''}${changeNum.toFixed(2)}%`
    : null;

  // These fields aren't stored in the DB yet — shown if present
  const confidence  = gem.confidence?.toLowerCase();
  const isGenuineDD = gem.isGenuineDD;
  const redFlags    = Array.isArray(gem.redFlags) ? gem.redFlags : [];

  const confidenceStyle = {
    high:   { bg: '#dcfce7', color: '#166534', label: 'High' },
    medium: { bg: '#fef3c7', color: '#92400e', label: 'Medium' },
    low:    { bg: '#fee2e2', color: '#991b1b', label: 'Low' },
  }[confidence] ?? null;

  return (
    <div
      onClick={() => gem.ticker && navigate(`/ticker/${gem.ticker}`)}
      style={{
        background:   '#ffffff',
        border:       '1px solid rgba(0,0,0,0.07)',
        borderRadius: '16px',
        padding:      '24px',
        boxShadow:    '0 1px 4px rgba(0,0,0,0.05)',
        cursor:       gem.ticker ? 'pointer' : 'default',
        transition:   'box-shadow 0.15s',
        display:      'flex',
        flexDirection:'column',
        gap:          '14px',
      }}
      onMouseEnter={(e) => { if (gem.ticker) e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.09)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.boxShadow = '0 1px 4px rgba(0,0,0,0.05)'; }}
    >
      {/* TOP ROW */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '20px', fontWeight: 700, color: gem.ticker ? 'var(--text-primary)' : '#9ca3af' }}>
            {gem.ticker ?? 'No Ticker'}
          </span>
          {gem.subreddit && (
            <span style={{ background: 'rgba(0,0,0,0.05)', color: 'var(--text-secondary)', borderRadius: '999px', padding: '2px 10px', fontSize: '11px', fontWeight: 500 }}>
              r/{gem.subreddit}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {confidenceStyle && (
            <span style={{ background: confidenceStyle.bg, color: confidenceStyle.color, borderRadius: '999px', padding: '3px 10px', fontSize: '12px', fontWeight: 500 }}>
              {confidenceStyle.label} confidence
            </span>
          )}
          {isGenuineDD === true && (
            <span style={{ background: '#dcfce7', color: '#166534', borderRadius: '999px', padding: '3px 10px', fontSize: '12px', fontWeight: 500 }}>
              Genuine DD
            </span>
          )}
          {isGenuineDD === false && (
            <span style={{ background: 'rgba(0,0,0,0.05)', color: '#9ca3af', borderRadius: '999px', padding: '3px 10px', fontSize: '12px', fontWeight: 500 }}>
              Not DD
            </span>
          )}
          {changeStr && (
            <span style={{
              background:   isPos ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)',
              color:        isPos ? 'var(--bullish)' : 'var(--bearish)',
              borderRadius: '999px', padding: '3px 10px',
              fontSize: '12px', fontWeight: 600,
            }}>
              {changeStr}
            </span>
          )}
        </div>
      </div>

      {/* POST TITLE */}
      {gem.title && (
        <p style={{ fontSize: '15px', fontWeight: 500, color: '#1d1d1f', margin: 0, lineHeight: 1.45 }}>
          {gem.title}
        </p>
      )}

      {/* AI SUMMARY */}
      {gem.summary && (
        <div style={{ background: '#f9f9fb', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--brand)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            AI Summary
          </span>
          <p style={{ fontSize: '14px', lineHeight: 1.7, color: 'var(--text-secondary)', margin: 0 }}>
            {gem.summary}
          </p>
        </div>
      )}

      {/* RED FLAGS */}
      {redFlags.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <span style={{ fontSize: '12px', fontWeight: 600, color: '#d97706', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Red Flags
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {redFlags.map((flag, i) => (
              <span
                key={i}
                style={{ background: '#fff7ed', color: '#92400e', borderRadius: '999px', padding: '4px 10px', fontSize: '12px', fontWeight: 500 }}
              >
                {flag}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* BOTTOM ROW */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {sentiment && (
            <span style={{ background: sentiment.bg, color: sentiment.color, borderRadius: '999px', padding: '3px 10px', fontSize: '12px', fontWeight: 500 }}>
              {sentiment.label}
            </span>
          )}
          {gem.mentionCount != null && (
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
              {gem.mentionCount} mentions
            </span>
          )}
        </div>

        {gem.url && (
          <a
            href={gem.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            style={{ fontSize: '13px', fontWeight: 500, color: 'var(--brand)', textDecoration: 'none' }}
            onMouseEnter={(e) => { e.currentTarget.style.textDecoration = 'underline'; }}
            onMouseLeave={(e) => { e.currentTarget.style.textDecoration = 'none'; }}
          >
            View post →
          </a>
        )}
      </div>
    </div>
  );
}

const EXAMPLE_GEM = {
  ticker:      'LUNR',
  subreddit:   'investing',
  title:       'Intuitive Machines: the only US company with a successful Moon landing. Market has not priced in the NASA contract pipeline.',
  summary:     'Post presents a detailed fundamental case for LUNR based on exclusive NASA CLPS contracts worth up to $4.8B, a near-monopoly on commercial lunar delivery, and a recent successful IM-1 landing that competitors haven\'t replicated. Author cites revenue visibility through 2028 and notes the stock is still trading near cash value despite the contract backlog. Contrarian thesis with low Reddit buzz relative to the catalyst size.',
  sentiment:   'bullish',
  change24h:   8.43,
  mentionCount: 4,
  confidence:  'high',
  isGenuineDD: true,
  redFlags:    ['Execution risk on future missions', 'Dilution history', 'Single customer concentration (NASA)'],
  url:         'https://reddit.com',
};

export default function GemsPage() {
  const navigate = useNavigate();
  const { data, loading } = useApi('/gems');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>

      {/* HEADER */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <h1 style={{ fontSize: '26px', fontWeight: 700, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.02em', fontFamily: 'var(--font-heading)' }}>
          Hidden Gems
        </h1>
        <p style={{ fontSize: '14px', color: 'var(--text-secondary)', margin: 0 }}>
          Posts where the AI found a real investment argument worth reading. Not just hype or memes. These are the ones with actual reasoning behind them.
        </p>
      </div>

      {/* CONTENT */}
      {loading ? (
        <LoadingSpinner />
      ) : !data || data.length === 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 16px', background: 'rgba(99,102,241,0.06)', borderRadius: '10px', border: '1px solid rgba(99,102,241,0.15)' }}>
            <span style={{ fontSize: '13px', color: '#6366f1', fontWeight: 500 }}>Example card — no pipeline data yet</span>
          </div>
          <GemCard gem={EXAMPLE_GEM} navigate={navigate} />
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {data.map((gem) => (
            <GemCard key={gem.ticker ?? Math.random()} gem={gem} navigate={navigate} />
          ))}
        </div>
      )}

    </div>
  );
}
