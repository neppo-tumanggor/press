import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import type { ReactNode } from "react";
import { Button } from "./button.tsx";
import styles from "./dialog.module.css";

export interface DialogProps {
  title: string;
  trigger: string;
  closeLabel: string;
  children: ReactNode;
}

export function Dialog({ title, trigger, closeLabel, children }: DialogProps) {
  return (
    <BaseDialog.Root>
      <BaseDialog.Trigger render={<Button variant="secondary">{trigger}</Button>} />
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className={styles.backdrop} />
        <BaseDialog.Popup className={styles.popup}>
          <BaseDialog.Title className={styles.title}>{title}</BaseDialog.Title>
          <div>{children}</div>
          <BaseDialog.Close render={<Button variant="secondary">{closeLabel}</Button>} />
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
