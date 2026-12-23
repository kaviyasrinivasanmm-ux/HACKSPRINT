import React from 'react';
import { ArrowLeft, Home } from 'lucide-react';
import { useSmartBack } from '@/shared/hooks/useSmartBack';
import { cn } from '@/shared/utils/cn';

export interface BackButtonProps {
  label?: string;
  to?: string;
  isHomeRoot?: boolean;
  onBeforeBack?: () => boolean | Promise<boolean>;
  onClick?: () => void;
  className?: string;
}

export const BackButton: React.FC<BackButtonProps> = ({
  label = 'Back',
  to,
  isHomeRoot = false,
  onBeforeBack,
  onClick,
  className,
}) => {
  const { goBack } = useSmartBack({ fallbackTo: to, onBeforeBack });

  const handleClick = () => {
    if (onClick) {
      onClick();
    } else {
      void goBack();
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={isHomeRoot ? 'Home' : `${label} to previous page`}
      className={cn(
        'inline-flex min-h-[44px] items-center gap-2 rounded-control px-3 py-2 text-sm font-medium text-text-secondary',
        'hover:bg-bg-muted hover:text-text-primary transition-colors',
        className
      )}
    >
      {isHomeRoot ? (
        <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
      ) : (
        <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
      )}
      <span>{isHomeRoot ? 'Home' : label}</span>
    </button>
  );
};

