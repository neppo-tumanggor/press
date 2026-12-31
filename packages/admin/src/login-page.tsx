import { Button, type Locale, m, TextField, type Theme } from "@press/ui";
import { type FormEvent, useState } from "react";
import { ApiError, requestJson } from "./api-client.ts";
import styles from "./auth-shell.module.css";
import { AuthShell } from "./auth-shell.tsx";

type LoginResponse = { user: { id: string } } | { twoFactor: { action: "verify" | "enroll" } };

function errorText(code: string | undefined, locale: Locale): string {
  if (code === "rate_limited") return m.auth_error_rate_limited({}, { locale });
  if (code === "invalid_credentials") return m.auth_error_credentials({}, { locale });
  if (code === "invalid_two_factor_code") return m.two_factor_error_code({}, { locale });
  if (code === "invalid_two_factor_challenge") return m.two_factor_error_challenge({}, { locale });
  if (code === "invalid_input") return m.two_factor_error_code({}, { locale });
  return m.auth_error_generic({}, { locale });
}

function LoginForm({
  locale,
  onSuccess,
  onEnroll,
}: {
  locale: Locale;
  onSuccess: () => void;
  onEnroll: () => void;
}) {
  const [step, setStep] = useState<"password" | "totp" | "recovery">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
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
      }).then((result) => {
        const response = result as unknown as LoginResponse | undefined;
        if (response && "twoFactor" in response) {
          if (response.twoFactor.action === "enroll") {
            onEnroll();
          } else {
            setStep("totp");
          }
          return;
        }
        onSuccess();
      });
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "unavailable");
    } finally {
      setSubmitting(false);
    }
  }

  async function onVerify(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSubmitting(true);
    setErrorCode(undefined);
    try {
      await requestJson("/_press/api/auth/two-factor/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ method: step === "recovery" ? "recovery" : "totp", code }),
      });
      onSuccess();
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "unavailable");
      if (error instanceof ApiError && error.code === "invalid_two_factor_challenge") {
        setStep("password");
        setCode("");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (step !== "password") {
    return (
      <form className={styles.form} onSubmit={(e) => void onVerify(e)} noValidate>
        <h2 className={styles.heading}>{m.two_factor_login_title({}, { locale })}</h2>
        <p className={styles.hint}>
          {step === "recovery"
            ? m.two_factor_recovery_login_hint({}, { locale })
            : m.two_factor_login_hint({}, { locale })}
        </p>
        <TextField
          name="code"
          type="text"
          inputMode={step === "recovery" ? "text" : "numeric"}
          autoComplete="one-time-code"
          label={
            step === "recovery"
              ? m.two_factor_code_method_recovery({}, { locale })
              : m.two_factor_code_label({}, { locale })
          }
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
        <Button type="submit" disabled={submitting}>
          {m.two_factor_login_submit({}, { locale })}
        </Button>
        <button
          type="button"
          className={styles.linkButton}
          onClick={() => {
            setStep(step === "recovery" ? "totp" : "recovery");
            setCode("");
            setErrorCode(undefined);
          }}
        >
          {step === "recovery"
            ? m.two_factor_login_use_totp({}, { locale })
            : m.two_factor_login_use_recovery({}, { locale })}
        </button>
        {errorCode ? (
          <p className={styles.error} role="alert">
            {errorText(errorCode, locale)}
          </p>
        ) : null}
        <a className={styles.link} href="/_press/reset-password">
          {m.auth_forgot_password({}, { locale })}
        </a>
      </form>
    );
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
          {errorText(errorCode, locale)}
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
        <LoginForm
          locale={activeLocale}
          onSuccess={() => onNavigate("/_press")}
          onEnroll={() => onNavigate("/_press/profile?setup=2fa")}
        />
      )}
    </AuthShell>
  );
}
