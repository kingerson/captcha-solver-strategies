import axios, { AxiosInstance } from 'axios';
import { createLogger, format, Logger, transports } from 'winston';

import { CaptchaChallenge } from '../../core/entities/captcha-challenge';
import { CaptchaSolution, createCaptchaSolution } from '../../core/entities/captcha-solution';
import { CaptchaType } from '../../core/enums/captcha-type.enum';
import { ProviderUnavailableError, SolveTimeoutError } from '../../core/errors/captcha-errors';
import { ISolverProvider, ProviderPricing } from '../../core/interfaces/solver-provider.interface';

const API_BASE = 'https://api.capsolver.com';

const PRICING: ProviderPricing[] = [
  { type: CaptchaType.RECAPTCHA_V2, costPer1000: 1.5 },
  { type: CaptchaType.RECAPTCHA_V3, costPer1000: 2.0 },
  { type: CaptchaType.HCAPTCHA, costPer1000: 1.2 },
  { type: CaptchaType.TURNSTILE, costPer1000: 1.0 },
  { type: CaptchaType.FUNCAPTCHA, costPer1000: 2.5 },
  { type: CaptchaType.IMAGE, costPer1000: 0.3 },
  { type: CaptchaType.TEXT, costPer1000: 0.3 },
];

const TASK_TYPE_MAP: Record<CaptchaType, string> = {
  [CaptchaType.RECAPTCHA_V2]: 'ReCaptchaV2TaskProxyLess',
  [CaptchaType.RECAPTCHA_V3]: 'ReCaptchaV3TaskProxyLess',
  [CaptchaType.HCAPTCHA]: 'HCaptchaTaskProxyLess',
  [CaptchaType.TURNSTILE]: 'AntiTurnstileTaskProxyLess',
  [CaptchaType.FUNCAPTCHA]: 'FunCaptchaTaskProxyLess',
  [CaptchaType.IMAGE]: 'ImageToTextTask',
  [CaptchaType.TEXT]: 'ImageToTextTask',
};

interface CapsolverConfig {
  apiKey: string;
  pollingIntervalMs?: number;
  timeoutMs?: number;
}

export class CapsolverProvider implements ISolverProvider {
  readonly name = 'capsolver';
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

  constructor(config: CapsolverConfig) {
    this.apiKey = config.apiKey;
    this.pollingIntervalMs = config.pollingIntervalMs ?? 3000;
    this.timeoutMs = config.timeoutMs ?? 120000;
    this.client = axios.create({
      baseURL: API_BASE,
      timeout: 30000,
      headers: { 'Content-Type': 'application/json' },
    });
    this.logger = createLogger({
      level: 'info',
      format: format.combine(format.timestamp(), format.json()),
      transports: [new transports.Console()],
      defaultMeta: { provider: this.name },
    });
  }

  async solve(challenge: CaptchaChallenge): Promise<CaptchaSolution> {
    const startTime = Date.now();

    this.logger.info('Creating CapSolver task', {
      type: challenge.type,
      pageUrl: challenge.pageUrl,
    });

    const taskId = await this.createTask(challenge);
    const token = await this.pollResult(taskId);
    const solveTimeMs = Date.now() - startTime;

    this.logger.info('CAPTCHA solved via CapSolver', {
      type: challenge.type,
      solveTimeMs,
    });

    return createCaptchaSolution({
      token,
      type: challenge.type,
      provider: this.name,
      solveTimeMs,
      cost: this.getCostForType(challenge.type),
    });
  }

  async getBalance(): Promise<number> {
    const response = await this.client.post('/getBalance', {
      clientKey: this.apiKey,
    });

    if (response.data.errorId !== 0) {
      throw new ProviderUnavailableError(
        this.name,
        response.data.errorDescription,
      );
    }

    return response.data.balance;
  }

  getPricing(): ProviderPricing[] {
    return PRICING;
  }

  getCostForType(type: CaptchaType): number {
    const pricing = PRICING.find((p) => p.type === type);
    return pricing ? pricing.costPer1000 / 1000 : 0.002;
  }

  async isAvailable(): Promise<boolean> {
    try {
      const balance = await this.getBalance();
      return balance > 0;
    } catch {
      return false;
    }
  }

  private async createTask(challenge: CaptchaChallenge): Promise<string> {
    const task = this.buildTask(challenge);

    const response = await this.client.post('/createTask', {
      clientKey: this.apiKey,
      task,
    });

    if (response.data.errorId !== 0) {
      throw new ProviderUnavailableError(
        this.name,
        response.data.errorDescription,
      );
    }

    return response.data.taskId;
  }

  private buildTask(
    challenge: CaptchaChallenge,
  ): Record<string, unknown> {
    const taskType = TASK_TYPE_MAP[challenge.type];
    const base: Record<string, unknown> = { type: taskType };

    switch (challenge.type) {
      case CaptchaType.RECAPTCHA_V2:
        return {
          ...base,
          websiteURL: challenge.pageUrl,
          websiteKey: challenge.sitekey,
          isInvisible: challenge.isInvisible ?? false,
        };

      case CaptchaType.RECAPTCHA_V3:
        return {
          ...base,
          websiteURL: challenge.pageUrl,
          websiteKey: challenge.sitekey,
          pageAction: challenge.action ?? 'verify',
          minScore: 0.3,
        };

      case CaptchaType.HCAPTCHA:
      case CaptchaType.TURNSTILE:
        return {
          ...base,
          websiteURL: challenge.pageUrl,
          websiteKey: challenge.sitekey,
        };

      case CaptchaType.IMAGE:
      case CaptchaType.TEXT:
        return {
          ...base,
          body: challenge.imageData || '',
        };

      default:
        return {
          ...base,
          websiteURL: challenge.pageUrl,
          websiteKey: challenge.sitekey,
        };
    }
  }

  private async pollResult(taskId: string): Promise<string> {
    const deadline = Date.now() + this.timeoutMs;

    while (Date.now() < deadline) {
      await this.sleep(this.pollingIntervalMs);

      const response = await this.client.post('/getTaskResult', {
        clientKey: this.apiKey,
        taskId,
      });

      if (response.data.errorId !== 0) {
        throw new ProviderUnavailableError(
          this.name,
          response.data.errorDescription,
        );
      }

      if (response.data.status === 'ready') {
        const solution = response.data.solution;
        return (
          solution.gRecaptchaResponse ||
          solution.token ||
          solution.text ||
          ''
        );
      }

      this.logger.debug('Task not ready, polling again', { taskId });
    }

    throw new SolveTimeoutError(this.timeoutMs, this.name);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
