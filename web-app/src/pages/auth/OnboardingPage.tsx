import { useState } from 'react';
import { ArrowLeft, ArrowRight, Bell, Check, FileText } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Card } from '@/components/ui';
import { useAuth } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';

export function OnboardingPage() {
  const [step, setStep] = useState<1 | 2>(1);
  const { setOnboardingCompleted } = useAuth();
  const navigate = useNavigate();

  const finishOnboarding = () => {
    setOnboardingCompleted(true);
    navigate(ROUTES.LOGIN);
  };

  return (
    <Card padding="lg" className="shadow-sm animate-n2a-scale">
      <div className="flex items-center justify-between">
        <Badge variant="primary">0{step} / 02</Badge>
        <button
          type="button"
          onClick={finishOnboarding}
          className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
        >
          Skip
        </button>
      </div>

      {/* Illustration Card mirroring Android OnboardingStep1/2 */}
      <div className="mt-5 rounded-2xl border border-slate-200/80 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-800/50">
        {step === 1 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <Badge variant="indigo">PDF / JPG / PNG</Badge>
              <span className="text-[10px] font-bold tracking-wider text-slate-400">NOTICE</span>
            </div>
            <div className="mt-3 space-y-2">
              <div className="h-2 w-2/3 rounded bg-slate-200 dark:bg-slate-700" />
              <div className="h-2 w-full rounded bg-slate-100 dark:bg-slate-800" />
              <div className="h-2 w-1/2 rounded bg-slate-100 dark:bg-slate-800" />
            </div>
            <div className="mt-4 flex items-center justify-between rounded-lg bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
              <span>Deadline: 20 Oct • 5:00 PM</span>
              <span>High</span>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between text-[10px] font-bold">
              <span className="text-indigo-600 dark:text-indigo-400">ACTION PLAN</span>
              <span className="text-emerald-600 dark:text-emerald-400">2 TASKS</span>
            </div>
            <div className="mt-3 space-y-2">
              <div className="flex items-center gap-2.5 rounded-lg border border-slate-100 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-800/60">
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-indigo-600 text-white">
                  <Check size={10} />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Submit proposal
                  </p>
                  <p className="text-[10px] text-slate-500">20 Oct • 5:00 PM</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 rounded-lg border border-slate-100 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-800/60">
                <Bell size={14} className="text-blue-600" />
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Attend team briefing
                  </p>
                  <p className="text-[10px] text-slate-500">22 Oct • 10:00 AM</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="mt-6 space-y-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
          <FileText size={14} />
          <span>{step === 1 ? 'Smart OCR Extraction' : 'Automated Deadlines'}</span>
        </div>
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
          {step === 1
            ? 'Capture notices in seconds'
            : 'Stay organized & never miss a deadline'}
        </h2>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {step === 1
            ? 'Scan or upload official documents, announcements, and PDFs to extract key details automatically.'
            : 'Convert deadlines into actionable tasks with timely reminders and calendar sync.'}
        </p>
      </div>

      {/* Step dots */}
      <div className="mt-5 flex items-center justify-center gap-2">
        <span
          className={`h-2.5 w-2.5 rounded-full transition-colors ${
            step === 1 ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-700'
          }`}
        />
        <span
          className={`h-2.5 w-2.5 rounded-full transition-colors ${
            step === 2 ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-700'
          }`}
        />
      </div>

      <div className="mt-6 flex items-center gap-3">
        {step === 2 && (
          <Button variant="outline" leftIcon={<ArrowLeft size={16} />} onClick={() => setStep(1)}>
            Back
          </Button>
        )}
        <Button
          fullWidth
          variant="secondary"
          size="lg"
          rightIcon={<ArrowRight size={16} />}
          onClick={() => (step === 1 ? setStep(2) : finishOnboarding())}
        >
          {step === 1 ? 'Next' : 'Get Started'}
        </Button>
      </div>
    </Card>
  );
}
