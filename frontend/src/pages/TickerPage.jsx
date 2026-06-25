import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { IconChevronDown } from '@tabler/icons-react';
import { useApi } from '@/hooks/useApi';
import LoadingSpinner from '@/components/LoadingSpinner';
import EmptyState from '@/components/EmptyState';
import { SentimentBadge, MONO_FONT } from '@/lib/ui';

// Rough daily market average used when live SPY data is unavailable.
const EST_MARKET_AVG = 0.03;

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

const TIMEFRAMES = [
  { label: '1D', interval: '5' },
  { label: '5D', interval: '15' },
  { label: '1M', interval: 'D' },
  { label: '6M', interval: 'W' },
  { label: '1Y', interval: 'M' },
];

const TABS = ['AI Analysis', 'Reddit Posts'];

function fmt(val) {
  if (val === null || val === undefined) return null;
  const n = Number(val);
  return isNaN(n) ? null : n;
}

function formatLargeNum(val) {
  const n = fmt(val);
  if (n === null) return null;
  if (n >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
  if (n >= 1e9)  return `$${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6)  return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3)  return `$${(n / 1e3).toFixed(1)}K`;
  return `$${n.toFixed(0)}`;
}

function formatVolume(val) {
  const n = fmt(val);
  if (n === null) return null;
  if (n >= 1e9)  return `${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6)  return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3)  return `${(n / 1e3).toFixed(1)}K`;
  return `${n.toFixed(0)}`;
}

function StatCard({ label, value, valueColor, subText }) {
  return (
    <div
      style={{
        background:   '#ffffff',
        border:       '1px solid rgba(0,0,0,0.07)',
        borderRadius: '12px',
        padding:      '16px',
        display:      'flex',
        flexDirection:'column',
        gap:          '6px',
      }}
    >
      <span style={{ fontSize: '11px', fontWeight: 500, letterSpacing: '0.05em', textTransform: 'uppercase', color: '#6e6e73' }}>
        {label}
      </span>
      <span style={{ fontSize: '20px', fontWeight: 600, lineHeight: 1.1, color: valueColor ?? '#1d1d1f', fontVariantNumeric: 'tabular-nums', fontFamily: MONO_FONT }}>
        {value ?? '—'}
      </span>
      {subText && (
        <span style={{ fontSize: '10px', color: '#9ca3af', fontVariantNumeric: 'tabular-nums' }}>
          {subText}
        </span>
      )}
    </div>
  );
}

