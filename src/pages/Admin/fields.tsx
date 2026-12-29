import { useId, useState, type ComponentProps, type ReactNode } from 'react';

interface Field {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

interface Hint {
  /** Below the field. */
  hint?: ReactNode;
}

type InputProps = Field &
  Hint & {
    /** What is wrong with the value. The browser then refuses to send the form and shows this. */
    mistake?: string;
  } & Omit<ComponentProps<'input'>, keyof Field>;

/** A field with its label inside. A required one has to hold more than spaces. */
export function TextField({ label, onChange, hint, mistake = '', ...input }: InputProps) {
  const ownId = useId();
  const id = input.id ?? ownId;
  return (
    <div className="md-field">
      <label htmlFor={id}>{label}</label>
      <input
        autoComplete="off"
        {...(input.required && { pattern: '.*\\S.*', title: 'This can’t be empty' })}
        {...input}
        id={id}
        ref={(field) => field?.setCustomValidity(mistake)}
        onChange={(event) => onChange(event.target.value)}
        aria-describedby={hint ? `${id}-hint` : undefined}
      />
      {hint && (
        <p id={`${id}-hint`} className="md-note">
          {hint}
        </p>
      )}
    </div>
  );
}

type AreaProps = Field & Hint & Omit<ComponentProps<'textarea'>, keyof Field>;

/** The same for text with several lines. */
export function TextArea({ label, onChange, hint, ...area }: AreaProps) {
  const ownId = useId();
  const id = area.id ?? ownId;
  return (
    <div className="md-field">
      <label htmlFor={id}>{label}</label>
      <textarea
        rows={2}
        {...area}
        id={id}
        onChange={(event) => onChange(event.target.value)}
        aria-describedby={hint ? `${id}-hint` : undefined}
      />
      {hint && (
        <p id={`${id}-hint`} className="md-note">
          {hint}
        </p>
      )}
    </div>
  );
}

interface SelectProps<Value extends string> {
  label: string;
  value: Value;
  onChange: (value: Value) => void;
  /** Each with the text that is shown for it. */
  options: readonly (readonly [value: Value, text: string])[];
}

/** A dropdown. A saved value that isn't on the list any more stays until another one is picked. */
export function SelectField<Value extends string>(props: SelectProps<Value>) {
  const { label, value, onChange, options } = props;
  const id = useId();
  const isKnown = options.some(([option]) => option === value);
  return (
    <div className="md-field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value as Value)}>
        {!isKnown && <option value={value}>{value}</option>}
        {options.map(([option, text]) => (
          <option key={option} value={option}>
            {text}
          </option>
        ))}
      </select>
    </div>
  );
}

/** The address of a picture, which shows below it. Pictures of this site start with a "/". */
export function ImageField({ label, value, onChange }: Field) {
  const [broken, setBroken] = useState<string>();
  const isAddress = !value || /^(https?:\/|data:|\/)/i.test(value);
  return (
    <div>
      <TextField
        label={label}
        value={value}
        onChange={(text) => onChange(text.trim())}
        inputMode="url"
        placeholder="https://…"
        mistake={isAddress ? '' : 'This is not an address. It starts with https://'}
      />
      {value && value !== broken && (
        <img className="md-preview" src={value} alt="" onError={() => setBroken(value)} />
      )}
    </div>
  );
}
