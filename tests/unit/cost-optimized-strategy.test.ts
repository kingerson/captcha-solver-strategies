import { CaptchaChallenge, createCaptchaChallenge } from '../../src/core/entities/captcha-challenge';
import { createCaptchaSolution } from '../../src/core/entities/captcha-solution';
import { CaptchaType } from '../../src/core/enums/captcha-type.enum';
import { AllProvidersFailedError } from '../../src/core/errors/captcha-errors';
import { ISolverProvider } from '../../src/core/interfaces/solver-provider.interface';
import { CostOptimizedStrategy } from '../../src/infrastructure/strategies/cost-optimized-strategy';

function createMockProvider(
  name: string,
  types: CaptchaType[],
  costPerSolve: number,
  shouldFail = false,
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
        cost: costPerSolve,
      });
    }),
    getBalance: jest.fn().mockResolvedValue(10),
    getPricing: jest.fn().mockReturnValue(
      types.map((t) => ({ type: t, costPer1000: costPerSolve * 1000 })),
    ),
    getCostForType: jest.fn().mockReturnValue(costPerSolve),
    isAvailable: jest.fn().mockResolvedValue(true),
  };
}

describe('CostOptimizedStrategy', () => {
  const challenge = createCaptchaChallenge({
    type: CaptchaType.RECAPTCHA_V2,
    sitekey: '6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI',
    pageUrl: 'https://example.com/login',
  });

  it('should pick the cheapest provider first', async () => {
    const expensive = createMockProvider(
      'expensive',
      [CaptchaType.RECAPTCHA_V2],
      0.005,
    );
    const cheap = createMockProvider(
      'cheap',
      [CaptchaType.RECAPTCHA_V2],
      0.001,
    );
    const medium = createMockProvider(
      'medium',
      [CaptchaType.RECAPTCHA_V2],
      0.003,
    );

    // Intentionally pass in non-sorted order
    const strategy = new CostOptimizedStrategy([expensive, medium, cheap]);
    const solution = await strategy.solve(challenge);

    expect(solution.provider).toBe('cheap');
    expect(cheap.solve).toHaveBeenCalledTimes(1);
    expect(medium.solve).not.toHaveBeenCalled();
    expect(expensive.solve).not.toHaveBeenCalled();
  });

  it('should fall back to next cheapest when cheapest fails', async () => {
    const cheap = createMockProvider(
      'cheap',
      [CaptchaType.RECAPTCHA_V2],
      0.001,
      true,
    );
    const medium = createMockProvider(
      'medium',
      [CaptchaType.RECAPTCHA_V2],
      0.003,
    );
    const expensive = createMockProvider(
      'expensive',
      [CaptchaType.RECAPTCHA_V2],
      0.005,
    );

    const strategy = new CostOptimizedStrategy([expensive, cheap, medium]);
    const solution = await strategy.solve(challenge);

    expect(solution.provider).toBe('medium');
    expect(cheap.solve).toHaveBeenCalledTimes(1);
    expect(medium.solve).toHaveBeenCalledTimes(1);
    expect(expensive.solve).not.toHaveBeenCalled();
  });

  it('should throw when all providers fail', async () => {
    const p1 = createMockProvider(
      'p1',
      [CaptchaType.RECAPTCHA_V2],
      0.001,
      true,
    );
    const p2 = createMockProvider(
      'p2',
      [CaptchaType.RECAPTCHA_V2],
      0.002,
      true,
    );

    const strategy = new CostOptimizedStrategy([p1, p2]);

    await expect(strategy.solve(challenge)).rejects.toThrow(
      AllProvidersFailedError,
    );
  });

  it('should only consider providers that support the CAPTCHA type', async () => {
    const hcaptchaOnly = createMockProvider(
      'hcaptcha-cheap',
      [CaptchaType.HCAPTCHA],
      0.0001,
    );
    const recaptchaProvider = createMockProvider(
      'recaptcha-ok',
      [CaptchaType.RECAPTCHA_V2],
      0.003,
    );

    const strategy = new CostOptimizedStrategy([hcaptchaOnly, recaptchaProvider]);
    const solution = await strategy.solve(challenge);

    expect(solution.provider).toBe('recaptcha-ok');
    expect(hcaptchaOnly.solve).not.toHaveBeenCalled();
  });
});
