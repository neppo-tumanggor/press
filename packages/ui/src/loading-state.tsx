import styles from "./loading-state.module.css";
import { m } from "./paraglide/messages.js";

export function LoadingState({ locale }: { locale?: "en" | "id" | "zh-CN" }) {
  return (
    <div className={styles.loading} role="status" aria-live="polite">
      <span className={styles.bar} />
      <span>{m.loading({}, { locale })}</span>
    </div>
  );
}
