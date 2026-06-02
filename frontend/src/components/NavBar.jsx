import { NavLink } from 'react-router-dom';

const links = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/hot', label: 'Hot' },
  { to: '/slept-on', label: 'Slept-On' },
  { to: '/gems', label: 'Gems' },
  { to: '/recap', label: 'Recap' },
];

export default function NavBar() {
  return (
    <header
      className="sticky top-0 z-50 backdrop-blur-md"
      style={{
        background: 'rgba(245,245,247,0.85)',
        borderBottom: '1px solid var(--border)',
      }}
    >
      <div className="mx-auto flex max-w-[1100px] items-center justify-between px-6 py-3">
        <span className="text-lg font-semibold" style={{ color: 'var(--accent)' }}>
          RedditStocks
        </span>

        <nav className="flex items-center gap-1">
          {links.map(({ to, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                [
                  'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'underline underline-offset-4'
                    : 'hover:text-[var(--accent)]',
                ].join(' ')
              }
              style={({ isActive }) => ({
                color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
              })}
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  );
}
