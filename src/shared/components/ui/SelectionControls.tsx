import React, { useId, useRef } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/shared/utils/cn';

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: React.ReactNode;
  helperText?: string;
  error?: string;
}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ label, helperText, error, id, className, ...props }, ref) => {
    const generatedId = useId();
    const checkboxId = id || generatedId;
    const errorId = `${checkboxId}-error`;

    return (
      <div className={cn('flex flex-col gap-1', className)}>
        <label
          htmlFor={checkboxId}
          className="inline-flex min-h-[44px] cursor-pointer items-start gap-3 py-1.5 select-none"
        >
          <span className="relative mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
            <input
              ref={ref}
              id={checkboxId}
              type="checkbox"
              aria-invalid={Boolean(error) || undefined}
              aria-describedby={error ? errorId : undefined}
              className="peer sr-only"
              {...props}
            />
            <span className="flex h-5 w-5 items-center justify-center rounded border border-border-strong bg-bg-surface transition-colors peer-checked:border-brand-primary peer-checked:bg-brand-primary peer-focus-visible:ring-2 peer-focus-visible:ring-brand-primary peer-focus-visible:ring-offset-2 peer-disabled:opacity-50">
              <Check className="h-3.5 w-3.5 text-text-inverse opacity-0 peer-checked:opacity-100" strokeWidth={3} />
            </span>
            <Check
              className="pointer-events-none absolute h-3.5 w-3.5 text-text-inverse opacity-0 transition-opacity peer-checked:opacity-100"
              strokeWidth={3}
              aria-hidden="true"
            />
          </span>
          <span className="flex flex-col">
            <span className="text-sm font-medium text-text-primary leading-snug">{label}</span>
            {helperText && (
              <span className="mt-0.5 text-xs text-text-muted">{helperText}</span>
            )}
          </span>
        </label>
        {error && (
          <p id={errorId} role="alert" className="text-sm text-semantic-danger pl-8">
            {error}
          </p>
        )}
      </div>
    );
  }
);
Checkbox.displayName = 'Checkbox';

export interface RadioCardProps {
  name: string;
  value: string;
  checked: boolean;
  onChange: (value: string) => void;
  title: string;
  description?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}

export const RadioCard: React.FC<RadioCardProps> = ({
  name,
  value,
  checked,
  onChange,
  title,
  description,
  icon,
  disabled,
  className,
}) => {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className={cn(
        'flex min-h-[44px] cursor-pointer items-start gap-3 rounded-card border p-3.5 transition-all duration-150',
        checked
          ? 'border-brand-primary bg-brand-primary-soft/60 ring-1 ring-brand-primary'
          : 'border-border bg-bg-surface hover:border-border-strong',
        disabled && 'cursor-not-allowed opacity-50',
        className
      )}
    >
      <input
        id={id}
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={() => onChange(value)}
        className="mt-1 h-4 w-4 accent-[var(--brand-primary)]"
      />
      {icon && <span className="mt-0.5 shrink-0 text-brand-primary">{icon}</span>}
      <div className="flex flex-col">
        <span className="text-sm font-semibold text-text-primary">{title}</span>
        {description && <span className="mt-0.5 text-xs text-text-muted">{description}</span>}
      </div>
    </label>
  );
};

export interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  id?: string;
}

export const Toggle: React.FC<ToggleProps> = ({
  checked,
  onChange,
  label,
  description,
  disabled,
  id,
}) => {
  const generatedId = useId();
  const toggleId = id || generatedId;

  return (
    <div className="flex min-h-[44px] items-center justify-between gap-4 py-1">
      <div className="flex flex-col">
        <label htmlFor={toggleId} className="text-sm font-medium text-text-primary cursor-pointer">
          {label}
        </label>
        {description && <span className="text-xs text-text-muted">{description}</span>}
      </div>
      <button
        id={toggleId}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-150',
          'disabled:cursor-not-allowed disabled:opacity-50',
          checked ? 'bg-brand-primary' : 'bg-border-strong'
        )}
      >
        <span
          className={cn(
            'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-150',
            checked ? 'translate-x-5' : 'translate-x-0.5'
          )}
        />
      </button>
    </div>
  );
};

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

export interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  fullWidth?: boolean;
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  fullWidth = false,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex rounded-control border border-border bg-bg-muted p-1',
        fullWidth && 'w-full',
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              'inline-flex min-h-[38px] items-center justify-center gap-2 rounded-[6px] px-3.5 py-1.5 text-sm font-medium transition-all duration-150',
              fullWidth && 'flex-1',
              active
                ? 'bg-bg-surface text-text-primary shadow-sm'
                : 'text-text-muted hover:text-text-primary'
            )}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export interface DatePickerProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
  helperText?: string;
  error?: string;
}

export const DatePicker = React.forwardRef<HTMLInputElement, DatePickerProps>(
  ({ label, helperText, error, id, required, className, ...props }, ref) => {
    const generatedId = useId();
    const inputId = id || generatedId;
    const errorId = `${inputId}-error`;
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={inputId} className="text-sm font-medium text-text-primary">
            {label}
            {required && <span className="ml-1 text-semantic-danger">*</span>}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          type="date"
          required={required}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? errorId : undefined}
          className={cn(
            'min-h-[44px] w-full rounded-control border bg-bg-surface px-3.5 py-2 text-base text-text-primary',
            'hover:border-border-strong focus:border-brand-primary focus:outline-none',
            error ? 'border-semantic-danger' : 'border-border',
            className
          )}
          {...props}
        />
        {error && (
          <p id={errorId} role="alert" className="text-sm text-semantic-danger">
            {error}
          </p>
        )}
        {helperText && !error && <p className="text-xs text-text-muted">{helperText}</p>}
      </div>
    );
  }
);
DatePicker.displayName = 'DatePicker';

export interface OtpInputProps {
  length?: number;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
  ariaLabel?: string;
}

export const OtpInput: React.FC<OtpInputProps> = ({
  length = 6,
  value,
  onChange,
  error,
  disabled,
  ariaLabel = 'Verification code',
}) => {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, idx) => value[idx] ?? '');

  const handleChange = (index: number, char: string) => {
    const clean = char.replace(/\D/g, '');
    if (!clean) {
      const next = digits.map((d, i) => (i === index ? '' : d)).join('');
      onChange(next);
      return;
    }
    const nextDigits = [...digits];
    for (let i = 0; i < clean.length && index + i < length; i++) {
      nextDigits[index + i] = clean[i];
    }
    onChange(nextDigits.join(''));
    const nextIndex = Math.min(index + clean.length, length - 1);
    inputsRef.current[nextIndex]?.focus();
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputsRef.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < length - 1) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 sm:gap-3" role="group" aria-label={ariaLabel}>
        {digits.map((digit, idx) => (
          <input
            key={idx}
            ref={(el) => {
              inputsRef.current[idx] = el;
            }}
            type="text"
            inputMode="numeric"
            autoComplete={idx === 0 ? 'one-time-code' : 'off'}
            maxLength={length}
            disabled={disabled}
            value={digit}
            aria-label={`Digit ${idx + 1} of ${length}`}
            onChange={(e) => handleChange(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            className={cn(
              'h-12 w-11 sm:w-12 rounded-control border bg-bg-surface text-center text-lg font-semibold text-text-primary',
              'focus:border-brand-primary focus:outline-none transition-colors',
              error ? 'border-semantic-danger' : 'border-border-strong'
            )}
          />
        ))}
      </div>
      {error && (
        <p role="alert" className="text-sm text-semantic-danger">
          {error}
        </p>
      )}
    </div>
  );
};

