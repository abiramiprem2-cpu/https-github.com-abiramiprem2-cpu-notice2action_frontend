import { Check } from 'lucide-react';

export type CaptureStepKey = 'capture' | 'preview' | 'analysis' | 'review' | 'upcoming';

const STEPS: Array<{ key: CaptureStepKey; label: string; shortLabel: string }> = [
  { key: 'capture', label: 'Scan or Upload', shortLabel: 'Capture' },
  { key: 'preview', label: 'Preview & OCR', shortLabel: 'Preview' },
  { key: 'analysis', label: 'Notice Analysis', shortLabel: 'Analysis' },
  { key: 'review', label: 'Review Actions', shortLabel: 'Review' },
  { key: 'upcoming', label: 'Schedule Synced', shortLabel: 'Synced' },
];

export function CapturePipelineStepper({ activeStep }: { activeStep: CaptureStepKey }) {
  const activeIdx = STEPS.findIndex((s) => s.key === activeStep);

  return (
    <nav
      aria-label="Notice capture workflow progress"
      className="rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
    >
      <ol className="flex items-center justify-between gap-1.5 sm:gap-3">
        {STEPS.map((step, index) => {
          const isCompleted = index < activeIdx;
          const isCurrent = index === activeIdx;

          return (
            <li key={step.key} className="flex flex-1 items-center gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                    isCompleted
                      ? 'bg-emerald-600 text-white'
                      : isCurrent
                        ? 'bg-blue-600 text-white ring-4 ring-blue-500/15'
                        : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {isCompleted ? <Check size={14} /> : index + 1}
                </span>
                <span
                  className={`hidden truncate text-xs font-semibold sm:inline ${
                    isCurrent
                      ? 'text-slate-900 dark:text-slate-100'
                      : isCompleted
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {step.label}
                </span>
                <span
                  className={`truncate text-[11px] font-semibold sm:hidden ${
                    isCurrent
                      ? 'text-slate-900 dark:text-slate-100'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {step.shortLabel}
                </span>
              </div>
              {index < STEPS.length - 1 && (
                <div
                  className={`hidden h-0.5 flex-1 rounded-full md:block ${
                    isCompleted ? 'bg-emerald-500/60' : 'bg-slate-200 dark:bg-slate-800'
                  }`}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
