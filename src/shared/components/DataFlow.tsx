import React from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Monitor,
  Moon,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { cn } from '@/shared/utils/cn';
import { useThemeStore } from '@/store/themeStore';
import type { RiskLevel } from '@/shared/types/models';
import { Button, IconButton } from './ui/Button';

export interface ProgressBarProps {
  value: number; // 0-100
  label?: string;
  tone?: 'brand' | 'success' | 'warning' | 'danger';
  className?: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  value,
  label,
  tone = 'brand',
  className,
}) => {
  const clamped = Math.max(0, Math.min(100, value));
  const toneClasses = {
    brand: 'bg-brand-primary',
    success: 'bg-semantic-success',
    warning: 'bg-semantic-warning',
    danger: 'bg-semantic-danger',
  }[tone];

  return (
    <div className={cn('w-full', className)}>
      {label && (
        <div className="mb-1 flex justify-between text-xs font-medium text-text-secondary">
          <span>{label}</span>
          <span className="tabular-nums">{Math.round(clamped)}%</span>
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={Math.round(clamped)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2.5 w-full overflow-hidden rounded-full bg-bg-muted"
      >
        <div
          className={cn('h-full rounded-full transition-all duration-300', toneClasses)}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
};

export interface StepItem {
  id: string;
  label: string;
}

export interface StepperProps {
  steps: StepItem[];
  currentStepIndex: number; // 0-based
  completedSteps?: Set<number>;
  onStepClick?: (index: number) => void;
  className?: string;
}

export const Stepper: React.FC<StepperProps> = ({
  steps,
  currentStepIndex,
  completedSteps,
  onStepClick,
  className,
}) => {
  const current = steps[currentStepIndex];
  const progress = ((currentStepIndex + 1) / steps.length) * 100;

  return (
    <div className={cn('w-full', className)}>
      {/* Mobile compact stepper */}
      <div className="sm:hidden">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-semibold text-text-primary">
            Step {currentStepIndex + 1} of {steps.length}
          </span>
          <span className="text-text-muted">{current?.label}</span>
        </div>
        <ProgressBar value={progress} />
      </div>

      {/* Desktop horizontal stepper */}
      <nav aria-label="Progress steps" className="hidden sm:block">
        <ol className="flex items-center justify-between gap-2">
          {steps.map((step, idx) => {
            const isCompleted = completedSteps ? completedSteps.has(idx) : idx < currentStepIndex;
            const isCurrent = idx === currentStepIndex;
            const isClickable = Boolean(onStepClick && (isCompleted || idx < currentStepIndex));

            return (
              <li key={step.id} className="flex flex-1 items-center last:flex-none">
                <button
                  type="button"
                  disabled={!isClickable}
                  aria-current={isCurrent ? 'step' : undefined}
                  onClick={() => isClickable && onStepClick?.(idx)}
                  className={cn(
                    'flex min-h-[44px] items-center gap-2.5 rounded-control px-2 py-1 text-left transition-colors',
                    isClickable ? 'cursor-pointer hover:bg-bg-muted' : 'cursor-default'
                  )}
                >
                  <span
                    className={cn(
                      'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors',
                      isCurrent && 'bg-brand-primary text-text-inverse ring-4 ring-brand-primary-soft',
                      !isCurrent && isCompleted && 'bg-semantic-success text-text-inverse',
                      !isCurrent && !isCompleted && 'bg-bg-muted text-text-muted border border-border'
                    )}
                  >
                    {isCompleted && !isCurrent ? (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      idx + 1
                    )}
                  </span>
                  <span
                    className={cn(
                      'text-xs font-medium leading-tight',
                      isCurrent ? 'text-text-primary font-semibold' : isCompleted ? 'text-text-secondary' : 'text-text-muted'
                    )}
                  >
                    {step.label}
                  </span>
                </button>
                {idx < steps.length - 1 && (
                  <div
                    className={cn(
                      'mx-2 h-0.5 flex-1 rounded',
                      isCompleted ? 'bg-semantic-success' : 'bg-border'
                    )}
                    aria-hidden="true"
                  />
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </div>
  );
};

export interface RiskGaugeProps {
  score: number; // 0-100
  level: RiskLevel;
}

export const RiskGauge: React.FC<RiskGaugeProps> = ({ score, level }) => {
  const clamped = Math.max(0, Math.min(100, score));
  const colorVar =
    level === 'low'
      ? 'var(--color-success)'
      : level === 'medium' || level === 'needs_review'
      ? 'var(--color-warning)'
      : 'var(--color-danger)';

  const radius = 52;
  const circumference = Math.PI * radius; // semi-circle
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex flex-col items-center">
      <div className="relative h-28 w-44">
        <svg viewBox="0 0 140 80" className="h-full w-full" aria-hidden="true">
          <path
            d="M 18 70 A 52 52 0 0 1 122 70"
            fill="none"
            stroke="var(--bg-muted)"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M 18 70 A 52 52 0 0 1 122 70"
            fill="none"
            stroke={colorVar}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 500ms ease' }}
          />
        </svg>
        <div className="absolute inset-x-0 bottom-1 flex flex-col items-center">
          <span className="text-3xl font-bold tabular-nums text-text-primary">{clamped}</span>
          <span className="text-xs font-medium text-text-muted">out of 100</span>
        </div>
      </div>
    </div>
  );
};

export interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export const Pagination: React.FC<PaginationProps> = ({ page, totalPages, onPageChange }) => {
  if (totalPages <= 1) return null;

  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-4 pt-2">
      <p className="text-sm text-text-muted">
        Page <span className="font-semibold text-text-primary">{page}</span> of{' '}
        <span className="font-semibold text-text-primary">{totalPages}</span>
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          leftIcon={<ChevronLeft className="h-4 w-4" />}
        >
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          rightIcon={<ChevronRight className="h-4 w-4" />}
        >
          Next
        </Button>
      </div>
    </nav>
  );
};

export interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}

export const SearchInput: React.FC<SearchInputProps> = ({
  value,
  onChange,
  placeholder = 'Search...',
  ariaLabel = 'Search',
  className,
}) => (
  <div className={cn('relative flex items-center', className)}>
    <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-text-muted" aria-hidden="true" />
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={ariaLabel}
      className="min-h-[44px] w-full rounded-control border border-border bg-bg-surface pl-10 pr-10 text-sm text-text-primary placeholder:text-text-muted hover:border-border-strong focus:border-brand-primary focus:outline-none"
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange('')}
        aria-label="Clear search"
        className="absolute right-2 flex h-8 w-8 items-center justify-center rounded-control text-text-muted hover:bg-bg-muted hover:text-text-primary"
      >
        <X className="h-4 w-4" />
      </button>
    )}
  </div>
);

export interface FilterChipOption {
  value: string;
  label: string;
  count?: number;
}

export const FilterChips: React.FC<{
  options: FilterChipOption[];
  value: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
}> = ({ options, value, onChange, ariaLabel = 'Filter options' }) => (
  <div role="group" aria-label={ariaLabel} className="flex flex-wrap gap-2">
    {options.map((opt) => {
      const active = opt.value === value;
      return (
        <button
          key={opt.value}
          type="button"
          aria-pressed={active}
          onClick={() => onChange(opt.value)}
          className={cn(
            'inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors',
            active
              ? 'border-brand-primary bg-brand-primary text-text-inverse'
              : 'border-border bg-bg-surface text-text-secondary hover:border-border-strong hover:bg-bg-muted'
          )}
        >
          <span>{opt.label}</span>
          {opt.count !== undefined && (
            <span
              className={cn(
                'rounded-full px-1.5 py-0.2 text-[11px]',
                active ? 'bg-white/20 text-text-inverse' : 'bg-bg-muted text-text-muted'
              )}
            >
              {opt.count}
            </span>
          )}
        </button>
      );
    })}
  </div>
);

export const CopyButton: React.FC<{ text: string; label?: string; className?: string }> = ({
  text,
  label = 'Copy',
  className,
}) => {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleCopy}
      className={className}
      leftIcon={copied ? <Check className="h-3.5 w-3.5 text-semantic-success" /> : <Copy className="h-3.5 w-3.5" />}
    >
      {copied ? 'Copied' : label}
    </Button>
  );
};

export const Avatar: React.FC<{
  name: string;
  src?: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ name, src, size = 'md' }) => {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const sizeClasses = {
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-16 w-16 text-xl',
  }[size];

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={cn('rounded-full object-cover border border-border', sizeClasses)}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full bg-brand-primary-soft font-bold text-brand-primary border border-border',
        sizeClasses
      )}
    >
      {initials || 'U'}
    </div>
  );
};

export const ThemeToggle: React.FC<{ showLabel?: boolean; className?: string }> = ({
  showLabel = false,
  className,
}) => {
  const { theme, cycleTheme } = useThemeStore();

  const meta = {
    light: { label: 'Light', Icon: Sun },
    dark: { label: 'Dark', Icon: Moon },
    system: { label: 'System', Icon: Monitor },
  }[theme];

  const Icon = meta.Icon;

  if (showLabel) {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={cycleTheme}
        aria-label={`Theme: ${meta.label}. Click to switch theme.`}
        leftIcon={<Icon className="h-4 w-4" />}
        className={className}
      >
        {meta.label}
      </Button>
    );
  }

  return (
    <IconButton
      label={`Theme: ${meta.label}. Click to switch.`}
      variant="outline"
      onClick={cycleTheme}
      className={className}
    >
      <Icon className="h-4 w-4" />
    </IconButton>
  );
};

