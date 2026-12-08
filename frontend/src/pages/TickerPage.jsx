import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useApi } from '@/hooks/useApi';
import { Change, Confidence, CountUp, Corners, Empty, SectionHead, Sentiment, SignalTag, SkeletonRows } from '@/lib/ui';
import { compact, money, num, pct, times } from '@/lib/format';

const TIMEFRAMES = [
  { label: '1D', interval: '5' },
  { label: '5D', interval: '15' },
  { label: '1M', interval: 'D' },
  { label: '6M', interval: 'W' },
  { label: '1Y', interval: 'M' },
];

const SIGNAL_WORDS = { confirmed: 'Confirmed', emerging: 'Emerging', faded: 'Faded' };
const BUCKETS = { hot: 'Hot', slept_on: 'Slept-on', hidden_gem: 'Hidden gem', up_and_coming: 'Up & coming' };

function Back() {
  const navigate = useNavigate();
  return (
    <button type="button" className="link back" style={{ background: 'none', border: 0, cursor: 'pointer' }}
      onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}>
      <span aria-hidden>←</span> Back
    </button>
  );
}

function Chart({ symbol }) {
  const [tf, setTf] = useState(2);
  const interval = TIMEFRAMES[tf].interval;
  const src = `https://s.tradingview.com/widgetembed/?symbol=${encodeURIComponent(symbol)}&interval=${interval}&theme=light&style=3&locale=en&hide_top_toolbar=1&hide_legend=1&hide_side_toolbar=1&allow_symbol_change=0&save_image=0&calendar=0&news=0&studies=[]`;

  return (
    <div className="chart">
      <Corners ink />
      <div className="chart__bar">
        <span className="mono" style={{ fontSize: 12, color: 'var(--muted)', letterSpacing: '0.06em' }}>{symbol} · {TIMEFRAMES[tf].label}</span>
        <div className="words" role="group" aria-label="Timeframe">
          {TIMEFRAMES.map((t, i) => (
            <button key={t.label} type="button" className="word" aria-pressed={i === tf} onClick={() => setTf(i)}>{t.label}</button>
          ))}
        </div>
      </div>
      <div className="chart__frame">
        <iframe key={interval} src={src} title={`${symbol} price chart`} loading="lazy" />
      </div>
    </div>
  );
}

function Facts({ rows }) {
  return (
    <dl className="facts">
      {rows.filter((r) => r && r.value != null && r.value !== '—').map((r) => (
        <div key={r.label}>
          <dt>{r.label}</dt>
          <dd>{r.value}{r.note && <small>{r.note}</small>}</dd>
        </div>
      ))}
    </dl>
  );
}

function About({ name, description, sector, industry, employees, website }) {
  const [open, setOpen] = useState(false);
  if (!description && !sector) return null;
  return (
    <section className="section">
      <SectionHead eyebrow="The company" light="about" heavy={name} />
      <div className="detail" style={{ marginTop: 0 }}>
        <div>
          {description && (
            <>
              <p className={`about__text${open ? '' : ' is-clamped'}`}>{description}</p>
              <button type="button" className="more" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
                {open ? 'read less' : 'read more'} <span className={`plus${open ? ' is-open' : ''}`} aria-hidden />
              </button>
            </>
          )}
        </div>
        <Facts rows={[
          { label: 'Sector', value: sector },
          { label: 'Industry', value: industry },
          { label: 'Employees', value: employees ? Number(employees).toLocaleString() : null },
          website && { label: 'Website', value: <a className="textlink" href={website} target="_blank" rel="noopener noreferrer">{website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}</a> },
        ]} />
      </div>
    </section>
  );
}

