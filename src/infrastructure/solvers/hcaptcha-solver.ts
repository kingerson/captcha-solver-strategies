import { CaptchaChallenge } from '../../core/entities/captcha-challenge';
import { CaptchaSolution } from '../../core/entities/captcha-solution';
import { CaptchaType } from '../../core/enums/captcha-type.enum';
import { UnsupportedCaptchaTypeError } from '../../core/errors/captcha-errors';
import { ICaptchaSolver } from '../../core/interfaces/captcha-solver.interface';
import { ISolverProvider } from '../../core/interfaces/solver-provider.interface';

export class HcaptchaSolver implements ICaptchaSolver {
  readonly supportedTypes = [CaptchaType.HCAPTCHA];

  constructor(private readonly provider: ISolverProvider) {}

  canSolve(challenge: CaptchaChallenge): boolean {
    return (
      challenge.type === CaptchaType.HCAPTCHA &&
      this.provider.supportedTypes.includes(CaptchaType.HCAPTCHA)
    );
  }

  async solve(challenge: CaptchaChallenge): Promise<CaptchaSolution> {
    if (!this.canSolve(challenge)) {
      throw new UnsupportedCaptchaTypeError(challenge.type);
    }

    return this.provider.solve(challenge);
  }
}
