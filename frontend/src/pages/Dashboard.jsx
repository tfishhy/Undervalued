import { useApi } from '@/hooks/useApi';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import LoadingSpinner from '@/components/LoadingSpinner';

function StatCard({ title, value, subtitle }) {
  return (
    <Card
      className="border-0 shadow-sm"
      style={{
        background: 'var(--card)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        border: '1px solid var(--border)',
      }}
    >
      <CardHeader className="pb-1">
        <CardTitle
          className="text-xs font-medium uppercase tracking-wide"
          style={{ color: 'var(--text-secondary)' }}
        >
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-3xl font-semibold" style={{ color: 'var(--text-primary)' }}>
          {value ?? '—'}
        </p>
        {subtitle && (
          <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
            {subtitle}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function formatTime(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return iso;
  }
}

export default function Dashboard() {
  const { data, loading, error } = useApi('/today');

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>
          Today's Market Sentiment
        </h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
          {today}
        </p>
      </div>

      {loading && <LoadingSpinner />}

      {error && (
        <div
          className="mb-6 rounded-xl px-4 py-3 text-sm"
          style={{
            background: 'rgba(220,38,38,0.06)',
            color: 'var(--bearish)',
            border: '1px solid rgba(220,38,38,0.15)',
          }}
        >
          Could not load data: {error}
        </div>
      )}

      {!loading && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 mb-10">
            <StatCard
              title="Hot Tickers"
              value={data?.hot ?? (error ? 'N/A' : '—')}
              subtitle="trending mentions"
            />
            <StatCard
              title="Slept-On"
              value={data?.sleptOn ?? (error ? 'N/A' : '—')}
              subtitle="undervalued signals"
            />
            <StatCard
              title="Last Run"
              value={formatTime(data?.completedAt)}
              subtitle={data?.completedAt ? 'analysis completed' : 'awaiting run'}
            />
          </div>

          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Full dashboard coming in next session.
          </p>
        </>
      )}
    </div>
  );
}
