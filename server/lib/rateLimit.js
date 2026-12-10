/** Simple in-memory sliding-window rate limiter. */
export class RateLimiter {
  constructor({ windowMs, max }) {
    this.windowMs = windowMs;
    this.max = max;
    this.hits = new Map();
  }

  check(key) {
    const now = Date.now();
    const entry = this.hits.get(key) || [];
    const fresh = entry.filter((time) => now - time < this.windowMs);
    if (fresh.length >= this.max) {
      this.hits.set(key, fresh);
      return false;
    }
    fresh.push(now);
    this.hits.set(key, fresh);
    return true;
  }

  reset(key) {
    if (key == null) this.hits.clear();
    else this.hits.delete(key);
  }

  prune() {
    const now = Date.now();
    for (const [key, hits] of this.hits) {
      const fresh = hits.filter((time) => now - time < this.windowMs);
      if (fresh.length === 0) this.hits.delete(key);
      else this.hits.set(key, fresh);
    }
  }
}

export function clientKey(req, extra = '') {
  return `${req.ip || req.socket?.remoteAddress || 'unknown'}:${extra}`;
}
