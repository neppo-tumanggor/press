export { startWorker } from "./app/background.ts";
export { enqueue, type NewJob } from "./app/enqueue.ts";
export { type JobRecord, listJobs } from "./app/jobs.ts";
export { log } from "./app/log.ts";
export {
  enqueueMail,
  readMailStatus,
  registerMailHandler,
  sendTestEmail,
} from "./app/mail-send.ts";
export { readMailSettings, saveMailSettings } from "./app/mail-settings.ts";
export {
  type JobHandler,
  registerEvent,
  registerJob,
  resetHandlers,
} from "./app/registry.ts";
export { loadSecret } from "./app/secret.ts";
export {
  type Clock,
  processOnce,
  recover,
  releaseHeld,
  runWorker,
} from "./app/worker.ts";
export { type Actor, ROLES, type Role } from "./domain/actor.ts";
export {
  Forbidden,
  InvalidJob,
  InvalidMail,
  InvalidMailSettings,
  MailNotConfigured,
  PermanentJobFailure,
  RetryableJobFailure,
  SecretUnavailable,
} from "./domain/errors.ts";
export { MAX_ATTEMPTS } from "./domain/job.ts";
export type { MailSettingsView, MailStatus } from "./domain/mail.ts";
export { MAIL_JOB, MAIL_TIMEOUT_MS, TEST_SUBJECT } from "./domain/mail.ts";
