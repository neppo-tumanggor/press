import {
  Button,
  ErrorState,
  LoadingState,
  type Locale,
  m,
  Panel,
  TextField,
  type Theme,
} from "@press/ui";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { ApiError, requestJson } from "./api-client.ts";
import { DashboardShell } from "./dashboard.tsx";
import { PanelBoundary } from "./panel-boundary.tsx";
import styles from "./profile-page.module.css";

interface TwoFactorStatusDto {
  enabled: boolean;
  required: boolean;
  setupPending: boolean;
  recoveryCodeCount: number;
}

interface SetupDto {
  otpauthUri: string;
  secret: string;
  expiresAt: string;
}

function errorText(code: string | undefined, locale: Locale): string {
  if (code === "invalid_two_factor_code") return m.two_factor_error_code({}, { locale });
  if (code === "invalid_credentials") return m.two_factor_error_credentials({}, { locale });
  if (code === "invalid_two_factor_challenge") return m.two_factor_error_challenge({}, { locale });
  if (code === "rate_limited") return m.two_factor_error_rate_limited({}, { locale });
  if (code === "two_factor_required") return m.two_factor_error_required({}, { locale });
  return m.two_factor_error_action({}, { locale });
}

function RecoveryCodes({
  codes,
  locale,
  onDone,
}: {
  codes: string[];
  locale: Locale;
  onDone?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  function download(): void {
    if (typeof URL.createObjectURL !== "function") return;
    const blob = new Blob([`${codes.join("\n")}\n`], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "press-recovery-codes.txt";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
  return (
    <div className={styles.notice} role="status">
      <h2 className={styles.subheading}>{m.two_factor_recovery_title({}, { locale })}</h2>
      <p>{m.two_factor_recovery_warning({}, { locale })}</p>
      <ul className={styles.codes}>
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className={styles.actions}>
        <Button type="button" variant="secondary" onClick={() => void copy()}>
          {m.two_factor_recovery_copy({}, { locale })}
        </Button>
        <Button type="button" variant="secondary" onClick={download}>
          {m.two_factor_recovery_download({}, { locale })}
        </Button>
        {onDone ? (
          <Button type="button" onClick={onDone}>
            {m.two_factor_recovery_done({}, { locale })}
          </Button>
        ) : null}
      </div>
      {copied ? <p className={styles.hint}>{m.two_factor_copied({}, { locale })}</p> : null}
    </div>
  );
}

function ProfileContent({
  locale,
  setupWithChallenge,
}: {
  locale: Locale;
  setupWithChallenge: boolean;
}) {
  const statusQuery = useQuery({
    queryKey: ["two-factor-status"],
    queryFn: () => requestJson<TwoFactorStatusDto>("/_press/api/auth/two-factor"),
  });
  const [errorCode, setErrorCode] = useState<string | undefined>(undefined);
  const [actions, setActions] = useState<
    "idle" | "setup-password" | "confirm" | "regenerate" | "disable"
  >("idle");
  const [password, setPassword] = useState("");
  const [setup, setSetup] = useState<SetupDto | undefined>(undefined);
  const [code, setCode] = useState("");
  const [method, setMethod] = useState<"totp" | "recovery">("totp");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | undefined>(undefined);
  const [notice, setNotice] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);

  async function beginSetup(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSubmitting(true);
    setErrorCode(undefined);
    try {
      const result = await requestJson<SetupDto>("/_press/api/auth/two-factor/setup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(setupWithChallenge ? {} : { password }),
      });
      setSetup(result);
      setActions("confirm");
      setPassword("");
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "unavailable");
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmSetup(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSubmitting(true);
    setErrorCode(undefined);
    try {
      const result = await requestJson<{ recoveryCodes: string[] }>(
        "/_press/api/auth/two-factor/confirm",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ code }),
        },
      );
      setRecoveryCodes(result.recoveryCodes);
      setSetup(undefined);
      setActions("idle");
      setCode("");
      setNotice(m.two_factor_saved({}, { locale }));
      await statusQuery.refetch();
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "unavailable");
    } finally {
      setSubmitting(false);
    }
  }

  async function regenerate(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSubmitting(true);
    setErrorCode(undefined);
    try {
      const result = await requestJson<{ recoveryCodes: string[] }>(
        "/_press/api/auth/two-factor/recovery-codes",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ password }),
        },
      );
      setRecoveryCodes(result.recoveryCodes);
      setPassword("");
      setActions("idle");
      setNotice(m.two_factor_saved({}, { locale }));
      await statusQuery.refetch();
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "unavailable");
    } finally {
      setSubmitting(false);
    }
  }

  async function disable(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSubmitting(true);
    setErrorCode(undefined);
    try {
      await requestJson<void>("/_press/api/auth/two-factor/disable", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password, method, code }),
      });
      setPassword("");
      setCode("");
      setActions("idle");
      setRecoveryCodes(undefined);
      setNotice(m.two_factor_saved({}, { locale }));
      await statusQuery.refetch();
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "unavailable");
    } finally {
      setSubmitting(false);
    }
  }

  if (statusQuery.isLoading) return <LoadingState locale={locale} />;
  if (statusQuery.isError || !statusQuery.data) {
    return <ErrorState locale={locale} title={m.two_factor_error_load({}, { locale })} />;
  }
  const status = statusQuery.data;

  return (
    <div className={styles.column}>
      <Panel title={m.two_factor_title({}, { locale })}>
        <p className={styles.status}>
          {status.enabled
            ? m.two_factor_status_on({}, { locale })
            : m.two_factor_status_off({}, { locale })}
        </p>
        {status.required ? (
          <p className={styles.required}>{m.two_factor_required({}, { locale })}</p>
        ) : null}
        {status.enabled ? (
          <p className={styles.hint}>
            {m.two_factor_recovery_remaining({ count: status.recoveryCodeCount }, { locale })}
          </p>
        ) : null}
        {notice ? (
          <p className={styles.notice} role="status">
            {notice}
          </p>
        ) : null}
        {errorCode ? (
          <p className={styles.error} role="alert">
            {errorText(errorCode, locale)}
          </p>
        ) : null}

        {!status.enabled && actions === "idle" ? (
          <form className={styles.form} onSubmit={(e) => void beginSetup(e)} noValidate>
            {!setupWithChallenge ? (
              <>
                <h2 className={styles.subheading}>{m.two_factor_setup_password({}, { locale })}</h2>
                <p className={styles.hint}>{m.two_factor_setup_password_hint({}, { locale })}</p>
                <TextField
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  label={m.auth_password({}, { locale })}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </>
            ) : null}
            <div className={styles.actions}>
              <Button type="submit" disabled={submitting}>
                {setupWithChallenge
                  ? m.two_factor_setup_start({}, { locale })
                  : m.two_factor_setup_submit({}, { locale })}
              </Button>
            </div>
          </form>
        ) : null}

        {actions === "confirm" && setup ? (
          <form className={styles.form} onSubmit={(e) => void confirmSetup(e)} noValidate>
            <h2 className={styles.subheading}>{m.two_factor_setup_start({}, { locale })}</h2>
            <p className={styles.hint}>{m.two_factor_setup_scan({}, { locale })}</p>
            <p className={styles.secret}>
              <span>{m.two_factor_secret_label({}, { locale })}</span>
              <code>{setup.secret}</code>
            </p>
            <p className={styles.uri}>
              <code>{setup.otpauthUri}</code>
            </p>
            <TextField
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              label={m.two_factor_code_label({}, { locale })}
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <div className={styles.actions}>
              <Button type="submit" disabled={submitting}>
                {m.two_factor_confirm({}, { locale })}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setActions("idle");
                  setSetup(undefined);
                  setCode("");
                }}
              >
                {m.two_factor_cancel({}, { locale })}
              </Button>
            </div>
          </form>
        ) : null}

        {recoveryCodes ? (
          <RecoveryCodes
            codes={recoveryCodes}
            locale={locale}
            onDone={() => {
              setRecoveryCodes(undefined);
              if (setupWithChallenge) window.location.assign("/_press");
            }}
          />
        ) : null}

        {status.enabled && actions === "idle" ? (
          <div className={styles.actions}>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setActions("regenerate");
                setErrorCode(undefined);
                setNotice(undefined);
              }}
            >
              {m.two_factor_regenerate({}, { locale })}
            </Button>
            {!status.required ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setActions("disable");
                  setErrorCode(undefined);
                  setNotice(undefined);
                }}
              >
                {m.two_factor_disable({}, { locale })}
              </Button>
            ) : null}
          </div>
        ) : null}

        {status.enabled && actions === "regenerate" ? (
          <form className={styles.form} onSubmit={(e) => void regenerate(e)} noValidate>
            <h2 className={styles.subheading}>{m.two_factor_regenerate({}, { locale })}</h2>
            <p className={styles.hint}>{m.two_factor_regenerate_hint({}, { locale })}</p>
            <TextField
              name="password"
              type="password"
              autoComplete="current-password"
              label={m.auth_password({}, { locale })}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <div className={styles.actions}>
              <Button type="submit" disabled={submitting}>
                {m.two_factor_regenerate_submit({}, { locale })}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setActions("idle")}>
                {m.two_factor_cancel({}, { locale })}
              </Button>
            </div>
          </form>
        ) : null}

        {status.enabled && actions === "disable" ? (
          <form className={styles.form} onSubmit={(e) => void disable(e)} noValidate>
            <h2 className={styles.subheading}>{m.two_factor_disable({}, { locale })}</h2>
            <p className={styles.hint}>{m.two_factor_disable_hint({}, { locale })}</p>
            <TextField
              name="password"
              type="password"
              autoComplete="current-password"
              label={m.auth_password({}, { locale })}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <div className={styles.choice}>
              <label>
                <input
                  type="radio"
                  name="method"
                  value="totp"
                  checked={method === "totp"}
                  onChange={() => setMethod("totp")}
                />
                {m.two_factor_code_method_totp({}, { locale })}
              </label>
              <label>
                <input
                  type="radio"
                  name="method"
                  value="recovery"
                  checked={method === "recovery"}
                  onChange={() => setMethod("recovery")}
                />
                {m.two_factor_code_method_recovery({}, { locale })}
              </label>
            </div>
            <TextField
              name="code"
              type="text"
              autoComplete="one-time-code"
              label={
                method === "recovery"
                  ? m.two_factor_code_method_recovery({}, { locale })
                  : m.two_factor_code_label({}, { locale })
              }
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <div className={styles.actions}>
              <Button type="submit" disabled={submitting}>
                {m.two_factor_disable_submit({}, { locale })}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setActions("idle")}>
                {m.two_factor_cancel({}, { locale })}
              </Button>
            </div>
          </form>
        ) : null}
      </Panel>
    </div>
  );
}

export function ProfilePage({
  locale = "en",
  theme = "system",
  permissions = [],
  setupWithChallenge = false,
}: {
  locale?: Locale;
  theme?: Theme;
  permissions?: readonly string[];
  setupWithChallenge?: boolean;
}) {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <DashboardShell
        locale={locale}
        theme={theme}
        currentPath="/_press/profile"
        permissions={permissions}
        title={(activeLocale) => m.profile_title({}, { locale: activeLocale })}
      >
        {(activeLocale) => (
          <PanelBoundary locale={activeLocale}>
            <ProfileContent locale={activeLocale} setupWithChallenge={setupWithChallenge} />
          </PanelBoundary>
        )}
      </DashboardShell>
    </QueryClientProvider>
  );
}
