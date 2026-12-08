import { useRef } from 'react';
import { useFlip } from '@/lib/motion';
import { Arrow, Change, Confidence, Meter, Sentiment, SignalTag, VolumeTag, TickerLink, pickMeaning } from '@/lib/ui';
import { compact, money, num, times } from '@/lib/format';

const pad = (i) => String(i + 1).padStart(2, '0');

/** Reddit tickers: name and sentiment, Claude's summary, mentions, move. */
export function FeedTable({ rows, showVolume = false }) {
  const max = Math.max(1, ...rows.map((t) => num(t.mentionCount) ?? 0));
  const box = useRef(null);
  // when the sort changes, rows glide to their new places
  useFlip(box, rows.map((t) => t.ticker).join());
  return (
    <div className="table t-feed" role="table" ref={box}>
      <div className="thead" role="row">
        <span className="c-idx">#</span>
        <span>Ticker</span>
        <span className="c-text">What people are saying</span>
        <span className="c-mentions">Reddit mentions</span>
        <span className="r">Today</span>
        <span className="c-go" />
      </div>
      {rows.map((t, i) => (
        <TickerLink key={t.ticker} ticker={t.ticker} className="trow" role="row" data-flip={t.ticker}>
          <span className="trow__idx c-idx">{pad(i)}</span>
          <span className="tk">
            <span className="tk__sym">{t.ticker}</span>
            <Sentiment value={t.sentiment} />
          </span>
          <span className={`trow__text c-text${t.summary ? '' : ' trow__text--muted'}`}>
            {t.summary ?? 'No summary from this scan.'}
          </span>
          <span className="trow__mentions c-mentions">
            <span>{t.mentionCount ?? 0} mentions{showVolume && num(t.relativeVolume) !== null ? ` · ${times(t.relativeVolume)} usual volume` : ''}</span>
            <Meter value={t.mentionCount} max={max} />
          </span>
          <span className="r"><Change value={t.change24h} /></span>
          <Arrow />
        </TickerLink>
      ))}
    </div>
  );
}

/** A narrow list: ticker, sentiment, move. Used side by side on Today. */
export function ShortTable({ rows }) {
  return (
    <div className="table t-short" role="table">
      {rows.map((t, i) => (
        <TickerLink key={t.ticker} ticker={t.ticker} className="trow" role="row">
          <span className="trow__idx c-idx">{pad(i)}</span>
          <span className="tk" style={{ gridAutoFlow: 'column', alignItems: 'center', gap: 14, justifyContent: 'start' }}>
            <span className="tk__sym">{t.ticker}</span>
            <Sentiment value={t.sentiment} />
          </span>
          <span className="r" style={{ fontSize: 13, color: 'var(--muted)' }}>
            {num(t.relativeVolume) !== null ? `${times(t.relativeVolume)} volume` : `${t.mentionCount ?? 0} mentions`}
          </span>
          <span className="r"><Change value={t.change24h} /></span>
          <Arrow />
        </TickerLink>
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
        <span className="c-signal">Why it's here</span>
        <span className="r c-price">Price</span>
        <span>Volume vs usual</span>
        <span className="r c-cap">Company value</span>
        <span className="r">Today</span>
        <span className="c-go" />
      </div>
      {rows.map((s, i) => (
        <TickerLink key={s.ticker} ticker={s.ticker} className="trow" role="row">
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
        </TickerLink>
      ))}
    </div>
  );
}

/** Claude's picks: a sheet of numbered cells. */
export function PickCards({ picks, columns }) {
  return (
    <div className="cards" style={columns ? { '--cn': columns } : undefined}>
      {picks.map((p, i) => (
        <TickerLink key={p.ticker} ticker={p.ticker} className="card">
          <div className="card__top">
            <span className="card__no">№ {pad(i)}</span>
            <span className="eyebrow">{p.signalType}</span>
          </div>
          {pickMeaning(p.signalType) && <p className="card__meaning">{pickMeaning(p.signalType)}</p>}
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
        </TickerLink>
      ))}
    </div>
  );
}
