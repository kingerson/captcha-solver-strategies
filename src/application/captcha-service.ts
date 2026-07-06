import { createLogger, format, transports } from 'winston';

import { CaptchaChallenge } from '../core/entities/captcha-challenge';
import { CaptchaSolution } from '../core/entities/captcha-solution';
import { completeAttempt, createSolveAttempt } from '../core/entities/solve-attempt';
import { CaptchaNotFoundError } from '../core/errors/captcha-errors';
import { ICaptchaDetector } from '../core/interfaces/captcha-detector.interface';
import { ICaptchaSolver } from '../core/interfaces/captcha-solver.interface';
import { SolutionCache } from '../infrastructure/cache/solution-cache';
import { Analytics } from './analytics';

const logger = createLogger({
  level: 'info',
  format: format.combine(format.timestamp(), format.json()),
  transports: [new transports.Console()],
  defaultMeta: { service: 'captcha-service' },
});

export interface CaptchaServiceConfig {
  useCache?: boolean;
  cacheTtlSeconds?: number;
}

export class CaptchaService {
  private readonly cache: SolutionCache | null;
  private readonly analytics: Analytics;

  constructor(
    private readonly detector: ICaptchaDetector,
    private readonly solver: ICaptchaSolver,
    config?: CaptchaServiceConfig,
  ) {
    this.analytics = new Analytics();

    if (config?.useCache !== false) {
      this.cache = new SolutionCache({
        ttlSeconds: config?.cacheTtlSeconds ?? 90,
      });
    } else {
      this.cache = null;
    }
  }

  async detect(html: string, pageUrl: string): Promise<CaptchaChallenge | null> {
    logger.debug('Detecting CAPTCHA', { pageUrl });
    return this.detector.detect(html, pageUrl);
  }

  async solve(challenge: CaptchaChallenge): Promise<CaptchaSolution> {
    // Check cache first
    if (this.cache) {
      const cached = this.cache.get(challenge.sitekey, challenge.pageUrl);
      if (cached) {
        logger.info('Using cached CAPTCHA solution', {
          type: challenge.type,
          sitekey: challenge.sitekey,
        });
        return cached;
      }
    }

    const attempt = createSolveAttempt({
      type: challenge.type,
      provider: 'strategy',
    });

    try {
      const solution = await this.solver.solve(challenge);

      // Cache the result
      if (this.cache) {
        this.cache.set(challenge.sitekey, challenge.pageUrl, solution);
      }

      const completed = completeAttempt(attempt, {
        success: true,
        cost: solution.cost,
      });
      this.analytics.record(completed, solution);

      logger.info('CAPTCHA solved successfully', {
        type: challenge.type,
        provider: solution.provider,
        solveTimeMs: solution.solveTimeMs,
        cost: solution.cost,
      });

      return solution;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const completed = completeAttempt(attempt, {
        success: false,
        error: message,
      });
      this.analytics.record(completed);

      logger.error('CAPTCHA solve failed', {
        type: challenge.type,
        error: message,
      });

      throw error;
    }
  }

  async detectAndSolve(
    html: string,
    pageUrl: string,
  ): Promise<CaptchaSolution> {
    const challenge = await this.detect(html, pageUrl);

    if (!challenge) {
      throw new CaptchaNotFoundError(pageUrl);
    }

    return this.solve(challenge);
  }

  getAnalytics(): Analytics {
    return this.analytics;
  }

  clearCache(): void {
    this.cache?.clear();
  }
}
