import { CaptchaType } from '../../src/core/enums/captcha-type.enum';
import { BudgetExceededError } from '../../src/core/errors/captcha-errors';
import { BudgetTracker } from '../../src/infrastructure/strategies/budget-tracker';

describe('BudgetTracker', () => {
  let tracker: BudgetTracker;

  beforeEach(() => {
    tracker = new BudgetTracker({
      dailyLimitUsd: 5.0,
      monthlyLimitUsd: 100.0,
    });
  });

  describe('recordSpend', () => {
    it('should record a spending entry', () => {
      tracker.recordSpend(0.003, CaptchaType.RECAPTCHA_V2, '2captcha');

      expect(tracker.getTotalSpend()).toBeCloseTo(0.003);
    });

    it('should accumulate multiple spending entries', () => {
      tracker.recordSpend(0.003, CaptchaType.RECAPTCHA_V2, '2captcha');
      tracker.recordSpend(0.002, CaptchaType.HCAPTCHA, 'anti-captcha');
      tracker.recordSpend(0.001, CaptchaType.IMAGE, 'capsolver');

      expect(tracker.getTotalSpend()).toBeCloseTo(0.006);
    });
  });

  describe('checkBudget', () => {
    it('should not throw when under daily limit', () => {
      tracker.recordSpend(1.0, CaptchaType.RECAPTCHA_V2, '2captcha');

      expect(() => tracker.checkBudget(0.003)).not.toThrow();
    });

    it('should throw BudgetExceededError when daily limit exceeded', () => {
      tracker.recordSpend(4.999, CaptchaType.RECAPTCHA_V2, '2captcha');

      expect(() => tracker.checkBudget(0.003)).toThrow(BudgetExceededError);
    });

    it('should throw BudgetExceededError when monthly limit exceeded', () => {
      const monthlyTracker = new BudgetTracker({
        dailyLimitUsd: 1000,
        monthlyLimitUsd: 0.01,
      });

      monthlyTracker.recordSpend(0.009, CaptchaType.RECAPTCHA_V2, '2captcha');

      expect(() => monthlyTracker.checkBudget(0.003)).toThrow(
        BudgetExceededError,
      );
    });

    it('should allow spend exactly at the limit', () => {
      tracker.recordSpend(4.997, CaptchaType.RECAPTCHA_V2, '2captcha');

      expect(() => tracker.checkBudget(0.003)).not.toThrow();
    });
  });

  describe('getSpendByType', () => {
    it('should aggregate spend by CAPTCHA type', () => {
      tracker.recordSpend(0.003, CaptchaType.RECAPTCHA_V2, '2captcha');
      tracker.recordSpend(0.003, CaptchaType.RECAPTCHA_V2, '2captcha');
      tracker.recordSpend(0.002, CaptchaType.HCAPTCHA, 'anti-captcha');

      const byType = tracker.getSpendByType();

      expect(byType[CaptchaType.RECAPTCHA_V2]).toBeCloseTo(0.006);
      expect(byType[CaptchaType.HCAPTCHA]).toBeCloseTo(0.002);
    });
  });

  describe('getSpendByProvider', () => {
    it('should aggregate spend by provider', () => {
      tracker.recordSpend(0.003, CaptchaType.RECAPTCHA_V2, '2captcha');
      tracker.recordSpend(0.002, CaptchaType.RECAPTCHA_V2, 'anti-captcha');
      tracker.recordSpend(0.003, CaptchaType.HCAPTCHA, '2captcha');

      const byProvider = tracker.getSpendByProvider();

      expect(byProvider['2captcha']).toBeCloseTo(0.006);
      expect(byProvider['anti-captcha']).toBeCloseTo(0.002);
    });
  });

  describe('getReport', () => {
    it('should produce a complete report', () => {
      tracker.recordSpend(0.003, CaptchaType.RECAPTCHA_V2, '2captcha');
      tracker.recordSpend(0.002, CaptchaType.HCAPTCHA, 'anti-captcha');

      const report = tracker.getReport();

      expect(report.totalSpend).toBeCloseTo(0.005);
      expect(report.dailyLimit).toBe(5.0);
      expect(report.monthlyLimit).toBe(100.0);
      expect(report.dailyRemaining).toBeCloseTo(4.995);
      expect(report.totalSolves).toBe(2);
      expect(Object.keys(report.byType)).toHaveLength(2);
      expect(Object.keys(report.byProvider)).toHaveLength(2);
    });
  });

  describe('reset', () => {
    it('should clear all records', () => {
      tracker.recordSpend(1.0, CaptchaType.RECAPTCHA_V2, '2captcha');
      tracker.reset();

      expect(tracker.getTotalSpend()).toBe(0);
      expect(tracker.getReport().totalSolves).toBe(0);
    });
  });
});
