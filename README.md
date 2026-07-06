# CAPTCHA Solver Strategies

A modular CAPTCHA detection and solving library for web scraping. Supports multiple CAPTCHA types with pluggable solving strategies including third-party services, cost optimization, speed optimization, and manual fallback.

Built with Clean Architecture for easy extension — add new CAPTCHA types, providers, or strategies without modifying existing code.

## Supported CAPTCHAs

| Type | Detection Method | Solving Method |
|------|-----------------|----------------|
| reCAPTCHA v2 | `div.g-recaptcha`, iframe analysis, sitekey extraction | Token-based via provider API |
| reCAPTCHA v3 | `grecaptcha.execute()` in scripts, render param | Score-based via provider API |
| hCaptcha | `div.h-captcha`, iframe analysis | Token-based via provider API |
| Cloudflare Turnstile | `div.cf-turnstile`, Cloudflare script detection | Token-based via provider API |
| Image CAPTCHA | `img` elements near forms with captcha attributes | Image-to-text via provider or OCR |
| Text CAPTCHA | Math questions, text prompts near input fields | Local math solver + provider fallback |

## Architecture

```
┌─────────────────────────────────────────────────┐
│                 CaptchaService                  │
│         detect → strategy → solve → inject      │
├─────────────────────────────────────────────────┤
│                                                 │
│  ┌─────────────┐  ┌──────────────────────────┐  │
│  │  Detectors   │  │       Strategies         │  │
│  │              │  │                          │  │
│  │ reCAPTCHA v2 │  │ Fallback (try in order)  │  │
│  │ reCAPTCHA v3 │  │ Cost-Optimized (cheapest)│  │
│  │ hCaptcha     │  │ Speed-Optimized (fastest)│  │
│  │ Turnstile    │  │                          │  │
│  │ Image        │  │    ┌──────────────┐      │  │
│  │ Text         │  │    │ Budget Track │      │  │
│  │ Composite    │  │    └──────────────┘      │  │
│  └─────────────┘  └──────────────────────────┘  │
│                                                 │
│  ┌─────────────┐  ┌──────────────────────────┐  │
│  │  Providers   │  │     Infrastructure       │  │
│  │              │  │                          │  │
│  │ 2captcha     │  │ Captcha Interceptor      │  │
│  │ Anti-Captcha │  │ Token Injector           │  │
│  │ CapSolver    │  │ Solution Cache           │  │
│  │ Manual       │  │ Analytics                │  │
│  └─────────────┘  └──────────────────────────┘  │
└─────────────────────────────────────────────────┘
```

## Features

- **Multi-type detection** — Parses real HTML to identify reCAPTCHA v2/v3, hCaptcha, Turnstile, image, and text CAPTCHAs
- **Pluggable providers** — 2captcha, Anti-Captcha, CapSolver, or manual solving
- **Strategy pattern** — Fallback chain, cost optimization, or speed optimization
- **Budget control** — Daily and monthly spending limits with real-time tracking
- **Solution caching** — TTL-based cache prevents redundant solves (tokens expire ~120s)
- **Browser integration** — Puppeteer interceptor for transparent detect-solve-inject
- **Analytics** — Success rates, solve times, and cost reports per type and provider

## Quick Start

```typescript
import {
  CompositeDetector,
  FallbackStrategy,
  TwoCaptchaProvider,
  CaptchaService,
} from 'captcha-solver-strategies';

// 1. Set up provider and strategy
const provider = new TwoCaptchaProvider({ apiKey: process.env.TWO_CAPTCHA_API_KEY! });
const strategy = new FallbackStrategy([provider]);
const detector = new CompositeDetector();

// 2. Create service
const service = new CaptchaService(detector, strategy);

// 3. Detect and solve in one call
const solution = await service.detectAndSolve(pageHtml, 'https://target.com/login');
console.log('Token:', solution.token);
```

## Provider Setup

### 2captcha

```typescript
import { TwoCaptchaProvider } from 'captcha-solver-strategies';

const provider = new TwoCaptchaProvider({
  apiKey: 'your_2captcha_api_key',
  pollingIntervalMs: 5000,  // Check every 5s (default)
  timeoutMs: 120000,        // Timeout after 2min (default)
});

const balance = await provider.getBalance();
console.log(`2captcha balance: $${balance}`);
```

### Anti-Captcha

```typescript
import { AntiCaptchaProvider } from 'captcha-solver-strategies';

const provider = new AntiCaptchaProvider({
  apiKey: 'your_anti_captcha_api_key',
  pollingIntervalMs: 5000,
  timeoutMs: 120000,
});
```

### CapSolver

```typescript
import { CapsolverProvider } from 'captcha-solver-strategies';

const provider = new CapsolverProvider({
  apiKey: 'your_capsolver_api_key',
  pollingIntervalMs: 3000,  // CapSolver is often faster
  timeoutMs: 120000,
});
```

### Manual (development/debugging)

