import { CaptchaType } from '../enums/captcha-type.enum';

export interface SolveAttempt {
  id: string;
  type: CaptchaType;
  provider: string;
  startedAt: Date;
  completedAt?: Date;
  success: boolean;
  error?: string;
  retryCount: number;
  latencyMs: number;
  cost: number;
}

export function createSolveAttempt(params: {
  type: CaptchaType;
  provider: string;
}): SolveAttempt {
  return {
    id: generateAttemptId(),
    type: params.type,
    provider: params.provider,
    startedAt: new Date(),
    success: false,
    retryCount: 0,
    latencyMs: 0,
    cost: 0,
  };
}

export function completeAttempt(
  attempt: SolveAttempt,
  result: { success: boolean; error?: string; cost?: number },
): SolveAttempt {
  const now = new Date();
  return {
    ...attempt,
    completedAt: now,
    success: result.success,
    error: result.error,
    cost: result.cost ?? 0,
    latencyMs: now.getTime() - attempt.startedAt.getTime(),
  };
}

function generateAttemptId(): string {
  return `attempt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}
