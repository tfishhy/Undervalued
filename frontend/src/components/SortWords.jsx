export function SortWords({ options, value, onChange, label = 'Sort' }) {
  return (
    <div className="words" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" className="word" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function sortTickers(rows, by) {
  const list = [...(rows ?? [])];
  const v = (x, d) => (x == null ? d : x);
  if (by === 'mentions') return list.sort((a, b) => v(b.mentionCount, 0) - v(a.mentionCount, 0));
  if (by === 'up') return list.sort((a, b) => v(b.change24h, -Infinity) - v(a.change24h, -Infinity));
  if (by === 'down') return list.sort((a, b) => v(a.change24h, Infinity) - v(b.change24h, Infinity));
  if (by === 'volume') return list.sort((a, b) => v(b.relativeVolume, 0) - v(a.relativeVolume, 0));
  return list;
}
