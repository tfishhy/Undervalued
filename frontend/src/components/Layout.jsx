import NavBar from './NavBar';

export default function Layout({ children }) {
  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      <NavBar />
      <main className="mx-auto max-w-[1400px] px-10 py-10">{children}</main>
    </div>
  );
}
