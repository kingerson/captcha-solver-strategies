import * as cheerio from 'cheerio';

import { CaptchaChallenge, createCaptchaChallenge } from '../../core/entities/captcha-challenge';
import { CaptchaType } from '../../core/enums/captcha-type.enum';
import { ICaptchaDetector } from '../../core/interfaces/captcha-detector.interface';

export class HcaptchaDetector implements ICaptchaDetector {
  readonly supportedTypes = [CaptchaType.HCAPTCHA];

  canDetect(html: string): boolean {
    return (
      html.includes('h-captcha') ||
      html.includes('hcaptcha.com') ||
      html.includes('data-hcaptcha-widget-id')
    );
  }

  async detect(html: string, pageUrl: string): Promise<CaptchaChallenge | null> {
    if (!this.canDetect(html)) {
      return null;
    }

    const $ = cheerio.load(html);
    let sitekey: string | null = null;

    // Strategy 1: Look for div.h-captcha with data-sitekey
    const hcaptchaDiv = $('div.h-captcha, div[class*="h-captcha"]');
    if (hcaptchaDiv.length > 0) {
      sitekey = hcaptchaDiv.attr('data-sitekey') || null;
    }

    // Strategy 2: Look for iframe src containing hcaptcha.com
    if (!sitekey) {
      const iframe = $('iframe[src*="hcaptcha.com"]');
      if (iframe.length > 0) {
        const src = iframe.attr('src') || '';
        const match = src.match(/[?&]sitekey=([A-Za-z0-9-]+)/);
        if (match) {
          sitekey = match[1];
        }
      }
    }

    // Strategy 3: Look for hcaptcha.render calls in inline scripts
    if (!sitekey) {
      const scripts = $('script:not([src])');
      scripts.each((_, el) => {
        const content = $(el).html() || '';
        const renderMatch = content.match(
          /hcaptcha\.render\s*\(\s*['"][^'"]*['"]\s*,\s*\{[^}]*sitekey\s*:\s*['"]([A-Za-z0-9-]+)['"]/,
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
      type: CaptchaType.HCAPTCHA,
      sitekey,
      pageUrl,
    });
  }
}
