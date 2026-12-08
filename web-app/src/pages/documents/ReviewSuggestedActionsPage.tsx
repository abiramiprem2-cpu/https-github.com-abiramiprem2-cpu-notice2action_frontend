import { useState, type FormEvent } from 'react';
import {
  Calendar,
  Check,
  Edit3,
  FileText,
  Info,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { CapturePipelineStepper } from '@/components/documents/CapturePipelineStepper';
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  Input,
  PageHeader,
  Select,
  Switch,
} from '@/components/ui';
import { useAuth, useDocumentCapture, useToast } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';

function priorityVariant(priority: string): 'danger' | 'warning' | 'success' {
  const low = priority.toLowerCase();
  if (low === 'high') return 'danger';
  if (low === 'medium') return 'warning';
  return 'success';
}

export function ReviewSuggestedActionsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user, setDocLocked } = useAuth();
  const {
    analysisDraft,
    isSaving,
    saveError,
    toggleActionConfirmed,
    updateActionItem,
    updateDraftFields,
    addCustomAction,
    removeActionItem,
    confirmAndSave,
  } = useDocumentCapture();

  const [editingActionId, setEditingActionId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editPriority, setEditPriority] = useState<'High' | 'Medium' | 'Normal'>('Medium');

  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState('');
  const [newPriority, setNewPriority] = useState<'High' | 'Medium' | 'Normal'>('Medium');

  if (!analysisDraft) {
    return (
      <div className="space-y-5 animate-n2a-fade">
        <PageHeader
          eyebrow="Action Extraction"
          title="Review Suggested Actions"
          description="Verify extracted tasks and save the notice to your vault."
          backTo={ROUTES.UPLOAD}
        />
        <EmptyState
          icon={<FileText size={26} />}
          title="No extracted actions in progress"
          description="Upload or scan a notice first to extract and review actionable tasks."
          action={
            <Button leftIcon={<Upload size={15} />} onClick={() => navigate(ROUTES.UPLOAD)}>
              Upload Document
            </Button>
          }
        />
      </div>
    );
  }

  const confirmedCount = analysisDraft.actions.filter((a) => a.isConfirmed).length;

  const startEdit = (action: {
    id: string;
    title: string;
    dateTime: string;
    priorityText: string;
  }) => {
    setEditingActionId(action.id);
    setEditTitle(action.title);
    setEditDate(action.dateTime);
    const p = action.priorityText.toLowerCase();
    setEditPriority(p === 'high' ? 'High' : p === 'medium' ? 'Medium' : 'Normal');
  };

  const saveEdit = (actionId: string) => {
    if (!editTitle.trim()) {
      toast.error('Task title cannot be empty');
      return;
    }
    updateActionItem(actionId, {
      title: editTitle.trim(),
      dateTime: editDate.trim() || analysisDraft.primaryDeadline,
      priorityText: editPriority,
    });
    setEditingActionId(null);
    toast.success('Action item updated');
  };

  const handleAddAction = (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      toast.error('Please enter a title for the new action.');
      return;
    }
    addCustomAction({
      title: newTitle,
      description: newTitle,
      dateTime: newDate || analysisDraft.primaryDeadline,
      priorityText: newPriority,
    });
    setNewTitle('');
    setNewDate('');
    setNewPriority('Medium');
    setShowAddForm(false);
    toast.success('Action added to notice');
  };

  const handleConfirmAndSave = async () => {
    if (!user?.id) {
      toast.error('Please log in to save notices and tasks.');
      return;
    }

    try {
      const { savedCount } = await confirmAndSave(user.id);
      if (analysisDraft.isLocked) {
        setDocLocked(true);
      }
      toast.success(
        `Saved "${analysisDraft.documentTitle}" with ${savedCount} action${savedCount === 1 ? '' : 's'}`
      );
      navigate(ROUTES.UPCOMING_ACTIONS);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save notice and actions');
    }
  };

  return (
    <div className="space-y-5 animate-n2a-fade">
      <PageHeader
        eyebrow="Action Confirmation"
        title="Review Suggested Actions"
        description="Confirm, edit, or customize extracted tasks and configure PIN lock protection before saving."
        backTo={ROUTES.NOTICE_ANALYSIS}
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Plus size={15} />}
            onClick={() => setShowAddForm((prev) => !prev)}
          >
            Add Action
          </Button>
        }
      />

      <CapturePipelineStepper activeStep="review" />

      {/* Info Banner */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-blue-200 bg-blue-50/90 p-3.5 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
        <Info size={16} className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-400" />
        <span>
          <strong>{confirmedCount}</strong> of {analysisDraft.actions.length} actions selected from{' '}
          <strong>{analysisDraft.documentTitle}</strong> — ready to sync to Tasks &amp; Reminders.
        </span>
      </div>

      {/* Add Custom Action Form */}
      {showAddForm && (
        <Card>
          <CardContent className="mt-0">
            <form onSubmit={handleAddAction} className="grid gap-3 sm:grid-cols-12">
              <Input
                label="Action Title"
                placeholder="e.g. Submit signed acknowledgment slip"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                containerClassName="sm:col-span-5"
              />
              <Input
                label="Due Date & Time"
                placeholder={analysisDraft.primaryDeadline}
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                containerClassName="sm:col-span-4"
              />
              <Select
                label="Priority"
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as 'High' | 'Medium' | 'Normal')}
                containerClassName="sm:col-span-3"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Normal">Normal</option>
              </Select>
              <div className="flex justify-end gap-2 sm:col-span-12">
                <Button variant="outline" size="sm" onClick={() => setShowAddForm(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm">
                  Add to Notice
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Action Items List */}
      <div className="space-y-3">
        {analysisDraft.actions.map((action) => {
          const isEditing = editingActionId === action.id;

          return (
            <Card key={action.id} className={!action.isConfirmed ? 'opacity-65' : ''}>
              <CardContent className="mt-0 space-y-3">
                {isEditing ? (
                  <div className="grid gap-3 sm:grid-cols-12">
                    <Input
                      label="Title"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      containerClassName="sm:col-span-5"
                    />
                    <Input
                      label="Deadline"
                      value={editDate}
                      onChange={(e) => setEditDate(e.target.value)}
                      containerClassName="sm:col-span-4"
                    />
                    <Select
                      label="Priority"
                      value={editPriority}
                      onChange={(e) =>
                        setEditPriority(e.target.value as 'High' | 'Medium' | 'Normal')
                      }
                      containerClassName="sm:col-span-3"
                    >
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Normal">Normal</option>
                    </Select>
                    <div className="flex justify-end gap-2 sm:col-span-12">
                      <Button variant="outline" size="sm" onClick={() => setEditingActionId(null)}>
                        Cancel
                      </Button>
                      <Button size="sm" onClick={() => saveEdit(action.id)}>
                        Save Changes
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={action.isConfirmed}
                      onChange={() => toggleActionConfirmed(action.id)}
                      aria-label={`Confirm action ${action.title}`}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {action.title}
                        </h3>
                        <div className="flex items-center gap-1.5">
                          <Badge variant={priorityVariant(action.priorityText)}>
                            {action.priorityText}
                          </Badge>
                          <button
                            type="button"
                            onClick={() => startEdit(action)}
                            title="Edit action"
                            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-blue-600 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeActionItem(action.id)}
                            title="Remove action"
                            className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {action.description}
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-800/50">
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
                          <Calendar size={13} className="text-blue-600 dark:text-blue-400" />
                          {action.dateTime}
                        </span>
                        <Badge variant="success">{action.statusText}</Badge>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Privacy & Document PIN Lock Switch */}
      <Card className={analysisDraft.isLocked ? 'border-blue-500/60' : ''}>
        <CardContent className="mt-0 space-y-2.5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400">
              <Lock size={18} />
            </span>
            <div className="flex-1">
              <Switch
                checked={analysisDraft.isLocked}
                onChange={(checked) => updateDraftFields({ isLocked: checked })}
                label="Keep as Important / Financial File?"
                description="Protect notice details behind your Document Security PIN in Settings."
              />
            </div>
          </div>

          {analysisDraft.isLocked && (
            <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/80 px-3 py-2 text-xs text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
              <ShieldCheck size={14} className="shrink-0" />
              <span>
                This notice will require your Security PIN (
                {user?.doc_pin ? 'configured on account' : 'default: 1234 — change in Settings'}) to open from Documents.
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {saveError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {saveError}
        </div>
      )}

      <div className="flex justify-end">
        <Button
          size="lg"
          isLoading={isSaving}
          leftIcon={!isSaving ? <Check size={17} /> : undefined}
          onClick={() => void handleConfirmAndSave()}
        >
          Confirm &amp; Save Notice ({confirmedCount} Action{confirmedCount === 1 ? '' : 's'})
        </Button>
      </div>
    </div>
  );
}
