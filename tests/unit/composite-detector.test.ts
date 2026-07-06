import * as fs from 'fs';
import * as path from 'path';

import { CaptchaType } from '../../src/core/enums/captcha-type.enum';
import { CompositeDetector } from '../../src/infrastructure/detectors/composite-detector';

const FIXTURES_DIR = path.join(__dirname, '..', 'fixtures');

describe('CompositeDetector', () => {
  let detector: CompositeDetector;

  beforeEach(() => {
    detector = new CompositeDetector();
  });

  it('should detect reCAPTCHA v2 from fixture', async () => {
    const html = fs.readFileSync(
      path.join(FIXTURES_DIR, 'recaptcha-v2-page.html'),
      'utf-8',
    );

    const challenge = await detector.detect(html, 'https://example.com/login');

    expect(challenge).not.toBeNull();
    expect(challenge!.type).toBe(CaptchaType.RECAPTCHA_V2);
  });

  it('should detect reCAPTCHA v3 from fixture', async () => {
    const html = fs.readFileSync(
      path.join(FIXTURES_DIR, 'recaptcha-v3-page.html'),
      'utf-8',
    );

    const challenge = await detector.detect(
      html,
      'https://shop.example.com/checkout',
    );

    expect(challenge).not.toBeNull();
    expect(challenge!.type).toBe(CaptchaType.RECAPTCHA_V3);
    expect(challenge!.action).toBe('submit_order');
  });

  it('should detect hCaptcha from fixture', async () => {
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
  });

  it('should detect Turnstile from fixture', async () => {
    const html = fs.readFileSync(
      path.join(FIXTURES_DIR, 'turnstile-page.html'),
      'utf-8',
    );

    const challenge = await detector.detect(
      html,
      'https://support.example.com/contact',
    );

    expect(challenge).not.toBeNull();
    expect(challenge!.type).toBe(CaptchaType.TURNSTILE);
    expect(challenge!.sitekey).toBe('0x4AAAAAAABkMYinukE8nzYS');
  });

  it('should detect image CAPTCHA from fixture', async () => {
    const html = fs.readFileSync(
      path.join(FIXTURES_DIR, 'image-captcha-page.html'),
      'utf-8',
    );

    const challenge = await detector.detect(
      html,
      'https://tax.gov.example.com/verify',
    );

    expect(challenge).not.toBeNull();
    expect(challenge!.type).toBe(CaptchaType.IMAGE);
  });

  it('should return null for pages with no CAPTCHA', async () => {
    const html = `
      <html>
      <body>
        <h1>Hello World</h1>
        <form><input type="text"><button>Submit</button></form>
      </body>
      </html>
    `;

    const challenge = await detector.detect(html, 'https://example.com');

    expect(challenge).toBeNull();
  });

  describe('detectAll', () => {
    it('should detect multiple CAPTCHAs on the same page', async () => {
      const html = `
        <html>
        <body>
          <div class="g-recaptcha" data-sitekey="6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI"></div>
          <script src="https://www.google.com/recaptcha/api.js" async defer></script>
          <div class="h-captcha" data-sitekey="10000000-ffff-ffff-ffff-000000000001"></div>
          <script src="https://js.hcaptcha.com/1/api.js" async defer></script>
        </body>
        </html>
      `;

      const challenges = await detector.detectAll(html, 'https://example.com');

      expect(challenges.length).toBeGreaterThanOrEqual(2);
      const types = challenges.map((c) => c.type);
      expect(types).toContain(CaptchaType.RECAPTCHA_V2);
      expect(types).toContain(CaptchaType.HCAPTCHA);
    });
  });

  describe('canDetect', () => {
    it('should return true when any sub-detector can detect', () => {
      expect(
        detector.canDetect('<div class="g-recaptcha"></div>'),
      ).toBe(true);
      expect(
        detector.canDetect('<div class="h-captcha"></div>'),
      ).toBe(true);
      expect(
        detector.canDetect('<div class="cf-turnstile"></div>'),
      ).toBe(true);
    });

    it('should return false when no sub-detector matches', () => {
      expect(detector.canDetect('<div>Hello</div>')).toBe(false);
    });
  });
});
