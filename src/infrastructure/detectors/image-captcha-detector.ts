import * as cheerio from 'cheerio';

import { CaptchaChallenge, createCaptchaChallenge } from '../../core/entities/captcha-challenge';
import { CaptchaType } from '../../core/enums/captcha-type.enum';
import { ICaptchaDetector } from '../../core/interfaces/captcha-detector.interface';

const CAPTCHA_IMAGE_PATTERNS = [
  /captcha/i,
  /verify/i,
  /security[_-]?code/i,
  /challenge/i,
  /human[_-]?check/i,
];

export class ImageCaptchaDetector implements ICaptchaDetector {
  readonly supportedTypes = [CaptchaType.IMAGE];

  canDetect(html: string): boolean {
    const lower = html.toLowerCase();
    return (
      (lower.includes('captcha') && lower.includes('<img')) ||
      lower.includes('captcha-image') ||
      lower.includes('captcha_image')
    );
  }

  async detect(html: string, pageUrl: string): Promise<CaptchaChallenge | null> {
    if (!this.canDetect(html)) {
      return null;
    }

    const $ = cheerio.load(html);
    let imageUrl: string | null = null;

    // Strategy 1: Look for img elements with captcha-related attributes
    const images = $('img');
    images.each((_, el) => {
      if (imageUrl) return;

      const src = $(el).attr('src') || '';
      const alt = $(el).attr('alt') || '';
      const id = $(el).attr('id') || '';
      const className = $(el).attr('class') || '';
      const combined = `${src} ${alt} ${id} ${className}`;

      for (const pattern of CAPTCHA_IMAGE_PATTERNS) {
        if (pattern.test(combined)) {
          imageUrl = src;
          return false; // break cheerio each
        }
      }
    });

    // Strategy 2: Look for img inside a container with captcha class/id
    if (!imageUrl) {
      const captchaContainers = $(
        '[class*="captcha"] img, [id*="captcha"] img, [class*="Captcha"] img, [id*="Captcha"] img',
      );
      if (captchaContainers.length > 0) {
        imageUrl = captchaContainers.first().attr('src') || null;
      }
    }

    if (!imageUrl) {
      return null;
    }

    // Resolve relative URLs
    const resolvedUrl = imageUrl.startsWith('http')
      ? imageUrl
      : new URL(imageUrl, pageUrl).toString();

    return createCaptchaChallenge({
      type: CaptchaType.IMAGE,
      sitekey: resolvedUrl,
      pageUrl,
      imageData: resolvedUrl,
    });
  }
}
