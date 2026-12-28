import { useId } from "react";
import styles from "./language-picker.module.css";
import { LOCALES, type Locale } from "./locale.ts";
import { m } from "./paraglide/messages.js";

const LABELS: Record<Locale, () => string> = {
  en: () => m.language_english(),
  id: () => m.language_indonesian(),
  "zh-CN": () => m.language_chinese(),
};

export function LanguagePicker({
  value = "en",
  onChange,
  label,
}: {
  value?: Locale;
  onChange?: (locale: Locale) => void;
  label: string;
}) {
  const name = useId();
  return (
    <fieldset className={styles.picker}>
      <legend className={styles.legend}>{label}</legend>
      {LOCALES.map((locale) => (
        <label key={locale} className={styles.option}>
          <input
            type="radio"
            name={name}
            value={locale}
            checked={value === locale}
            onChange={() => onChange?.(locale)}
          />
          {LABELS[locale]()}
        </label>
      ))}
    </fieldset>
  );
}
