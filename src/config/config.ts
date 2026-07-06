import * as dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const ConfigSchema = z.object({
  twoCaptchaApiKey: z.string().optional(),
  antiCaptchaApiKey: z.string().optional(),
  capsolverApiKey: z.string().optional(),

  budgetDailyUsd: z.coerce.number().min(0).default(5),
  budgetMonthlyUsd: z.coerce.number().min(0).default(100),

  cacheTtlSeconds: z.coerce.number().min(0).default(90),
  defaultTimeoutMs: z.coerce.number().min(1000).default(120000),
  pollingIntervalMs: z.coerce.number().min(1000).default(5000),

  strategy: z
    .enum(['fallback', 'cost', 'speed'])
    .default('fallback'),

  logLevel: z
    .enum(['error', 'warn', 'info', 'debug'])
    .default('info'),
});

export type AppConfig = z.infer<typeof ConfigSchema>;

export function loadConfig(overrides?: Partial<AppConfig>): AppConfig {
  const raw = {
    twoCaptchaApiKey: process.env.TWO_CAPTCHA_API_KEY,
    antiCaptchaApiKey: process.env.ANTI_CAPTCHA_API_KEY,
    capsolverApiKey: process.env.CAPSOLVER_API_KEY,
    budgetDailyUsd: process.env.CAPTCHA_BUDGET_DAILY_USD,
    budgetMonthlyUsd: process.env.CAPTCHA_BUDGET_MONTHLY_USD,
    cacheTtlSeconds: process.env.CAPTCHA_CACHE_TTL_SECONDS,
    defaultTimeoutMs: process.env.CAPTCHA_DEFAULT_TIMEOUT_MS,
    pollingIntervalMs: process.env.CAPTCHA_POLLING_INTERVAL_MS,
    strategy: process.env.CAPTCHA_STRATEGY,
    logLevel: process.env.LOG_LEVEL,
    ...overrides,
  };

  return ConfigSchema.parse(raw);
}