// 2×2 pill used in the About section (item 12).
function InfoPill({ label, children }) {
  return (
    <div style={{
      background: '#fafafa', border: '1px solid rgba(0,0,0,0.07)',
      borderRadius: '12px', padding: '12px 16px',
      display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0,
    }}>
      <span style={{ fontSize: '10px', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
        {label}
      </span>
      <span style={{ fontSize: '14px', fontWeight: 500, color: '#1d1d1f', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {children}
      </span>
    </div>
  );
}

function PostRow({ post }) {
  const preview = post.body?.trim().slice(0, 180);
  return (
    <a
      href={post.url}
      target="_blank"
      rel="noopener noreferrer"
      style={{ display: 'flex', flexDirection: 'column', gap: '6px', padding: '14px 16px', borderRadius: '10px', textDecoration: 'none', transition: 'background 0.12s' }}
      onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(0,0,0,0.03)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        {post.subreddit && (
          <span style={{ background: 'rgba(0,0,0,0.05)', color: '#6e6e73', borderRadius: '999px', padding: '2px 8px', fontSize: '11px', fontWeight: 500, flexShrink: 0 }}>
            r/{post.subreddit}
          </span>
        )}
        <div style={{ display: 'flex', gap: '10px', fontSize: '11px', color: '#6e6e73', marginLeft: 'auto' }}>
          {post.upvotes != null     && <span>{post.upvotes.toLocaleString()} up</span>}
          {post.numComments != null && <span>{post.numComments.toLocaleString()} comments</span>}
        </div>
      </div>
      <p style={{ fontSize: '14px', fontWeight: 500, lineHeight: 1.4, color: '#1d1d1f', margin: 0, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
        {post.title}
      </p>
      {preview && (
        <p style={{ fontSize: '12px', lineHeight: 1.55, color: '#6e6e73', margin: 0, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {preview}{(post.body?.length ?? 0) > 180 ? '…' : ''}
        </p>
      )}
    </a>
  );
}

export default function TickerPage() {
  const { symbol }  = useParams();
  const navigate    = useNavigate();
  const [tfIndex, setTfIndex] = useState(2);
  const [activeTab, setActiveTab] = useState(0);
  const [aboutExpanded, setAboutExpanded] = useState(false);

  const { data, loading, error }                   = useApi(`/ticker/${symbol}`);
  const { data: priceData, loading: priceLoading } = useApi(`/price/${symbol}`);
  const { data: spyData }                          = useApi('/price/SPY');

  if (loading) return <LoadingSpinner />;

  if (error || !data) {
    return (
      <div>
        <BackBtn navigate={navigate} />
        <EmptyState
          title={`No data for ${symbol}`}
          message="This ticker hasn't appeared in a recent run, or the backend is offline."
        />
      </div>
    );
  }

  const livePrice       = fmt(priceData?.price);
  const liveChange      = fmt(priceData?.change24h);
  const liveVolume      = priceData?.volume;
  const liveMarketCap   = priceData?.marketCap;
  const longName        = priceData?.longName ?? null;
  const description     = priceData?.description ?? null;
  const sector          = priceData?.sector ?? null;
  const industry        = priceData?.industry ?? null;
  const website         = priceData?.website ?? null;
  const employees       = priceData?.employees ?? null;

  const changeNum  = liveChange ?? fmt(data.change24h);
  const isPositive = changeNum !== null && changeNum >= 0;
  const changeStr  = changeNum !== null
    ? `${isPositive ? '+' : ''}${changeNum.toFixed(2)}%`
    : null;
  const priceStr = livePrice != null ? `$${livePrice.toFixed(2)}` : null;

  // Contextual benchmark: this stock's move relative to the broad market (SPY).
  const spyChange  = fmt(spyData?.change24h);
  const estimated  = spyChange === null;
  const marketRef  = spyChange ?? EST_MARKET_AVG;
  const vsMarket   = changeNum !== null
    ? `${estimated ? 'vs est. market' : 'vs market'} ${(changeNum - marketRef) >= 0 ? '+' : ''}${(changeNum - marketRef).toFixed(2)}%`
    : null;

  const currentInterval = TIMEFRAMES[tfIndex].interval;
  const chartSrc = `https://s.tradingview.com/widgetembed/?symbol=${encodeURIComponent(symbol)}&interval=${currentInterval}&theme=light&style=3&locale=en&hide_top_toolbar=1&hide_legend=1&hide_side_toolbar=1&allow_symbol_change=0&save_image=0&calendar=0&news=0&studies=[]`;

  // ── Yahoo-only layout ──────────────────────────────────────────────────────
  if (data.source === 'yahoo') {
    const rv = fmt(data.relativeVolume);
    const pick = data.convergencePick;
    const pickKey = pick?.signalType?.toLowerCase() ?? '';
    const PICK_SIGNAL_STYLES = {
      convergence:       { bg: '#fef3c7', color: '#92400e', border: '#f59e0b' },
      contrarian:        { bg: '#fee2e2', color: '#991b1b', border: '#ef4444' },
      'hidden momentum': { bg: '#ede9fe', color: '#6d28d9', border: '#8b5cf6' },
      'genuine dd':      { bg: '#dcfce7', color: '#166534', border: '#22c55e' },
      'early signal':    { bg: '#e0f2fe', color: '#0c4a6e', border: '#0ea5e9' },
    };
    const pickStyle = PICK_SIGNAL_STYLES[pickKey] ?? { bg: 'rgba(0,0,0,0.06)', color: '#6e6e73', border: '#d1d5db' };

    return (
      <div>
        <BackBtn navigate={navigate} />

        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '40px', marginTop: '28px' }}>

          {/* LEFT */}
          <div style={{ width: '45%', flexShrink: 0, paddingRight: '32px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: '24px' }}>

            {/* Header */}
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px' }}>
              <h1 style={{ fontSize: '34px', fontWeight: 700, color: '#1d1d1f', margin: 0 }}>
                {data.ticker ?? symbol}
              </h1>
              {changeNum !== null && (
                <span style={{
                  background: isPositive ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)',
                  color: isPositive ? '#22c55e' : '#ef4444',
                  borderRadius: '999px', padding: '4px 14px', fontSize: '14px', fontWeight: 600,
                }}>
                  {changeStr}
                </span>
              )}
            </div>

            {/* Market data stats */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
              <StatCard label="Price"      value={priceLoading ? '...' : priceStr} />
              <StatCard
                label="24h Change"
                value={priceLoading ? '...' : changeStr}
                valueColor={changeNum !== null ? (isPositive ? '#22c55e' : '#ef4444') : undefined}
                subText={priceLoading ? null : vsMarket}
              />
              {rv !== null && (
                <StatCard
                  label="Relative Volume"
                  value={`${rv.toFixed(1)}x`}
                  valueColor="#6d28d9"
                />
              )}
              <StatCard label="Market Cap" value={priceLoading ? '...' : formatLargeNum(liveMarketCap)} />
              <StatCard label="Volume"     value={priceLoading ? '...' : formatVolume(liveVolume)} />
              {data.signalType && (
                <StatCard label="Signal" value={
                  data.signalType === 'most_active' ? 'Most Active'
                  : data.signalType === 'day_gainer' || data.signalType === 'top_gainer' ? 'Top Gainer'
                  : data.signalType
                } valueColor="#6d28d9" />
              )}
            </div>

            {/* Convergence pick card */}
            {pick && (
              <div style={{
                padding: '18px 20px', borderRadius: '12px',
                background: pickStyle.bg,
                border: `1px solid ${pickStyle.border}`,
                display: 'flex', flexDirection: 'column', gap: '8px',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '11px', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', color: pickStyle.color }}>
                    Claude's Pick
                  </span>
                  <span style={{ fontSize: '11px', fontWeight: 500, background: 'rgba(0,0,0,0.06)', borderRadius: '999px', padding: '2px 8px', color: pickStyle.color }}>
                    {pick.signalType}
                  </span>
                </div>
                <p style={{ fontSize: '14px', lineHeight: 1.6, color: '#1d1d1f', margin: 0 }}>
                  {pick.reason}
                </p>
                <div style={{ display: 'flex', gap: '4px' }}>
                  {[1,2,3].map(n => (
                    <span key={n} style={{
                      display: 'inline-block', width: '6px', height: '6px', borderRadius: '50%',
                      background: n <= (pick.confidence ?? 1) ? pickStyle.color : 'rgba(0,0,0,0.12)',
                    }} />
                  ))}
                </div>
              </div>
            )}

            {/* No Reddit notice */}
            <p style={{ fontSize: '13px', color: '#9ca3af', fontStyle: 'italic', margin: 0 }}>
              This ticker has no Reddit coverage yet — showing market data only.
            </p>

          </div>

          {/* RIGHT — chart */}
          <div style={{ flex: 1, position: 'sticky', top: '88px', alignSelf: 'flex-start', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
              {TIMEFRAMES.map((tf, i) => {
                const isActive = i === tfIndex;
                return (
                  <button key={tf.label} onClick={() => setTfIndex(i)} style={{
                    background: isActive ? 'var(--brand)' : 'rgba(0,0,0,0.06)',
                    color: isActive ? '#ffffff' : 'var(--text-secondary)',
                    border: 'none', borderRadius: '999px', padding: '5px 13px',
                    fontSize: '12px', fontWeight: 500, cursor: 'pointer',
                    transition: 'background 0.15s, color 0.15s',
                  }}>
                    {tf.label}
                  </button>
                );
              })}
            </div>
            <div style={{ overflow: 'hidden', borderRadius: '16px', padding: '4px', background: '#ffffff', border: '1px solid rgba(0,0,0,0.07)' }}>
              <iframe
                key={currentInterval}
                src={chartSrc}
                width="100%"
                height="480"
                style={{ border: 'none', borderRadius: '13px', display: 'block' }}
                title={`${symbol} price chart`}
              />
            </div>
          </div>

        </div>
      </div>
    );
  }

  // ── Normal (Reddit + Yahoo) layout ────────────────────────────────────────

  const sentimentStyle = SENTIMENT_STYLES[data.sentiment?.toLowerCase()] ?? null;
  const signalCfg      = SIGNAL_CONFIG[data.signal?.toLowerCase()] ?? null;
  const bucketLabel    = data.bucket
    ? data.bucket.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : null;

  return (
    <div>

      {/* BACK */}
      <BackBtn navigate={navigate} />

      {/* TWO-COLUMN */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '40px', marginTop: '28px' }}>

        {/* ── LEFT 45% ── */}
        <div style={{ width: '45%', flexShrink: 0, paddingRight: '32px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: '28px' }}>

          {/* HEADER */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px' }}>
            <h1 style={{ fontSize: '34px', fontWeight: 700, color: '#1d1d1f', margin: 0 }}>
              {data.ticker ?? symbol}
            </h1>
            {sentimentStyle && (
              <span style={{ background: sentimentStyle.bg, color: sentimentStyle.color, borderRadius: '999px', padding: '4px 14px', fontSize: '13px', fontWeight: 500 }}>
                {sentimentStyle.label}
              </span>
            )}
            {signalCfg && (
              <span style={{ fontSize: '13px', fontWeight: 500, color: signalCfg.color }}>
                {signalCfg.icon} {signalCfg.label}
              </span>
            )}
          </div>

          {/* STATS 2×3 GRID */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
            <StatCard label="Price"      value={priceLoading ? '...' : priceStr} />
            <StatCard
              label="24h Change"
              value={priceLoading ? '...' : changeStr}
              valueColor={changeNum !== null ? (isPositive ? '#22c55e' : '#ef4444') : undefined}
              subText={priceLoading ? null : vsMarket}
            />
            <StatCard label="Mentions"   value={data.mentionCount?.toString()} />
            <StatCard label="Market Cap" value={priceLoading ? '...' : formatLargeNum(liveMarketCap)} />
            <StatCard label="Volume"     value={priceLoading ? '...' : formatVolume(liveVolume)} />
            <StatCard label="Bucket"     value={bucketLabel} />
          </div>

          {/* TABS */}
          <div>
            {/* Tab bar */}
            <div style={{ display: 'flex', borderBottom: '1px solid rgba(0,0,0,0.08)', marginBottom: '20px' }}>
              {TABS.map((tab, i) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(i)}
                  style={{
                    background:    'none',
                    border:        'none',
                    borderBottom:  i === activeTab ? '2px solid var(--brand)' : '2px solid transparent',
                    padding:       '10px 16px',
                    fontSize:      '14px',
                    fontWeight:    i === activeTab ? 600 : 400,
                    color:         i === activeTab ? 'var(--brand)' : 'var(--text-secondary)',
                    cursor:        'pointer',
                    marginBottom:  '-1px',
                    transition:    'color 0.15s',
                  }}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* AI Analysis tab */}
            {activeTab === 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {data.summary ? (
                  <>
                    {/* Badge row: sentiment + key theme as a one-line italic quote */}
                    {(sentimentStyle || data.keyTheme) && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                        <SentimentBadge sentiment={data.sentiment} />
                        {data.keyTheme && (
                          <span style={{ fontSize: '13px', fontStyle: 'italic', color: 'var(--text-secondary)' }}>
                            “{data.keyTheme}”
                          </span>
                        )}
                      </div>
                    )}

                    {/* Separator */}
                    <div style={{ height: '1px', background: 'rgba(0,0,0,0.06)' }} />

                    {/* AI summary */}
                    <p style={{ fontSize: '13px', lineHeight: 1.6, color: '#1d1d1f', margin: 0 }}>
                      {data.summary}
                    </p>
                  </>
                ) : (
                  <p style={{ fontSize: '14px', color: '#6e6e73' }}>No AI analysis available for this ticker.</p>
                )}
              </div>
            )}

            {/* Reddit Posts tab */}
            {activeTab === 1 && (
              <div>
                {data.posts && data.posts.length > 0 ? (
                  <>
                    <div style={{ maxHeight: '480px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      {data.posts.slice(0, 10).map((post, i) => (
                        <PostRow key={post.redditId ?? post.url ?? i} post={post} />
                      ))}
                    </div>
                    {data.posts.length > 10 && (
                      <a
                        href={`https://www.reddit.com/search/?q=${encodeURIComponent(symbol)}&type=link&sort=top`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ display: 'inline-block', marginTop: '12px', fontSize: '13px', color: 'var(--brand)', textDecoration: 'none' }}
                        onMouseEnter={(e) => { e.currentTarget.style.textDecoration = 'underline'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.textDecoration = 'none'; }}
                      >
                        View more on Reddit
                      </a>
                    )}
                  </>
                ) : (
                  <p style={{ fontSize: '14px', color: '#6e6e73' }}>No posts found mentioning {symbol}.</p>
                )}
              </div>
            )}
          </div>

        </div>{/* end left */}

        {/* ── RIGHT 55% — sticky chart ── */}
        <div style={{ flex: 1, position: 'sticky', top: '88px', alignSelf: 'flex-start', display: 'flex', flexDirection: 'column', gap: '10px' }}>

          {/* Timeframe pills — right-aligned */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
            {TIMEFRAMES.map((tf, i) => {
              const isActive = i === tfIndex;
              return (
                <button
                  key={tf.label}
                  onClick={() => setTfIndex(i)}
                  style={{
                    background:   isActive ? 'var(--brand)' : 'rgba(0,0,0,0.06)',
                    color:        isActive ? '#ffffff' : 'var(--text-secondary)',
                    border:       'none',
                    borderRadius: '999px',
                    padding:      '5px 13px',
                    fontSize:     '12px',
                    fontWeight:   500,
                    cursor:       'pointer',
                    transition:   'background 0.15s, color 0.15s',
                  }}
                >
                  {tf.label}
                </button>
              );
            })}
          </div>

          {/* Chart */}
          <div
            style={{
              overflow:     'hidden',
              borderRadius: '16px',
              padding:      '4px',
              background:   '#ffffff',
              border:       '1px solid rgba(0,0,0,0.07)',
            }}
          >
            <iframe
              key={currentInterval}
              src={chartSrc}
              width="100%"
              height="480"
              style={{ border: 'none', borderRadius: '13px', display: 'block' }}
              title={`${symbol} price chart`}
            />
          </div>

        </div>{/* end right */}

      </div>

      {/* ABOUT SECTION */}
      {!priceLoading && (longName || description) && (
        <div
          style={{
            marginTop:    '36px',
            padding:      '28px 32px',
            background:   '#ffffff',
            border:       '1px solid rgba(0,0,0,0.07)',
            borderRadius: '16px',
          }}
        >
          <h2 style={{ fontSize: '18px', fontWeight: 600, color: '#1d1d1f', margin: '0 0 16px' }}>
            About {longName ?? data.ticker ?? symbol}
          </h2>

          {description && (
            <div style={{ margin: '0 0 20px' }}>
              <p style={{
                fontSize: '14px', lineHeight: 1.75, color: 'var(--text-primary)', margin: 0,
                ...(aboutExpanded ? {} : {
                  display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                }),
              }}>
                {description}
              </p>
              <button
                onClick={() => setAboutExpanded(v => !v)}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '4px',
                  marginTop: '8px', padding: 0, background: 'none', border: 'none', cursor: 'pointer',
                  fontSize: '13px', fontWeight: 500, color: 'var(--brand)',
                }}
              >
                {aboutExpanded ? 'Read less' : 'Read more'}
                <IconChevronDown
                  size={14}
                  stroke={2}
                  style={{ transition: 'transform 0.15s ease', transform: aboutExpanded ? 'rotate(180deg)' : 'none' }}
                />
              </button>
            </div>
          )}

          {(sector || industry || website || employees) && (
            <div style={{
              display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px',
              borderTop: '1px solid rgba(0,0,0,0.06)', paddingTop: '20px',
            }}>
              {sector && <InfoPill label="Sector">{sector}</InfoPill>}
              {industry && <InfoPill label="Industry">{industry}</InfoPill>}
              {employees && <InfoPill label="Employees">{employees.toLocaleString()}</InfoPill>}
              {website && (
                <InfoPill label="Website">
                  <a
                    href={website}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: 'var(--brand)', textDecoration: 'none' }}
                    onMouseEnter={(e) => { e.currentTarget.style.textDecoration = 'underline'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.textDecoration = 'none'; }}
                  >
                    {website.replace(/^https?:\/\//, '')}
                  </a>
                </InfoPill>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function BackBtn({ navigate }) {
  return (
    <button
      onClick={() => navigate(-1)}
      style={{
        background: 'none',
        border:     'none',
        cursor:     'pointer',
        padding:    0,
        color:      '#6e6e73',
        fontSize:   '14px',
        display:    'flex',
        alignItems: 'center',
        gap:        '6px',
      }}
      onMouseEnter={(e) => { e.currentTarget.style.opacity = '0.6'; }}
      onMouseLeave={(e) => { e.currentTarget.style.opacity = '1'; }}
    >
      &#8592; Back
    </button>
  );
}