export default function TickerPage() {
  const { symbol: raw } = useParams();
  const symbol = raw.toUpperCase();
  const { data, loading, error } = useApi(`/ticker/${symbol}`);
  const { data: live, loading: liveL } = useApi(`/price/${symbol}`);
  const { data: spy } = useApi('/price/SPY');

  // the headline is drawn at once from the address, so a clicked symbol has somewhere to land
  if (loading) {
    return (
      <div className="page">
        <Back />
        <header className="page-head">
          <p className="eyebrow">Loading</p>
          <div className="quote">
            <h1 className="display" style={{ textTransform: 'none' }}>
              <b className="sym-hero" style={{ viewTransitionName: 'ticker-sym' }}>{symbol}</b>
            </h1>
          </div>
        </header>
        <div className="section" style={{ marginTop: 48 }}><SkeletonRows rows={5} /></div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="page">
        <Back />
        <Empty title={`No data for ${symbol}`}>This ticker hasn't shown up in a recent scan, or the backend is offline.</Empty>
      </div>
    );
  }

  const yahooOnly = data.source === 'yahoo';
  const price = num(live?.price);
  const change = num(live?.change24h) ?? num(data.change24h);
  const spyChange = num(spy?.change24h);
  const vsMarket = change !== null && spyChange !== null ? change - spyChange : null;
  const pick = data.convergencePick;
  const signalType = data.signalType
    ?? (data.inYahooGainers && data.inYahooMostActive ? 'both' : data.inYahooGainers ? 'day_gainer' : data.inYahooMostActive ? 'most_active' : null);
  const name = live?.longName;

  return (
    <div className="page">
      <Back />

      <header className="page-head rise">
        <p className="eyebrow">{name ?? (yahooOnly ? 'Market signal' : 'Reddit ticker')}{BUCKETS[data.bucket] ? ` · ${BUCKETS[data.bucket]}` : ''}</p>
        <div className="quote">
          <h1 className="display" style={{ textTransform: 'none' }}>
            <b className="sym-hero" style={{ viewTransitionName: 'ticker-sym' }}>{symbol}</b>{price !== null && <> <CountUp value={price} format={money} duration={900} /></>}
          </h1>
          <Change value={change} />
        </div>
        <div className="meta">
          <Sentiment value={data.sentiment} />
          <SignalTag type={signalType} />
          {num(data.relativeVolume) !== null && <span className="tag">{num(data.relativeVolume).toFixed(1)}x vol</span>}
          {SIGNAL_WORDS[data.signal?.toLowerCase()] && <span className="tag tag--accent">{SIGNAL_WORDS[data.signal.toLowerCase()]}</span>}
          {pick && <span className="tag tag--solid">Claude's pick</span>}
        </div>
      </header>

      <div className="detail">
        <Chart symbol={symbol} />
        <Facts rows={[
          { label: 'Price', value: liveL ? '…' : money(price) },
          { label: 'Today', value: <Change value={change} />, note: vsMarket !== null ? `${pct(vsMarket)} vs S&P 500` : null },
          !yahooOnly && { label: 'Reddit mentions', value: data.mentionCount ?? 0 },
          { label: 'Volume vs usual', value: num(data.relativeVolume) !== null ? times(data.relativeVolume) : null },
          { label: 'Volume', value: liveL ? '…' : compact(live?.volume) },
          { label: 'Company value', value: liveL ? '…' : compact(live?.marketCap ?? data.marketCap, '$') },
        ]} />
      </div>

      {(pick || data.summary) && (
        <section className="section">
          <SectionHead eyebrow="Analysis" light="claude's" heavy="take" />
          <div className="split">
            {data.summary && (
              <div className="callout">
                <p className="eyebrow">What Reddit is saying</p>
                <p className="prose">{data.summary}</p>
                {data.keyTheme && <p style={{ marginTop: 12, color: 'var(--muted)' }}>Theme: {data.keyTheme}</p>}
              </div>
            )}
            {pick && (
              <div className="callout" style={{ borderLeftColor: 'var(--accent)' }}>
                <p className="eyebrow" style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                  <span>Pick · {pick.signalType}</span> <Confidence level={pick.confidence} />
                </p>
                <p className="prose">{pick.reason}</p>
              </div>
            )}
          </div>
        </section>
      )}

      {yahooOnly && (
        <div className="note" style={{ marginTop: 40 }}>No Reddit coverage yet. This one is here because of what it did on the tape.</div>
      )}

      {!yahooOnly && (
        <section className="section">
          <SectionHead
            eyebrow={`${data.posts?.length ?? 0} posts this scan`}
            light="on"
            heavy="reddit"
            action={<a className="link" href={`https://www.reddit.com/search/?q=${encodeURIComponent(symbol)}&type=link&sort=top`} target="_blank" rel="noopener noreferrer">Search Reddit <span className="link__arrow" aria-hidden>↗</span></a>}
          />
          {data.posts?.length ? (
            <div className="posts">
              {data.posts.slice(0, 12).map((p, i) => (
                <a key={p.redditId ?? i} href={p.url} target="_blank" rel="noopener noreferrer" className="post">
                  <span className="post__sub">r/{p.subreddit}</span>
                  <span className="post__title">{p.title}</span>
                  <span className="post__stats">{(p.upvotes ?? 0).toLocaleString()} ▲ · {(p.numComments ?? 0).toLocaleString()} comments</span>
                </a>
              ))}
            </div>
          ) : <Empty title="No posts found">Nothing in this scan mentioned {symbol} by name.</Empty>}
        </section>
      )}

      {!liveL && <About name={name ?? symbol} description={live?.description} sector={live?.sector} industry={live?.industry} employees={live?.employees} website={live?.website} />}

      <div style={{ marginTop: 56 }}><Link to="/hot" className="link">More hot tickers <span className="link__arrow" aria-hidden>→</span></Link></div>
    </div>
  );
}
