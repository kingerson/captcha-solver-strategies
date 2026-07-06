import * as fs from 'fs';
import * as path from 'path';

import { CaptchaType } from '../../src/core/enums/captcha-type.enum';
import { HcaptchaDetector } from '../../src/infrastructure/detectors/hcaptcha-detector';

const FIXTURES_DIR = path.join(__dirname, '..', 'fixtures');

describe('HcaptchaDetector', () => {
  let detector: HcaptchaDetector;

  beforeEach(() => {
    detector = new HcaptchaDetector();
  });

  describe('canDetect', () => {
    it('should return true for HTML containing h-captcha div', () => {
      const html = '<div class="h-captcha" data-sitekey="abc-123"></div>';
      expect(detector.canDetect(html)).toBe(true);
    });

    it('should return true for HTML containing hcaptcha.com script', () => {
      const html = '<script src="https://js.hcaptcha.com/1/api.js"></script>';
      expect(detector.canDetect(html)).toBe(true);
    });

    it('should return false for reCAPTCHA HTML', () => {
      const html = '<div class="g-recaptcha" data-sitekey="abc123"></div>';
      expect(detector.canDetect(html)).toBe(false);
    });
  });

  describe('detect', () => {
    it('should detect hCaptcha from fixture HTML', async () => {
      const html = fs.readFileSync(
        path.join(FIXTURES_DIR, 'hcaptcha-page.html'),
        'utf-8',
      );

      const challenge = await detector.detect(
        html,
        'https://forum.example.com/register',
      );

      expect(challenge).not.toBeNull();
      expect(challenge!.type).toBe(CaptchaType.HCAPTCHA);
      expect(challenge!.sitekey).toBe(
        '10000000-ffff-ffff-ffff-000000000001',
      );
      expect(challenge!.pageUrl).toBe('https://forum.example.com/register');
    });

    it('should extract sitekey from h-captcha div', async () => {
      const html = `
        <html>
        <body>
          <form>
            <div class="h-captcha" data-sitekey="a0a0a0a0-b1b1-c2c2-d3d3-e4e4e4e4e4e4"></div>
          </form>
        </body>
        </html>
      `;

      const challenge = await detector.detect(html, 'https://test.com');

      expect(challenge).not.toBeNull();
      expect(challenge!.sitekey).toBe(
        'a0a0a0a0-b1b1-c2c2-d3d3-e4e4e4e4e4e4',
      );
    });

    it('should extract sitekey from hcaptcha iframe', async () => {
      const html = `
        <html>
        <body>
          <iframe src="https://newassets.hcaptcha.com/captcha/v1/abc?sitekey=20000000-ffff-ffff-ffff-000000000002&theme=dark"></iframe>
        </body>
        </html>
      `;

      const challenge = await detector.detect(html, 'https://test.com');

      expect(challenge).not.toBeNull();
      expect(challenge!.sitekey).toBe(
        '20000000-ffff-ffff-ffff-000000000002',
      );
    });

    it('should return null when no hCaptcha is present', async () => {
      const html = '<html><body><form><button>Go</button></form></body></html>';
      const challenge = await detector.detect(html, 'https://test.com');
      expect(challenge).toBeNull();
    });
  });
});
