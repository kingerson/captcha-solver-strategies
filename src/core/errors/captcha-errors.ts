export class CaptchaError extends Error {
  constructor(
    message: string,
    public readonly code: string,
  ) {
    super(message);
    this.name = 'CaptchaError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class CaptchaNotFoundError extends CaptchaError {
  constructor(pageUrl: string) {
    super(
      `No CAPTCHA detected on page: ${pageUrl}`,
      'CAPTCHA_NOT_FOUND',
    );
    this.name = 'CaptchaNotFoundError';
  }
}

export class SolveTimeoutError extends CaptchaError {
  constructor(
    public readonly timeoutMs: number,
    public readonly provider: string,
  ) {
    super(
      `CAPTCHA solve timed out after ${timeoutMs}ms using provider: ${provider}`,
      'SOLVE_TIMEOUT',
    );
    this.name = 'SolveTimeoutError';
  }
}

export class ProviderUnavailableError extends CaptchaError {
  constructor(
    public readonly provider: string,
    reason?: string,
  ) {
    super(
      `Provider "${provider}" is unavailable${reason ? `: ${reason}` : ''}`,
      'PROVIDER_UNAVAILABLE',
    );
    this.name = 'ProviderUnavailableError';
  }
}

export class BudgetExceededError extends CaptchaError {
  constructor(
    public readonly limit: number,
    public readonly spent: number,
    public readonly period: 'daily' | 'monthly',
  ) {
    super(
      `${period} budget exceeded: spent $${spent.toFixed(4)} of $${limit.toFixed(2)} limit`,
      'BUDGET_EXCEEDED',
    );
    this.name = 'BudgetExceededError';
  }
}

export class UnsupportedCaptchaTypeError extends CaptchaError {
  constructor(type: string) {
    super(
      `Unsupported CAPTCHA type: ${type}`,
      'UNSUPPORTED_TYPE',
    );
    this.name = 'UnsupportedCaptchaTypeError';
  }
}

export class AllProvidersFailedError extends CaptchaError {
  constructor(
    public readonly errors: Array<{ provider: string; error: string }>,
  ) {
    const details = errors.map((e) => `${e.provider}: ${e.error}`).join('; ');
    super(
      `All providers failed: ${details}`,
      'ALL_PROVIDERS_FAILED',
    );
    this.name = 'AllProvidersFailedError';
  }
}
