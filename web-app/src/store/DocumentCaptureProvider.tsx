import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { documentService, taskService } from '@/services';
import type { ReminderItem } from '@/types';
import {
  detectCaptureFileKind,
  enrichNoticeWithPythonAi,
  ensureDocumentReminder,
  extractNoticeDocumentText,
  formatFileSize,
  syncRemindersBestEffort,
  synthesizeNoticeAnalysis,
  upsertTaskReminder,
  type NoticeAnalysisDraft,
  type SynthesizedActionDraft,
} from '@/utils';
import {
  DocumentCaptureContext,
  type DocumentCaptureContextValue,
  type DocumentCaptureState,
} from './documentCaptureContext';

const INITIAL_STATE: DocumentCaptureState = {
  file: null,
  fileName: '',
  fileSizeText: '',
  fileKind: 'other',
  previewUrls: [],
  pageCount: 1,
  rawText: '',
  extractionMethod: null,
  extractionWarning: null,
  isAnalyzing: false,
  analysisProgress: 0,
  analysisStatus: 'Ready',
  analysisError: null,
  analysisDraft: null,
  isSaving: false,
  saveError: null,
  savedDocumentId: null,
  savedActions: [],
};

export function DocumentCaptureProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DocumentCaptureState>(INITIAL_STATE);
  const analysisInFlightRef = useRef<Promise<NoticeAnalysisDraft | null> | null>(null);

  const setFileCapture = useCallback(
    (file: File, meta?: { previewUrls?: string[]; pageCount?: number }) => {
      analysisInFlightRef.current = null;
      setState({
        ...INITIAL_STATE,
        file,
        fileName: file.name,
        fileSizeText: formatFileSize(file.size),
        fileKind: detectCaptureFileKind(file),
        previewUrls: meta?.previewUrls ?? [],
        pageCount: meta?.pageCount ?? 1,
      });
    },
    []
  );

  const setManualTextCapture = useCallback((title: string, rawText: string) => {
    analysisInFlightRef.current = null;
    const cleanName = title.trim() || 'Pasted Notice Document';
    const cleanedText = rawText.trim();
    const draft = synthesizeNoticeAnalysis(cleanedText, cleanName);

    setState({
      ...INITIAL_STATE,
      fileName: cleanName,
      fileSizeText: `${cleanedText.length} chars`,
      fileKind: 'text',
      rawText: cleanedText,
      extractionMethod: 'manual',
      analysisProgress: 100,
      analysisStatus: 'Analysis complete',
      analysisDraft: draft,
    });
  }, []);

  const runAnalysis = useCallback(
    async (force = false): Promise<NoticeAnalysisDraft | null> => {
      if (!force && state.analysisDraft && !state.isAnalyzing) {
        return state.analysisDraft;
      }
      if (analysisInFlightRef.current) {
        return analysisInFlightRef.current;
      }

      const taskPromise = (async () => {
        setState((prev) => ({
          ...prev,
          isAnalyzing: true,
          analysisProgress: 10,
          analysisStatus: 'Preparing document for text extraction...',
          analysisError: null,
        }));

        try {
          let extractedText = state.rawText;
          let nextPreviewUrls = state.previewUrls;
          let nextPageCount = state.pageCount;
          let nextMethod = state.extractionMethod;
          let nextWarning: string | null = null;

          if (state.file && (force || !state.extractionMethod)) {
            const extraction = await extractNoticeDocumentText(state.file, (p) => {
              setState((prev) => ({
                ...prev,
                analysisProgress: p.progress,
                analysisStatus: p.status,
              }));
            });
            extractedText = extraction.text;
            if (extraction.previewUrls.length > 0) {
              nextPreviewUrls = extraction.previewUrls;
            }
            nextPageCount = extraction.pageCount;
            nextMethod = extraction.method;
            nextWarning = extraction.warning ?? null;
          }

          setState((prev) => ({
            ...prev,
            analysisProgress: 96,
            analysisStatus: 'Extracting deadlines, summary & action items...',
          }));

          const localDraft = synthesizeNoticeAnalysis(
            extractedText,
            state.fileName || 'Official Notice Document'
          );
          const draft = await enrichNoticeWithPythonAi(localDraft, extractedText);

          setState((prev) => ({
            ...prev,
            rawText: extractedText,
            previewUrls: nextPreviewUrls,
            pageCount: nextPageCount,
            extractionMethod: nextMethod,
            extractionWarning: nextWarning,
            isAnalyzing: false,
            analysisProgress: 100,
            analysisStatus: 'Analysis complete',
            analysisDraft: draft,
          }));

          return draft;
        } catch (err) {
          const message =
            err instanceof Error ? err.message : 'Unable to extract text from document.';
          setState((prev) => ({
            ...prev,
            isAnalyzing: false,
            analysisProgress: 0,
            analysisStatus: 'Analysis failed',
            analysisError: message,
          }));
          return null;
        } finally {
          analysisInFlightRef.current = null;
        }
      })();

      analysisInFlightRef.current = taskPromise;
      return taskPromise;
    },
    [
      state.analysisDraft,
      state.extractionMethod,
      state.file,
      state.fileName,
      state.isAnalyzing,
      state.pageCount,
      state.previewUrls,
      state.rawText,
    ]
  );

  const reanalyzeWithText = useCallback((updatedRawText: string) => {
    setState((prev) => {
      const draft = synthesizeNoticeAnalysis(
        updatedRawText,
        prev.fileName || prev.analysisDraft?.documentTitle || 'Official Notice Document'
      );
      return {
        ...prev,
        rawText: updatedRawText,
        extractionWarning: null,
        analysisDraft: {
          ...draft,
          isLocked: prev.analysisDraft?.isLocked ?? false,
        },
        savedDocumentId: null,
      };
    });
  }, []);

  const updateDraftFields = useCallback(
    (
      patch: Partial<
        Pick<
          NoticeAnalysisDraft,
          'documentTitle' | 'category' | 'primaryDeadline' | 'issuingAuthority' | 'isLocked'
        >
      >
    ) => {
      setState((prev) => {
        if (!prev.analysisDraft) return prev;
        return {
          ...prev,
          analysisDraft: {
            ...prev.analysisDraft,
            ...patch,
          },
        };
      });
    },
    []
  );

  const toggleActionConfirmed = useCallback((actionId: string) => {
    setState((prev) => {
      if (!prev.analysisDraft) return prev;
      return {
        ...prev,
        analysisDraft: {
          ...prev.analysisDraft,
          actions: prev.analysisDraft.actions.map((act) =>
            act.id === actionId ? { ...act, isConfirmed: !act.isConfirmed } : act
          ),
        },
      };
    });
  }, []);

  const updateActionItem = useCallback(
    (
      actionId: string,
      patch: Partial<
        Pick<SynthesizedActionDraft, 'title' | 'description' | 'dateTime' | 'priorityText'>
      >
    ) => {
      setState((prev) => {
        if (!prev.analysisDraft) return prev;
        return {
          ...prev,
          analysisDraft: {
            ...prev.analysisDraft,
            actions: prev.analysisDraft.actions.map((act) =>
              act.id === actionId ? { ...act, ...patch } : act
            ),
          },
        };
      });
    },
    []
  );

  const addCustomAction = useCallback(
    (input: {
      title: string;
      description: string;
      dateTime: string;
      priorityText: 'High' | 'Medium' | 'Normal';
    }) => {
      setState((prev) => {
        if (!prev.analysisDraft) return prev;
        const newAction: SynthesizedActionDraft = {
          id: crypto.randomUUID(),
          title: input.title.trim(),
          description: input.description.trim() || input.title.trim(),
          dateTime: input.dateTime.trim() || prev.analysisDraft.primaryDeadline,
          dateNum: '20',
          dateMonth: 'DUE',
          daysLeft: 'Scheduled',
          priorityText: input.priorityText,
          statusText: 'Added manually',
          quote: '',
          category: prev.analysisDraft.category,
          isConfirmed: true,
          isCompleted: false,
          checklistItems: prev.analysisDraft.requiredDocuments,
          documentTitle: prev.analysisDraft.documentTitle,
        };
        return {
          ...prev,
          analysisDraft: {
            ...prev.analysisDraft,
            actions: [...prev.analysisDraft.actions, newAction],
          },
        };
      });
    },
    []
  );

  const removeActionItem = useCallback((actionId: string) => {
    setState((prev) => {
      if (!prev.analysisDraft) return prev;
      return {
        ...prev,
        analysisDraft: {
          ...prev.analysisDraft,
          actions: prev.analysisDraft.actions.filter((act) => act.id !== actionId),
        },
      };
    });
  }, []);

  const confirmAndSave = useCallback(
    async (userId: number): Promise<{ documentId: number; savedCount: number }> => {
      const draft = state.analysisDraft;
      if (!draft) {
        throw new Error('No analyzed notice is available to save.');
      }

      const confirmedActions = draft.actions.filter((a) => a.isConfirmed);
      setState((prev) => ({ ...prev, isSaving: true, saveError: null }));

      try {
        // Save notice record once per draft session (idempotent guard)
        let documentId = state.savedDocumentId;
        if (!documentId) {
          documentId = await documentService.saveDocument({
            user_id: userId,
            document_title: draft.documentTitle.trim() || 'Official Notice Document',
            category: draft.category,
            simple_explanation: draft.simpleExplanation,
            key_summary: draft.keySummary,
            primary_deadline: draft.primaryDeadline,
            days_remaining: draft.daysRemaining,
            issuing_authority: draft.issuingAuthority,
            raw_ocr_text: draft.rawOcrText,
            actions: confirmedActions.map((act) => ({
              id: act.id,
              title: act.title,
              description: act.description,
              dateTime: act.dateTime,
              priorityText: act.priorityText,
            })),
            is_locked: draft.isLocked,
            expiry_date: draft.expiryDate,
          });
        }

        // Save all confirmed actions to tasks/save_task.php
        if (confirmedActions.length > 0) {
          await Promise.all(
            confirmedActions.map((act) =>
              taskService.saveTask({
                id: act.id,
                user_id: userId,
                document_id: documentId,
                title: act.title,
                description: act.description,
                dateTime: act.dateTime,
                priority: act.priorityText,
                status: 'pending',
                category: act.category || draft.category,
                checklist: act.checklistItems,
              })
            )
          );

          // Auto-create smart reminders for dated actions, and ensure every uploaded notice creates a reminder
          let latestReminders: ReminderItem[] = [];
          const datedActions = confirmedActions.filter((act) => Boolean(act.dateTime?.trim()));
          datedActions.forEach((act) => {
            const res = upsertTaskReminder(userId, {
              taskId: act.id,
              title: act.title,
              deadline: act.dateTime,
              sourceDocument: draft.documentTitle,
              enabled: true,
            });
            latestReminders = res.reminders;
          });
          latestReminders = ensureDocumentReminder(userId, {
            documentTitle: draft.documentTitle.trim() || 'Official Notice Document',
            primaryDeadline: draft.primaryDeadline,
            firstAction: confirmedActions[0] ?? draft.actions[0],
          });
          if (latestReminders.length > 0) {
            await syncRemindersBestEffort(userId, latestReminders);
          }
        } else {
          const ensuredReminders = ensureDocumentReminder(userId, {
            documentTitle: draft.documentTitle.trim() || 'Official Notice Document',
            primaryDeadline: draft.primaryDeadline,
            firstAction: draft.actions[0],
          });
          if (ensuredReminders.length > 0) {
            await syncRemindersBestEffort(userId, ensuredReminders);
          }
        }

        setState((prev) => ({
          ...prev,
          isSaving: false,
          savedDocumentId: documentId,
          savedActions: confirmedActions,
        }));

        return { documentId, savedCount: confirmedActions.length };
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Failed to save document and actions.';
        setState((prev) => ({ ...prev, isSaving: false, saveError: message }));
        throw err;
      }
    },
    [state.analysisDraft, state.savedDocumentId]
  );

  const resetCapture = useCallback(() => {
    analysisInFlightRef.current = null;
    setState(INITIAL_STATE);
  }, []);

  const hasSession = Boolean(state.file || state.rawText.trim() || state.analysisDraft);

  const value = useMemo<DocumentCaptureContextValue>(
    () => ({
      ...state,
      hasSession,
      setFileCapture,
      setManualTextCapture,
      runAnalysis,
      reanalyzeWithText,
      updateDraftFields,
      toggleActionConfirmed,
      updateActionItem,
      addCustomAction,
      removeActionItem,
      confirmAndSave,
      resetCapture,
    }),
    [
      state,
      hasSession,
      setFileCapture,
      setManualTextCapture,
      runAnalysis,
      reanalyzeWithText,
      updateDraftFields,
      toggleActionConfirmed,
      updateActionItem,
      addCustomAction,
      removeActionItem,
      confirmAndSave,
      resetCapture,
    ]
  );

  return (
    <DocumentCaptureContext.Provider value={value}>{children}</DocumentCaptureContext.Provider>
  );
}
