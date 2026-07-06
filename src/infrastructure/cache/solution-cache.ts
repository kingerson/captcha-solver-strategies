import { CaptchaSolution, isSolutionExpired } from '../../core/entities/captcha-solution';

interface CacheEntry {
  solution: CaptchaSolution;
  key: string;
}

export interface CacheConfig {
  ttlSeconds: number;
  maxEntries?: number;
}

export class SolutionCache {
  private readonly cache = new Map<string, CacheEntry>();
  private readonly ttlSeconds: number;
  private readonly maxEntries: number;

  constructor(config: CacheConfig) {
    this.ttlSeconds = config.ttlSeconds;
    this.maxEntries = config.maxEntries ?? 100;
  }

  get(sitekey: string, pageUrl: string): CaptchaSolution | null {
    const key = this.buildKey(sitekey, pageUrl);
    const entry = this.cache.get(key);

    if (!entry) {
      return null;
    }

    // Check if the solution has expired
    if (isSolutionExpired(entry.solution)) {
      this.cache.delete(key);
      return null;
    }

    return entry.solution;
  }

  set(sitekey: string, pageUrl: string, solution: CaptchaSolution): void {
    // Evict oldest entries if at capacity
    if (this.cache.size >= this.maxEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) {
        this.cache.delete(oldestKey);
      }
    }

    const key = this.buildKey(sitekey, pageUrl);
    this.cache.set(key, { solution, key });
  }

  has(sitekey: string, pageUrl: string): boolean {
    return this.get(sitekey, pageUrl) !== null;
  }

  invalidate(sitekey: string, pageUrl: string): void {
    const key = this.buildKey(sitekey, pageUrl);
    this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }

  size(): number {
    // Purge expired entries before reporting size
    this.purgeExpired();
    return this.cache.size;
  }

  private buildKey(sitekey: string, pageUrl: string): string {
    return `${sitekey}::${pageUrl}`;
  }

  private purgeExpired(): void {
    for (const [key, entry] of this.cache) {
      if (isSolutionExpired(entry.solution)) {
        this.cache.delete(key);
      }
    }
  }
}
