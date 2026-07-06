import { CaptchaChallenge, createCaptchaChallenge } from '../../src/core/entities/captcha-challenge';
import { CaptchaSolution, createCaptchaSolution } from '../../src/core/entities/captcha-solution';
import { CaptchaType } from '../../src/core/enums/captcha-type.enum';
import { AllProvidersFailedError, BudgetExceededError } from '../../src/core/errors/captcha-errors';
import { ISolverProvider, ProviderPricing } from '../../src/core/interfaces/solver-provider.interface';
import { BudgetTracker } from '../../src/infrastructure/strategies/budget-tracker';
import { FallbackStrategy } from '../../src/infrastructure/strategies/fallback-strategy';

function createMockProvider(
  name: string,
  types: CaptchaType[],
  shouldFail = false,
  cost = 0.003,
): ISolverProvider {
  return {
    name,
    supportedTypes: types,
    solve: jest.fn().mockImplementation(async (challenge: CaptchaChallenge) => {
      if (shouldFail) {
        throw new Error(`${name} failed`);
      }
      return createCaptchaSolution({
        token: `token-from-${name}`,
        type: challenge.type,
        provider: name,
        solveTimeMs: 5000,
        cost,
      });
    }),
    getBalance: jest.fn().mockResolvedValue(10),
    getPricing: jest.fn().mockReturnValue(
      types.map((t) => ({ type: t, costPer1000: cost * 1000 })),
    ),
    getCostForType: jest.fn().mockReturnValue(cost),
    isAvailable: jest.fn().mockResolvedValue(true),
  };
}

describe('FallbackStrategy', () => {
  const challenge = createCaptchaChallenge({
    type: CaptchaType.RECAPTCHA_V2,
    sitekey: '6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI',
    pageUrl: 'https://example.com/login',
  });

  it('should use the first provider when it succeeds', async () => {
    const primary = createMockProvider('primary', [CaptchaType.RECAPTCHA_V2]);
    const fallback = createMockProvider('fallback', [CaptchaType.RECAPTCHA_V2]);
    const strategy = new FallbackStrategy([primary, fallback]);

    const solution = await strategy.solve(challenge);

    expect(solution.provider).toBe('primary');
    expect(solution.token).toBe('token-from-primary');
    expect(primary.solve).toHaveBeenCalledTimes(1);
    expect(fallback.solve).not.toHaveBeenCalled();
  });

  it('should fall back to second provider when first fails', async () => {
    const primary = createMockProvider(
      'primary',
      [CaptchaType.RECAPTCHA_V2],
      true,
    );
    const fallback = createMockProvider('fallback', [CaptchaType.RECAPTCHA_V2]);
    const strategy = new FallbackStrategy([primary, fallback]);

    const solution = await strategy.solve(challenge);

    expect(solution.provider).toBe('fallback');
    expect(primary.solve).toHaveBeenCalledTimes(1);
    expect(fallback.solve).toHaveBeenCalledTimes(1);
  });

  it('should throw AllProvidersFailedError when all providers fail', async () => {
    const p1 = createMockProvider(
      'provider1',
      [CaptchaType.RECAPTCHA_V2],
      true,
    );
    const p2 = createMockProvider(
      'provider2',
      [CaptchaType.RECAPTCHA_V2],
      true,
    );
    const strategy = new FallbackStrategy([p1, p2]);

    await expect(strategy.solve(challenge)).rejects.toThrow(
      AllProvidersFailedError,
    );
  });

  it('should skip providers that do not support the CAPTCHA type', async () => {
    const hcaptchaOnly = createMockProvider('hcaptcha-only', [
      CaptchaType.HCAPTCHA,
    ]);
    const recaptchaProvider = createMockProvider('recaptcha-provider', [
      CaptchaType.RECAPTCHA_V2,
    ]);
    const strategy = new FallbackStrategy([hcaptchaOnly, recaptchaProvider]);

    const solution = await strategy.solve(challenge);

    expect(solution.provider).toBe('recaptcha-provider');
    expect(hcaptchaOnly.solve).not.toHaveBeenCalled();
  });

  it('should respect budget limits', async () => {
    const tracker = new BudgetTracker({
      dailyLimitUsd: 0.001,
      monthlyLimitUsd: 100,
    });
    // Pre-spend to exhaust daily budget
    tracker.recordSpend(0.001, CaptchaType.RECAPTCHA_V2, 'test');

    const provider = createMockProvider('provider', [CaptchaType.RECAPTCHA_V2]);
    const strategy = new FallbackStrategy([provider], tracker);

    await expect(strategy.solve(challenge)).rejects.toThrow(
      AllProvidersFailedError,
    );
  });

  describe('canSolve', () => {
    it('should return true if any provider supports the type', () => {
      const provider = createMockProvider('p', [CaptchaType.RECAPTCHA_V2]);
      const strategy = new FallbackStrategy([provider]);

      expect(strategy.canSolve(challenge)).toBe(true);
    });

    it('should return false if no provider supports the type', () => {
      const provider = createMockProvider('p', [CaptchaType.HCAPTCHA]);
      const strategy = new FallbackStrategy([provider]);

      expect(strategy.canSolve(challenge)).toBe(false);
    });
  });
});
