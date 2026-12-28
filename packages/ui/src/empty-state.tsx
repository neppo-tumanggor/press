import type { ReactNode } from "react";
import styles from "./empty-state.module.css";
import { m } from "./paraglide/messages.js";

export function EmptyState({
  title,
  body,
  action,
  locale,
}: {
  title?: string;
  body?: string;
  action: ReactNode;
  locale?: "en" | "id" | "zh-CN";
}) {
  return (
    <div className={styles.empty}>
      <h2 className={styles.title}>{title ?? m.empty_title({}, { locale })}</h2>
      <p>{body ?? m.empty_body({}, { locale })}</p>
      {action}
    </div>
  );
}
