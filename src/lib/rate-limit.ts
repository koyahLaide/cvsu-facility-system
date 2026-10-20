// Lightweight in-memory sliding-window rate limiter for abuse-prone
// endpoints (registration spam, AI chatbot cost). State is per server
// process: perfect for the standalone/bun deployment this app ships with;
// on serverless (Vercel) it degrades to per-isolated-instance limits, which
// still blunts casual abuse. Swap the Map for Upstash/Redis if strict
// global limits are ever needed.
const buckets = new Map<string, number[]>()
const MAX_BUCKETS = 10000 // cap memory if someone sprays unique keys

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now()
  const cutoff = now - windowMs

  let hits = buckets.get(key)
  if (!hits) {
    if (buckets.size >= MAX_BUCKETS) {
      // Drop the oldest window wholesale rather than growing unbounded.
      for (const [k, v] of buckets) {
        if (v.length === 0 || v[v.length - 1] < cutoff) buckets.delete(k)
        if (buckets.size < MAX_BUCKETS / 2) break
      }
    }
    hits = []
    buckets.set(key, hits)
  }

  // Prune expired hits for this key.
  while (hits.length > 0 && hits[0] < cutoff) hits.shift()

  if (hits.length >= limit) return false
  hits.push(now)
  return true
}

// Best-effort caller key: endpoint + client IP (x-forwarded-for when behind
// a proxy, else the socket address).
export function clientKey(ip: string | null, endpoint: string): string {
  return `${endpoint}:${ip ?? 'unknown'}`
}
