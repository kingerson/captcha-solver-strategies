import { CaptchaChallenge } from '../../core/entities/captcha-challenge';
import { CaptchaSolution } from '../../core/entities/captcha-solution';
import { CaptchaType } from '../../core/enums/captcha-type.enum';
import { UnsupportedCaptchaTypeError } from '../../core/errors/captcha-errors';
import { ICaptchaSolver } from '../../core/interfaces/captcha-solver.interface';
import { ISolverProvider } from '../../core/interfaces/solver-provider.interface';

export class RecaptchaV2Solver implements ICaptchaSolver {
  readonly supportedTypes = [CaptchaType.RECAPTCHA_V2];

  constructor(private readonly provider: ISolverProvider) {}

  canSolve(challenge: CaptchaChallenge): boolean {
    return (
      challenge.type === CaptchaType.RECAPTCHA_V2 &&
      this.provider.supportedTypes.includes(CaptchaType.RECAPTCHA_V2)
    );
  }

  async solve(challenge: CaptchaChallenge): Promise<CaptchaSolution> {
    if (!this.canSolve(challenge)) {
      throw new UnsupportedCaptchaTypeError(challenge.type);
    }

    return this.provider.solve(challenge);
  }
}
