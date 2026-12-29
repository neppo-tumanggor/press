import { Button, type Locale, m, TextField, type Theme } from "@press/ui";
import { type FormEvent, useState } from "react";
import { ApiError, requestJson } from "./api-client.ts";
import styles from "./auth-shell.module.css";
import { AuthShell } from "./auth-shell.tsx";

function ResetRequestForm({ locale }: { locale: Locale }) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorCode, setErrorCode] = useState<string | undefined>(undefined);

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSubmitting(true);
    setErrorCode(undefined);
    try {
      await requestJson("/_press/api/auth/password-reset/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      setSent(true);
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "unavailable");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={(e) => void onSubmit(e)} noValidate>
      <TextField
        name="email"
        type="email"
        autoComplete="email"
        label={m.auth_email({}, { locale })}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <Button type="submit" disabled={submitting}>
        {m.auth_reset_request_submit({}, { locale })}
      </Button>
      {sent ? (
        <p className={styles.notice} role="status">
          {m.auth_reset_requested({}, { locale })}
        </p>
      ) : null}
      {errorCode ? (
        <p className={styles.error} role="alert">
          {m.auth_error_generic({}, { locale })}
        </p>
      ) : null}
      <a className={styles.link} href="/_press/login">
        {m.auth_back_to_login({}, { locale })}
      </a>
    </form>
  );
}

function ResetConfirmForm({ locale, token }: { locale: Locale; token: string }) {
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [errorCode, setErrorCode] = useState<string | undefined>(undefined);

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSubmitting(true);
    setErrorCode(undefined);
    try {
      await requestJson("/_press/api/auth/password-reset/confirm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      setDone(true);
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "unavailable");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={(e) => void onSubmit(e)} noValidate>
      <TextField
        name="password"
        type="password"
        autoComplete="new-password"
        label={m.auth_new_password({}, { locale })}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <p className={styles.hint}>{m.auth_password_hint({}, { locale })}</p>
      <Button type="submit" disabled={submitting}>
        {m.auth_reset_confirm_submit({}, { locale })}
      </Button>
      {done ? (
        <p className={styles.notice} role="status">
          {m.auth_reset_done({}, { locale })}
        </p>
      ) : null}
      {errorCode ? (
        <p className={styles.error} role="alert">
          {errorCode === "invalid_token"
            ? m.auth_error_token({}, { locale })
            : m.auth_error_generic({}, { locale })}
        </p>
      ) : null}
      <a className={styles.link} href="/_press/login">
        {m.auth_back_to_login({}, { locale })}
      </a>
    </form>
  );
}

export function ResetPasswordPage({
  locale = "en",
  theme = "system",
  token = "",
}: {
  locale?: Locale;
  theme?: Theme;
  token?: string;
}) {
  return (
    <AuthShell
      locale={locale}
      theme={theme}
      title={(activeLocale) => m.auth_reset_title({}, { locale: activeLocale })}
    >
      {(activeLocale) =>
        token ? (
          <ResetConfirmForm locale={activeLocale} token={token} />
        ) : (
          <ResetRequestForm locale={activeLocale} />
        )
      }
    </AuthShell>
  );
}
