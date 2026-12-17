export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  resetAtMs: number;
  retryAfterSeconds: number;
}

export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>();

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number
  ) {}

  check(key: string, nowMs: number = Date.now()): RateLimitDecision {
    const cutoff = nowMs - this.windowMs;
    const timestamps = (this.buckets.get(key) ?? []).filter((ts) => ts > cutoff);

    if (timestamps.length >= this.maxRequests) {
      const oldest = timestamps[0] ?? nowMs;
      const resetAtMs = oldest + this.windowMs;
      this.buckets.set(key, timestamps);
      return {
        allowed: false,
        remaining: 0,
        resetAtMs,
        retryAfterSeconds: Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000)),
      };
    }

    timestamps.push(nowMs);
    this.buckets.set(key, timestamps);

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - timestamps.length),
      resetAtMs: nowMs + this.windowMs,
      retryAfterSeconds: 0,
    };
  }

  reset(key?: string): void {
    if (key) {
      this.buckets.delete(key);
    } else {
      this.buckets.clear();
    }
  }
}

const configuredLimit=Number(process.env.GOSTUDIO_MAX_GENERATIONS_PER_MINUTE??12);
const globalRateLimiter = new SlidingWindowRateLimiter(Number.isInteger(configuredLimit)&&configuredLimit>0&&configuredLimit<=120?configuredLimit:12,60_000);

export function getGlobalRateLimiter(): SlidingWindowRateLimiter {
  return globalRateLimiter;
}
