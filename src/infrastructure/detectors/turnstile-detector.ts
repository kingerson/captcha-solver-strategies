import * as cheerio from 'cheerio';

import { CaptchaChallenge, createCaptchaChallenge } from '../../core/entities/captcha-challenge';
import { CaptchaType } from '../../core/enums/captcha-type.enum';
import { ICaptchaDetector } from '../../core/interfaces/captcha-detector.interface';

export class TurnstileDetector implements ICaptchaDetector {
  readonly supportedTypes = [CaptchaType.TURNSTILE];

  canDetect(html: string): boolean {
    return (
      html.includes('cf-turnstile') ||
      html.includes('challenges.cloudflare.com/turnstile')
    );
  }

  async detect(html: string, pageUrl: string): Promise<CaptchaChallenge | null> {
    if (!this.canDetect(html)) {
      return null;
    }

    const $ = cheerio.load(html);
    let sitekey: string | null = null;

    // Strategy 1: Look for div.cf-turnstile with data-sitekey
    const turnstileDiv = $('div.cf-turnstile, div[class*="cf-turnstile"]');
    if (turnstileDiv.length > 0) {
      sitekey = turnstileDiv.attr('data-sitekey') || null;
    }

    // Strategy 2: Look for turnstile.render calls in inline scripts
    if (!sitekey) {
      const scripts = $('script:not([src])');
      scripts.each((_, el) => {
        const content = $(el).html() || '';
        const renderMatch = content.match(
          /turnstile\.render\s*\(\s*['"][^'"]*['"]\s*,\s*\{[^}]*sitekey\s*:\s*['"]([A-Za-z0-9_-]+)['"]/,
        );
        if (renderMatch) {
          sitekey = renderMatch[1];
        }
      });
    }

    if (!sitekey) {
      return null;
    }

    return createCaptchaChallenge({
      type: CaptchaType.TURNSTILE,
      sitekey,
      pageUrl,
    });
  }
}
