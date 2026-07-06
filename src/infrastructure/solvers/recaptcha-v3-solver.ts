import { CaptchaChallenge } from '../../core/entities/captcha-challenge';
import { CaptchaSolution } from '../../core/entities/captcha-solution';
import { CaptchaType } from '../../core/enums/captcha-type.enum';
import { UnsupportedCaptchaTypeError } from '../../core/errors/captcha-errors';
import { ICaptchaSolver } from '../../core/interfaces/captcha-solver.interface';
import { ISolverProvider } from '../../core/interfaces/solver-provider.interface';

export class RecaptchaV3Solver implements ICaptchaSolver {
  readonly supportedTypes = [CaptchaType.RECAPTCHA_V3];

  constructor(
    private readonly provider: ISolverProvider,
    private readonly defaultAction: string = 'verify',
  ) {}

  canSolve(challenge: CaptchaChallenge): boolean {
    return (
      challenge.type === CaptchaType.RECAPTCHA_V3 &&
      this.provider.supportedTypes.includes(CaptchaType.RECAPTCHA_V3)
    );
  }

  async solve(challenge: CaptchaChallenge): Promise<CaptchaSolution> {
    if (!this.canSolve(challenge)) {
      throw new UnsupportedCaptchaTypeError(challenge.type);
    }

    // Ensure action is set for v3 — it is required for proper score-based solving
    const enrichedChallenge: CaptchaChallenge = {
      ...challenge,
      action: challenge.action ?? this.defaultAction,
    };

    return this.provider.solve(enrichedChallenge);
  }
}
