/** Tiny in-memory TTL + LRU cache. One per process; fine for a single Node server. */
export class TtlCache<V> {
  private map = new Map<string, { value: V; expires: number }>();
  constructor(private maxEntries = 500) {}

  get(key: string): V | undefined {
    const hit = this.map.get(key);
    if (!hit) return undefined;
    if (hit.expires < Date.now()) {
      this.map.delete(key);
      return undefined;
    }
    // Refresh recency
    this.map.delete(key);
    this.map.set(key, hit);
    return hit.value;
  }

  set(key: string, value: V, ttlMs: number) {
    this.map.delete(key);
    this.map.set(key, { value, expires: Date.now() + ttlMs });
    while (this.map.size > this.maxEntries) {
      this.map.delete(this.map.keys().next().value!);
    }
  }
}

/** Cache an async result, sharing one in-flight request between concurrent callers. */
export function memoize<V>(cache: TtlCache<Promise<V>>, key: string, ttlMs: number, load: () => Promise<V>): Promise<V> {
  const hit = cache.get(key);
  if (hit) return hit;
  const p = load();
  cache.set(key, p, ttlMs);
  // Don't cache failures.
  p.catch(() => cache.set(key, p, 0));
  return p;
}
