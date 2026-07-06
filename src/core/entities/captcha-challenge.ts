import { CaptchaType } from '../enums/captcha-type.enum';

export interface CaptchaChallenge {
  type: CaptchaType;
  sitekey: string;
  pageUrl: string;
  action?: string;
  isInvisible?: boolean;
  imageData?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  additionalData?: Record<string, unknown>;
  detectedAt: Date;
}

export function createCaptchaChallenge(
  params: Omit<CaptchaChallenge, 'detectedAt'>,
): CaptchaChallenge {
  return {
    ...params,
    detectedAt: new Date(),
  };
}
