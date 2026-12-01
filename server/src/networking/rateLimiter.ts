/** Simple token bucket used per socket and per event category. */
export class TokenBucket {
  private tokens: number;
  private last = Date.now();
  constructor(
    private ratePerSec: number,
    private burst: number,
  ) {
    this.tokens = burst;
  }
  take(n = 1): boolean {
    const now = Date.now();
    this.tokens = Math.min(this.burst, this.tokens + ((now - this.last) / 1000) * this.ratePerSec);
    this.last = now;
    if (this.tokens < n) return false;
    this.tokens -= n;
    return true;
  }
}

export type RateCategory = 'move' | 'action' | 'room' | 'meta';
const LIMITS: Record<RateCategory, [number, number]> = {
  move: [45, 70],
  action: [12, 24],
  room: [5, 15],
  meta: [3, 10],
};

export class SocketRateLimiter {
  private buckets = new Map<RateCategory, TokenBucket>();
  violations = 0;
  allow(cat: RateCategory): boolean {
    let b = this.buckets.get(cat);
    if (!b) {
      b = new TokenBucket(...LIMITS[cat]);
      this.buckets.set(cat, b);
    }
    const ok = b.take();
    if (!ok) this.violations++;
    return ok;
  }
}
