import { useEffect, useState } from 'react';

export const API_BASE = import.meta.env.VITE_API_URL ?? '/api';

// Responses are kept for the session, so going back to a page shows its last data at once
// while a fresh copy loads behind it.
const cache = new Map();

export function useApi(endpoint) {
  const [state, setState] = useState(() => {
    const hit = endpoint ? cache.get(endpoint) : undefined;
    return { data: hit ?? null, loading: !hit && !!endpoint, error: null };
  });

  useEffect(() => {
    if (!endpoint) { setState({ data: null, loading: false, error: null }); return undefined; }
    let cancelled = false;
    const hit = cache.get(endpoint);
    setState({ data: hit ?? null, loading: !hit, error: null });

    fetch(`${API_BASE}${endpoint}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json) => {
        cache.set(endpoint, json);
        if (!cancelled) setState({ data: json, loading: false, error: null });
      })
      .catch((err) => {
        if (!cancelled) setState((s) => ({ data: s.data, loading: false, error: err.message }));
      });

    return () => { cancelled = true; };
  }, [endpoint]);

  return state;
}

export function clearApiCache() { cache.clear(); }

/** Start loading an endpoint before it's needed (on hover), so the page it belongs to opens filled. */
const pending = new Set();
export function prefetch(endpoint) {
  if (cache.has(endpoint) || pending.has(endpoint)) return;
  pending.add(endpoint);
  fetch(`${API_BASE}${endpoint}`)
    .then((res) => (res.ok ? res.json() : null))
    .then((json) => { if (json) cache.set(endpoint, json); })
    .catch(() => {})
    .finally(() => pending.delete(endpoint));
}
