import {
  Button,
  EmptyState,
  LanguagePicker,
  type Locale,
  localeCookie,
  m,
  Panel,
  resolveTheme,
  type Theme,
  ThemeSwitch,
  themeCookie,
  writeBrowserCookie,
} from "@press/ui";
import { LayoutDashboard, Lock, LogOut, Mail, Menu, Shield, User, Users } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { requestJson } from "./api-client.ts";
import styles from "./dashboard.module.css";
import { PanelBoundary } from "./panel-boundary.tsx";

function applyTheme(theme: Theme): void {
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = resolveTheme({ stored: theme, prefersDark });
}

function BrokenPanel(): never {
  throw new Error("panel failed");
}

export const DEFAULT_PERMISSIONS: readonly string[] = [];

export function DashboardShell({
  locale: initialLocale = "en",
  theme: initialTheme = "system",
  title,
  currentPath = "/_press",
  permissions = DEFAULT_PERMISSIONS,
  showTwoFactorReminder = false,
  children,
}: {
  locale?: Locale;
  theme?: Theme;
  title: (locale: Locale) => string;
  currentPath?:
    | "/_press"
    | "/_press/profile"
    | "/_press/settings/email"
    | "/_press/settings/security"
    | "/_press/users"
    | "/_press/roles";
  permissions?: readonly string[];
  showTwoFactorReminder?: boolean;
  children: (locale: Locale) => ReactNode;
}) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [menuOpen, setMenuOpen] = useState(false);

  async function onSignOut(): Promise<void> {
    try {
      await requestJson<void>("/_press/api/auth/logout", { method: "POST" });
    } catch {
      // Redirect to login even if the session was already revoked.
    }
    window.location.assign("/_press/login");
  }

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    applyTheme(theme);
    if (theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [theme]);

  return (
    <div className={styles.shell}>
      <a className={styles.skip} href="#press-main">
        {m.skip_to_content({}, { locale })}
      </a>
      <nav className={styles.nav} data-open={menuOpen ? "true" : "false"} aria-label="Press">
        <p className={styles.brand}>Press</p>
        <Button
          className={styles.menuButton}
          variant="secondary"
          icon={<Menu size={20} aria-hidden="true" />}
          aria-label={menuOpen ? m.close_menu({}, { locale }) : m.open_menu({}, { locale })}
          onClick={() => setMenuOpen((open) => !open)}
        />
        <div className={styles.links}>
          <a
            className={styles.link}
            href="/_press"
            aria-current={currentPath === "/_press" ? "page" : undefined}
          >
            <LayoutDashboard size={20} aria-hidden="true" />
            <span className={styles.label}>{m.nav_dashboard({}, { locale })}</span>
          </a>
          <a
            className={styles.link}
            href="/_press/profile"
            aria-current={currentPath === "/_press/profile" ? "page" : undefined}
          >
            <User size={20} aria-hidden="true" />
            <span className={styles.label}>{m.nav_profile({}, { locale })}</span>
          </a>
          {permissions.includes("users.manage") ? (
            <>
              <a
                className={styles.link}
                href="/_press/users"
                aria-current={currentPath === "/_press/users" ? "page" : undefined}
              >
                <Users size={20} aria-hidden="true" />
                <span className={styles.label}>{m.nav_users({}, { locale })}</span>
              </a>
              <a
                className={styles.link}
                href="/_press/roles"
                aria-current={currentPath === "/_press/roles" ? "page" : undefined}
              >
                <Shield size={20} aria-hidden="true" />
                <span className={styles.label}>{m.nav_roles({}, { locale })}</span>
              </a>
            </>
          ) : null}
          {permissions.includes("site.manage") ? (
            <>
              <a
                className={styles.link}
                href="/_press/settings/email"
                aria-current={currentPath === "/_press/settings/email" ? "page" : undefined}
              >
                <Mail size={20} aria-hidden="true" />
                <span className={styles.label}>{m.nav_email_settings({}, { locale })}</span>
              </a>
              <a
                className={styles.link}
                href="/_press/settings/security"
                aria-current={currentPath === "/_press/settings/security" ? "page" : undefined}
              >
                <Lock size={20} aria-hidden="true" />
                <span className={styles.label}>{m.nav_security_settings({}, { locale })}</span>
              </a>
            </>
          ) : null}
        </div>
      </nav>
      <main id="press-main" className={styles.main}>
        <h1>{title(locale)}</h1>
        <div className={styles.tools}>
          <LanguagePicker
            label={m.language({}, { locale })}
            value={locale}
            onChange={(next) => {
              writeBrowserCookie(localeCookie(next));
              setLocale(next);
            }}
          />
          <ThemeSwitch
            label={m.theme({}, { locale })}
            locale={locale}
            value={theme}
            onChange={(next) => {
              writeBrowserCookie(themeCookie(next));
              setTheme(next);
            }}
          />
          <Button
            type="button"
            variant="secondary"
            icon={<LogOut size={16} aria-hidden="true" />}
            onClick={() => void onSignOut()}
          >
            {m.auth_logout({}, { locale })}
          </Button>
        </div>
        {showTwoFactorReminder ? (
          <section className={styles.reminder} aria-labelledby="press-two-factor-reminder">
            <div>
              <h2 id="press-two-factor-reminder" className={styles.reminderTitle}>
                {m.two_factor_reminder_title({}, { locale })}
              </h2>
              <p className={styles.reminderBody}>{m.two_factor_reminder_body({}, { locale })}</p>
            </div>
            <a className={styles.reminderLink} href="/_press/profile">
              {m.two_factor_reminder_link({}, { locale })}
            </a>
          </section>
        ) : null}
        {children(locale)}
      </main>
    </div>
  );
}

export function Dashboard({
  locale = "en",
  theme = "system",
  failActivity = false,
  permissions = DEFAULT_PERMISSIONS,
  showTwoFactorReminder = false,
}: {
  locale?: Locale;
  theme?: Theme;
  failActivity?: boolean;
  permissions?: readonly string[];
  showTwoFactorReminder?: boolean;
}) {
  return (
    <DashboardShell
      locale={locale}
      theme={theme}
      currentPath="/_press"
      permissions={permissions}
      showTwoFactorReminder={showTwoFactorReminder}
      title={(activeLocale) => m.dashboard_title({}, { locale: activeLocale })}
    >
      {(activeLocale) => (
        <div className={styles.panels}>
          <PanelBoundary locale={activeLocale}>
            <Panel title={m.panel_overview({}, { locale: activeLocale })}>
              <EmptyState
                locale={activeLocale}
                action={
                  <Button type="button">{m.create_page({}, { locale: activeLocale })}</Button>
                }
              />
            </Panel>
          </PanelBoundary>
          <PanelBoundary locale={activeLocale}>
            <Panel title={m.panel_activity({}, { locale: activeLocale })}>
              {failActivity ? <BrokenPanel /> : <p>{m.empty_body({}, { locale: activeLocale })}</p>}
            </Panel>
          </PanelBoundary>
        </div>
      )}
    </DashboardShell>
  );
}
