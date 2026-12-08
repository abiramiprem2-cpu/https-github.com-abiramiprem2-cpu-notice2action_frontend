import { useState } from 'react';
import { Globe, Lock, Shield, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { DocumentSecurityOtpModal } from '@/components/auth';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  PageHeader,
  SegmentedTabs,
} from '@/components/ui';
import { useAuth, useTheme, useToast } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import { authService } from '@/services';

export function SettingsPrivacyPage() {
  const { user, isDocLocked, clearSession } = useAuth();
  const { mode, setMode } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();

  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteAccount = async () => {
    if (!user?.id) return;
    setIsDeleting(true);
    try {
      const msg = await authService.deleteAccount(user.id);
      clearSession(false);
      setDeleteConfirmOpen(false);
      toast.success(msg || 'Account deleted successfully');
      navigate(ROUTES.LOGIN, { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete account');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6 animate-n2a-scale">
      <PageHeader
        eyebrow="Account & Security"
        title="Settings & Privacy"
        description="Manage appearance, document protection PIN via OTP verification, and account control."
        backTo={ROUTES.PROFILE}
      />

      {/* Appearance */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Appearance</CardTitle>
            <CardDescription>Choose Light, Dark, or match your system preference.</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <SegmentedTabs
            value={mode}
            onChange={setMode}
            options={[
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
              { value: 'system', label: 'System' },
            ]}
          />
        </CardContent>
      </Card>

      {/* Privacy & Security */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Privacy &amp; Document Security</CardTitle>
            <CardDescription>
              Protect sensitive financial or institutional notices with phone OTP verification.
            </CardDescription>
          </div>
          <Badge variant={isDocLocked ? 'success' : 'neutral'} dot>
            {isDocLocked ? 'Protection Active' : 'Default PIN (1234)'}
          </Badge>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100 dark:divide-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                <Lock size={18} />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Document Protection Password
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Verify your phone via OTP to set or reset your document lock PIN.
                </p>
              </div>
            </div>
            <Button variant="subtle" size="sm" onClick={() => setOtpModalOpen(true)}>
              Verify OTP &amp; Set PIN
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                <Globe size={18} />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">Language</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Switch interface language preferences.
                </p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => navigate(ROUTES.LANGUAGE)}>
              Choose Language
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-start gap-3 rounded-2xl border border-blue-200/80 bg-blue-50/70 p-4 text-xs text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
        <Shield size={18} className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-400" />
        <p>
          Sharing requires recipient authorization. No data is exported or shared without your
          explicit action.
        </p>
      </div>

      {/* Danger Zone: Delete Account */}
      <Card className="border-red-200/80 dark:border-red-900/50">
        <CardHeader>
          <div>
            <CardTitle className="text-red-700 dark:text-red-400">Account Control</CardTitle>
            <CardDescription>
              Permanently remove your profile, private documents, tasks, and reminders from the
              database.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <Button
            variant="danger"
            leftIcon={<Trash2 size={16} />}
            onClick={() => setDeleteConfirmOpen(true)}
          >
            Delete Account
          </Button>
        </CardContent>
      </Card>

      <DocumentSecurityOtpModal
        open={otpModalOpen}
        onClose={() => setOtpModalOpen(false)}
      />

      <ConfirmDialog
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={handleDeleteAccount}
        isLoading={isDeleting}
        title="Permanently Delete Account?"
        description={`This will permanently delete the account for ${user?.email || 'your user'} and all associated profile records. This action cannot be undone.`}
        confirmLabel="Delete Account"
        variant="danger"
      />
    </div>
  );
}
