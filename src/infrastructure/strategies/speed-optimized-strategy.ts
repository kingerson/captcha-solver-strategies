import { createLogger, format, transports } from 'winston';

import { CaptchaChallenge } from '../../core/entities/captcha-challenge';
import { CaptchaSolution } from '../../core/entities/captcha-solution';
import { AllProvidersFailedError } from '../../core/errors/captcha-errors';
import { ICaptchaSolver } from '../../core/interfaces/captcha-solver.interface';
import { ISolverProvider } from '../../core/interfaces/solver-provider.interface';
import { BudgetTracker } from './budget-tracker';

const logger = createLogger({
  level: 'info',
  format: format.combine(format.timestamp(), format.json()),
  transports: [new transports.Console()],
  defaultMeta: { strategy: 'speed-optimized' },
});

interface ProviderLatency {
  totalMs: number;
  count: number;
}

export class SpeedOptimizedStrategy implements ICaptchaSolver {
  readonly supportedTypes;
  private readonly latencyMap = new Map<string, ProviderLatency>();

  constructor(
    private readonly providers: ISolverProvider[],
    private readonly budgetTracker?: BudgetTracker,
  ) {
    this.supportedTypes = [
      ...new Set(providers.flatMap((p) => p.supportedTypes)),
    ];
  }

  canSolve(challenge: CaptchaChallenge): boolean {
    return this.providers.some((p) =>
      p.supportedTypes.includes(challenge.type),
    );
  }

  async solve(challenge: CaptchaChallenge): Promise<CaptchaSolution> {
    // Sort by average latency (fastest first), unknown providers go last
    const sortedProviders = this.providers
      .filter((p) => p.supportedTypes.includes(challenge.type))
      .sort((a, b) => this.getAvgLatency(a.name) - this.getAvgLatency(b.name));

    const errors: Array<{ provider: string; error: string }> = [];

    for (const provider of sortedProviders) {
      try {
        if (this.budgetTracker) {
          const estimatedCost = provider.getCostForType(challenge.type);
          this.budgetTracker.checkBudget(estimatedCost);
        }

        logger.info('Attempting fastest provider', {
          provider: provider.name,
          avgLatencyMs: this.getAvgLatency(provider.name),
          type: challenge.type,
        });

        const solution = await provider.solve(challenge);

        // Update latency tracking
        this.recordLatency(provider.name, solution.solveTimeMs);

        if (this.budgetTracker) {
          this.budgetTracker.recordSpend(
            solution.cost,
            challenge.type,
            provider.name,
          );
        }

        return solution;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        errors.push({ provider: provider.name, error: message });

        // Penalize failed provider latency to push it down the ranking
        this.recordLatency(provider.name, 300000);

        logger.warn('Fast provider failed, trying next', {
          provider: provider.name,
          error: message,
        });
      }
    }

    throw new AllProvidersFailedError(errors);
  }

  getAverageLatencies(): Record<string, number> {
    const result: Record<string, number> = {};
    for (const [name, latency] of this.latencyMap) {
      result[name] = latency.count > 0 ? latency.totalMs / latency.count : 0;
    }
    return result;
  }

  private getAvgLatency(providerName: string): number {
    const record = this.latencyMap.get(providerName);
    if (!record || record.count === 0) {
      return Infinity; // Unknown providers go to the end
    }
    return record.totalMs / record.count;
  }

  private recordLatency(providerName: string, latencyMs: number): void {
    const existing = this.latencyMap.get(providerName) ?? {
      totalMs: 0,
      count: 0,
    };
    this.latencyMap.set(providerName, {
      totalMs: existing.totalMs + latencyMs,
      count: existing.count + 1,
    });
  }
}
