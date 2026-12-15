import { useEffect, useState } from 'react';
import { ArrowLeft, GitCompareArrows } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, PageHeader } from '@/components/ui';
import { useAuth, useToast } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import { documentService } from '@/services/documentService';
import {
  multiDocService,
  type CompareDocumentsResponse,
  type DocumentAnalyticsResponse,
} from '@/services/multiDocService';
import type { NoticeDocument } from '@/types';

export function DocumentInsightsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const userId = user?.id ?? 0;

  const [analytics, setAnalytics] = useState<DocumentAnalyticsResponse | null>(null);
  const [docs, setDocs] = useState<NoticeDocument[]>([]);
  const [docIdA, setDocIdA] = useState<number>(0);
  const [docIdB, setDocIdB] = useState<number>(0);
  const [compareResult, setCompareResult] = useState<CompareDocumentsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [comparing, setComparing] = useState(false);

  useEffect(() => {
    if (userId <= 0) return;
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const [aRes, dRes] = await Promise.all([
          multiDocService.fetchAnalytics(userId),
          documentService.fetchDocuments(userId),
        ]);
        if (!active) return;
        setAnalytics(aRes);
        setDocs(dRes);
        if (dRes.length >= 2) {
          setDocIdA(dRes[0].id ?? 0);
          setDocIdB(dRes[1].id ?? 0);
        }
      } catch (err) {
        if (active) toast.error(err instanceof Error ? err.message : 'Failed to load analytics');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [userId, toast]);

  const handleCompare = async () => {
    if (!docIdA || !docIdB || docIdA === docIdB) {
      toast.warning('Select two different documents to compare.');
      return;
    }
    setComparing(true);
    try {
      const res = await multiDocService.compareDocuments({ userId, docIdA, docIdB });
      setCompareResult(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Comparison failed');
    } finally {
      setComparing(false);
    }
  };

  const maxCategoryCount = Math.max(
    1,
    ...(analytics?.documents_by_category?.map((c) => c.count) ?? [1])
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Document Analytics & Comparison"
        description="Track uploaded document categories, privacy-protected files, task completion rates, and compare previous documents."
        actions={
          <Button
            variant="secondary"
            leftIcon={<ArrowLeft size={15} />}
            onClick={() => navigate(ROUTES.MULTI_DOC_HUB)}
          >
            Back to Multi-Doc Hub
          </Button>
        }
      />

      {loading ? (
        <Card className="p-6 text-sm text-slate-500">Loading analytics...</Card>
      ) : analytics ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="p-4">
              <p className="text-xs font-medium text-slate-500">Total Documents</p>
              <p className="mt-1 text-2xl font-bold text-blue-600">{analytics.total_documents}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-medium text-slate-500">Sensitive / Locked</p>
              <p className="mt-1 text-2xl font-bold text-amber-600">
                {analytics.sensitive_or_locked_documents}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-medium text-slate-500">Task Completion</p>
              <p className="mt-1 text-2xl font-bold text-emerald-600">{analytics.completion_rate}%</p>
            </Card>
          </div>

          <Card className="p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Documents by Category
            </h2>
            {analytics.documents_by_category.length === 0 ? (
              <p className="text-xs text-slate-500">No documents uploaded yet.</p>
            ) : (
              <div className="space-y-3">
                {analytics.documents_by_category.map((item) => (
                  <div key={item.category} className="space-y-1">
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-slate-700 dark:text-slate-300">{item.category}</span>
                      <span className="font-bold text-blue-600">{item.count}</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-blue-600 transition-all"
                        style={{ width: `${Math.round((item.count / maxCategoryCount) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      ) : null}

      {/* Compare Two Documents */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center gap-2">
          <GitCompareArrows size={18} className="text-blue-600" />
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Compare Previous Documents
          </h2>
        </div>

        {docs.length < 2 ? (
          <p className="text-xs text-slate-500">
            Upload at least 2 documents to compare changes, dates, and amounts.
          </p>
        ) : (
          <div className="space-y-3">
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Document A
                </label>
                <select
                  value={docIdA}
                  onChange={(e) => setDocIdA(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {docs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.document_title} ({d.category})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Document B
                </label>
                <select
                  value={docIdB}
                  onChange={(e) => setDocIdB(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {docs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.document_title} ({d.category})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <Button variant="primary" onClick={handleCompare} disabled={comparing}>
              {comparing ? 'Comparing...' : 'Compare Selected Documents'}
            </Button>

            {compareResult ? (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-900/60">
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  {compareResult.summary}
                </p>
                {compareResult.added_or_changed_in_b.length > 0 ? (
                  <div>
                    <p className="font-bold text-emerald-700 dark:text-emerald-400">
                      New / Changed in {compareResult.doc_b_title}:
                    </p>
                    <ul className="mt-1 space-y-1 text-slate-700 dark:text-slate-300">
                      {compareResult.added_or_changed_in_b.map((line, i) => (
                        <li key={i}>• {line}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {compareResult.removed_or_only_in_a.length > 0 ? (
                  <div>
                    <p className="font-bold text-rose-700 dark:text-rose-400">
                      Only in {compareResult.doc_a_title}:
                    </p>
                    <ul className="mt-1 space-y-1 text-slate-700 dark:text-slate-300">
                      {compareResult.removed_or_only_in_a.map((line, i) => (
                        <li key={i}>• {line}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      </Card>
    </div>
  );
}
