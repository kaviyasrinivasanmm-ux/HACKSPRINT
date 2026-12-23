import React from 'react';
import { Shield } from 'lucide-react';
import { cn } from '@/shared/utils/cn';

export interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showTagline = false,
  className,
}) => {
  const iconSizes = {
    sm: 'h-6 w-6',
    md: 'h-7 w-7',
    lg: 'h-9 w-9',
  };
  const textSizes = {
    sm: 'text-base',
    md: 'text-lg',
    lg: 'text-2xl',
  };

  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <div className="flex items-center justify-center rounded-control bg-brand-primary-soft p-1.5 text-brand-primary">
        <Shield className={cn(iconSizes[size], 'stroke-[2.25]')} aria-hidden="true" />
      </div>
      <div className="flex flex-col leading-none">
        <span
          className={cn(
            'font-bold tracking-tight text-text-primary',
            textSizes[size]
          )}
        >
          HACKSPRINT
        </span>
        {showTagline && (
          <span className="mt-0.5 text-[11px] font-medium tracking-wide text-text-muted uppercase">
            Citizen Cyber Safety
          </span>
        )}
      </div>
    </div>
  );
};

