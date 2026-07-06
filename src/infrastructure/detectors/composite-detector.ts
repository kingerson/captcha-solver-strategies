import { CaptchaChallenge } from '../../core/entities/captcha-challenge';
import { CaptchaType } from '../../core/enums/captcha-type.enum';
import { ICaptchaDetector } from '../../core/interfaces/captcha-detector.interface';
import { HcaptchaDetector } from './hcaptcha-detector';
import { ImageCaptchaDetector } from './image-captcha-detector';
import { RecaptchaV2Detector } from './recaptcha-v2-detector';
import { RecaptchaV3Detector } from './recaptcha-v3-detector';
import { TextCaptchaDetector } from './text-captcha-detector';
import { TurnstileDetector } from './turnstile-detector';

export class CompositeDetector implements ICaptchaDetector {
  private readonly detectors: ICaptchaDetector[];

  readonly supportedTypes: CaptchaType[];

  constructor(detectors?: ICaptchaDetector[]) {
    this.detectors = detectors ?? [
      new RecaptchaV2Detector(),
      new RecaptchaV3Detector(),
      new HcaptchaDetector(),
      new TurnstileDetector(),
      new ImageCaptchaDetector(),
      new TextCaptchaDetector(),
    ];

    this.supportedTypes = [
      ...new Set(this.detectors.flatMap((d) => d.supportedTypes)),
    ];
  }

  canDetect(html: string): boolean {
    return this.detectors.some((d) => d.canDetect(html));
  }

  async detect(html: string, pageUrl: string): Promise<CaptchaChallenge | null> {
    for (const detector of this.detectors) {
      if (detector.canDetect(html)) {
        const result = await detector.detect(html, pageUrl);
        if (result) {
          return result;
        }
      }
    }
    return null;
  }

  async detectAll(html: string, pageUrl: string): Promise<CaptchaChallenge[]> {
    const results: CaptchaChallenge[] = [];

    const detections = await Promise.all(
      this.detectors
        .filter((d) => d.canDetect(html))
        .map((d) => d.detect(html, pageUrl)),
    );

    for (const result of detections) {
      if (result) {
        results.push(result);
      }
    }

    return results;
  }
}
