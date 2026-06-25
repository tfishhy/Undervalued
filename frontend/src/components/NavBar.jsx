import { useState } from 'react';
import { NavLink } from 'react-router-dom';

const links = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/hot', label: 'Hot' },
  { to: '/slept-on', label: 'Slept-On' },
  { to: '/gems', label: 'Gems' },
  { to: '/sim', label: 'Sim' },
  { to: '/recap', label: 'Recap' },
];

function NavItem({ to, label, end }) {
  const [hovered, setHovered] = useState(false);

  return (
    <NavLink
      to={to}
      end={end}
      style={({ isActive }) => ({
        display:        'inline-block',
        padding:        '6px 12px',
        borderRadius:   '8px',
        fontSize:       '13.5px',
        fontWeight:     500,
        textDecoration: 'none',
        color:      isActive ? '#6366f1' : hovered ? '#1d1d1f' : '#6e6e73',
        background: isActive ? 'rgba(99,102,241,0.08)' : hovered ? 'rgba(0,0,0,0.05)' : 'transparent',
        transition: 'background 0.12s, color 0.12s',
      })}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {label}
    </NavLink>
  );
}

export default function NavBar() {
  return (
    <header
      className="sticky top-0 z-50 backdrop-blur-md"
      style={{
        background:   'rgba(247,247,245,0.92)',
        borderBottom: '0.5px solid rgba(0,0,0,0.06)',
      }}
    >
      <div className="mx-auto flex max-w-[1400px] items-center justify-between px-10 py-3">
        <span style={{ fontSize: '17px', fontWeight: 700, color: '#1d1d1f', letterSpacing: '-0.02em', fontFamily: 'var(--font-heading)' }}>
          Undervalued
        </span>

        <nav style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
          {links.map(({ to, label, end }) => (
            <NavItem key={to} to={to} label={label} end={end} />
          ))}
        </nav>
      </div>
    </header>
  );
}
