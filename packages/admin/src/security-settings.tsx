import { Button, ErrorState, LoadingState, type Locale, m, Panel, type Theme } from "@press/ui";
import { QueryClient, QueryClientProvider, useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ApiError, requestJson } from "./api-client.ts";
import { DashboardShell } from "./dashboard.tsx";
import { PanelBoundary } from "./panel-boundary.tsx";
import styles from "./profile-page.module.css";

interface SecuritySettingsDto {
  requireTwoFactor: boolean;
}

function SecurityContent({ locale }: { locale: Locale }) {
  const settingsQuery = useQuery({
    queryKey: ["security-settings"],
    queryFn: () => requestJson<SecuritySettingsDto>("/_press/api/settings/security"),
  });
  const [required, setRequired] = useState(false);
  const [notice, setNotice] = useState<string | undefined>(undefined);
  const [errorCode, setErrorCode] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (settingsQuery.data) setRequired(settingsQuery.data.requireTwoFactor);
  }, [settingsQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      requestJson<SecuritySettingsDto>("/_press/api/settings/security", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ requireTwoFactor: required }),
      }),
    onSuccess: () => {
      setNotice(m.security_saved({}, { locale }));
      setErrorCode(undefined);
    },
    onError: (error) => {
      setNotice(undefined);
      setErrorCode(error instanceof ApiError ? error.code : "unavailable");
    },
  });

  if (settingsQuery.isLoading) return <LoadingState locale={locale} />;
  if (settingsQuery.isError || !settingsQuery.data) {
    return <ErrorState locale={locale} title={m.security_load_error({}, { locale })} />;
  }

  return (
    <div className={styles.column}>
      <Panel title={m.security_settings_title({}, { locale })}>
        <form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault();
            saveMutation.mutate();
          }}
        >
          <label className={styles.choice}>
            <input
              type="checkbox"
              checked={required}
              onChange={(event) => setRequired(event.target.checked)}
            />
            <span>{m.security_require_two_factor({}, { locale })}</span>
          </label>
          <p className={styles.hint}>{m.security_require_two_factor_hint({}, { locale })}</p>
          <div className={styles.actions}>
            <Button type="submit" disabled={saveMutation.isPending}>
              {m.security_save({}, { locale })}
            </Button>
          </div>
          {notice ? (
            <p className={styles.notice} role="status">
              {notice}
            </p>
          ) : null}
          {errorCode ? (
            <p className={styles.error} role="alert">
              {m.security_save_error({}, { locale })}
            </p>
          ) : null}
        </form>
      </Panel>
    </div>
  );
}

export function SecuritySettingsPage({
  locale = "en",
  theme = "system",
  permissions = [],
}: {
  locale?: Locale;
  theme?: Theme;
  permissions?: readonly string[];
}) {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <DashboardShell
        locale={locale}
        theme={theme}
        currentPath="/_press/settings/security"
        permissions={permissions}
        title={(activeLocale) => m.security_settings_title({}, { locale: activeLocale })}
      >
        {(activeLocale) => (
          <PanelBoundary locale={activeLocale}>
            <SecurityContent locale={activeLocale} />
          </PanelBoundary>
        )}
      </DashboardShell>
    </QueryClientProvider>
  );
}
