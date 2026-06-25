import { useNavigate } from 'react-router-dom';
import { IconTrendingUp, IconArrowsExchange, IconEye, IconCalendar, IconFileText } from '@tabler/icons-react';
import { useApi } from '@/hooks/useApi';
import LoadingSpinner from '@/components/LoadingSpinner';
import { MONO_FONT } from '@/lib/ui';

// Split the flat recap prose into named sections
function parseRecap(text) {
  if (!text) return [];

  const SECTION_HEADERS = [
    { key: 'TOP MOVERS',        label: 'Top Movers' },
    { key: 'SENTIMENT SHIFT',   label: 'Sentiment Shift' },
    { key: 'HIDDEN SIGNALS',    label: 'Hidden Signals' },
    { key: 'TOMORROW WATCHLIST', label: 'Tomorrow Watchlist' },
  ];

  const sections = [];

  for (let i = 0; i < SECTION_HEADERS.length; i++) {
    const { key, label } = SECTION_HEADERS[i];
    const nextKey = SECTION_HEADERS[i + 1]?.key;

    const start = text.search(new RegExp(key, 'i'));
    if (start === -1) continue;

    const contentStart = start + key.length;
    const end = nextKey ? text.search(new RegExp(nextKey, 'i')) : text.length;

    const content = text.slice(contentStart, end === -1 ? undefined : end)
      .replace(/^[\s\-:—]+/, '')
      .trim();

    if (content) sections.push({ label, content });
  }

  // If parsing found nothing, return the whole text as one block
  if (sections.length === 0) {
    sections.push({ label: 'Daily Recap', content: text.trim() });
  }

  return sections;
}

const SECTION_ICONS = {
  'Top Movers':        { color: '#dc2626', Icon: IconTrendingUp },
  'Sentiment Shift':   { color: '#2563eb', Icon: IconArrowsExchange },
  'Hidden Signals':    { color: '#6366f1', Icon: IconEye },
  'Tomorrow Watchlist':{ color: '#16a34a', Icon: IconCalendar },
  'Daily Recap':       { color: '#6e6e73', Icon: IconFileText },
};

// Render recap prose: known tickers become mini clickable pills, % changes stay bold.
function RichText({ text, knownTickers, navigate }) {
  const parts = text.split(/(\b[A-Z]{2,5}\b|[+-]?\d+\.?\d*%)/g);
  return (
    <>
      {parts.map((part, i) => {
        const isTicker = /^[A-Z]{2,5}$/.test(part) && knownTickers.has(part);
        const isPct    = /^[+-]?\d+\.?\d*%$/.test(part);
        if (isTicker) {
          return (
            <span
              key={i}
              onClick={(e) => { e.stopPropagation(); navigate(`/ticker/${part}`); }}
              style={{
                background:   'rgba(99,102,241,0.08)',
                borderRadius: '4px',
                padding:      '1px 5px',
                fontWeight:   600,
                fontFamily:   MONO_FONT,
                color:        'var(--brand)',
                cursor:       'pointer',
              }}
            >
              {part}
            </span>
          );
        }
        if (isPct) {
          return <strong key={i} style={{ color: 'var(--text-primary)', fontWeight: 600, fontFamily: MONO_FONT }}>{part}</strong>;
        }
        return <span key={i}>{part}</span>;
      })}
    </>
  );
}

function SectionCard({ label, content, knownTickers, navigate }) {
  const style = SECTION_ICONS[label] ?? SECTION_ICONS['Daily Recap'];
  const { Icon } = style;

  return (
    <div style={{
      background:   '#ffffff',
      border:       '1px solid rgba(0,0,0,0.07)',
      borderLeft:   `4px solid ${style.color}`,
      borderRadius: '16px',
      overflow:     'hidden',
      display:      'flex',
      flexDirection:'column',
    }}>
      <div style={{
        padding:      '12px 20px',
        borderBottom: '1px solid rgba(0,0,0,0.06)',
        display:      'flex',
        alignItems:   'center',
        gap:          '7px',
      }}>
        <Icon size={14} stroke={2} style={{ color: style.color, flexShrink: 0 }} />
        <span style={{
          fontSize:      '11px',
          fontWeight:    600,
          textTransform: 'uppercase',
          letterSpacing: '0.08em',
          color:         style.color,
        }}>
          {label}
        </span>
      </div>

      <div style={{ padding: '20px', flex: 1 }}>
        <p style={{ fontSize: '14px', lineHeight: 1.8, color: 'var(--text-secondary)', margin: 0 }}>
          <RichText text={content} knownTickers={knownTickers} navigate={navigate} />
        </p>
      </div>
    </div>
  );
}

