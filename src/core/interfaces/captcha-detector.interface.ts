import { CaptchaChallenge } from '../entities/captcha-challenge';
import { CaptchaType } from '../enums/captcha-type.enum';

export interface ICaptchaDetector {
  readonly supportedTypes: CaptchaType[];

  detect(html: string, pageUrl: string): Promise<CaptchaChallenge | null>;

  canDetect(html: string): boolean;
}
