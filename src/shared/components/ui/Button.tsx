import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/shared/utils/cn';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      loading = false,
      disabled,
      leftIcon,
      rightIcon,
      fullWidth = false,
      className,
      children,
      type = 'button',
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || loading;

    const variantClasses = {
      primary:
        'bg-brand-primary text-text-inverse hover:bg-brand-primary-hover active:opacity-95 shadow-sm',
      secondary:
        'bg-bg-muted text-text-primary hover:bg-border active:opacity-90 border border-border',
      outline:
        'bg-transparent text-text-primary border border-border-strong hover:bg-bg-muted active:opacity-90',
      ghost:
        'bg-transparent text-text-secondary hover:bg-bg-muted hover:text-text-primary active:opacity-90',
      danger:
        'bg-semantic-danger text-text-inverse hover:opacity-90 active:opacity-85 shadow-sm',
    };

    const sizeClasses = {
      sm: 'min-h-[38px] px-3 py-1.5 text-sm gap-1.5',
      md: 'min-h-[44px] px-4 py-2 text-base gap-2',
      lg: 'min-h-[48px] px-5 py-2.5 text-base gap-2',
    };

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={cn(
          'inline-flex items-center justify-center rounded-control font-medium transition-colors duration-150',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          variantClasses[variant],
          sizeClasses[size],
          fullWidth && 'w-full',
          className
        )}
        {...props}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
        ) : (
          leftIcon && <span className="shrink-0">{leftIcon}</span>
        )}
        <span>{children}</span>
        {!loading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
      </button>
    );
  }
);

Button.displayName = 'Button';

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: 'ghost' | 'outline' | 'secondary';
  size?: 'sm' | 'md';
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ label, variant = 'ghost', size = 'md', className, children, type = 'button', ...props }, ref) => {
    const variantClasses = {
      ghost: 'bg-transparent text-text-secondary hover:bg-bg-muted hover:text-text-primary',
      outline: 'bg-transparent text-text-primary border border-border hover:bg-bg-muted',
      secondary: 'bg-bg-muted text-text-primary hover:bg-border',
    };
    const sizeClasses = {
      sm: 'h-9 w-9 min-h-[36px] min-w-[36px]',
      md: 'h-11 w-11 min-h-[44px] min-w-[44px]',
    };

    return (
      <button
        ref={ref}
        type={type}
        aria-label={label}
        title={label}
        className={cn(
          'inline-flex items-center justify-center rounded-control transition-colors duration-150',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...props}
      >
        {children}
      </button>
    );
  }
);

IconButton.displayName = 'IconButton';

