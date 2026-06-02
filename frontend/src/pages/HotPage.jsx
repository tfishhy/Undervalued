import { useApi } from '@/hooks/useApi';
import TickerGrid from '@/components/TickerGrid';

export default function HotPage() {
  const { data, loading } = useApi('/hot');

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>
          Hot Tickers
        </h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
          Stocks that Reddit is talking about the most right now, paired with real price movement. These are the names getting the most attention today.
        </p>
      </div>

      <TickerGrid
        tickers={data}
        loading={loading}
        emptyMessage="No hot tickers from the latest run yet."
      />
    </div>
  );
}
