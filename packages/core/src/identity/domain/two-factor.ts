import { z } from "zod";

export const TWO_FACTOR_METHODS = ["totp", "recovery"] as const;
export type TwoFactorMethod = (typeof TWO_FACTOR_METHODS)[number];

export const TWO_FACTOR_CHALLENGE_PURPOSES = ["verify", "enroll"] as const;
export type TwoFactorChallengePurpose = (typeof TWO_FACTOR_CHALLENGE_PURPOSES)[number];

export const TWO_FACTOR_CHALLENGE_TTL_MS = 5 * 60 * 1000;
export const TWO_FACTOR_SETUP_TTL_MS = 10 * 60 * 1000;
export const MAX_TWO_FACTOR_ATTEMPTS = 5;

const codeInput = z.string().trim().min(1).max(64);

export const verifyTwoFactorInput = z.strictObject({
  challengeToken: z.string().trim().min(1).max(256),
  method: z.enum(TWO_FACTOR_METHODS),
  code: codeInput,
  ip: z.string().trim().min(1).max(128),
});

export const beginTwoFactorSetupInput = z.strictObject({
  password: z.string().min(1).max(1024).optional(),
});

export const confirmTwoFactorSetupInput = z.strictObject({
  code: codeInput,
});

export const disableTwoFactorInput = z.strictObject({
  password: z.string().min(1).max(1024),
  method: z.enum(TWO_FACTOR_METHODS),
  code: codeInput,
});

export const regenerateRecoveryCodesInput = z.strictObject({
  password: z.string().min(1).max(1024),
});

export const twoFactorPolicyInput = z.strictObject({
  requireTwoFactor: z.boolean(),
});

export interface TwoFactorStatus {
  enabled: boolean;
  required: boolean;
  setupPending: boolean;
  recoveryCodeCount: number;
}
