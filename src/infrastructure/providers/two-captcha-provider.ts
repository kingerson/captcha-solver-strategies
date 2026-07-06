import axios, { AxiosInstance } from 'axios';
import { createLogger, format, Logger, transports } from 'winston';

import { CaptchaChallenge } from '../../core/entities/captcha-challenge';
import { CaptchaSolution, createCaptchaSolution } from '../../core/entities/captcha-solution';
import { CaptchaType } from '../../core/enums/captcha-type.enum';
import { ProviderUnavailableError, SolveTimeoutError } from '../../core/errors/captcha-errors';
import { ISolverProvider, ProviderPricing } from '../../core/interfaces/solver-provider.interface';

const SUBMIT_URL = 'https://2captcha.com/in.php';
const RESULT_URL = 'https://2captcha.com/res.php';

const PRICING: ProviderPricing[] = [
  { type: CaptchaType.RECAPTCHA_V2, costPer1000: 2.99 },
  { type: CaptchaType.RECAPTCHA_V3, costPer1000: 2.99 },
  { type: CaptchaType.HCAPTCHA, costPer1000: 2.99 },
  { type: CaptchaType.TURNSTILE, costPer1000: 2.99 },
  { type: CaptchaType.FUNCAPTCHA, costPer1000: 2.99 },
  { type: CaptchaType.IMAGE, costPer1000: 1.0 },
  { type: CaptchaType.TEXT, costPer1000: 1.0 },
];

interface TwoCaptchaConfig {
  apiKey: string;
  pollingIntervalMs?: number;
  timeoutMs?: number;
}

export class TwoCaptchaProvider implements ISolverProvider {
  readonly name = '2captcha';
  readonly supportedTypes = [
    CaptchaType.RECAPTCHA_V2,
    CaptchaType.RECAPTCHA_V3,
    CaptchaType.HCAPTCHA,
    CaptchaType.TURNSTILE,
    CaptchaType.FUNCAPTCHA,
    CaptchaType.IMAGE,
    CaptchaType.TEXT,
  ];

  private readonly apiKey: string;
  private readonly pollingIntervalMs: number;
  private readonly timeoutMs: number;
  private readonly client: AxiosInstance;
  private readonly logger: Logger;

  constructor(config: TwoCaptchaConfig) {
    this.apiKey = config.apiKey;
    this.pollingIntervalMs = config.pollingIntervalMs ?? 5000;
    this.timeoutMs = config.timeoutMs ?? 120000;
    this.client = axios.create({ timeout: 30000 });
    this.logger = createLogger({
      level: 'info',
      format: format.combine(format.timestamp(), format.json()),
      transports: [new transports.Console()],
      defaultMeta: { provider: this.name },
    });
  }

  async solve(challenge: CaptchaChallenge): Promise<CaptchaSolution> {
    const startTime = Date.now();

    this.logger.info('Submitting CAPTCHA task', {
      type: challenge.type,
      pageUrl: challenge.pageUrl,
    });

    const taskId = await this.submitTask(challenge);
    const token = await this.pollResult(taskId);
    const solveTimeMs = Date.now() - startTime;

    this.logger.info('CAPTCHA solved', { type: challenge.type, solveTimeMs });

    return createCaptchaSolution({
      token,
      type: challenge.type,
      provider: this.name,
      solveTimeMs,
      cost: this.getCostForType(challenge.type),
    });
  }

  async getBalance(): Promise<number> {
    const response = await this.client.get(RESULT_URL, {
      params: {
        key: this.apiKey,
        action: 'getbalance',
        json: 1,
      },
    });

    return parseFloat(response.data.request);
  }

  getPricing(): ProviderPricing[] {
    return PRICING;
  }

  getCostForType(type: CaptchaType): number {
    const pricing = PRICING.find((p) => p.type === type);
    return pricing ? pricing.costPer1000 / 1000 : 0.003;
  }

  async isAvailable(): Promise<boolean> {
    try {
      const balance = await this.getBalance();
      return balance > 0;
    } catch {
      return false;
    }
  }

  private async submitTask(challenge: CaptchaChallenge): Promise<string> {
    const params = this.buildSubmitParams(challenge);

    const response = await this.client.post(SUBMIT_URL, null, { params });

    if (response.data.status !== 1) {
      throw new ProviderUnavailableError(this.name, response.data.request);
    }

    return response.data.request;
  }

  private buildSubmitParams(
    challenge: CaptchaChallenge,
  ): Record<string, string> {
    const base: Record<string, string> = {
      key: this.apiKey,
      json: '1',
      pageurl: challenge.pageUrl,
    };

    switch (challenge.type) {
      case CaptchaType.RECAPTCHA_V2:
        return {
          ...base,
          method: 'userrecaptcha',
          googlekey: challenge.sitekey,
          ...(challenge.isInvisible ? { invisible: '1' } : {}),
        };

      case CaptchaType.RECAPTCHA_V3:
        return {
          ...base,
          method: 'userrecaptcha',
          version: 'v3',
          googlekey: challenge.sitekey,
          ...(challenge.action ? { action: challenge.action } : {}),
          min_score: '0.3',
        };

      case CaptchaType.HCAPTCHA:
        return {
          ...base,
          method: 'hcaptcha',
          sitekey: challenge.sitekey,
        };

      case CaptchaType.TURNSTILE:
        return {
          ...base,
          method: 'turnstile',
          sitekey: challenge.sitekey,
        };

      case CaptchaType.IMAGE:
        return {
          ...base,
          method: 'base64',
          body: challenge.imageData || '',
        };

      case CaptchaType.TEXT:
        return {
          ...base,
          method: 'base64',
          body: challenge.imageData || '',
          textinstructions: String(
            challenge.additionalData?.question ?? 'Solve this CAPTCHA',
          ),
        };

      default:
        return base;
    }
  }

  private async pollResult(taskId: string): Promise<string> {
    const deadline = Date.now() + this.timeoutMs;

    while (Date.now() < deadline) {
      await this.sleep(this.pollingIntervalMs);

      const response = await this.client.get(RESULT_URL, {
        params: {
          key: this.apiKey,
          action: 'get',
          id: taskId,
          json: 1,
        },
      });

      const { status, request } = response.data;

      if (status === 1) {
        return request;
      }

      if (request === 'CAPCHA_NOT_READY') {
        this.logger.debug('CAPTCHA not ready, polling again', { taskId });
        continue;
      }

      // Fatal errors
      if (
        request === 'ERROR_CAPTCHA_UNSOLVABLE' ||
        request === 'ERROR_NO_SLOT_AVAILABLE' ||
        request === 'ERROR_WRONG_CAPTCHA_ID'
      ) {
        throw new ProviderUnavailableError(this.name, request);
      }

      throw new ProviderUnavailableError(this.name, `Unexpected response: ${request}`);
    }

    throw new SolveTimeoutError(this.timeoutMs, this.name);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
