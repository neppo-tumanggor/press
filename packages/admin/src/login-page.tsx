import { Button, type Locale, m, TextField, type Theme } from "@press/ui";
import { type FormEvent, useState } from "react";
import { ApiError, requestJson } from "./api-client.ts";
import styles from "./auth-shell.module.css";
import { AuthShell } from "./auth-shell.tsx";

function LoginForm({ locale, onSuccess }: { locale: Locale; onSuccess: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorCode, setErrorCode] = useState<string | undefined>(undefined);

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSubmitting(true);
    setErrorCode(undefined);
    try {
      await requestJson("/_press/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      onSuccess();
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
      <TextField
        name="password"
        type="password"
        autoComplete="current-password"
        label={m.auth_password({}, { locale })}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <Button type="submit" disabled={submitting}>
        {m.auth_login_submit({}, { locale })}
      </Button>
      <a className={styles.link} href="/_press/reset-password">
        {m.auth_forgot_password({}, { locale })}
      </a>
      {errorCode ? (
        <p className={styles.error} role="alert">
          {errorCode === "rate_limited"
            ? m.auth_error_rate_limited({}, { locale })
            : errorCode === "invalid_credentials"
              ? m.auth_error_credentials({}, { locale })
              : m.auth_error_generic({}, { locale })}
        </p>
      ) : null}
    </form>
  );
}

export function LoginPage({
  locale = "en",
  theme = "system",
  onNavigate = (url: string) => {
    window.location.assign(url);
  },
}: {
  locale?: Locale;
  theme?: Theme;
  onNavigate?: (url: string) => void;
}) {
  return (
    <AuthShell
      locale={locale}
      theme={theme}
      title={(activeLocale) => m.auth_login_title({}, { locale: activeLocale })}
    >
      {(activeLocale) => (
        <LoginForm locale={activeLocale} onSuccess={() => onNavigate("/_press")} />
      )}
    </AuthShell>
  );
}
