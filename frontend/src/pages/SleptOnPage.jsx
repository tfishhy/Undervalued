import { useApi } from '@/hooks/useApi';
import TickerGrid from '@/components/TickerGrid';

export default function SleptOnPage() {
  const { data, loading } = useApi('/slept-on');

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>
          Slept-On
        </h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
          Big moves Reddit hasn't noticed yet
        </p>
      </div>

      <TickerGrid
        tickers={data}
        loading={loading}
        emptyMessage="No slept-on tickers from the latest run yet."
      />
    </div>
  );
}
