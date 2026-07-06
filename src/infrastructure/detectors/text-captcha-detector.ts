import * as cheerio from 'cheerio';

import { CaptchaChallenge, createCaptchaChallenge } from '../../core/entities/captcha-challenge';
import { CaptchaType } from '../../core/enums/captcha-type.enum';
import { ICaptchaDetector } from '../../core/interfaces/captcha-detector.interface';

const TEXT_CAPTCHA_PATTERNS = [
  /what\s+is\s+\d+\s*[\+\-\*]\s*\d+/i,
  /type\s+the\s+(text|word|characters|letters)/i,
  /enter\s+the\s+(code|text|characters)/i,
  /solve\s+this/i,
  /math\s+question/i,
  /security\s+question/i,
  /anti-?bot/i,
];

export class TextCaptchaDetector implements ICaptchaDetector {
  readonly supportedTypes = [CaptchaType.TEXT];

  canDetect(html: string): boolean {
    const lower = html.toLowerCase();
    return TEXT_CAPTCHA_PATTERNS.some((p) => p.test(lower));
  }

  async detect(html: string, pageUrl: string): Promise<CaptchaChallenge | null> {
    if (!this.canDetect(html)) {
      return null;
    }

    const $ = cheerio.load(html);
    let questionText: string | null = null;

    // Strategy 1: Look for label or span with captcha question text
    const candidates = $('label, span, p, div').filter((_, el) => {
      const text = $(el).text();
      return TEXT_CAPTCHA_PATTERNS.some((p) => p.test(text));
    });

    if (candidates.length > 0) {
      questionText = candidates.first().text().trim();
    }

    // Strategy 2: Look for input fields near captcha-related elements
    if (!questionText) {
      const captchaInputs = $(
        'input[name*="captcha"], input[id*="captcha"], input[placeholder*="captcha"]',
      );
      if (captchaInputs.length > 0) {
        // Get the nearest text content
        const parent = captchaInputs.first().parent();
        questionText = parent.text().trim() || 'Text CAPTCHA detected';
      }
    }

    if (!questionText) {
      return null;
    }

    return createCaptchaChallenge({
      type: CaptchaType.TEXT,
      sitekey: `text-captcha-${pageUrl}`,
      pageUrl,
      additionalData: { question: questionText },
    });
  }
}
