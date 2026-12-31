import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

export const RECOVERY_CODE_COUNT = 10;
export const RECOVERY_CODE_LENGTH = 10;
const RECOVERY_CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function generateRecoveryCodes(): string[] {
  const codes: string[] = [];
  for (let index = 0; index < RECOVERY_CODE_COUNT; index++) {
    let code = "";
    for (let pos = 0; pos < RECOVERY_CODE_LENGTH; pos++) {
      code += RECOVERY_CODE_ALPHABET[randomInt(0, RECOVERY_CODE_ALPHABET.length)] ?? "A";
    }
    codes.push(formatRecoveryCode(code));
  }
  return codes;
}

export function normalizeRecoveryCode(code: string): string {
  return code.toUpperCase().replace(/[^0-9A-Z]/gu, "");
}

export function formatRecoveryCode(code: string): string {
  const normalized = normalizeRecoveryCode(code);
  return `${normalized.slice(0, 5)}-${normalized.slice(5)}`;
}

export function hashRecoveryCode(key: Buffer, code: string): string {
  return createHmac("sha256", key).update(normalizeRecoveryCode(code), "utf8").digest("hex");
}

export function recoveryCodeMatches(key: Buffer, code: string, storedHash: string): boolean {
  const computed = Buffer.from(hashRecoveryCode(key, code), "hex");
  const stored = Buffer.from(storedHash, "hex");
  if (computed.length !== stored.length) return false;
  return timingSafeEqual(computed, stored);
}
