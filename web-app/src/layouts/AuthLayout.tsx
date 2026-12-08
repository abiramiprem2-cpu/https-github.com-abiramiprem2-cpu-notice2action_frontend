import { CheckCircle2, FileText, Monitor, Moon, Sun } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';
import { BrandLogo } from '@/components/BrandLogo';
import { useTheme } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';

const HIGHLIGHTS = [
  'Instant OCR extraction from notices, circulars, and PDFs',
  'Automatic deadlines, priority checklists, and smart reminders',
  'Bilingual English & Tamil summaries with contextual AI Q&A',
];

/**
 * Responsive split-screen authentication & onboarding layout.
 */
export function AuthLayout() {
  const { mode, cycleMode } = useTheme();
  const ThemeIcon = mode === 'dark' ? Moon : mode === 'system' ? Monitor : Sun;

  return (
    <div className="grid min-h-screen bg-slate-50 text-slate-900 lg:grid-cols-12 dark:bg-slate-950 dark:text-slate-50">
      {/* Desktop Editorial Brand Panel */}
      <aside className="hidden flex-col justify-between bg-slate-900 p-10 text-white lg:col-span-5 lg:flex xl:p-12">
        <div className="flex items-center justify-between">
          <BrandLogo size="md" subtitle="Turn Documents Into Actions" inverted />
        </div>

        <div className="my-auto max-w-md space-y-8">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800/80 px-3 py-1 text-[11px] font-semibold text-sky-300">
              <FileText size={13} />
              Document Intelligence Workspace
            </span>
            <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-white xl:text-4xl">
              Less to remember.
              <br />
              More to get done.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Convert dense institutional notices, fee bills, and exam circulars into structured
              action plans—without missing a deadline.
            </p>
          </div>

          <ul className="space-y-3">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm text-slate-200">
                <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-sky-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          {/* Clean Preview Card */}
          <div className="rounded-2xl border border-slate-800 bg-slate-800/50 p-4">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="text-sky-400">ACTION PLAN • EXTRACTED</span>
              <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                Verified Date
              </span>
            </div>
            <p className="mt-2 text-sm font-semibold text-white">Submit project proposal</p>
            <p className="mt-1 text-xs text-slate-400">Due 20 Oct • 5:00 PM • High Priority</p>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 pt-6 text-xs text-slate-400">
          <span>Notice2Action Web • v1.0.0</span>
          <Link to={ROUTES.DESIGN_SYSTEM} className="font-medium text-sky-400 hover:underline">
            View Design System →
          </Link>
        </div>
      </aside>

      {/* Main Form Column */}
      <div className="flex flex-col justify-between px-4 py-6 sm:px-8 lg:col-span-7 lg:px-12">
        <div className="flex items-center justify-between">
          <div className="lg:hidden">
            <BrandLogo size="sm" />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Link
              to={ROUTES.DESIGN_SYSTEM}
              className="rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
            >
              Design System
            </Link>
            <button
              type="button"
              onClick={cycleMode}
              aria-label={`Theme mode: ${mode}`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ThemeIcon size={17} />
            </button>
          </div>
        </div>

        <main className="mx-auto my-auto w-full max-w-md py-8">
          <Outlet />
        </main>

        <footer className="text-center text-xs text-slate-400 dark:text-slate-500">
          Your documents stay private unless you explicitly share them.
        </footer>
      </div>
    </div>
  );
}
