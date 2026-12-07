import { USER_AGENT } from "./config";

export class UpstreamError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

type Entry = { expires: number; value: unknown };
const store = new Map<string, Entry>();
const inflight = new Map<string, Promise<unknown>>();

/** In-memory TTL cache with request coalescing. Per server instance, so on serverless it is best effort. */
export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = store.get(key);
  if (hit && hit.expires > Date.now()) return hit.value as T;
  const pending = inflight.get(key);
  if (pending) return pending as Promise<T>;
  const p = load()
    .then((value) => {
      store.set(key, { expires: Date.now() + ttlMs, value });
      if (store.size > 500) {
        const oldest = store.keys().next().value;
        if (oldest !== undefined) store.delete(oldest);
      }
      return value;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

export function clearCache(): void {
  store.clear();
  inflight.clear();
}

export interface FetchOptions {
  timeoutMs?: number;
  retries?: number;
}

/** GET a JSON document. The gateway can take a while to wake up, so the default timeout is generous. */
export async function getJson<T>(url: string, opts: FetchOptions = {}): Promise<T> {
  const { timeoutMs = 25000, retries = 1 } = opts;
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { accept: "application/json", "user-agent": USER_AGENT },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) {
        // 4xx will not change on a retry
        if (res.status >= 400 && res.status < 500) throw new UpstreamError(`Upstream answered HTTP ${res.status}`, res.status);
        throw new Error(`HTTP ${res.status}`);
      }
      return (await res.json()) as T;
    } catch (err) {
      lastError = err;
      if (err instanceof UpstreamError) throw err;
    }
  }
  const reason = lastError instanceof Error ? lastError.message : String(lastError);
  throw new UpstreamError(`Upstream is not reachable right now (${reason})`);
}
