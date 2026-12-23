import React from 'react';
import { BackButton } from './BackButton';
import { cn } from '@/shared/utils/cn';

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  backTo?: string;
  backLabel?: string;
  isHomeRoot?: boolean;
  onBeforeBack?: () => boolean | Promise<boolean>;
  actions?: React.ReactNode;
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  backTo,
  backLabel = 'Back',
  isHomeRoot = false,
  onBeforeBack,
  actions,
  className,
}) => {
  return (
    <div className={cn('mb-6 flex flex-col gap-3', className)}>
      <div className="flex items-center justify-between gap-2">
        <BackButton
          to={backTo}
          label={backLabel}
          isHomeRoot={isHomeRoot}
          onBeforeBack={onBeforeBack}
          className="-ml-2"
        />
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-text-primary">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1.5 text-base text-text-secondary max-w-3xl">{subtitle}</p>
        )}
      </div>
    </div>
  );
};