function WatchlistPill({ sym, navigate }) {
  return (
    <button
      onClick={() => navigate(`/ticker/${sym}`)}
      style={{
        background:   '#ffffff',
        border:       '1px solid rgba(0,0,0,0.07)',
        borderRadius: '999px',
        padding:      '8px 20px',
        fontSize:     '14px',
        fontWeight:   700,
        color:        'var(--text-primary)',
        cursor:       'pointer',
        flexShrink:   0,
        transition:   'box-shadow 0.12s',
      }}
      onMouseEnter={(e) => { e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.08)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.boxShadow = 'none'; }}
    >
      {sym}
    </button>
  );
}

const EXAMPLE_RECAP = `TOP MOVERS
MU led today with heavy Reddit conviction across both runs — bullish sentiment held firm morning and evening, backed by real price movement of +2.84%. SPCE remained the most mentioned ticker but sentiment stayed bearish throughout; post-crash comparisons dominated threads. IBM saw an unusual mix of trader optimism and political concern around government equity purchases.

SENTIMENT SHIFT
Morning leaned cautious with SPCE dominating bearish chatter. By evening the tone shifted toward tech plays — MU and LASE picked up fresh mentions with noticeably more conviction. HBM moved from neutral to mixed as pre-market commentary started surfacing around copper demand.

HIDDEN SIGNALS
LASE is the standout sleeper. Up over 160% on the day with almost no Reddit coverage — a classic slept-on setup. Worth watching for a delayed Reddit wave. HBM also appeared quietly in both runs, which historically precedes a volume spike.

TOMORROW WATCHLIST
Watch MU for continuation if AI infrastructure narrative holds. LASE for any Reddit pickup following the price move. HBM around copper macro news. IBM if the political story develops further.`;

export default function RecapPage() {
  const navigate = useNavigate();
  const { data, loading } = useApi('/today');

  const recapText   = data?.recap ?? null;
  const watchlist   = data?.watchlist ?? [];
  const isExample   = !recapText;
  const textToRender = recapText ?? EXAMPLE_RECAP;
  const sections    = parseRecap(textToRender);

  // Known ticker symbols to turn into clickable pills within the prose.
  const knownTickers = new Set(
    isExample
      ? ['MU', 'SPCE', 'IBM', 'LASE', 'HBM']
      : [
          ...watchlist,
          ...((data?.tickers ?? []).map(t => (typeof t === 'string' ? t : t.ticker)).filter(Boolean)),
        ],
  );

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });

  if (loading) return <LoadingSpinner />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>

      {/* HEADER */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <h1 style={{ fontSize: '22px', fontWeight: 600, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.3px', fontFamily: 'var(--font-heading)' }}>
          Daily Recap
        </h1>
        <p style={{ fontSize: '14px', color: 'var(--text-secondary)', margin: 0 }}>
          {today}
        </p>
        <p style={{ fontSize: '14px', color: 'var(--text-secondary)', margin: 0 }}>
          A plain-English summary of what Reddit was saying about stocks today, written by AI after both pipeline runs complete.
        </p>
      </div>

      {/* EXAMPLE BANNER */}
      {isExample && (
        <div style={{
          padding:      '10px 16px',
          background:   'rgba(99,102,241,0.06)',
          border:       '1px solid rgba(99,102,241,0.15)',
          borderRadius: '10px',
        }}>
          <span style={{ fontSize: '13px', color: '#6366f1', fontWeight: 500 }}>
            Example recap — the real one generates after the evening pipeline runs at 5:00 PM EDT
          </span>
        </div>
      )}

      {/* WATCHLIST */}
      {watchlist.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <p style={{ fontSize: '12px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#6e6e73', margin: 0 }}>
            Tomorrow's Watchlist
          </p>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {watchlist.map((sym) => (
              <WatchlistPill key={sym} sym={sym} navigate={navigate} />
            ))}
          </div>
        </div>
      )}

      {/* RECAP SECTIONS — 2×2 grid */}
      <div style={{
        display:             'grid',
        gridTemplateColumns: 'repeat(2, 1fr)',
        gap:                 '14px',
      }}>
        {sections.map((s) => (
          <SectionCard key={s.label} label={s.label} content={s.content} knownTickers={knownTickers} navigate={navigate} />
        ))}
      </div>

    </div>
  );
}
