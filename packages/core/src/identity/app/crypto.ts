import { createHash, randomBytes, randomInt } from "node:crypto";
import { constantTimeEqual, hashPassword, verifyPassword } from "better-auth/crypto";

// Unambiguous uppercase alphabet (no 0/O/1/I/L) for human-typed setup codes.
const SETUP_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function hashUserPassword(password: string): Promise<string> {
  return hashPassword(password);
}

export function verifyUserPassword(password: string, hash: string): Promise<boolean> {
  return verifyPassword({ password, hash });
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

export function generateSetupCode(): string {
  const chars: string[] = [];
  for (let i = 0; i < 16; i++) {
    chars.push(SETUP_ALPHABET[randomInt(0, SETUP_ALPHABET.length)] ?? "A");
  }
  return `${chars.slice(0, 4).join("")}-${chars.slice(4, 8).join("")}-${chars.slice(8, 12).join("")}-${chars.slice(12, 16).join("")}`;
}

export function constantTimeHashEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return constantTimeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}
