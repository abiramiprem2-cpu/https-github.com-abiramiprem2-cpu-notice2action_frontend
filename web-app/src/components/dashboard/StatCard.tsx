import type { ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Card } from '@/components/ui';

export interface StatCardProps {
  label: string;
  value: string | number;
  helperText: string;
  icon: ReactNode;
  accent?: 'blue' | 'amber' | 'emerald' | 'indigo' | 'red';
  onClick?: () => void;
}

const accentStyles = {
  blue: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400',
  amber: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
  emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
  indigo: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400',
  red: 'bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400',
};

export function StatCard({
  label,
  value,
  helperText,
  icon,
  accent = 'blue',
  onClick,
}: StatCardProps) {
  return (
    <Card
      variant={onClick ? 'interactive' : 'default'}
      onClick={onClick}
      className="flex flex-col justify-between"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</p>
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${accentStyles[accent]}`}
        >
          {icon}
        </span>
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-2">
        <p className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
          {value}
        </p>
        {onClick && (
          <ArrowUpRight size={15} className="text-slate-400 dark:text-slate-500" />
        )}
      </div>

      <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{helperText}</p>
    </Card>
  );
}
