const hits = new Map<string, number[]>();

/** Sliding window limiter. Returns seconds to wait when the limit is hit, else 0. */
export function rateLimit(key: string, limit: number, windowMs = 60_000, now = Date.now()): number {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return Math.max(1, Math.ceil((windowMs - (now - (recent[0] ?? now))) / 1000));
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  }
  return 0;
}

export function resetRateLimit(): void {
  hits.clear();
}
