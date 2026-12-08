export function securityHeaders() {
  return {
    "content-security-policy":
      "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "x-frame-options": "DENY",
    "cache-control": "no-store",
  };
}
export function createRateLimiter({
  limit = 60,
  windowMs = 60000,
  maxKeys = 10000,
  clock = Date.now,
} = {}) {
  const entries = new Map();
  return (key) => {
    const now = clock();
    let e = entries.get(key);
    if (!e || now >= e.until) {
      if (entries.size >= maxKeys && !entries.has(key)) {
        for (const [k, v] of entries) if (now >= v.until) entries.delete(k);
        if (entries.size >= maxKeys) return false;
      }
      e = { count: 0, until: now + windowMs };
      entries.set(key, e);
    }
    return ++e.count <= limit;
  };
}
