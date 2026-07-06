import { CaptchaSolution } from '../core/entities/captcha-solution';
import { SolveAttempt } from '../core/entities/solve-attempt';
import { CaptchaType } from '../core/enums/captcha-type.enum';
import { CAPTCHA_TYPE_LABELS } from '../core/enums/captcha-type.enum';

interface SolveRecord {
  solution?: CaptchaSolution;
  attempt: SolveAttempt;
}

export class Analytics {
  private readonly records: SolveRecord[] = [];

  record(attempt: SolveAttempt, solution?: CaptchaSolution): void {
    this.records.push({ attempt, solution });
  }

  getSuccessRate(): number {
    if (this.records.length === 0) return 0;
    const successes = this.records.filter((r) => r.attempt.success).length;
    return successes / this.records.length;
  }

  getSuccessRateByType(): Record<string, number> {
    const result: Record<string, number> = {};
    const groups = this.groupBy('type');

    for (const [type, records] of Object.entries(groups)) {
      const successes = records.filter((r) => r.attempt.success).length;
      result[type] = records.length > 0 ? successes / records.length : 0;
    }

    return result;
  }

  getSuccessRateByProvider(): Record<string, number> {
    const result: Record<string, number> = {};
    const groups = this.groupBy('provider');

    for (const [provider, records] of Object.entries(groups)) {
      const successes = records.filter((r) => r.attempt.success).length;
      result[provider] = records.length > 0 ? successes / records.length : 0;
    }

    return result;
  }

  getAverageSolveTime(): number {
    const successful = this.records.filter(
      (r) => r.attempt.success && r.solution,
    );
    if (successful.length === 0) return 0;

    const totalMs = successful.reduce(
      (sum, r) => sum + (r.solution?.solveTimeMs ?? 0),
      0,
    );
    return totalMs / successful.length;
  }

  getAverageSolveTimeByType(): Record<string, number> {
    const result: Record<string, number> = {};
    const groups = this.groupBy('type');

    for (const [type, records] of Object.entries(groups)) {
      const successful = records.filter(
        (r) => r.attempt.success && r.solution,
      );
      if (successful.length === 0) {
        result[type] = 0;
        continue;
      }
      const totalMs = successful.reduce(
        (sum, r) => sum + (r.solution?.solveTimeMs ?? 0),
        0,
      );
      result[type] = totalMs / successful.length;
    }

    return result;
  }

  getTotalCost(): number {
    return this.records
      .filter((r) => r.solution)
      .reduce((sum, r) => sum + (r.solution?.cost ?? 0), 0);
  }

  getCostByType(): Record<string, number> {
    const result: Record<string, number> = {};

    for (const record of this.records) {
      if (!record.solution) continue;
      const type = record.attempt.type;
      result[type] = (result[type] ?? 0) + record.solution.cost;
    }

    return result;
  }

  getCostByProvider(): Record<string, number> {
    const result: Record<string, number> = {};

    for (const record of this.records) {
      if (!record.solution) continue;
      const provider = record.attempt.provider;
      result[provider] = (result[provider] ?? 0) + record.solution.cost;
    }

    return result;
  }

  getReport(): AnalyticsReport {
    return {
      totalAttempts: this.records.length,
      successRate: this.getSuccessRate(),
      successRateByType: this.getSuccessRateByType(),
      successRateByProvider: this.getSuccessRateByProvider(),
      averageSolveTimeMs: this.getAverageSolveTime(),
      averageSolveTimeByType: this.getAverageSolveTimeByType(),
      totalCost: this.getTotalCost(),
      costByType: this.getCostByType(),
      costByProvider: this.getCostByProvider(),
    };
  }

  printReport(): void {
    const report = this.getReport();

    console.log('\n=== CAPTCHA Solver Analytics Report ===\n');
    console.log(`Total Attempts:     ${report.totalAttempts}`);
    console.log(`Success Rate:       ${(report.successRate * 100).toFixed(1)}%`);
    console.log(`Avg Solve Time:     ${report.averageSolveTimeMs.toFixed(0)}ms`);
    console.log(`Total Cost:         $${report.totalCost.toFixed(4)}`);

    console.log('\n--- Success Rate by Type ---');
    for (const [type, rate] of Object.entries(report.successRateByType)) {
      const label = CAPTCHA_TYPE_LABELS[type as CaptchaType] ?? type;
      console.log(`  ${label.padEnd(24)} ${(rate * 100).toFixed(1)}%`);
    }

    console.log('\n--- Success Rate by Provider ---');
    for (const [provider, rate] of Object.entries(report.successRateByProvider)) {
      console.log(`  ${provider.padEnd(24)} ${(rate * 100).toFixed(1)}%`);
    }

    console.log('\n--- Cost by Provider ---');
    for (const [provider, cost] of Object.entries(report.costByProvider)) {
      console.log(`  ${provider.padEnd(24)} $${cost.toFixed(4)}`);
    }

    console.log('');
  }

  reset(): void {
    this.records.length = 0;
  }

  private groupBy(
    field: 'type' | 'provider',
  ): Record<string, SolveRecord[]> {
    const result: Record<string, SolveRecord[]> = {};

    for (const record of this.records) {
      const key = record.attempt[field];
      if (!result[key]) {
        result[key] = [];
      }
      result[key].push(record);
    }

    return result;
  }
}

export interface AnalyticsReport {
  totalAttempts: number;
  successRate: number;
  successRateByType: Record<string, number>;
  successRateByProvider: Record<string, number>;
  averageSolveTimeMs: number;
  averageSolveTimeByType: Record<string, number>;
  totalCost: number;
  costByType: Record<string, number>;
  costByProvider: Record<string, number>;
}
