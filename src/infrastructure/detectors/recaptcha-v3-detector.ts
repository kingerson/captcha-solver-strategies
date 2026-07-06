import * as cheerio from 'cheerio';

import { CaptchaChallenge, createCaptchaChallenge } from '../../core/entities/captcha-challenge';
import { CaptchaType } from '../../core/enums/captcha-type.enum';
import { ICaptchaDetector } from '../../core/interfaces/captcha-detector.interface';

export class RecaptchaV3Detector implements ICaptchaDetector {
  readonly supportedTypes = [CaptchaType.RECAPTCHA_V3];

  canDetect(html: string): boolean {
    return (
      html.includes('grecaptcha.execute') ||
      (html.includes('recaptcha/api.js') && html.includes('render='))
    );
  }

  async detect(html: string, pageUrl: string): Promise<CaptchaChallenge | null> {
    if (!this.canDetect(html)) {
      return null;
    }

    const $ = cheerio.load(html);
    let sitekey: string | null = null;
    let action: string | undefined;

    // Strategy 1: Look for script src with render= parameter (non-explicit value means v3)
    const scriptTag = $('script[src*="recaptcha/api.js"][src*="render="]');
    if (scriptTag.length > 0) {
      const src = scriptTag.attr('src') || '';
      const match = src.match(/[?&]render=([A-Za-z0-9_-]{20,})/);
      if (match) {
        sitekey = match[1];
      }
    }

    // Strategy 2: Look for grecaptcha.execute calls in inline scripts
    const scripts = $('script:not([src])');
    scripts.each((_, el) => {
      const content = $(el).html() || '';

      // Match grecaptcha.execute('sitekey', {action: 'submit'})
      const executeMatch = content.match(
        /grecaptcha\.execute\s*\(\s*['"]([A-Za-z0-9_-]+)['"]\s*,\s*\{[^}]*action\s*:\s*['"]([^'"]+)['"]/,
      );
      if (executeMatch) {
        sitekey = sitekey || executeMatch[1];
        action = executeMatch[2];
      }

      // Match standalone execute with just sitekey
      if (!sitekey) {
        const simpleMatch = content.match(
          /grecaptcha\.execute\s*\(\s*['"]([A-Za-z0-9_-]{20,})['"]/,
        );
        if (simpleMatch) {
          sitekey = simpleMatch[1];
        }
      }
    });

    if (!sitekey) {
      return null;
    }

    return createCaptchaChallenge({
      type: CaptchaType.RECAPTCHA_V3,
      sitekey,
      pageUrl,
      action,
      isInvisible: true,
    });
  }
}
