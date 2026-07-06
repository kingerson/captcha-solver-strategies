import { CaptchaType } from '../../core/enums/captcha-type.enum';
import { BudgetExceededError } from '../../core/errors/captcha-errors';

export interface BudgetConfig {
  dailyLimitUsd: number;
  monthlyLimitUsd: number;
}

interface SpendRecord {
  amount: number;
  type: CaptchaType;
  provider: string;
  timestamp: Date;
}

export class BudgetTracker {
  private readonly records: SpendRecord[] = [];
  private readonly dailyLimit: number;
  private readonly monthlyLimit: number;

  constructor(config: BudgetConfig) {
    this.dailyLimit = config.dailyLimitUsd;
    this.monthlyLimit = config.monthlyLimitUsd;
  }

  recordSpend(amount: number, type: CaptchaType, provider: string): void {
    this.records.push({
      amount,
      type,
      provider,
      timestamp: new Date(),
    });
  }

  checkBudget(estimatedCost: number): void {
    const dailySpent = this.getDailySpend();
    if (dailySpent + estimatedCost > this.dailyLimit) {
      throw new BudgetExceededError(this.dailyLimit, dailySpent, 'daily');
    }

    const monthlySpent = this.getMonthlySpend();
    if (monthlySpent + estimatedCost > this.monthlyLimit) {
      throw new BudgetExceededError(this.monthlyLimit, monthlySpent, 'monthly');
    }
  }

  getDailySpend(): number {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return this.records
      .filter((r) => r.timestamp >= today)
      .reduce((sum, r) => sum + r.amount, 0);
  }

  getMonthlySpend(): number {
    const firstOfMonth = new Date();
    firstOfMonth.setDate(1);
    firstOfMonth.setHours(0, 0, 0, 0);

    return this.records
      .filter((r) => r.timestamp >= firstOfMonth)
      .reduce((sum, r) => sum + r.amount, 0);
  }

  getSpendByType(): Record<string, number> {
    const result: Record<string, number> = {};
    for (const record of this.records) {
      result[record.type] = (result[record.type] ?? 0) + record.amount;
    }
    return result;
  }

  getSpendByProvider(): Record<string, number> {
    const result: Record<string, number> = {};
    for (const record of this.records) {
      result[record.provider] = (result[record.provider] ?? 0) + record.amount;
    }
    return result;
  }

  getTotalSpend(): number {
    return this.records.reduce((sum, r) => sum + r.amount, 0);
  }

  getReport(): {
    totalSpend: number;
    dailySpend: number;
    monthlySpend: number;
    dailyLimit: number;
    monthlyLimit: number;
    dailyRemaining: number;
    monthlyRemaining: number;
    byType: Record<string, number>;
    byProvider: Record<string, number>;
    totalSolves: number;
  } {
    return {
      totalSpend: this.getTotalSpend(),
      dailySpend: this.getDailySpend(),
      monthlySpend: this.getMonthlySpend(),
      dailyLimit: this.dailyLimit,
      monthlyLimit: this.monthlyLimit,
      dailyRemaining: Math.max(0, this.dailyLimit - this.getDailySpend()),
      monthlyRemaining: Math.max(0, this.monthlyLimit - this.getMonthlySpend()),
      byType: this.getSpendByType(),
      byProvider: this.getSpendByProvider(),
      totalSolves: this.records.length,
    };
  }

  reset(): void {
    this.records.length = 0;
  }
}
