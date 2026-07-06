import type { Page } from 'puppeteer';
import { createLogger, format, transports } from 'winston';

import { CaptchaChallenge } from '../../core/entities/captcha-challenge';
import { CaptchaSolution } from '../../core/entities/captcha-solution';
import { ICaptchaDetector } from '../../core/interfaces/captcha-detector.interface';
import { ICaptchaSolver } from '../../core/interfaces/captcha-solver.interface';
import { TokenInjector } from './token-injector';

const logger = createLogger({
  level: 'info',
  format: format.combine(format.timestamp(), format.json()),
  transports: [new transports.Console()],
  defaultMeta: { component: 'captcha-interceptor' },
});

export interface InterceptorOptions {
  autoSolve?: boolean;
  onDetected?: (challenge: CaptchaChallenge) => void;
  onSolved?: (solution: CaptchaSolution) => void;
  onError?: (error: Error) => void;
}

export class CaptchaInterceptor {
  private readonly injector: TokenInjector;

  constructor(
    private readonly detector: ICaptchaDetector,
    private readonly solver: ICaptchaSolver,
    private readonly options: InterceptorOptions = {},
  ) {
    this.injector = new TokenInjector();
  }

  async attach(page: Page): Promise<void> {
    const autoSolve = this.options.autoSolve ?? true;

    // Hook into page load events
    page.on('load', async () => {
      try {
        await this.handlePageLoad(page, autoSolve);
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        logger.error('Interceptor error on page load', {
          error: err.message,
          url: page.url(),
        });
        this.options.onError?.(err);
      }
    });

    // Also check the current page state
    try {
      await this.handlePageLoad(page, autoSolve);
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      logger.error('Interceptor error on attach', {
        error: err.message,
        url: page.url(),
      });
      this.options.onError?.(err);
    }
  }

  async detectAndSolve(page: Page): Promise<CaptchaSolution | null> {
    const html = await page.content();
    const pageUrl = page.url();

    const challenge = await this.detector.detect(html, pageUrl);
    if (!challenge) {
      logger.debug('No CAPTCHA detected', { url: pageUrl });
      return null;
    }

    logger.info('CAPTCHA detected', {
      type: challenge.type,
      url: pageUrl,
      sitekey: challenge.sitekey,
    });

    this.options.onDetected?.(challenge);

    if (!this.solver.canSolve(challenge)) {
      logger.warn('No solver available for CAPTCHA type', {
        type: challenge.type,
      });
      return null;
    }

    const solution = await this.solver.solve(challenge);

    logger.info('CAPTCHA solved, injecting token', {
      type: challenge.type,
      provider: solution.provider,
      solveTimeMs: solution.solveTimeMs,
    });

    await this.injector.inject(page, solution.token, challenge.type, challenge.sitekey);

    this.options.onSolved?.(solution);

    return solution;
  }

  private async handlePageLoad(page: Page, autoSolve: boolean): Promise<void> {
    if (!autoSolve) return;

    // Small delay to ensure dynamic CAPTCHA elements are rendered
    await new Promise((resolve) => setTimeout(resolve, 1000));

    await this.detectAndSolve(page);
  }
}
