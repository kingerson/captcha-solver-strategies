import * as fs from 'fs';
import * as path from 'path';

import { CaptchaType } from '../../src/core/enums/captcha-type.enum';
import { RecaptchaV2Detector } from '../../src/infrastructure/detectors/recaptcha-v2-detector';

const FIXTURES_DIR = path.join(__dirname, '..', 'fixtures');

describe('RecaptchaV2Detector', () => {
  let detector: RecaptchaV2Detector;

  beforeEach(() => {
    detector = new RecaptchaV2Detector();
  });

  describe('canDetect', () => {
    it('should return true for HTML containing g-recaptcha div', () => {
      const html = '<div class="g-recaptcha" data-sitekey="abc123"></div>';
      expect(detector.canDetect(html)).toBe(true);
    });

    it('should return true for HTML containing recaptcha iframe', () => {
      const html =
        '<iframe src="https://www.google.com/recaptcha/api2/anchor?k=abc123"></iframe>';
      expect(detector.canDetect(html)).toBe(true);
    });

    it('should return false for HTML without reCAPTCHA', () => {
      const html = '<form><input type="text" name="username"></form>';
      expect(detector.canDetect(html)).toBe(false);
    });

    it('should return false for hCaptcha HTML', () => {
      const html = '<div class="h-captcha" data-sitekey="abc123"></div>';
      expect(detector.canDetect(html)).toBe(false);
    });
  });

  describe('detect', () => {
    it('should detect reCAPTCHA v2 from fixture HTML', async () => {
      const html = fs.readFileSync(
        path.join(FIXTURES_DIR, 'recaptcha-v2-page.html'),
        'utf-8',
      );

      const challenge = await detector.detect(html, 'https://example.com/login');

      expect(challenge).not.toBeNull();
      expect(challenge!.type).toBe(CaptchaType.RECAPTCHA_V2);
      expect(challenge!.sitekey).toBe(
        '6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI',
      );
      expect(challenge!.pageUrl).toBe('https://example.com/login');
    });

    it('should extract sitekey from g-recaptcha div', async () => {
      const html = `
        <html>
        <body>
          <form>
            <div class="g-recaptcha" data-sitekey="6Le-wvkSAAAAAPBMRTvw0Q4Muexq9bi0DJwx_mJ-"></div>
          </form>
        </body>
        </html>
      `;

      const challenge = await detector.detect(html, 'https://test.com');

      expect(challenge).not.toBeNull();
      expect(challenge!.sitekey).toBe(
        '6Le-wvkSAAAAAPBMRTvw0Q4Muexq9bi0DJwx_mJ-',
      );
    });

    it('should extract sitekey from iframe URL', async () => {
      const html = `
        <html>
        <body>
          <iframe src="https://www.google.com/recaptcha/api2/anchor?ar=1&k=6LcR_RsTAAAAAPk0FbGVYRqIQEwG2YKEY_fake&co=aHR0cHM6Ly9leGFtcGxl"></iframe>
        </body>
        </html>
      `;

      const challenge = await detector.detect(html, 'https://test.com');

      expect(challenge).not.toBeNull();
      expect(challenge!.sitekey).toBe('6LcR_RsTAAAAAPk0FbGVYRqIQEwG2YKEY_fake');
    });

    it('should detect invisible reCAPTCHA', async () => {
      const html = `
        <html>
        <body>
          <div class="g-recaptcha"
               data-sitekey="6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI"
               data-size="invisible"
               data-callback="onSubmit">
          </div>
        </body>
        </html>
      `;

      const challenge = await detector.detect(html, 'https://test.com');

      expect(challenge).not.toBeNull();
      expect(challenge!.isInvisible).toBe(true);
    });

    it('should return null for pages without reCAPTCHA', async () => {
      const html = '<html><body><form><button>Submit</button></form></body></html>';

      const challenge = await detector.detect(html, 'https://test.com');

      expect(challenge).toBeNull();
    });
  });
});
