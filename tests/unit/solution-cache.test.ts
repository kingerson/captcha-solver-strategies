import { createCaptchaSolution, CaptchaSolution } from '../../src/core/entities/captcha-solution';
import { CaptchaType } from '../../src/core/enums/captcha-type.enum';
import { SolutionCache } from '../../src/infrastructure/cache/solution-cache';

function makeSolution(overrides?: Partial<{ ttlSeconds: number }>): CaptchaSolution {
  return createCaptchaSolution({
    token: 'test-token-abc123',
    type: CaptchaType.RECAPTCHA_V2,
    provider: '2captcha',
    solveTimeMs: 5000,
    cost: 0.003,
    ttlSeconds: overrides?.ttlSeconds ?? 90,
  });
}

describe('SolutionCache', () => {
  let cache: SolutionCache;

  beforeEach(() => {
    cache = new SolutionCache({ ttlSeconds: 90 });
  });

  describe('set and get', () => {
    it('should store and retrieve a solution', () => {
      const solution = makeSolution();
      cache.set('sitekey-1', 'https://example.com', solution);

      const cached = cache.get('sitekey-1', 'https://example.com');

      expect(cached).not.toBeNull();
      expect(cached!.token).toBe('test-token-abc123');
      expect(cached!.provider).toBe('2captcha');
    });

    it('should return null for unknown keys', () => {
      const cached = cache.get('unknown', 'https://example.com');
      expect(cached).toBeNull();
    });

    it('should differentiate by sitekey', () => {
      const solution1 = makeSolution();
      const solution2 = createCaptchaSolution({
        token: 'different-token',
        type: CaptchaType.HCAPTCHA,
        provider: 'anti-captcha',
        solveTimeMs: 3000,
        cost: 0.002,
      });

      cache.set('sitekey-1', 'https://example.com', solution1);
      cache.set('sitekey-2', 'https://example.com', solution2);

      expect(cache.get('sitekey-1', 'https://example.com')!.token).toBe(
        'test-token-abc123',
      );
      expect(cache.get('sitekey-2', 'https://example.com')!.token).toBe(
        'different-token',
      );
    });

    it('should differentiate by pageUrl', () => {
      const solution = makeSolution();
      cache.set('sitekey-1', 'https://page1.com', solution);

      expect(cache.get('sitekey-1', 'https://page1.com')).not.toBeNull();
      expect(cache.get('sitekey-1', 'https://page2.com')).toBeNull();
    });
  });

  describe('expiration', () => {
    it('should return null for expired solutions', () => {
      // Create a solution that expires immediately
      const solution = createCaptchaSolution({
        token: 'expired-token',
        type: CaptchaType.RECAPTCHA_V2,
        provider: '2captcha',
        solveTimeMs: 5000,
        cost: 0.003,
        ttlSeconds: 0,
      });

      cache.set('sitekey-1', 'https://example.com', solution);

      // The solution has a 0-second TTL, so it should already be expired
      const cached = cache.get('sitekey-1', 'https://example.com');
      expect(cached).toBeNull();
    });
  });

  describe('has', () => {
    it('should return true for cached entries', () => {
      cache.set('sk', 'https://test.com', makeSolution());
      expect(cache.has('sk', 'https://test.com')).toBe(true);
    });

    it('should return false for missing entries', () => {
      expect(cache.has('missing', 'https://test.com')).toBe(false);
    });
  });

  describe('invalidate', () => {
    it('should remove a specific entry', () => {
      cache.set('sk', 'https://test.com', makeSolution());
      cache.invalidate('sk', 'https://test.com');

      expect(cache.get('sk', 'https://test.com')).toBeNull();
    });
  });

  describe('clear', () => {
    it('should remove all entries', () => {
      cache.set('sk1', 'https://test.com', makeSolution());
      cache.set('sk2', 'https://test.com', makeSolution());

      cache.clear();

      expect(cache.size()).toBe(0);
    });
  });

  describe('maxEntries', () => {
    it('should evict oldest entry when at capacity', () => {
      const smallCache = new SolutionCache({
        ttlSeconds: 90,
        maxEntries: 2,
      });

      smallCache.set('sk1', 'https://test.com', makeSolution());
      smallCache.set('sk2', 'https://test.com', makeSolution());
      smallCache.set('sk3', 'https://test.com', makeSolution());

      // sk1 should have been evicted
      expect(smallCache.get('sk1', 'https://test.com')).toBeNull();
      expect(smallCache.get('sk2', 'https://test.com')).not.toBeNull();
      expect(smallCache.get('sk3', 'https://test.com')).not.toBeNull();
    });
  });
});
