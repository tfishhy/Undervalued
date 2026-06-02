import LoadingSpinner from './LoadingSpinner';
import EmptyState from './EmptyState';
import TickerCard from './TickerCard';

export default function TickerGrid({ tickers, loading, emptyMessage = 'No tickers found.' }) {
  if (loading) return <LoadingSpinner />;

  if (!tickers || tickers.length === 0) {
    return <EmptyState title="Nothing here yet" message={emptyMessage} />;
  }

  const maxMentions = Math.max(...tickers.map((t) => t.mentionCount ?? 0), 1);

  return (
    <div className="flex flex-col gap-2">
      {tickers.map((ticker) => (
        <TickerCard
          key={ticker.ticker}
          {...ticker}
          maxMentions={maxMentions}
        />
      ))}
    </div>
  );
}
