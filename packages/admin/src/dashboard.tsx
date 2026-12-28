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
import { LayoutDashboard, Menu } from "lucide-react";
import { useEffect, useState } from "react";
import styles from "./dashboard.module.css";
import { PanelBoundary } from "./panel-boundary.tsx";

function applyTheme(theme: Theme): void {
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = resolveTheme({ stored: theme, prefersDark });
}

function BrokenPanel(): never {
  throw new Error("panel failed");
}

export function Dashboard({
  locale: initialLocale = "en",
  theme: initialTheme = "system",
  failActivity = false,
}: {
  locale?: Locale;
  theme?: Theme;
  failActivity?: boolean;
}) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [menuOpen, setMenuOpen] = useState(false);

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
          <a className={styles.link} href="/_press">
            <LayoutDashboard size={20} aria-hidden="true" />
            <span className={styles.label}>{m.nav_dashboard({}, { locale })}</span>
          </a>
        </div>
      </nav>
      <main id="press-main" className={styles.main}>
        <h1>{m.dashboard_title({}, { locale })}</h1>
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
        </div>
        <div className={styles.panels}>
          <PanelBoundary locale={locale}>
            <Panel title={m.panel_overview({}, { locale })}>
              <EmptyState
                locale={locale}
                action={<Button type="button">{m.create_page({}, { locale })}</Button>}
              />
            </Panel>
          </PanelBoundary>
          <PanelBoundary locale={locale}>
            <Panel title={m.panel_activity({}, { locale })}>
              {failActivity ? <BrokenPanel /> : <p>{m.empty_body({}, { locale })}</p>}
            </Panel>
          </PanelBoundary>
        </div>
      </main>
    </div>
  );
}
