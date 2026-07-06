import { CaptchaType } from '../enums/captcha-type.enum';

export interface CaptchaSolution {
  token: string;
  type: CaptchaType;
  provider: string;
  solveTimeMs: number;
  cost: number;
  timestamp: Date;
  expiresAt: Date;
}

export function createCaptchaSolution(params: {
  token: string;
  type: CaptchaType;
  provider: string;
  solveTimeMs: number;
  cost: number;
  ttlSeconds?: number;
}): CaptchaSolution {
  const now = new Date();
  const ttl = params.ttlSeconds ?? 120;

  return {
    token: params.token,
    type: params.type,
    provider: params.provider,
    solveTimeMs: params.solveTimeMs,
    cost: params.cost,
    timestamp: now,
    expiresAt: new Date(now.getTime() + ttl * 1000),
  };
}

export function isSolutionExpired(solution: CaptchaSolution): boolean {
  return new Date() >= solution.expiresAt;
}
