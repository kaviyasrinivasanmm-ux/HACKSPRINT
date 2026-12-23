import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Ban,
  CheckCircle2,
  FileCheck,
  Info,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { CASE_STATUS_META } from '@/shared/constants/caseStatus';
import type { CaseStatus, RiskLevel } from '@/shared/types/models';
import { cn } from '@/shared/utils/cn';
import { Button } from './Button';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg';
  elevated?: boolean;
}

export const Card: React.FC<CardProps> = ({
  padding = 'md',
  elevated = false,
  className,
  children,
  ...props
}) => {
  const padClasses = {
    none: '',
    sm: 'p-4',
    md: 'p-5 sm:p-6',
    lg: 'p-6 sm:p-8',
  };

  return (
    <div
      className={cn(
        'rounded-card border border-border transition-colors',
        elevated ? 'bg-bg-elevated shadow-md' : 'bg-bg-surface shadow-sm',
        padClasses[padding],
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

export interface BadgeProps {
  tone?: 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info';
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  tone = 'neutral',
  icon,
  children,
  className,
}) => {
  const toneClasses = {
    neutral: 'bg-bg-muted text-text-secondary border-border',
    brand: 'bg-brand-primary-soft text-brand-primary border-transparent',
    success: 'bg-semantic-success-bg text-semantic-success border-semantic-success-border',
    warning: 'bg-semantic-warning-bg text-semantic-warning border-semantic-warning-border',
    danger: 'bg-semantic-danger-bg text-semantic-danger border-semantic-danger-border',
    info: 'bg-semantic-info-bg text-semantic-info border-semantic-info-border',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5',
        toneClasses[tone],
        className
      )}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      <span>{children}</span>
    </span>
  );
};

const STATUS_ICONS = {
  Send,
  FileCheck,
  Search,
  ShieldAlert,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Ban,
};

export const StatusBadge: React.FC<{ status: CaseStatus; short?: boolean; className?: string }> = ({
  status,
  short = false,
  className,
}) => {
  const meta = CASE_STATUS_META[status];
  const Icon = STATUS_ICONS[meta.iconName];
  return (
    <Badge
      tone={meta.colorTone}
      icon={<Icon className="h-3.5 w-3.5" aria-hidden="true" />}
      className={className}
    >
      {short ? meta.shortLabel : meta.label}
    </Badge>
  );
};

export const RiskBadge: React.FC<{ level: RiskLevel; score?: number; className?: string }> = ({
  level,
  score,
  className,
}) => {
  const config = {
    low: {
      tone: 'success' as const,
      label: 'Low Risk',
      Icon: ShieldCheck,
    },
    medium: {
      tone: 'warning' as const,
      label: 'Medium Risk',
      Icon: AlertTriangle,
    },
    high: {
      tone: 'danger' as const,
      label: 'High Risk',
      Icon: ShieldAlert,
    },
    needs_review: {
      tone: 'warning' as const,
      label: 'Needs Review',
      Icon: AlertCircle,
    },
  }[level];

  const Icon = config.Icon;
  return (
    <Badge
      tone={config.tone}
      icon={<Icon className="h-3.5 w-3.5" aria-hidden="true" />}
      className={className}
    >
      {config.label}
      {typeof score === 'number' && level !== 'needs_review' ? ` (${score}/100)` : ''}
    </Badge>
  );
};

export interface AlertProps {
  tone?: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export const Alert: React.FC<AlertProps> = ({
  tone = 'info',
  title,
  children,
  action,
  className,
}) => {
  const config = {
    info: {
      classes: 'bg-semantic-info-bg border-semantic-info-border text-text-primary',
      iconColor: 'text-semantic-info',
      Icon: Info,
    },
    success: {
      classes: 'bg-semantic-success-bg border-semantic-success-border text-text-primary',
      iconColor: 'text-semantic-success',
      Icon: CheckCircle2,
    },
    warning: {
      classes: 'bg-semantic-warning-bg border-semantic-warning-border text-text-primary',
      iconColor: 'text-semantic-warning',
      Icon: AlertTriangle,
    },
    danger: {
      classes: 'bg-semantic-danger-bg border-semantic-danger-border text-text-primary',
      iconColor: 'text-semantic-danger',
      Icon: AlertCircle,
    },
  }[tone];

  const Icon = config.Icon;

  return (
    <div
      role={tone === 'danger' || tone === 'warning' ? 'alert' : 'status'}
      className={cn(
        'flex flex-col sm:flex-row sm:items-start justify-between gap-3 rounded-card border p-4',
        config.classes,
        className
      )}
    >
      <div className="flex items-start gap-3">
        <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', config.iconColor)} aria-hidden="true" />
        <div className="flex flex-col gap-1 text-sm">
          {title && <p className="font-semibold text-text-primary">{title}</p>}
          <div className="text-text-secondary leading-relaxed">{children}</div>
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
};

export const Skeleton: React.FC<{ className?: string }> = ({ className }) => (
  <div
    aria-hidden="true"
    className={cn('animate-pulse rounded-control bg-bg-muted', className)}
  />
);

export interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryAction?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  message,
  actionLabel,
  onAction,
  secondaryAction,
  className,
}) => (
  <div
    className={cn(
      'flex flex-col items-center justify-center rounded-card border border-dashed border-border-strong bg-bg-surface px-6 py-12 text-center',
      className
    )}
  >
    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-bg-muted text-text-muted">
      {icon}
    </div>
    <h3 className="text-lg font-semibold text-text-primary">{title}</h3>
    <p className="mt-1.5 max-w-md text-sm text-text-muted">{message}</p>
    {(actionLabel || secondaryAction) && (
      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        {actionLabel && onAction && (
          <Button variant="primary" onClick={onAction}>
            {actionLabel}
          </Button>
        )}
        {secondaryAction}
      </div>
    )}
  </div>
);

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Something went wrong',
  message,
  onRetry,
  retryLabel = 'Try again',
  className,
}) => (
  <Alert
    tone="danger"
    title={title}
    className={className}
    action={
      onRetry ? (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          leftIcon={<RefreshCw className="h-4 w-4" />}
        >
          {retryLabel}
        </Button>
      ) : undefined
    }
  >
    {message}
  </Alert>
);

