// Shared pieces every page is built from. Styling lives in styles.css.
import { Link } from 'react-router-dom';
import { num, pct } from './format';

/** Headline with light words and one heavy word: <Headline light="what reddit's" heavy="watching" /> */
export function Headline({ light, heavy, as: Tag = 'h1', className = 'display' }) {
  return (
    <Tag className={className}>
      {light && <>{light} </>}<b>{heavy}</b>
    </Tag>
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
    <Link to={to} className="link">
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
