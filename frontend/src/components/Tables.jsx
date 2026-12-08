import { Link } from 'react-router-dom';
import { Arrow, Change, Confidence, Meter, Sentiment, SignalTag, VolumeTag } from '@/lib/ui';
import { compact, money, num, times } from '@/lib/format';

const pad = (i) => String(i + 1).padStart(2, '0');

/** Reddit tickers: name and sentiment, Claude's summary, mentions, move. */
export function FeedTable({ rows, showVolume = false }) {
  const max = Math.max(1, ...rows.map((t) => num(t.mentionCount) ?? 0));
  return (
    <div className="table t-feed" role="table">
      <div className="thead" role="row">
        <span className="c-idx">#</span>
        <span>Ticker</span>
        <span className="c-text">What people are saying</span>
        <span className="c-mentions">Mentions</span>
        <span className="r">Day</span>
        <span className="c-go" />
      </div>
      {rows.map((t, i) => (
        <Link key={t.ticker} to={`/ticker/${t.ticker}`} className="trow" role="row">
          <span className="trow__idx c-idx">{pad(i)}</span>
          <span className="tk">
            <span className="tk__sym">{t.ticker}</span>
            <Sentiment value={t.sentiment} />
          </span>
          <span className={`trow__text c-text${t.summary ? '' : ' trow__text--muted'}`}>
            {t.summary ?? 'No summary from this scan.'}
          </span>
          <span className="trow__mentions c-mentions">
            <span>{t.mentionCount ?? 0} mentions{showVolume && num(t.relativeVolume) !== null ? ` · ${times(t.relativeVolume)} vol` : ''}</span>
            <Meter value={t.mentionCount} max={max} />
          </span>
          <span className="r"><Change value={t.change24h} /></span>
          <Arrow />
        </Link>
      ))}
    </div>
  );
}

/** A narrow list: ticker, sentiment, move. Used side by side on Today. */
export function ShortTable({ rows }) {
  return (
    <div className="table t-short" role="table">
      {rows.map((t, i) => (
        <Link key={t.ticker} to={`/ticker/${t.ticker}`} className="trow" role="row">
          <span className="trow__idx c-idx">{pad(i)}</span>
          <span className="tk" style={{ gridAutoFlow: 'column', alignItems: 'center', gap: 14, justifyContent: 'start' }}>
            <span className="tk__sym">{t.ticker}</span>
            <Sentiment value={t.sentiment} />
          </span>
          <span className="r" style={{ fontSize: 13, color: 'var(--muted)' }}>
            {num(t.relativeVolume) !== null ? `${times(t.relativeVolume)} vol` : `${t.mentionCount ?? 0} ment.`}
          </span>
          <span className="r"><Change value={t.change24h} /></span>
          <Arrow />
        </Link>
      ))}
    </div>
  );
}

/** Yahoo Finance screener rows. */
export function MarketTable({ rows }) {
  const max = Math.max(1, ...rows.map((s) => num(s.relativeVolume) ?? 0));
  return (
    <div className="table t-market" role="table">
      <div className="thead" role="row">
        <span className="c-idx">#</span>
        <span>Ticker</span>
        <span className="c-signal">Signal</span>
        <span className="r c-price">Price</span>
        <span>Rel. volume</span>
        <span className="r c-cap">Mkt cap</span>
        <span className="r">Day</span>
        <span className="c-go" />
      </div>
      {rows.map((s, i) => (
        <Link key={s.ticker} to={`/ticker/${s.ticker}`} className="trow" role="row">
          <span className="trow__idx c-idx">{pad(i)}</span>
          <span className="tk"><span className="tk__sym">{s.ticker}</span></span>
          <span className="c-signal"><SignalTag type={s.signalType} /></span>
          <span className="r num c-price">{money(s.price)}</span>
          <span className="trow__mentions">
            <span>{times(s.relativeVolume)}</span>
            <Meter value={s.relativeVolume} max={max} />
          </span>
          <span className="r num c-cap" style={{ color: 'var(--ink-2)' }}>{compact(s.marketCap, '$')}</span>
          <span className="r"><Change value={s.change24h} /></span>
          <Arrow />
        </Link>
      ))}
    </div>
  );
}

/** Claude's picks: a sheet of numbered cells. */
export function PickCards({ picks, columns }) {
  return (
    <div className="cards" style={columns ? { '--cn': columns } : undefined}>
      {picks.map((p, i) => (
        <Link key={p.ticker} to={`/ticker/${p.ticker}`} className="card">
          <div className="card__top">
            <span className="card__no">№ {pad(i)}</span>
            <span className="eyebrow">{p.signalType}</span>
          </div>
          <div className="card__sym">
            <span className="tk__sym">{p.ticker}</span>
            <Change value={p.change24h} />
          </div>
          <p className="card__text">{p.reason}</p>
          <div className="card__foot">
            <Confidence level={p.confidence} />
            {num(p.relativeVolume) !== null && <VolumeTag value={p.relativeVolume} />}
            {num(p.mentionCount) > 0 && <span>{p.mentionCount} mentions</span>}
          </div>
        </Link>
      ))}
    </div>
  );
}
