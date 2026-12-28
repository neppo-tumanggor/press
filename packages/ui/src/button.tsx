import { Button as BaseButton } from "@base-ui/react/button";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import styles from "./button.module.css";

interface ButtonOwnProps {
  variant?: "primary" | "secondary" | "danger";
}

export type ButtonProps = ButtonOwnProps &
  (
    | (ButtonHTMLAttributes<HTMLButtonElement> & { icon?: undefined })
    | (ButtonHTMLAttributes<HTMLButtonElement> & {
        icon: ReactNode;
        children: ReactNode;
      })
    | (ButtonHTMLAttributes<HTMLButtonElement> & {
        icon: ReactNode;
        children?: undefined;
        "aria-label": string;
      })
  );

export function Button({
  variant = "primary",
  icon,
  children,
  className,
  type = "button",
  ...props
}: ButtonProps) {
  const iconOnly = Boolean(icon) && children == null;
  return (
    <BaseButton
      type={type}
      className={[styles.button, styles[variant], iconOnly ? styles.iconOnly : "", className]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {icon}
      {children}
    </BaseButton>
  );
}
