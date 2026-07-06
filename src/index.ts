// Core
export { CaptchaType, CAPTCHA_TYPE_LABELS } from './core/enums/captcha-type.enum';
export { CaptchaChallenge, createCaptchaChallenge } from './core/entities/captcha-challenge';
export { CaptchaSolution, createCaptchaSolution, isSolutionExpired } from './core/entities/captcha-solution';
export { SolveAttempt, createSolveAttempt, completeAttempt } from './core/entities/solve-attempt';
export { ICaptchaDetector } from './core/interfaces/captcha-detector.interface';
export { ICaptchaSolver } from './core/interfaces/captcha-solver.interface';
export { ISolverProvider, ProviderPricing } from './core/interfaces/solver-provider.interface';
export {
  CaptchaError,
  CaptchaNotFoundError,
  SolveTimeoutError,
  ProviderUnavailableError,
  BudgetExceededError,
  UnsupportedCaptchaTypeError,
  AllProvidersFailedError,
} from './core/errors/captcha-errors';

// Detectors
export { RecaptchaV2Detector } from './infrastructure/detectors/recaptcha-v2-detector';
export { RecaptchaV3Detector } from './infrastructure/detectors/recaptcha-v3-detector';
export { HcaptchaDetector } from './infrastructure/detectors/hcaptcha-detector';
export { TurnstileDetector } from './infrastructure/detectors/turnstile-detector';
export { ImageCaptchaDetector } from './infrastructure/detectors/image-captcha-detector';
export { TextCaptchaDetector } from './infrastructure/detectors/text-captcha-detector';
export { CompositeDetector } from './infrastructure/detectors/composite-detector';

// Providers
export { TwoCaptchaProvider } from './infrastructure/providers/two-captcha-provider';
export { AntiCaptchaProvider } from './infrastructure/providers/anti-captcha-provider';
export { CapsolverProvider } from './infrastructure/providers/capsolver-provider';
export { ManualProvider } from './infrastructure/providers/manual-provider';

// Solvers
export { RecaptchaV2Solver } from './infrastructure/solvers/recaptcha-v2-solver';
export { RecaptchaV3Solver } from './infrastructure/solvers/recaptcha-v3-solver';
export { HcaptchaSolver } from './infrastructure/solvers/hcaptcha-solver';
export { ImageCaptchaSolver } from './infrastructure/solvers/image-captcha-solver';
export { TextCaptchaSolver } from './infrastructure/solvers/text-captcha-solver';

// Strategies
export { FallbackStrategy } from './infrastructure/strategies/fallback-strategy';
export { CostOptimizedStrategy } from './infrastructure/strategies/cost-optimized-strategy';
export { SpeedOptimizedStrategy } from './infrastructure/strategies/speed-optimized-strategy';
export { BudgetTracker, BudgetConfig } from './infrastructure/strategies/budget-tracker';

// Browser integration
export { CaptchaInterceptor, InterceptorOptions } from './infrastructure/browser/captcha-interceptor';
export { TokenInjector } from './infrastructure/browser/token-injector';

// Cache
export { SolutionCache, CacheConfig } from './infrastructure/cache/solution-cache';

// Application
export { CaptchaService, CaptchaServiceConfig } from './application/captcha-service';
export { Analytics, AnalyticsReport } from './application/analytics';

// Config
export { loadConfig, AppConfig } from './config/config';
