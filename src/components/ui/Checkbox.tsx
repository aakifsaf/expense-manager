import { useId, type InputHTMLAttributes } from 'react';
import styles from './FieldControl.module.css';

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
}

export function Checkbox({ label, id, className = '', ...rest }: CheckboxProps) {
  const autoId = useId();
  const inputId = id ?? autoId;

  return (
    <label htmlFor={inputId} className={`${styles.checkboxRow} ${className}`}>
      <input
        id={inputId}
        type="checkbox"
        className={styles.checkboxInput}
        {...rest}
      />
      <span>{label}</span>
    </label>
  );
}
