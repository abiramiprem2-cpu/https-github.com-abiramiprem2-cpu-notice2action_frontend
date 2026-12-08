import { useState } from 'react';
import { Award, Check, CheckCircle2, Flame, Lock, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button, Dialog } from '@/components/ui';
import { useAuth } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import type { ActionTask, NoticeDocument } from '@/types';
import { buildDailyBriefingMessage, computeAchievementsAndStreak } from '@/utils';

interface DailyAiBriefingCardProps {
  documents: NoticeDocument[];
  tasks: ActionTask[];
}

export function DailyAiBriefingCard({ documents, tasks }: DailyAiBriefingCardProps) {
  const { isDocLocked } = useAuth();
  const navigate = useNavigate();
  const [badgesOpen, setBadgesOpen] = useState(false);

  const briefingText = buildDailyBriefingMessage(documents, tasks);
  const { streakDays, badges, unlockedCount } = computeAchievementsAndStreak({
    documents,
    tasks,
    isDocLocked,
  });

  return (
    <>
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-white">
              <Sparkles size={16} />
            </span>
            <div>
              <h2 className="text-sm font-bold text-white">Daily AI Briefing</h2>
              <p className="text-[11px] text-slate-400">
                Synthesized from your live notices and tasks
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setBadgesOpen(true)}
            className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-800/80 px-3 py-1 text-xs font-semibold transition hover:border-blue-500/60 hover:bg-slate-800 cursor-pointer"
          >
            <span className="inline-flex items-center gap-1 text-amber-300">
              <Flame size={13} />
              {streakDays}d active
            </span>
            <span className="text-slate-600">•</span>
            <span className="inline-flex items-center gap-1 text-sky-300">
              <Award size={13} />
              {unlockedCount}/{badges.length} badges
            </span>
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-200">{briefingText}</p>

        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <Button
            variant="primary"
            size="sm"
            leftIcon={<CheckCircle2 size={14} />}
            onClick={() => navigate(ROUTES.TASKS)}
          >
            View Checklist
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setBadgesOpen(true)}
            className="border-slate-700 bg-slate-800/60 text-slate-100 hover:bg-slate-800 hover:border-slate-600 dark:border-slate-700"
          >
            Badges
          </Button>
        </div>
      </div>

      <Dialog
        open={badgesOpen}
        onClose={() => setBadgesOpen(false)}
        title="Achievements & Activity"
        subtitle={`${streakDays} active workspace day${streakDays === 1 ? '' : 's'} • ${unlockedCount} of ${badges.length} badges unlocked`}
        maxWidth="md"
        footer={
          <Button variant="primary" onClick={() => setBadgesOpen(false)}>
            Done
          </Button>
        }
      >
        <div className="space-y-2.5">
          {badges.map((badge) => (
            <div
              key={badge.id}
              className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 ${
                badge.unlocked
                  ? 'border-blue-200 bg-blue-50/70 dark:border-blue-900/60 dark:bg-blue-950/30'
                  : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/40'
              }`}
            >
              <div className="flex items-start gap-3">
                <span
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    badge.unlocked
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400'
                  }`}
                >
                  <Award size={16} />
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {badge.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{badge.description}</p>
                </div>
              </div>
              {badge.unlocked ? (
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                  <Check size={14} />
                </span>
              ) : (
                <Lock size={15} className="shrink-0 text-slate-400" />
              )}
            </div>
          ))}
        </div>
      </Dialog>
    </>
  );
}
