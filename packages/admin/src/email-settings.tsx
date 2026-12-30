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
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { type FormEvent, useEffect, useState } from "react";
import { DashboardShell } from "./dashboard.tsx";
import styles from "./email-settings.module.css";
import { PanelBoundary } from "./panel-boundary.tsx";

type MailEncryption = "none" | "starttls" | "tls";

interface MailSettingsDto {
  host: string;
  port: number;
  encryption: MailEncryption;
  username: string;
  fromAddress: string;
  fromName: string;
  passwordSet: boolean;
}

interface MailStatusDto {
  outcome: "sent" | "failed";
  errorCode: string | null;
  updatedAt: string;
}

interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
    fields?: Record<string, string>;
  };
}

class ApiError extends Error {
  readonly code: string;
  readonly fields: Record<string, string>;

  constructor(code: string, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.code = code;
    this.fields = fields;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const data = (await response.json()) as T & ApiErrorPayload;
  if (!response.ok) {
    throw new ApiError(
      data.error?.code ?? "unavailable",
      data.error?.message ?? "Request failed.",
      data.error?.fields ?? {},
    );
  }
  return data;
}

function EmailSettingsContent({ locale }: { locale: Locale }) {
  const queryClient = useQueryClient();
  const [host, setHost] = useState("");
  const [port, setPort] = useState("587");
  const [encryption, setEncryption] = useState<MailEncryption>("starttls");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [clearPassword, setClearPassword] = useState(false);
  const [fromAddress, setFromAddress] = useState("");
  const [fromName, setFromName] = useState("");
  const [testRecipient, setTestRecipient] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [testFieldError, setTestFieldError] = useState<string | undefined>(undefined);

  const settingsQuery = useQuery({
    queryKey: ["mail-settings"],
    queryFn: () => requestJson<{ settings: MailSettingsDto | null }>("/_press/api/settings/email"),
  });

  const statusQuery = useQuery({
    queryKey: ["mail-status"],
    queryFn: () =>
      requestJson<{ status: MailStatusDto | null }>("/_press/api/settings/email/status"),
  });

  const savedSettings = settingsQuery.data?.settings ?? null;

  useEffect(() => {
    if (!savedSettings) return;
    setHost(savedSettings.host);
    setPort(String(savedSettings.port));
    setEncryption(savedSettings.encryption);
    setUsername(savedSettings.username);
    setFromAddress(savedSettings.fromAddress);
    setFromName(savedSettings.fromName);
    setPassword("");
    setClearPassword(false);
  }, [savedSettings]);

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload: Record<string, unknown> = {
        host,
        port: Number(port),
        encryption,
        username,
        fromAddress,
        fromName,
      };
      if (clearPassword) {
        payload.password = "";
      } else if (password !== "") {
        payload.password = password;
      }
      return requestJson<{ settings: MailSettingsDto }>("/_press/api/settings/email", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
    },
    onSuccess: (data) => {
      setFieldErrors({});
      setPassword("");
      setClearPassword(false);
      queryClient.setQueryData(["mail-settings"], data);
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        setFieldErrors(error.fields);
      }
    },
  });

  const testMutation = useMutation({
    mutationFn: () =>
      requestJson<{ jobId: string }>("/_press/api/settings/email/test", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ to: testRecipient }),
      }),
    onSuccess: () => {
      setTestFieldError(undefined);
      void queryClient.invalidateQueries({ queryKey: ["mail-status"] });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.fields.to) {
        setTestFieldError(m.email_field_invalid({}, { locale }));
      } else {
        setTestFieldError(undefined);
      }
    },
  });

  function onSaveSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    saveMutation.mutate();
  }

  function onTestSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    testMutation.mutate();
  }

  const fieldError = (name: string): string | undefined =>
    fieldErrors[name] ? m.email_field_invalid({}, { locale }) : undefined;

  const status = statusQuery.data?.status ?? null;

  return (
    <div className={styles.column}>
      <PanelBoundary locale={locale}>
        <Panel title={m.email_status_heading({}, { locale })}>
          {statusQuery.isLoading ? (
            <LoadingState locale={locale} />
          ) : statusQuery.isError ? (
            <ErrorState
              title={m.email_load_error({}, { locale })}
              body={m.panel_error_body({}, { locale })}
            />
          ) : status === null ? (
            <p className={styles.statusText}>{m.email_status_none({}, { locale })}</p>
          ) : status.outcome === "failed" ? (
            <div className={styles.error} role="alert">
              <p className={styles.notice}>{m.email_status_failed({}, { locale })}</p>
              {status.errorCode ? (
                <p className={styles.notice}>
                  {m.email_status_error_code({ code: status.errorCode }, { locale })}
                </p>
              ) : null}
              <p className={styles.hint}>
                {m.email_status_updated({ time: status.updatedAt }, { locale })}
              </p>
            </div>
          ) : (
            <div>
              <p className={styles.statusText}>{m.email_status_sent({}, { locale })}</p>
              <p className={styles.hint}>
                {m.email_status_updated({ time: status.updatedAt }, { locale })}
              </p>
            </div>
          )}
        </Panel>
      </PanelBoundary>

      <PanelBoundary locale={locale}>
        <Panel title={m.email_server_heading({}, { locale })}>
          {settingsQuery.isLoading ? (
            <LoadingState locale={locale} />
          ) : settingsQuery.isError ? (
            <ErrorState
              title={m.email_load_error({}, { locale })}
              body={m.panel_error_body({}, { locale })}
            />
          ) : (
            <form className={styles.form} onSubmit={onSaveSubmit} noValidate>
              <TextField
                name="host"
                label={m.email_host({}, { locale })}
                value={host}
                onChange={(event) => setHost(event.target.value)}
                error={fieldError("host")}
              />
              <TextField
                name="port"
                type="number"
                label={m.email_port({}, { locale })}
                value={port}
                onChange={(event) => setPort(event.target.value)}
                error={fieldError("port")}
              />
              <div className={styles.field}>
                <label className={styles.label} htmlFor="mail-encryption">
                  {m.email_encryption({}, { locale })}
                </label>
                <select
                  id="mail-encryption"
                  name="encryption"
                  className={styles.select}
                  value={encryption}
                  onChange={(event) => setEncryption(event.target.value as MailEncryption)}
                >
                  <option value="none">{m.email_encryption_none({}, { locale })}</option>
                  <option value="starttls">{m.email_encryption_starttls({}, { locale })}</option>
                  <option value="tls">{m.email_encryption_tls({}, { locale })}</option>
                </select>
              </div>
              <TextField
                name="username"
                label={m.email_username({}, { locale })}
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                error={fieldError("username")}
              />
              <TextField
                name="password"
                type="password"
                autoComplete="new-password"
                label={m.email_password({}, { locale })}
                value={password}
                disabled={clearPassword}
                onChange={(event) => setPassword(event.target.value)}
                error={fieldError("password")}
              />
              {savedSettings?.passwordSet ? (
                <>
                  <p className={styles.hint}>{m.email_password_saved({}, { locale })}</p>
                  <label className={styles.checkbox}>
                    <input
                      type="checkbox"
                      checked={clearPassword}
                      onChange={(event) => {
                        setClearPassword(event.target.checked);
                        if (event.target.checked) setPassword("");
                      }}
                    />
                    <span>{m.email_password_clear({}, { locale })}</span>
                  </label>
                </>
              ) : null}
              <TextField
                name="fromAddress"
                type="email"
                label={m.email_from_address({}, { locale })}
                value={fromAddress}
                onChange={(event) => setFromAddress(event.target.value)}
                error={fieldError("fromAddress")}
              />
              <TextField
                name="fromName"
                label={m.email_from_name({}, { locale })}
                value={fromName}
                onChange={(event) => setFromName(event.target.value)}
                error={fieldError("fromName")}
              />
              <div className={styles.actions}>
                <Button type="submit" disabled={saveMutation.isPending}>
                  {saveMutation.isPending
                    ? m.email_saving({}, { locale })
                    : m.email_save({}, { locale })}
                </Button>
                {saveMutation.isSuccess ? (
                  <p className={styles.notice} role="status">
                    {m.email_saved({}, { locale })}
                  </p>
                ) : null}
              </div>
              {saveMutation.isError ? (
                <p className={styles.error} role="alert">
                  {m.email_save_error({}, { locale })}
                </p>
              ) : null}
            </form>
          )}
        </Panel>
      </PanelBoundary>

      <PanelBoundary locale={locale}>
        <Panel title={m.email_test_heading({}, { locale })}>
          <form className={styles.form} onSubmit={onTestSubmit} noValidate>
            <TextField
              name="testTo"
              type="email"
              label={m.email_test_to({}, { locale })}
              value={testRecipient}
              onChange={(event) => setTestRecipient(event.target.value)}
              error={testFieldError}
            />
            <div className={styles.actions}>
              <Button type="submit" variant="secondary" disabled={testMutation.isPending}>
                {testMutation.isPending
                  ? m.email_test_sending({}, { locale })
                  : m.email_test_send({}, { locale })}
              </Button>
              {testMutation.isSuccess ? (
                <p className={styles.notice} role="status">
                  {m.email_test_queued({}, { locale })}
                </p>
              ) : null}
            </div>
            {testMutation.isError ? (
              <p className={styles.error} role="alert">
                {testMutation.error instanceof ApiError &&
                testMutation.error.code === "mail_not_configured"
                  ? m.email_test_not_configured({}, { locale })
                  : m.email_test_error({}, { locale })}
              </p>
            ) : null}
          </form>
        </Panel>
      </PanelBoundary>
    </div>
  );
}

export function EmailSettingsPage({
  locale = "en",
  theme = "system",
  permissions,
}: {
  locale?: Locale;
  theme?: Theme;
  permissions?: readonly string[];
}) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <DashboardShell
        locale={locale}
        theme={theme}
        currentPath="/_press/settings/email"
        permissions={permissions}
        title={(activeLocale) => m.email_settings_title({}, { locale: activeLocale })}
      >
        {(activeLocale) => <EmailSettingsContent locale={activeLocale} />}
      </DashboardShell>
    </QueryClientProvider>
  );
}
