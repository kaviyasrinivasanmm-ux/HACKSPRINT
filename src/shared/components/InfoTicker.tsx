import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Info } from 'lucide-react';
import { cn } from '@/shared/utils/cn';
import { useThemeStore } from '@/store/themeStore';

export interface TickerMessage {
  id: string;
  badge: string;
  text: string;
}

export interface InfoTickerProps {
  messages: TickerMessage[];
  intervalMs?: number;
  className?: string;
}

export const InfoTicker: React.FC<InfoTickerProps> = ({
  messages,
  intervalMs = 4000,
  className,
}) => {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reducedMotionSetting = useThemeStore((s) => s.reducedMotion);

  const prefersReducedMotion =
    reducedMotionSetting ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    if (paused || messages.length <= 1 || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % messages.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [paused, messages.length, intervalMs, prefersReducedMotion]);

  if (messages.length === 0) return null;

  const current = messages[index % messages.length];

  const prev = () => setIndex((i) => (i - 1 + messages.length) % messages.length);
  const next = () => setIndex((i) => (i + 1) % messages.length);

  return (
    <section
      aria-label="Platform highlights and cyber safety tips"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
      className={cn(
        'rounded-card border border-border bg-bg-surface p-4 shadow-sm',
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div
          aria-live="polite"
          className="flex min-h-[56px] flex-1 flex-col justify-center gap-1"
        >
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 shrink-0 text-brand-accent" aria-hidden="true" />
            <span className="text-xs font-semibold uppercase tracking-wider text-brand-primary">
              {current.badge}
            </span>
          </div>
          <p className="text-sm font-medium text-text-primary leading-relaxed">
            {current.text}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={prev}
            aria-label="Previous tip"
            className="flex h-9 w-9 items-center justify-center rounded-control text-text-muted hover:bg-bg-muted hover:text-text-primary"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={next}
            aria-label="Next tip"
            className="flex h-9 w-9 items-center justify-center rounded-control text-text-muted hover:bg-bg-muted hover:text-text-primary"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5" role="tablist" aria-label="Select message">
          {messages.map((m, i) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Message ${i + 1} of ${messages.length}`}
              onClick={() => setIndex(i)}
              className={cn(
                'h-2 rounded-full transition-all',
                i === index
                  ? 'w-5 bg-brand-primary'
                  : 'w-2 bg-border-strong hover:bg-text-muted'
              )}
            />
          ))}
        </div>
        <span className="text-[11px] text-text-muted">
          {paused ? 'Paused' : `${index + 1} / ${messages.length}`}
        </span>
      </div>
    </section>
  );
};

