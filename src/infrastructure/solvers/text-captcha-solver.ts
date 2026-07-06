import { CaptchaChallenge } from '../../core/entities/captcha-challenge';
import { CaptchaSolution } from '../../core/entities/captcha-solution';
import { CaptchaType } from '../../core/enums/captcha-type.enum';
import { UnsupportedCaptchaTypeError } from '../../core/errors/captcha-errors';
import { ICaptchaSolver } from '../../core/interfaces/captcha-solver.interface';
import { ISolverProvider } from '../../core/interfaces/solver-provider.interface';

/**
 * Attempts simple math-based text CAPTCHAs locally before falling back to provider.
 * Handles patterns like "What is 3 + 7?" or "5 * 2 = ?"
 */
export class TextCaptchaSolver implements ICaptchaSolver {
  readonly supportedTypes = [CaptchaType.TEXT];

  constructor(private readonly provider: ISolverProvider) {}

  canSolve(challenge: CaptchaChallenge): boolean {
    return (
      challenge.type === CaptchaType.TEXT &&
      this.provider.supportedTypes.includes(CaptchaType.TEXT)
    );
  }

  async solve(challenge: CaptchaChallenge): Promise<CaptchaSolution> {
    if (!this.canSolve(challenge)) {
      throw new UnsupportedCaptchaTypeError(challenge.type);
    }

    // Try local math solving first — cheaper than provider
    const question = challenge.additionalData?.question;
    if (typeof question === 'string') {
      const localAnswer = this.trySolveMath(question);
      if (localAnswer !== null) {
        const { createCaptchaSolution } = await import(
          '../../core/entities/captcha-solution'
        );
        return createCaptchaSolution({
          token: localAnswer,
          type: CaptchaType.TEXT,
          provider: 'local-math',
          solveTimeMs: 1,
          cost: 0,
        });
      }
    }

    // Fall back to provider for non-math text CAPTCHAs
    return this.provider.solve(challenge);
  }

  private trySolveMath(question: string): string | null {
    // Match patterns like "3 + 7", "What is 12 - 5?", "5 * 2 = ?"
    const match = question.match(/(\d+)\s*([\+\-\*\/x])\s*(\d+)/);
    if (!match) return null;

    const a = parseInt(match[1], 10);
    const op = match[2];
    const b = parseInt(match[3], 10);

    switch (op) {
      case '+':
        return String(a + b);
      case '-':
        return String(a - b);
      case '*':
      case 'x':
        return String(a * b);
      case '/':
        return b !== 0 ? String(Math.floor(a / b)) : null;
      default:
        return null;
    }
  }
}
