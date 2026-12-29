import { Button, type Locale, m, TextField, type Theme } from "@press/ui";
import { type FormEvent, useState } from "react";
import { ApiError, requestJson } from "./api-client.ts";
import styles from "./auth-shell.module.css";
import { AuthShell } from "./auth-shell.tsx";

function InviteForm({
  locale,
  token,
  onSuccess,
}: {
  locale: Locale;
  token: string;
  onSuccess: () => void;
}) {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorCode, setErrorCode] = useState<string | undefined>(undefined);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  if (!token) {
    return (
      <div className={styles.form}>
        <p className={styles.error} role="alert">
          {m.auth_error_token({}, { locale })}
        </p>
        <a className={styles.link} href="/_press/login">
          {m.auth_back_to_login({}, { locale })}
        </a>
      </div>
    );
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSubmitting(true);
    setErrorCode(undefined);
    setFieldErrors({});
    try {
      await requestJson("/_press/api/auth/invite/accept", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, name, password }),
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
        name="name"
        label={m.auth_name({}, { locale })}
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={fieldError("name")}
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
        {m.auth_invite_submit({}, { locale })}
      </Button>
      {errorCode ? (
        <p className={styles.error} role="alert">
          {errorCode === "invalid_token"
            ? m.auth_error_token({}, { locale })
            : m.auth_error_generic({}, { locale })}
        </p>
      ) : null}
    </form>
  );
}

export function InvitePage({
  locale = "en",
  theme = "system",
  token = "",
  onNavigate = (url: string) => {
    window.location.assign(url);
  },
}: {
  locale?: Locale;
  theme?: Theme;
  token?: string;
  onNavigate?: (url: string) => void;
}) {
  return (
    <AuthShell
      locale={locale}
      theme={theme}
      title={(activeLocale) => m.auth_invite_title({}, { locale: activeLocale })}
    >
      {(activeLocale) => (
        <InviteForm locale={activeLocale} token={token} onSuccess={() => onNavigate("/_press")} />
      )}
    </AuthShell>
  );
}
