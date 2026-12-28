import { useId } from "react";
import { m } from "./paraglide/messages.js";
import { THEMES, type Theme } from "./theme.ts";
import styles from "./theme-switch.module.css";

const LABELS: Record<Theme, (locale?: "en" | "id" | "zh-CN") => string> = {
  light: (locale) => m.theme_light({}, { locale }),
  dark: (locale) => m.theme_dark({}, { locale }),
  system: (locale) => m.theme_system({}, { locale }),
};

export function ThemeSwitch({
  value = "system",
  onChange,
  label,
  locale,
}: {
  value?: Theme;
  onChange?: (theme: Theme) => void;
  label: string;
  locale?: "en" | "id" | "zh-CN";
}) {
  const name = useId();
  return (
    <fieldset className={styles.picker}>
      <legend className={styles.legend}>{label}</legend>
      {THEMES.map((theme) => (
        <label key={theme} className={styles.option}>
          <input
            type="radio"
            name={name}
            value={theme}
            checked={value === theme}
            onChange={() => onChange?.(theme)}
          />
          {LABELS[theme](locale)}
        </label>
      ))}
    </fieldset>
  );
}
