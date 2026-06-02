export default function EmptyState({ title = 'Nothing here', message = '' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
      <svg
        className="h-12 w-12 opacity-20"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
        style={{ color: 'var(--text-secondary)' }}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M9.75 9.75l4.5 4.5m0-4.5l-4.5 4.5M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
      <h3 className="text-base font-medium" style={{ color: 'var(--text-primary)' }}>
        {title}
      </h3>
      {message && (
        <p className="max-w-xs text-sm" style={{ color: 'var(--text-secondary)' }}>
          {message}
        </p>
      )}
    </div>
  );
}
