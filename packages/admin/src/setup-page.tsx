import { Button, type Locale, m, TextField, type Theme } from "@press/ui";
import { type FormEvent, useState } from "react";
import { ApiError, requestJson } from "./api-client.ts";
import styles from "./auth-shell.module.css";
import { AuthShell } from "./auth-shell.tsx";

function SetupForm({ locale, onSuccess }: { locale: Locale; onSuccess: () => void }) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorCode, setErrorCode] = useState<string | undefined>(undefined);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSubmitting(true);
    setErrorCode(undefined);
    setFieldErrors({});
    try {
      await requestJson("/_press/api/auth/setup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code, name, email, password }),
      });
      onSuccess();
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorCode(error.code);
        setFieldErrors(error.fields);
      } else {
        setErrorCode("unavailable");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const fieldError = (key: string): string | undefined =>
    fieldErrors[key] ? m.email_field_invalid({}, { locale }) : undefined;

  return (
    <form className={styles.form} onSubmit={(e) => void onSubmit(e)} noValidate>
      <TextField
        name="code"
        label={m.auth_setup_code({}, { locale })}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        error={fieldError("code")}
      />
      <TextField
        name="name"
        label={m.auth_name({}, { locale })}
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={fieldError("name")}
      />
      <TextField
        name="email"
        type="email"
        autoComplete="email"
        label={m.auth_email({}, { locale })}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={fieldError("email")}
      />
      <TextField
        name="password"
        type="password"
        autoComplete="new-password"
        label={m.auth_password({}, { locale })}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={fieldError("password")}
      />
      <p className={styles.hint}>{m.auth_password_hint({}, { locale })}</p>
      <Button type="submit" disabled={submitting}>
        {m.auth_setup_submit({}, { locale })}
      </Button>
      {errorCode ? (
        <p className={styles.error} role="alert">
          {errorCode === "invalid_setup_code"
            ? m.auth_error_setup_code({}, { locale })
            : m.auth_error_generic({}, { locale })}
        </p>
      ) : null}
    </form>
  );
}

export function SetupPage({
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
      title={(activeLocale) => m.auth_setup_title({}, { locale: activeLocale })}
    >
      {(activeLocale) => (
        <SetupForm locale={activeLocale} onSuccess={() => onNavigate("/_press")} />
      )}
    </AuthShell>
  );
}
