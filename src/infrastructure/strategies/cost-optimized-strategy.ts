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
  defaultMeta: { strategy: 'cost-optimized' },
});

export class CostOptimizedStrategy implements ICaptchaSolver {
  readonly supportedTypes;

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
    // Sort providers by cost for this CAPTCHA type (cheapest first)
    const sortedProviders = this.providers
      .filter((p) => p.supportedTypes.includes(challenge.type))
      .sort(
        (a, b) =>
          a.getCostForType(challenge.type) - b.getCostForType(challenge.type),
      );

    const errors: Array<{ provider: string; error: string }> = [];

    for (const provider of sortedProviders) {
      try {
        if (this.budgetTracker) {
          const estimatedCost = provider.getCostForType(challenge.type);
          this.budgetTracker.checkBudget(estimatedCost);
        }

        logger.info('Attempting cheapest provider', {
          provider: provider.name,
          cost: provider.getCostForType(challenge.type),
          type: challenge.type,
        });

        const solution = await provider.solve(challenge);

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

        logger.warn('Cheap provider failed, trying next', {
          provider: provider.name,
          error: message,
        });
      }
    }

    throw new AllProvidersFailedError(errors);
  }
}
