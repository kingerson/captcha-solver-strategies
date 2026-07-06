import type { Page } from 'puppeteer';

import { CaptchaType } from '../../core/enums/captcha-type.enum';

export class TokenInjector {
  async inject(
    page: Page,
    token: string,
    type: CaptchaType,
    sitekey?: string,
  ): Promise<void> {
    switch (type) {
      case CaptchaType.RECAPTCHA_V2:
      case CaptchaType.RECAPTCHA_V3:
        await this.injectRecaptchaToken(page, token);
        break;

      case CaptchaType.HCAPTCHA:
        await this.injectHcaptchaToken(page, token);
        break;

      case CaptchaType.TURNSTILE:
        await this.injectTurnstileToken(page, token, sitekey);
        break;

      case CaptchaType.TEXT:
      case CaptchaType.IMAGE:
        await this.injectTextAnswer(page, token);
        break;

      default:
        throw new Error(`Token injection not implemented for type: ${type}`);
    }
  }

  private async injectRecaptchaToken(page: Page, token: string): Promise<void> {
    await page.evaluate((tkn: string) => {
      // Set the response textarea
      const textarea = document.querySelector<HTMLTextAreaElement>(
        '#g-recaptcha-response, textarea[name="g-recaptcha-response"]',
      );
      if (textarea) {
        textarea.value = tkn;
        textarea.style.display = 'block'; // Ensure it's visible for form submission
      }

      // Also set any hidden response textareas in iframes
      const hiddenTextareas = document.querySelectorAll<HTMLTextAreaElement>(
        'textarea[id^="g-recaptcha-response-"]',
      );
      hiddenTextareas.forEach((ta) => {
        ta.value = tkn;
      });

      // Call the callback if it exists
      const recaptchaWidgets = (window as unknown as Record<string, unknown>).___grecaptcha_cfg as
        | { clients?: Record<string, Record<string, unknown>> }
        | undefined;

      if (recaptchaWidgets?.clients) {
        for (const client of Object.values(recaptchaWidgets.clients)) {
          for (const value of Object.values(client)) {
            const obj = value as Record<string, unknown>;
            if (typeof obj?.callback === 'function') {
              (obj.callback as (t: string) => void)(tkn);
            }
          }
        }
      }

      // Direct callback invocation as fallback
      const grecaptcha = (window as unknown as Record<string, unknown>).grecaptcha as
        | { getResponse?: () => string }
        | undefined;
      if (grecaptcha) {
        // Trigger any pending callbacks
        document.dispatchEvent(new Event('captcha-solved'));
      }
    }, token);
  }

  private async injectHcaptchaToken(page: Page, token: string): Promise<void> {
    await page.evaluate((tkn: string) => {
      // Set the response textarea
      const textarea = document.querySelector<HTMLTextAreaElement>(
        'textarea[name="h-captcha-response"], textarea[name="g-recaptcha-response"]',
      );
      if (textarea) {
        textarea.value = tkn;
      }

      // Try calling the hcaptcha callback
      const hcaptcha = (window as unknown as Record<string, unknown>).hcaptcha as
        | { getRespKey?: () => string }
        | undefined;

      // Look for the data-callback attribute on the h-captcha div
      const hcaptchaDiv = document.querySelector('.h-captcha');
      if (hcaptchaDiv) {
        const callbackName = hcaptchaDiv.getAttribute('data-callback');
        if (callbackName && typeof (window as unknown as Record<string, unknown>)[callbackName] === 'function') {
          ((window as unknown as Record<string, unknown>)[callbackName] as (t: string) => void)(tkn);
        }
      }

      // Set iframe response
      const iframes = document.querySelectorAll('iframe[src*="hcaptcha.com"]');
      iframes.forEach((iframe) => {
        const parent = iframe.parentElement;
        if (parent) {
          const hiddenInput = parent.querySelector<HTMLInputElement>(
            'input[type="hidden"]',
          );
          if (hiddenInput) {
            hiddenInput.value = tkn;
          }
        }
      });
    }, token);
  }

  private async injectTurnstileToken(
    page: Page,
    token: string,
    _sitekey?: string,
  ): Promise<void> {
    await page.evaluate((tkn: string) => {
      // Set the hidden input
      const input = document.querySelector<HTMLInputElement>(
        'input[name="cf-turnstile-response"]',
      );
      if (input) {
        input.value = tkn;
      }

      // Look for the callback
      const turnstileDiv = document.querySelector('.cf-turnstile');
      if (turnstileDiv) {
        const callbackName = turnstileDiv.getAttribute('data-callback');
        if (callbackName && typeof (window as unknown as Record<string, unknown>)[callbackName] === 'function') {
          ((window as unknown as Record<string, unknown>)[callbackName] as (t: string) => void)(tkn);
        }
      }
    }, token);
  }

  private async injectTextAnswer(page: Page, answer: string): Promise<void> {
    await page.evaluate((ans: string) => {
      const inputs = document.querySelectorAll<HTMLInputElement>(
        'input[name*="captcha"], input[id*="captcha"], input[placeholder*="captcha"]',
      );

      if (inputs.length > 0) {
        inputs[0].value = ans;
        inputs[0].dispatchEvent(new Event('input', { bubbles: true }));
        inputs[0].dispatchEvent(new Event('change', { bubbles: true }));
      }
    }, answer);
  }
}
