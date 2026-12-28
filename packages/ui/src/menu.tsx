import { Menu as BaseMenu } from "@base-ui/react/menu";
import type { ReactNode } from "react";
import styles from "./menu.module.css";

export interface MenuItem {
  id: string;
  label: string;
  onSelect?: () => void;
}

export interface MenuProps {
  label: string;
  items: MenuItem[];
  icon?: ReactNode;
}

export function Menu({ label, items, icon }: MenuProps) {
  return (
    <BaseMenu.Root>
      <BaseMenu.Trigger className={styles.trigger} aria-label={label}>
        {icon ? <span aria-hidden="true">{icon}</span> : null}
        {label}
      </BaseMenu.Trigger>
      <BaseMenu.Portal>
        <BaseMenu.Positioner sideOffset={4} className={styles.positioner}>
          <BaseMenu.Popup className={styles.popup}>
            {items.map((item) => (
              <BaseMenu.Item key={item.id} className={styles.item} onClick={item.onSelect}>
                {item.label}
              </BaseMenu.Item>
            ))}
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}
