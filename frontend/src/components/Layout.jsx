import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router-dom';
import { useApi } from '@/hooks/useApi';
import { nextRun, pct, num } from '@/lib/format';
import { startReveal } from '@/lib/motion';
import { TickerLink } from '@/lib/ui';

const LINKS = [
  { to: '/', label: 'Today', end: true },
  { to: '/hot', label: 'Trending' },
  { to: '/slept-on', label: 'Overlooked' },
  { to: '/gems', label: 'Deep dives' },
  { to: '/recap', label: 'Recap' },
  { to: '/sim', label: 'Simulator' },
];

/** A blue bar under the current page's link that slides to the next one. */
function useNavIndicator(navRef, pathname) {
  const [bar, setBar] = useState(null);
  useLayoutEffect(() => {
    const measure = () => {
      const active = navRef.current?.querySelector('a.active');
      setBar(active ? { x: active.offsetLeft, w: active.offsetWidth } : null);
    };
    measure();
    document.fonts?.ready.then(measure);
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [navRef, pathname]);
  return bar;
}

function TopBar() {
  const next = nextRun();
  const navRef = useRef(null);
  const { pathname } = useLocation();
  const bar = useNavIndicator(navRef, pathname);

  return (
    <header className="topbar">
      <Link to="/" viewTransition className="wordmark" aria-label="Undervalued, home">under<b>valued</b></Link>
      <nav className="nav" aria-label="Main" ref={navRef}>
        {LINKS.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.end} viewTransition className={({ isActive }) => (isActive ? 'active' : undefined)}>
            {l.label}
          </NavLink>
        ))}
        <span
          className="nav__bar"
          aria-hidden
          style={bar ? { transform: `translateX(${bar.x}px)`, width: bar.w, opacity: 1 } : { opacity: 0 }}
        />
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

/** The blue band: everything the last scan touched, moving left. */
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
          <TickerLink key={`${t.ticker}-${i}`} ticker={t.ticker} className="tape__item" tabIndex={i < items.length ? 0 : -1} aria-hidden={i >= items.length}>
            <b>{t.ticker}</b> <span>{pct(t.change24h)}</span>
          </TickerLink>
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
  const mainRef = useRef(null);

  // each page's content rises in as it scrolls into view
  useEffect(() => startReveal(mainRef.current), [pathname]);

  return (
    <>
      <a href="#main" className="sr-only">Skip to content</a>
      <TopBar />
      <Tape />
      <main id="main" key={pathname} ref={mainRef}>
        <Outlet />
      </main>
      <Footer />
      <ScrollRestoration />
    </>
  );
}
