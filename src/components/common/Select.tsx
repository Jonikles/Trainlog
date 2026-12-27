import { useId, useState } from 'react';
import { Modal } from './Modal';
import styles from './Select.module.css';

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps {
  label?: string;
  options: SelectOption[];
  /** Label for the empty value; adds it as the first choice */
  placeholder?: string;
  value: string;
  /** Same shape as a native select's change event, so callers read e.target.value */
  onChange: (e: { target: { value: string } }) => void;
  id?: string;
  className?: string;
  disabled?: boolean;
  'aria-label'?: string;
}

/**
 * Dropdown that opens its choices in a bottom sheet. A native select's
 * option list can't be styled, and looked out of place in the dark theme.
 */
export function Select({
  label,
  options,
  placeholder,
  value,
  onChange,
  id,
  className = '',
  disabled,
  'aria-label': ariaLabel,
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const autoId = useId();
  const buttonId = id ?? autoId;

  const choices = placeholder ? [{ value: '', label: placeholder }, ...options] : options;
  const current = choices.find((o) => o.value === value);
  const title = label ?? ariaLabel ?? placeholder ?? 'Choose';

  const pick = (next: string) => {
    setOpen(false);
    if (next !== value) onChange({ target: { value: next } });
  };

  return (
    <div className={styles.wrapper}>
      {label && (
        <label htmlFor={buttonId} className={styles.label}>
          {label}
        </label>
      )}
      <button
        type="button"
        id={buttonId}
        className={`${styles.select} ${!current || current.value === '' ? styles.empty : ''} ${className}`}
        onClick={() => setOpen(true)}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-label={label ? undefined : ariaLabel}
      >
        <span className={styles.value}>{current?.label ?? placeholder ?? ''}</span>
      </button>

      <Modal isOpen={open} onClose={() => setOpen(false)} title={title}>
        <ul className={styles.list} role="listbox" aria-label={title}>
          {choices.map((opt) => {
            const selected = opt.value === value;
            return (
              <li key={opt.value} role="option" aria-selected={selected}>
                <button
                  type="button"
                  className={`${styles.option} ${selected ? styles.selected : ''}`}
                  onClick={() => pick(opt.value)}
                >
                  <span>{opt.label}</span>
                  {selected && (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </Modal>
    </div>
  );
}
