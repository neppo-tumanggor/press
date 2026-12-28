import styles from "./error-state.module.css";
import { m } from "./paraglide/messages.js";

export function ErrorState({
  title,
  body,
  locale,
}: {
  title?: string;
  body?: string;
  locale?: "en" | "id" | "zh-CN";
}) {
  return (
    <div className={styles.error} role="alert">
      <h2 className={styles.title}>{title ?? m.panel_error_title({}, { locale })}</h2>
      <p>{body ?? m.panel_error_body({}, { locale })}</p>
    </div>
  );
}
