import { CaptchaChallenge } from '../entities/captcha-challenge';
import { CaptchaSolution } from '../entities/captcha-solution';
import { CaptchaType } from '../enums/captcha-type.enum';

export interface ICaptchaSolver {
  readonly supportedTypes: CaptchaType[];

  solve(challenge: CaptchaChallenge): Promise<CaptchaSolution>;

  canSolve(challenge: CaptchaChallenge): boolean;
}
