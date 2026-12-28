import { z } from "zod";

export const MAIL_ENCRYPTIONS = ["none", "starttls", "tls"] as const;
export type MailEncryption = (typeof MAIL_ENCRYPTIONS)[number];

const host = z
  .string()
  .trim()
  .min(1)
  .max(253)
  .refine((value) => !/\s/.test(value), "host");

const address = z.email().max(254);

export const mailSettingsInput = z.strictObject({
  host,
  port: z.number().int().min(1).max(65535),
  encryption: z.enum(MAIL_ENCRYPTIONS),
  username: z.string().max(254).optional(),
  password: z.string().max(1024).optional(),
  fromAddress: address,
  fromName: z.string().max(200).optional(),
});

export type MailSettingsInput = z.infer<typeof mailSettingsInput>;

export interface MailSettingsView {
  host: string;
  port: number;
  encryption: MailEncryption;
  username: string;
  fromAddress: string;
  fromName: string;
  passwordSet: boolean;
}

export const mailAddress = address;

export const mailMessageInput = z.strictObject({
  to: address,
  subject: z.string().trim().min(1).max(200),
  text: z.string().min(1).max(100_000),
});

export type MailMessage = z.infer<typeof mailMessageInput>;

export const MAIL_JOB = "email.send";
export const MAIL_TIMEOUT_MS = 30_000;
export const TEST_SUBJECT = "Press test email";
export const TEST_BODY = "This is a test email from Press. If you received it, mail settings work.";

export interface MailStatus {
  outcome: "sent" | "failed";
  errorCode: string | null;
  updatedAt: Date;
}

export const MAIL_KEYS = {
  host: "mail.host",
  port: "mail.port",
  encryption: "mail.encryption",
  username: "mail.username",
  password: "mail.password",
  fromAddress: "mail.fromAddress",
  fromName: "mail.fromName",
} as const;
