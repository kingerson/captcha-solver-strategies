import * as readline from 'readline';

import { CaptchaChallenge } from '../../core/entities/captcha-challenge';
import { CaptchaSolution, createCaptchaSolution } from '../../core/entities/captcha-solution';
import { CaptchaType } from '../../core/enums/captcha-type.enum';
import { CAPTCHA_TYPE_LABELS } from '../../core/enums/captcha-type.enum';
import { SolveTimeoutError } from '../../core/errors/captcha-errors';
import { ISolverProvider, ProviderPricing } from '../../core/interfaces/solver-provider.interface';

interface ManualProviderConfig {
  timeoutMs?: number;
}

export class ManualProvider implements ISolverProvider {
  readonly name = 'manual';
  readonly supportedTypes = Object.values(CaptchaType);

  private readonly timeoutMs: number;

  constructor(config?: ManualProviderConfig) {
    this.timeoutMs = config?.timeoutMs ?? 300000; // 5 minutes for manual solving
  }

  async solve(challenge: CaptchaChallenge): Promise<CaptchaSolution> {
    const startTime = Date.now();

    const typeLabel = CAPTCHA_TYPE_LABELS[challenge.type] ?? challenge.type;

    console.log('\n╔══════════════════════════════════════════╗');
    console.log('║       MANUAL CAPTCHA SOLVE REQUIRED      ║');
    console.log('╠══════════════════════════════════════════╣');
    console.log(`║  Type:    ${typeLabel.padEnd(30)}║`);
    console.log(`║  Page:    ${challenge.pageUrl.slice(0, 30).padEnd(30)}║`);
    console.log(`║  Sitekey: ${challenge.sitekey.slice(0, 30).padEnd(30)}║`);

    if (challenge.additionalData?.question) {
      console.log(
        `║  Question: ${String(challenge.additionalData.question).slice(0, 28).padEnd(29)}║`,
      );
    }

    console.log('╚══════════════════════════════════════════╝');

    const token = await this.promptForToken();
    const solveTimeMs = Date.now() - startTime;

    if (!token) {
      throw new SolveTimeoutError(this.timeoutMs, this.name);
    }

    return createCaptchaSolution({
      token,
      type: challenge.type,
      provider: this.name,
      solveTimeMs,
      cost: 0,
    });
  }

  async getBalance(): Promise<number> {
    return Infinity;
  }

  getPricing(): ProviderPricing[] {
    return Object.values(CaptchaType).map((type) => ({
      type,
      costPer1000: 0,
    }));
  }

  getCostForType(): number {
    return 0;
  }

  async isAvailable(): Promise<boolean> {
    // Manual is always available if there is a TTY
    return process.stdin.isTTY === true;
  }

  private promptForToken(): Promise<string> {
    return new Promise((resolve, reject) => {
      const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
      });

      const timer = setTimeout(() => {
        rl.close();
        reject(new SolveTimeoutError(this.timeoutMs, this.name));
      }, this.timeoutMs);

      rl.question('\nEnter CAPTCHA token/answer: ', (answer) => {
        clearTimeout(timer);
        rl.close();
        resolve(answer.trim());
      });
    });
  }
}
