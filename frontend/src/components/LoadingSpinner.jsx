import { Skeleton } from '@/components/ui/skeleton';

export default function LoadingSpinner() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-20">
      <div className="flex flex-col gap-3 w-64">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-3/5" />
      </div>
      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
        Loading…
      </p>
    </div>
  );
}
