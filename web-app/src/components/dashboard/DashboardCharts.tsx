import { memo, useMemo } from 'react';
import { BarChart3, PieChart } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
} from '@/components/ui';
import type { ActionTask, NoticeDocument } from '@/types';

interface DashboardChartsProps {
  documents: NoticeDocument[];
  tasks: ActionTask[];
}

export const DashboardCharts = memo(function DashboardCharts({
  documents,
  tasks,
}: DashboardChartsProps) {
  const {
    totalTasks,
    completedTasks,
    inProgressTasks,
    pendingTasks,
    completionPct,
    highCount,
    mediumCount,
    lowCount,
    categories,
  } = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.status.toLowerCase() === 'completed').length;
    const inProgress = tasks.filter((t) => t.status.toLowerCase() === 'in_progress').length;
    const pending = total - completed - inProgress;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

    const high = tasks.filter((t) => t.priority.toLowerCase() === 'high').length;
    const medium = tasks.filter((t) => t.priority.toLowerCase() === 'medium').length;
    const low = tasks.filter(
      (t) => t.priority.toLowerCase() === 'low' || t.priority.toLowerCase() === 'normal'
    ).length;

    const categoryMap = new Map<string, number>();
    for (const doc of documents) {
      const cat = (doc.category || 'General').trim() || 'General';
      categoryMap.set(cat, (categoryMap.get(cat) || 0) + 1);
    }
    const sortedCategories = Array.from(categoryMap.entries()).sort((a, b) => b[1] - a[1]);

    return {
      totalTasks: total,
      completedTasks: completed,
      inProgressTasks: inProgress,
      pendingTasks: pending,
      completionPct: pct,
      highCount: high,
      mediumCount: medium,
      lowCount: low,
      categories: sortedCategories,
    };
  }, [documents, tasks]);

  // SVG Donut Ring math
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference - (completionPct / 100) * circumference;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Task Completion & Priority Breakdown */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Action Resolution &amp; Priority</CardTitle>
            <CardDescription>
              Live distribution across {totalTasks} extracted and manual tasks
            </CardDescription>
          </div>
          <PieChart size={18} className="text-blue-600 dark:text-blue-400" />
        </CardHeader>

        <CardContent>
          {totalTasks === 0 ? (
            <EmptyState
              icon={<PieChart size={22} />}
              title="No Task Data Yet"
              description="Upload a notice or create a task to track completion rates and priorities."
              className="py-8"
            />
          ) : (
            <div className="grid items-center gap-6 sm:grid-cols-12">
              <div className="flex flex-col items-center justify-center sm:col-span-5">
                <div className="relative flex h-28 w-28 items-center justify-center">
                  <svg className="h-28 w-28 -rotate-90" viewBox="0 0 100 100">
                    <circle
                      cx="50"
                      cy="50"
                      r={radius}
                      fill="transparent"
                      stroke="currentColor"
                      strokeWidth="10"
                      className="text-slate-100 dark:text-slate-800"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r={radius}
                      fill="transparent"
                      stroke="currentColor"
                      strokeWidth="10"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeOffset}
                      strokeLinecap="round"
                      className="text-blue-600 transition-all duration-500 dark:text-blue-500"
                    />
                  </svg>
                  <div className="absolute text-center">
                    <p className="text-xl font-extrabold text-slate-900 dark:text-slate-50">
                      {completionPct}%
                    </p>
                    <p className="text-[10px] font-semibold text-slate-400">Resolved</p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap justify-center gap-3 text-[11px] text-slate-600 dark:text-slate-300">
                  <span>Pending: {pendingTasks}</span>
                  {inProgressTasks > 0 && <span>Active: {inProgressTasks}</span>}
                  <span>Done: {completedTasks}</span>
                </div>
              </div>

              <div className="space-y-3 sm:col-span-7">
                {[
                  { label: 'High Priority', count: highCount, barColor: 'bg-red-500' },
                  { label: 'Medium Priority', count: mediumCount, barColor: 'bg-amber-500' },
                  { label: 'Low / Normal', count: lowCount, barColor: 'bg-emerald-500' },
                ].map((item) => {
                  const pct = totalTasks > 0 ? Math.round((item.count / totalTasks) * 100) : 0;
                  return (
                    <div key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {item.label}
                        </span>
                        <span className="font-mono text-slate-500 dark:text-slate-400">
                          {item.count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${item.barColor}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Documents by Category Chart */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Notices by Category</CardTitle>
            <CardDescription>
              Categorized from {documents.length} uploaded or scanned notice{documents.length === 1 ? '' : 's'}
            </CardDescription>
          </div>
          <BarChart3 size={18} className="text-indigo-600 dark:text-indigo-400" />
        </CardHeader>

        <CardContent>
          {documents.length === 0 ? (
            <EmptyState
              icon={<BarChart3 size={22} />}
              title="No Categorized Notices"
              description="Uploaded circulars, fee bills, and exam notices will appear here by category."
              className="py-8"
            />
          ) : (
            <div className="space-y-3.5">
              {categories.map(([category, count]) => {
                const pct = Math.round((count / documents.length) * 100);
                return (
                  <div key={category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate font-semibold text-slate-700 dark:text-slate-200">
                        {category}
                      </span>
                      <span className="shrink-0 font-mono text-slate-500 dark:text-slate-400">
                        {count} doc{count === 1 ? '' : 's'} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-indigo-600 transition-all duration-500 dark:bg-indigo-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
});
