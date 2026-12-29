import {
  LanguagePicker,
  type Locale,
  localeCookie,
  m,
  resolveTheme,
  type Theme,
  ThemeSwitch,
  themeCookie,
  writeBrowserCookie,
} from "@press/ui";
import { type ReactNode, useEffect, useState } from "react";
import styles from "./auth-shell.module.css";

function applyTheme(theme: Theme): void {
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = resolveTheme({ stored: theme, prefersDark });
}

export function AuthShell({
  locale: initialLocale = "en",
  theme: initialTheme = "system",
  title,
  children,
}: {
  locale?: Locale;
  theme?: Theme;
  title: (locale: Locale) => string;
  children: (locale: Locale) => ReactNode;
}) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [theme, setTheme] = useState<Theme>(initialTheme);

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
    <div className={styles.page}>
      <a className={styles.skip} href="#press-auth-main">
        {m.skip_to_content({}, { locale })}
      </a>
      <main id="press-auth-main" className={styles.container}>
        <div className={styles.header}>
          <p className={styles.brand}>Press</p>
          <h1>{title(locale)}</h1>
        </div>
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
        <div className={styles.card}>{children(locale)}</div>
      </main>
    </div>
  );
}
