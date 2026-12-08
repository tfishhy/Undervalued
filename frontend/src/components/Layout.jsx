import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useApi } from '@/hooks/useApi';
import { nextRun, pct, num } from '@/lib/format';

const LINKS = [
  { to: '/', label: 'Today', end: true },
  { to: '/hot', label: 'Hot' },
  { to: '/slept-on', label: 'Slept-on' },
  { to: '/gems', label: 'Gems' },
  { to: '/recap', label: 'Recap' },
  { to: '/sim', label: 'Sim' },
];

function TopBar() {
  const next = nextRun();
  return (
    <header className="topbar">
      <Link to="/" className="wordmark" aria-label="Undervalued, home">under<b>valued</b></Link>
      <nav className="nav" aria-label="Main">
        {LINKS.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => (isActive ? 'active' : undefined)}>
            {l.label}
          </NavLink>
        ))}
      </nav>
      {next && (
        <span className="runchip" title={`Next ${next.label} scan ${next.dayLabel} at ${next.when}`}>
          <span className="runchip__dot" aria-hidden />
          <span className="runchip__label">Next scan</span>
          <span>{next.dayLabel === 'today' ? next.when : `${next.dayLabel} ${next.when}`}</span>
        </span>
      )}
    </header>
  );
}

/** The orange band: everything the last scan touched, moving left. */
function Tape() {
  const { data: hot } = useApi('/hot');
  const { data: signals } = useApi('/market-signals');

  const seen = new Set();
  const items = [...(hot ?? []), ...(signals ?? [])]
    .filter((t) => t?.ticker && num(t.change24h) !== null && !seen.has(t.ticker) && seen.add(t.ticker))
    .slice(0, 24);

  if (items.length < 4) return null;
  // the list is drawn twice so the loop is seamless
  const loop = [...items, ...items];
  return (
    <div className="tape" role="marquee" aria-label="Tickers from the latest scan">
      <div className="tape__track">
        {loop.map((t, i) => (
          <Link key={`${t.ticker}-${i}`} to={`/ticker/${t.ticker}`} className="tape__item" tabIndex={i < items.length ? 0 : -1} aria-hidden={i >= items.length}>
            <b>{t.ticker}</b> <span>{pct(t.change24h)}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function Footer() {
  return (
    <footer className="footer dark">
      <p className="footer__mark">under<b>valued</b></p>
      <div className="footer__row">
        <p>6 subreddits <span>■</span> scanned 8:30 am &amp; 5:00 pm et <span>■</span> read by claude</p>
        <p>Not financial advice</p>
      </div>
    </footer>
  );
}

export default function Layout() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return (
    <>
      <a href="#main" className="sr-only">Skip to content</a>
      <TopBar />
      <Tape />
      <main id="main" key={pathname}>
        <Outlet />
      </main>
      <Footer />
    </>
  );
}
