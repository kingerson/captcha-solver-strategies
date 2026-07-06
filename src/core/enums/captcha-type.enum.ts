export enum CaptchaType {
  RECAPTCHA_V2 = 'recaptcha_v2',
  RECAPTCHA_V3 = 'recaptcha_v3',
  HCAPTCHA = 'hcaptcha',
  TURNSTILE = 'turnstile',
  FUNCAPTCHA = 'funcaptcha',
  IMAGE = 'image',
  TEXT = 'text',
}

export const CAPTCHA_TYPE_LABELS: Record<CaptchaType, string> = {
  [CaptchaType.RECAPTCHA_V2]: 'reCAPTCHA v2',
  [CaptchaType.RECAPTCHA_V3]: 'reCAPTCHA v3',
  [CaptchaType.HCAPTCHA]: 'hCaptcha',
  [CaptchaType.TURNSTILE]: 'Cloudflare Turnstile',
  [CaptchaType.FUNCAPTCHA]: 'FunCaptcha',
  [CaptchaType.IMAGE]: 'Image CAPTCHA',
  [CaptchaType.TEXT]: 'Text CAPTCHA',
};
