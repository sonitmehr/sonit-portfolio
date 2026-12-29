import type { ReactNode } from 'react';

interface Props {
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
  /** Its name. */
  children: ReactNode;
  /** What it does, in smaller text. */
  note?: ReactNode;
}

/** Something that is on or off. */
export default function Switch({ checked, disabled, onChange, children, note }: Props) {
  return (
    <label className="md-switch">
      <span>
        {children}
        {note && <small>{note}</small>}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}
