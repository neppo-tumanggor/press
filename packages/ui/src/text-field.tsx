import { Field } from "@base-ui/react/field";
import { type InputHTMLAttributes, useId } from "react";
import styles from "./text-field.module.css";

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export function TextField({ label, error, id, className, ...props }: TextFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? props.name ?? generatedId;
  return (
    <Field.Root className={styles.field} invalid={Boolean(error)}>
      <Field.Label className={styles.label} htmlFor={fieldId}>
        {label}
      </Field.Label>
      <Field.Control
        id={fieldId}
        className={[styles.control, className].filter(Boolean).join(" ")}
        {...props}
      />
      {error ? (
        <Field.Error className={styles.error} match>
          {error}
        </Field.Error>
      ) : null}
    </Field.Root>
  );
}
