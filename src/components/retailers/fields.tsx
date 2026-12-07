import type { InputHTMLAttributes, ReactNode, RefObject, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import type { Option } from "@/lib/retail/constants";

type FieldFrame = {
  id: string;
  label: ReactNode;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
  className?: string;
};

function describedBy(id: string, hint: unknown, error: unknown): string | undefined {
  return [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
}

function Label({ id, label, optional }: Pick<FieldFrame, "id" | "label" | "optional">) {
  return (
    <label htmlFor={id} className="block text-[16px] leading-[22px] font-bold">
      {label}
      {optional ? <span className="font-medium"> (optional)</span> : null}
    </label>
  );
}

function Extras({ id, hint, error }: Pick<FieldFrame, "id" | "hint" | "error">) {
  return (
    <>
      {hint ? (
        <p id={`${id}-hint`} className="mt-1 text-[14px] leading-5">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="bf-error mt-2">
          {error}
        </p>
      ) : null}
    </>
  );
}

export function TextField({
  id,
  label,
  error,
  hint,
  optional,
  className,
  ...input
}: FieldFrame & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={className}>
      <Label id={id} label={label} optional={optional} />
      <input
        id={id}
        name={id}
        type="text"
        {...input}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className="bf-input mt-2"
      />
      <Extras id={id} hint={hint} error={error} />
    </div>
  );
}

export function TextArea({
  id,
  label,
  error,
  hint,
  optional,
  className,
  ...input
}: FieldFrame & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <div className={className}>
      <Label id={id} label={label} optional={optional} />
      <textarea
        id={id}
        name={id}
        rows={4}
        {...input}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className="bf-input mt-2 py-2"
      />
      <Extras id={id} hint={hint} error={error} />
    </div>
  );
}

type SelectProps = FieldFrame &
  SelectHTMLAttributes<HTMLSelectElement> & {
    options: readonly Option[];
    placeholder?: string;
  };

export function SelectField({
  id,
  label,
  error,
  hint,
  optional,
  className,
  options,
  placeholder = "Choose one",
  ...select
}: SelectProps) {
  return (
    <div className={className}>
      <Label id={id} label={label} optional={optional} />
      <select
        id={id}
        name={id}
        {...select}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className="bf-input mt-2"
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
      <Extras id={id} hint={hint} error={error} />
    </div>
  );
}

type RadioGroupProps = {
  id: string;
  legend: ReactNode;
  options: readonly Option[];
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
  disabled?: boolean;
  className?: string;
};

export function RadioGroup({
  id,
  legend,
  options,
  value,
  onChange,
  error,
  hint,
  optional,
  disabled,
  className,
}: RadioGroupProps) {
  return (
    <fieldset id={id} className={className} aria-describedby={describedBy(id, hint, error)} tabIndex={-1}>
      <legend className="text-[16px] leading-[22px] font-bold">
        {legend}
        {optional ? <span className="font-medium"> (optional)</span> : null}
      </legend>
      <Extras id={id} hint={hint} error={undefined} />
      <div className="mt-2 flex flex-wrap gap-x-6">
        {options.map((option) => (
          <label key={option.id} className="inline-flex min-h-11 items-center gap-3 text-[16px] font-medium">
            <input
              type="radio"
              name={id}
              value={option.id}
              checked={value === option.id}
              onChange={() => onChange(option.id)}
              disabled={disabled}
              className="bf-check"
            />
            {option.label}
          </label>
        ))}
      </div>
      {error ? (
        <p id={`${id}-error`} className="bf-error mt-1">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

type CheckboxProps = {
  id: string;
  label: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  error?: string;
  className?: string;
};

export function Checkbox({ id, label, checked, onChange, disabled, error, className }: CheckboxProps) {
  return (
    <div className={className}>
      <label htmlFor={id} className="flex min-h-11 items-start gap-3 py-2 text-[16px] leading-[22px] font-medium">
        <input
          id={id}
          name={id}
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="bf-check mt-[-1px]"
        />
        <span>{label}</span>
      </label>
      {error ? (
        <p id={`${id}-error`} className="bf-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export type SummaryItem = { id: string; message: string };

type ErrorSummaryProps = {
  items: SummaryItem[];
  summaryRef: RefObject<HTMLDivElement | null>;
  title?: string;
};

/** Focused on failed submit. Each link moves focus to the field. */
export function ErrorSummary({ items, summaryRef, title = "Check these answers" }: ErrorSummaryProps) {
  if (items.length === 0) return null;
  return (
    <div ref={summaryRef} tabIndex={-1} role="alert" aria-labelledby="error-summary-title" className="bf-alert">
      <h3 id="error-summary-title" className="text-[18px] leading-7 font-bold">
        {title}
      </h3>
      <ul className="mt-2 list-disc pl-5">
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              className="font-medium underline"
              onClick={(event) => {
                const target = document.getElementById(item.id);
                if (!target) return;
                event.preventDefault();
                target.scrollIntoView({ block: "center" });
                target.focus();
              }}
            >
              {item.message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