```typescript
import { ManualProvider } from 'captcha-solver-strategies';

// Prompts in terminal — useful during development
const manual = new ManualProvider({ timeoutMs: 300000 });
```

## Strategies

### Fallback Strategy

Tries providers in order. If the primary fails, moves to the next.

```typescript
import { FallbackStrategy, BudgetTracker } from 'captcha-solver-strategies';

const budget = new BudgetTracker({ dailyLimitUsd: 5, monthlyLimitUsd: 100 });

const strategy = new FallbackStrategy(
  [twoCaptcha, antiCaptcha, capsolver, manual],
  budget,
);
```

### Cost-Optimized Strategy

Sorts providers by price for the detected CAPTCHA type. Cheapest provider goes first.

```typescript
import { CostOptimizedStrategy } from 'captcha-solver-strategies';

const strategy = new CostOptimizedStrategy(
  [twoCaptcha, antiCaptcha, capsolver],
  budget,
);
```

### Speed-Optimized Strategy

Tracks historical solve latency per provider. Fastest goes first. Unknown providers are tried last, then ranked by actual performance.

```typescript
import { SpeedOptimizedStrategy } from 'captcha-solver-strategies';

const strategy = new SpeedOptimizedStrategy(
  [twoCaptcha, antiCaptcha, capsolver],
  budget,
);

// After some solves, check latency data
console.log(strategy.getAverageLatencies());
```

## Budget Control

```typescript
import { BudgetTracker } from 'captcha-solver-strategies';

const budget = new BudgetTracker({
  dailyLimitUsd: 5.00,
  monthlyLimitUsd: 100.00,
});

// Budget is checked before each solve attempt
// Throws BudgetExceededError when limits are reached

const report = budget.getReport();
console.log(`Today: $${report.dailySpend.toFixed(4)} / $${report.dailyLimit}`);
console.log(`Month: $${report.monthlySpend.toFixed(4)} / $${report.monthlyLimit}`);
console.log('By provider:', report.byProvider);
console.log('By type:', report.byType);
```

## Browser Integration

Transparent CAPTCHA handling with Puppeteer:

```typescript
import puppeteer from 'puppeteer';
import {
  CompositeDetector,
  FallbackStrategy,
  TwoCaptchaProvider,
  CaptchaInterceptor,
} from 'captcha-solver-strategies';

const browser = await puppeteer.launch({ headless: true });
const page = await browser.newPage();

const detector = new CompositeDetector();
const provider = new TwoCaptchaProvider({ apiKey: process.env.TWO_CAPTCHA_API_KEY! });
const strategy = new FallbackStrategy([provider]);

const interceptor = new CaptchaInterceptor(detector, strategy, {
  autoSolve: true,
  onDetected: (challenge) => console.log('Found:', challenge.type),
  onSolved: (solution) => console.log('Solved in', solution.solveTimeMs, 'ms'),
  onError: (err) => console.error('CAPTCHA error:', err.message),
});

await interceptor.attach(page);
await page.goto('https://target-with-captcha.com/login');
// CAPTCHA is automatically detected, solved, and injected
```

## Analytics

```typescript
const service = new CaptchaService(detector, strategy);

// ... after multiple solves ...

const analytics = service.getAnalytics();
const report = analytics.getReport();

console.log('Success rate:', (report.successRate * 100).toFixed(1) + '%');
console.log('Avg solve time:', report.averageSolveTimeMs.toFixed(0) + 'ms');
console.log('Total cost:', '$' + report.totalCost.toFixed(4));

// Or print a formatted report
analytics.printReport();
```

## Configuration

Environment variables (see `.env.example`):

| Variable | Description | Default |
|----------|-------------|---------|
| `TWO_CAPTCHA_API_KEY` | 2captcha.com API key | — |
| `ANTI_CAPTCHA_API_KEY` | anti-captcha.com API key | — |
| `CAPSOLVER_API_KEY` | capsolver.com API key | — |
| `CAPTCHA_BUDGET_DAILY_USD` | Daily spending limit | `5.00` |
| `CAPTCHA_BUDGET_MONTHLY_USD` | Monthly spending limit | `100.00` |
| `CAPTCHA_CACHE_TTL_SECONDS` | Solution cache TTL | `90` |
| `CAPTCHA_DEFAULT_TIMEOUT_MS` | Solve timeout | `120000` |
| `CAPTCHA_STRATEGY` | Default strategy (`fallback`, `cost`, `speed`) | `fallback` |
| `LOG_LEVEL` | Winston log level | `info` |

Programmatic configuration with Zod validation:

```typescript
import { loadConfig } from 'captcha-solver-strategies';

const config = loadConfig({
  strategy: 'cost',
  budgetDailyUsd: 10,
});
```

## Testing

```bash
npm test              # Run all tests
npm run test:watch    # Watch mode
npm run test:coverage # Coverage report
```

Tests use realistic HTML fixtures that mirror actual CAPTCHA implementations found on production websites.

## License

MIT
