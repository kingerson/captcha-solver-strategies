import { CaptchaChallenge } from '../entities/captcha-challenge';
import { CaptchaSolution } from '../entities/captcha-solution';
import { CaptchaType } from '../enums/captcha-type.enum';

export interface ProviderPricing {
  type: CaptchaType;
  costPer1000: number;
}

export interface ISolverProvider {
  readonly name: string;
  readonly supportedTypes: CaptchaType[];

  solve(challenge: CaptchaChallenge): Promise<CaptchaSolution>;

  getBalance(): Promise<number>;

  getPricing(): ProviderPricing[];

  getCostForType(type: CaptchaType): number;

  isAvailable(): Promise<boolean>;
}
