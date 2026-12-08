import type { HTMLAttributes, KeyboardEvent, ReactNode } from 'react';

export type CardVariant = 'default' | 'elevated' | 'subtle' | 'interactive';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const variantClasses: Record<CardVariant, string> = {
  default:
    'border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900',
  elevated:
    'border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900',
  subtle:
    'border border-slate-200/70 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/50',
  interactive:
    'border border-slate-200 bg-white shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-300/90 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 active:translate-y-0 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700/80 cursor-pointer',
};

const paddingClasses = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
};

export function Card({
  variant = 'default',
  padding = 'md',
  className = '',
  children,
  onClick,
  onKeyDown,
  role,
  tabIndex,
  ...props
}: CardProps) {
  const isClickable = typeof onClick === 'function';

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (!e.defaultPrevented && isClickable && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onClick(e as unknown as Parameters<NonNullable<typeof onClick>>[0]);
    }
  };

  return (
    <div
      role={role ?? (isClickable ? 'button' : undefined)}
      tabIndex={tabIndex ?? (isClickable ? 0 : undefined)}
      onClick={onClick}
      onKeyDown={isClickable || onKeyDown ? handleKeyDown : undefined}
      className={`rounded-2xl ${variantClasses[variant]} ${paddingClasses[padding]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  className = '',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <div className={`flex items-start justify-between gap-4 ${className}`}>{children}</div>;
}

export function CardTitle({
  className = '',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <h3 className={`text-base font-bold text-slate-900 dark:text-slate-50 ${className}`}>
      {children}
    </h3>
  );
}

export function CardDescription({
  className = '',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <p className={`mt-1 text-xs text-slate-500 dark:text-slate-400 ${className}`}>{children}</p>
  );
}

export function CardContent({
  className = '',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <div className={`mt-4 ${className}`}>{children}</div>;
}

export function CardFooter({
  className = '',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800 ${className}`}
    >
      {children}
    </div>
  );
}
