import * as cheerio from 'cheerio';

import { CaptchaChallenge, createCaptchaChallenge } from '../../core/entities/captcha-challenge';
import { CaptchaType } from '../../core/enums/captcha-type.enum';
import { ICaptchaDetector } from '../../core/interfaces/captcha-detector.interface';

export class RecaptchaV2Detector implements ICaptchaDetector {
  readonly supportedTypes = [CaptchaType.RECAPTCHA_V2];

  canDetect(html: string): boolean {
    return (
      html.includes('g-recaptcha') ||
      html.includes('google.com/recaptcha/api2') ||
      html.includes('google.com/recaptcha/api.js')
    );
  }

  async detect(html: string, pageUrl: string): Promise<CaptchaChallenge | null> {
    if (!this.canDetect(html)) {
      return null;
    }

    const $ = cheerio.load(html);
    let sitekey: string | null = null;
    let isInvisible = false;

    // Strategy 1: Look for div.g-recaptcha with data-sitekey
    const recaptchaDiv = $('div.g-recaptcha, div[class*="g-recaptcha"]');
    if (recaptchaDiv.length > 0) {
      sitekey = recaptchaDiv.attr('data-sitekey') || null;
      isInvisible = recaptchaDiv.attr('data-size') === 'invisible';
    }

    // Strategy 2: Look for iframe src containing google.com/recaptcha/api2
    if (!sitekey) {
      const iframe = $('iframe[src*="google.com/recaptcha/api2"]');
      if (iframe.length > 0) {
        const src = iframe.attr('src') || '';
        const match = src.match(/[?&]k=([A-Za-z0-9_-]+)/);
        if (match) {
          sitekey = match[1];
        }
      }
    }

    // Strategy 3: Look for script tag loading recaptcha API with explicit render param
    if (!sitekey) {
      const scriptTag = $('script[src*="google.com/recaptcha/api.js"]');
      if (scriptTag.length > 0) {
        const src = scriptTag.attr('src') || '';
        const match = src.match(/[?&]render=([A-Za-z0-9_-]+)/);
        if (match && match[1] !== 'explicit') {
          // If render param is a sitekey (not 'explicit'), it's v3, not v2
          // v2 uses explicit or onload
          sitekey = null;
        }
      }
    }

    // Strategy 4: Look for grecaptcha.render calls in inline scripts
    if (!sitekey) {
      const scripts = $('script:not([src])');
      scripts.each((_, el) => {
        const content = $(el).html() || '';
        const renderMatch = content.match(
          /grecaptcha\.render\s*\(\s*['"][^'"]*['"]\s*,\s*\{[^}]*sitekey\s*:\s*['"]([A-Za-z0-9_-]+)['"]/,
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
      type: CaptchaType.RECAPTCHA_V2,
      sitekey,
      pageUrl,
      isInvisible,
    });
  }
}
