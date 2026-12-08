// Shared pieces every page is built from. Styling lives in styles.css.
import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { num, pct } from './format';
import { useCountUp } from './motion';
import { prefetch } from '@/hooks/useApi';

/**
 * Headline with light words and one heavy word: <Headline light="what reddit's" heavy="watching" />
 * Page headlines rise in word by word from behind a mask.
 */
export function Headline({ light, heavy, as: Tag = 'h1', className = 'display' }) {
  if (Tag !== 'h1') {
    return <Tag className={className}>{light && <>{light} </>}<b>{heavy}</b></Tag>;
  }
  const words = [...(light ? light.split(' ') : []).map((w) => [w, false]), [heavy, true]];
  return (
    <Tag className={`${className} words-in`} aria-label={`${light ? `${light} ` : ''}${heavy}`}>
      {words.map(([w, strong], i) => (
        <Fragment key={i}>
          <span className="w" aria-hidden style={{ '--w': i }}><span>{strong ? <b>{w}</b> : w}</span></span>
          {i < words.length - 1 && ' '}
        </Fragment>
      ))}
    </Tag>
  );
}

/** A number that counts up when it first appears. `format` turns the running value into text. */
export function CountUp({ value, format = (v) => Math.round(v).toLocaleString(), duration }) {
  const n = num(value);
  const shown = useCountUp(n, duration);
  if (n === null) return '—';
  return <span className="num">{format(shown)}</span>;
}

/**
 * A link to a ticker's page. On click, its symbol is named for the view transition, so the
 * symbol flies from the list into the big headline on the next page.
 */
export function TickerLink({ ticker, children, className, onClick, ...rest }) {
  const warm = () => prefetch(`/ticker/${ticker}`);
  return (
    <Link
      onPointerEnter={warm}
      onFocus={warm}
      to={`/ticker/${ticker}`}
      viewTransition
      className={className}
      onClick={(e) => {
        document.querySelectorAll('.vt-sym').forEach((el) => { el.style.viewTransitionName = ''; el.classList.remove('vt-sym'); });
        const t = e.currentTarget;
        const sym = t.matches('.feature__sym, .inline-tk') ? t : t.querySelector('.tk__sym, b');
        if (sym) { sym.style.viewTransitionName = 'ticker-sym'; sym.classList.add('vt-sym'); }
        onClick?.(e);
      }}
      {...rest}
    >
      {children}
    </Link>
  );
}

export function PageHead({ eyebrow, light, heavy, lede, aside }) {
  return (
    <header className="page-head rise">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <div className="page-head__row">
        <Headline light={light} heavy={heavy} />
        {aside}
      </div>
      {lede && <p className="lede">{lede}</p>}
    </header>
  );
}

export function SectionHead({ eyebrow, light, heavy, lede, action, id }) {
  return (
    <div className="section-head" id={id}>
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <Headline as="h2" className="title" light={light} heavy={heavy} />
        {lede && <p className="section-head__lede">{lede}</p>}
      </div>
      {action}
    </div>
  );
}

export function MoreLink({ to, children }) {
  return (
    <Link to={to} viewTransition className="link">
      {children} <span className="link__arrow" aria-hidden>→</span>
    </Link>
  );
}

export function Change({ value, digits }) {
  const n = num(value);
  const dir = n === null || n === 0 ? 'flat' : n > 0 ? 'up' : 'down';
  return <span className={`chg chg--${dir}`}>{pct(n, digits)}</span>;
}

export function Sentiment({ value }) {
  const key = value?.toLowerCase();
  if (!key) return null;
  return <span className={`senti senti--${key}`}>{key}</span>;
}

export function Confidence({ level = 1, of = 3 }) {
  const n = Math.max(0, Math.min(of, num(level) ?? 1));
  return (
    <span className="conf" title={`Confidence ${n} of ${of}`} aria-label={`Confidence ${n} of ${of}`}>
      {Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}
    </span>
  );
}

