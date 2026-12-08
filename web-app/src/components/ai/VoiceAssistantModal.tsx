import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Dialog, Input } from '@/components/ui';
import { useAuth, useToast } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import { documentService, taskService } from '@/services';
import type { ActionTask, NoticeDocument } from '@/types';
import { executeAssistantCommand } from '@/utils';
import { FormattedAiAnswer } from './NoticeAiQaPanel';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

const VOICE_SUGGESTIONS = [
  'Summary',
  'Scan Document',
  'Show My Tasks',
  'When is the deadline?',
  'Remind me to submit notice',
  'Open Calendar',
];

export interface VoiceAssistantModalProps {
  open: boolean;
  onClose: () => void;
}

export function VoiceAssistantModal({ open, onClose }: VoiceAssistantModalProps) {
  if (!open) return null;
  return <VoiceAssistantContent onClose={onClose} />;
}

function VoiceAssistantContent({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const userId = user?.id ?? 0;

  const [documents, setDocuments] = useState<NoticeDocument[]>([]);
  const [tasks, setTasks] = useState<ActionTask[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>('');

  const [queryInput, setQueryInput] = useState('');
  const [lastQuery, setLastQuery] = useState('');
  const [response, setResponse] = useState<{ text: string; source: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const [isListening, setIsListening] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const navTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!userId) return;
    let active = true;

    Promise.all([documentService.fetchDocuments(userId), taskService.fetchTasks(userId)])
      .then(([docsRes, tasksRes]) => {
        if (!active) return;
        setDocuments(docsRes);
        setTasks(tasksRes);
        if (docsRes[0]) {
          setSelectedDocId(String(docsRes[0].id || docsRes[0].document_title));
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current);
        navTimerRef.current = null;
      }
      recognitionRef.current?.stop();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [userId]);

  const speakResponse = (text: string) => {
    if (!ttsEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.02;
    window.speechSynthesis.speak(utterance);
  };

  const activeDocument =
    documents.find((d) => String(d.id || d.document_title) === selectedDocId) ||
    documents[0] ||
    null;

  const runCommand = async (rawCommand: string) => {
    const clean = rawCommand.trim();
    if (!clean || isProcessing) return;

    setLastQuery(clean);
    setErrorMsg(null);
    setIsProcessing(true);

    try {
      const outcome = await executeAssistantCommand({
        input: clean,
        userId,
        documents,
        tasks,
        activeDocument,
      });

      setResponse({
        text: outcome.responseText,
        source: outcome.source || 'notice_intelligence_engine',
      });
      setQueryInput('');
      speakResponse(outcome.responseText);

      if (outcome.navigateTo) {
        const dest = outcome.navigateTo;
        if (navTimerRef.current !== null) {
          window.clearTimeout(navTimerRef.current);
        }
        navTimerRef.current = window.setTimeout(() => {
          navTimerRef.current = null;
          onClose();
          navigate(dest);
        }, 650);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to reach Notice2Action AI endpoint.';
      setErrorMsg(message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleToggleMic = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      toast.info('Speech recognition is unavailable in this browser. Type your command below.');
      return;
    }

    const recognition = new Ctor();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      setIsListening(false);
      if (transcript.trim()) {
        setQueryInput(transcript);
        void runCommand(transcript);
      }
    };
    recognition.onerror = () => {
      setIsListening(false);
      toast.warning('Could not hear voice clearly. Please type or try again.');
    };
    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    recognition.start();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runCommand(queryInput);
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title="Notice2Action AI & Voice Assistant"
      subtitle="Speak or type commands, search notices, create tasks, or ask questions via the backend AI."
      maxWidth="lg"
    >
      <div className="space-y-4">
        {/* Controls & Context Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-800/50">
          <div className="flex min-w-0 items-center gap-2">
            <Sparkles size={14} className="shrink-0 text-blue-600 dark:text-blue-400" />
            <span className="truncate font-semibold text-slate-700 dark:text-slate-200">
              {activeDocument
                ? `Active Notice Context: ${activeDocument.document_title}`
                : 'Workspace Context (No notices uploaded yet)'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !ttsEnabled;
                setTtsEnabled(next);
                if (!next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
                  window.speechSynthesis.cancel();
                }
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
              title="Toggle voice speech output"
            >
              {ttsEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
              {ttsEnabled ? 'Voice On' : 'Muted'}
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                navigate(ROUTES.AI_ASSISTANT);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/70 dark:text-blue-300 cursor-pointer"
            >
              Open Full Hub
              <ExternalLink size={11} />
            </button>
          </div>
        </div>

        {/* Interactive Mic Button + Query Bar */}
        <div className="flex flex-col items-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={handleToggleMic}
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border transition-all cursor-pointer ${
              isListening
                ? 'border-red-500 bg-red-600 text-white shadow-md ring-4 ring-red-500/20'
                : 'border-blue-200 bg-blue-50 text-blue-600 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-400'
            }`}
            aria-label={isListening ? 'Stop listening' : 'Start voice recognition'}
            title={isListening ? 'Listening... Click to stop' : 'Speak command'}
          >
            {isListening ? <MicOff size={20} /> : <Mic size={20} />}
          </button>

          <form onSubmit={handleSubmit} className="flex w-full flex-1 items-center gap-2">
            <Input
              placeholder={
                isListening
                  ? 'Listening... speak now'
                  : 'Ask a notice question or say "Show My Tasks", "Find exam"...'
              }
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              disabled={isProcessing}
              containerClassName="flex-1"
            />
            <Button type="submit" isLoading={isProcessing} disabled={!queryInput.trim()}>
              <Send size={15} />
            </Button>
          </form>
        </div>

        {/* Suggested Prompts */}
        <div className="flex flex-wrap gap-1.5">
          {VOICE_SUGGESTIONS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={isProcessing}
              onClick={() => void runCommand(prompt)}
              className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-300 cursor-pointer"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Loading State */}
        {isProcessing && (
          <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 text-xs font-medium text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
            <Loader2 size={15} className="animate-spin" />
            <span>Processing &ldquo;{lastQuery}&rdquo;...</span>
          </div>
        )}

        {/* Error & Retry */}
        {errorMsg && !isProcessing && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
            <span className="inline-flex items-center gap-2">
              <AlertCircle size={15} className="shrink-0 text-red-600" />
              {errorMsg}
            </span>
            <Button
              variant="danger"
              size="sm"
              leftIcon={<RotateCcw size={13} />}
              onClick={() => void runCommand(lastQuery)}
            >
              Retry
            </Button>
          </div>
        )}

        {/* Generated Response */}
        {response && !isProcessing && (
          <div className="space-y-2 rounded-xl border border-indigo-200 bg-indigo-50/60 p-3.5 dark:border-indigo-900/60 dark:bg-indigo-950/30">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                &ldquo;{lastQuery}&rdquo;
              </p>
              <Badge variant="indigo">{response.source}</Badge>
            </div>
            <FormattedAiAnswer text={response.text} />
          </div>
        )}
      </div>
    </Dialog>
  );
}
