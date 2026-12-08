import { Calendar, ChevronRight, FileText, Lock, Upload } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import { ROUTES } from '@/routes/routeConfig';
import type { ActionTask, NoticeDocument } from '@/types';

interface RecentDocumentsSectionProps {
  documents: NoticeDocument[];
  tasks: ActionTask[];
  maxItems?: number;
}

function computeDocProgress(doc: NoticeDocument, tasks: ActionTask[]) {
  const actions = doc.actions || [];
  if (actions.length === 0) return { completed: 0, total: 0 };
  const taskStatusMap = new Map(tasks.map((t) => [t.id, t.status.toLowerCase()]));
  const completed = actions.filter((a) => taskStatusMap.get(a.id) === 'completed').length;
  return { completed, total: actions.length };
}

export function RecentDocumentsSection({
  documents,
  tasks,
  maxItems = 5,
}: RecentDocumentsSectionProps) {
  const navigate = useNavigate();
  const visibleDocs = documents.slice(0, maxItems);

  const openDocument = (doc: NoticeDocument) => {
    const key = doc.id ? String(doc.id) : encodeURIComponent(doc.document_title);
    navigate(`/documents/${key}`);
  };

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Recent Documents</CardTitle>
          <CardDescription>
            {documents.length > 0
              ? `Showing ${visibleDocs.length} of ${documents.length} processed notice${documents.length === 1 ? '' : 's'}`
              : 'No documents processed yet'}
          </CardDescription>
        </div>
        {documents.length > 0 && (
          <Button variant="ghost" size="sm" onClick={() => navigate(ROUTES.DOCUMENTS)}>
            View all
          </Button>
        )}
      </CardHeader>

      <CardContent>
        {visibleDocs.length === 0 ? (
          <EmptyState
            icon={<FileText size={24} />}
            title="No Recent Documents"
            description="Upload or scan a notice document to automatically extract deadlines and actionable steps."
            action={
              <>
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Upload size={14} />}
                  onClick={() => navigate(ROUTES.UPLOAD)}
                >
                  Upload Notice
                </Button>
                <Button variant="outline" size="sm" onClick={() => navigate(ROUTES.SCAN)}>
                  Scan Document
                </Button>
              </>
            }
          />
        ) : (
          <>
            {/* Desktop & Tablet Table */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <tr>
                    <TableHead>Document</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Deadline</TableHead>
                    <TableHead>Action Progress</TableHead>
                    <TableHead className="text-right">Open</TableHead>
                  </tr>
                </TableHeader>
                <TableBody>
                  {visibleDocs.map((doc) => {
                    const { completed, total } = computeDocProgress(doc, tasks);
                    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

                    return (
                      <TableRow
                        key={doc.id ?? doc.document_title}
                        onClick={() => openDocument(doc)}
                        className="cursor-pointer"
                      >
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                              <FileText size={16} />
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="truncate max-w-[230px] font-bold text-slate-900 dark:text-slate-100">
                                  {doc.document_title}
                                </p>
                                {doc.is_locked && (
                                  <Lock size={13} className="shrink-0 text-amber-600" />
                                )}
                              </div>
                              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                                {doc.issuing_authority || 'Administrative Office'}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="primary">{doc.category || 'General'}</Badge>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs">
                            {doc.primary_deadline ? (
                              <>
                                <p className="font-semibold text-slate-800 dark:text-slate-200">
                                  {doc.primary_deadline}
                                </p>
                                {doc.days_remaining && (
                                  <p className="text-[11px] text-amber-600 dark:text-amber-400">
                                    {doc.days_remaining}
                                  </p>
                                )}
                              </>
                            ) : (
                              <p className="text-slate-400 dark:text-slate-500">No deadline</p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="w-32 space-y-1">
                            <div className="flex justify-between text-[11px] font-semibold">
                              <span className="text-slate-500">
                                {completed}/{total} done
                              </span>
                              <span className="text-blue-600 dark:text-blue-400">{pct}%</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                              <div
                                className="h-full rounded-full bg-blue-600 transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <ChevronRight size={16} className="ml-auto text-slate-400" />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Card List */}
            <div className="space-y-3 md:hidden">
              {visibleDocs.map((doc) => {
                const { completed, total } = computeDocProgress(doc, tasks);
                return (
                  <div
                    key={doc.id ?? doc.document_title}
                    onClick={() => openDocument(doc)}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 transition hover:border-blue-300 dark:border-slate-800 dark:bg-slate-800/50 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                          {doc.document_title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {doc.issuing_authority} • {doc.category}
                        </p>
                      </div>
                      {doc.is_locked && <Lock size={14} className="shrink-0 text-amber-600" />}
                    </div>
                    <div className="mt-3 flex items-center justify-between text-xs">
                      {doc.primary_deadline ? (
                        <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-300">
                          <Calendar size={12} />
                          {doc.primary_deadline}
                        </span>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-500">No deadline in file</span>
                      )}
                      <span className="font-bold text-blue-600 dark:text-blue-400">
                        {completed}/{total} done
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