export function Meter({ value, max }) {
  const n = num(value) ?? 0;
  const w = max ? Math.max(0, Math.min(1, n / max)) : 0;
  return <div className="meter" aria-hidden><i style={{ width: `${w * 100}%` }} /></div>;
}

export const SIGNAL_LABELS = {
  top_gainer: 'Top gainer',
  day_gainer: 'Top gainer',
  most_active: 'Most active',
  both: 'Gainer + active',
};

export function SignalTag({ type }) {
  if (!type) return null;
  const label = SIGNAL_LABELS[type?.toLowerCase()] ?? type;
  return <span className={`tag${type === 'both' ? ' tag--accent' : ''}`}>{label}</span>;
}

export function VolumeTag({ value }) {
  const n = num(value);
  if (n === null) return <span className="tag">Reddit only</span>;
  return <span className={`tag${n >= 3 ? ' tag--solid' : ''}`}>{n.toFixed(1)}x vol</span>;
}

export function Arrow() {
  return (
    <svg className="trow__go c-go" viewBox="0 0 14 14" aria-hidden>
      <path d="M1 7h11M8 3l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function Corners({ ink }) {
  return <span className={`corners${ink ? ' corners--ink' : ''}`} aria-hidden><i /><i /><i /><i /></span>;
}

export function Empty({ title, children, action }) {
  return (
    <div className="empty">
      <p className="empty__title">{title}</p>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function SkeletonRows({ rows = 6 }) {
  return (
    <div className="sk-rows" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div className="sk-row" key={i}>
          <span className="sk" style={{ width: 56 }} />
          <span className="sk" style={{ width: `${40 + ((i * 17) % 35)}%` }} />
          <span className="sk" style={{ width: 60, marginLeft: 'auto' }} />
        </div>
      ))}
    </div>
  );
}

export function PageLoading() {
  return (
    <div className="page">
      <div className="page-head">
        <span className="sk" style={{ display: 'block', width: 160, height: 12, marginBottom: 22 }} />
        <span className="sk" style={{ display: 'block', width: 'min(560px, 80%)', height: 64 }} />
      </div>
      <div className="section"><SkeletonRows /></div>
    </div>
  );
}

/** What each of Claude's pick types means, in plain words. */
export const PICK_MEANINGS = {
  convergence: 'Reddit buzz and the price move agree',
  'hidden momentum': 'Moving hard with almost no Reddit buzz',
  'early signal': 'Chatter is just starting to build',
  contrarian: 'Reddit and the price disagree',
  'genuine dd': 'Backed by a well-researched post',
};
export const pickMeaning = (type) => PICK_MEANINGS[type?.toLowerCase()] ?? null;

/** A one-line key to the symbols used in the lists below it. */
export function Key({ mood = true, confidence = false, volume = false }) {
  return (
    <div className="key" aria-label="How to read this">
      {mood && (
        <span>
          Mood of the posts:{' '}
          <span className="senti senti--bullish">bullish</span>
          <span className="senti senti--bearish">bearish</span>
          <span className="senti senti--mixed">mixed</span>
          <span className="senti senti--neutral">neutral</span>
        </span>
      )}
      {confidence && <span><Confidence level={2} /> How sure Claude is, out of 3</span>}
      {volume && <span><b className="num">3.0×</b> Trading three times its usual volume</span>}
    </div>
  );
}

/** How the app works, in three steps. */
export function HowItWorks() {
  const steps = [
    ['Scan', 'Every weekday at 8:30 am and 5:00 pm ET we pull the top posts from six investing subreddits.'],
    ['Check', 'Each stock mentioned is matched with its price and trading volume from Yahoo Finance.'],
    ['Read', 'Claude reads the posts, judges the mood, and flags where the talk and the price line up.'],
  ];
  return (
    <ol className="steps" aria-label="How it works">
      {steps.map(([title, text], i) => (
        <li key={title}>
          <span className="steps__no">{String(i + 1).padStart(2, '0')}</span>
          <b>{title}</b>
          <p>{text}</p>
        </li>
      ))}
    </ol>
  );
}
