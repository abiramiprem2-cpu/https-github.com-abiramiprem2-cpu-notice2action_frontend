import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Bell,
  Camera,
  Check,
  Edit3,
  Globe,
  HelpCircle,
  LogOut,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  Dialog,
  Input,
  PageHeader,
} from '@/components/ui';
import { useAuth, useToast } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import { getFullImageUrl, profileService } from '@/services';
import type { LanguageCode } from '@/types';
import { getStoredItem, STORAGE_KEYS } from '@/utils';

const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: 'English',
  ta: 'Tamil (தமிழ்)',
  ml: 'Malayalam (മലയാളം)',
  te: 'Telugu (తెలుగు)',
  hi: 'Hindi (हिन्दी)',
  kn: 'Kannada (ಕನ್ನಡ)',
};

export function ProfilePage() {
  const { user, clearSession, refreshProfile, setUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [logoutOpen, setLogoutOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Edit Profile Modal State
  const [editOpen, setEditOpen] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [addressInput, setAddressInput] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const currentLang = getStoredItem<LanguageCode>(STORAGE_KEYS.LANGUAGE_PREFERENCE, 'en');

  const openEditModal = () => {
    setNameInput(user?.name || '');
    setEmailInput(user?.email || '');
    setPhoneInput(user?.phone || '');
    setAddressInput(user?.address || '');
    setSelectedFile(null);
    setPreviewUrl(null);
    setUploadProgress(0);
    setFormError('');
    setEditOpen(true);
  };

  const handlePhotoSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormError('Please select a JPG, PNG, GIF, or WEBP image file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormError('Profile image must be smaller than 5 MB.');
      return;
    }
    setFormError('');
    setSelectedFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;

    const cleanName = nameInput.trim();
    const cleanEmail = emailInput.trim();
    if (!cleanName) {
      setFormError('Full name is required.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError('Please enter a valid email address.');
      return;
    }

    setFormError('');
    setIsSaving(true);
    setUploadProgress(0);

    try {
      const updated = await profileService.editProfile(
        {
          user_id: user.id,
          name: cleanName,
          email: cleanEmail,
          phone: phoneInput.trim(),
          address: addressInput.trim(),
          imageFile: selectedFile,
        },
        (pct) => setUploadProgress(pct)
      );

      // Preserve doc_pin and immediately sync full profile record from profile.php
      setUser({ ...user, ...updated });
      await refreshProfile().catch(() => undefined);
      setEditOpen(false);
      toast.success('Profile updated successfully');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to update profile');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshProfile();
      toast.success('Profile synced from backend');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to refresh profile');
    } finally {
      setRefreshing(false);
    }
  };

  const handleLogout = () => {
    clearSession(true);
    setLogoutOpen(false);
    toast.info('Signed out of Notice2Action');
    navigate(ROUTES.LOGIN, { replace: true });
  };

  const resolvedCurrentPhoto = previewUrl || getFullImageUrl(user?.image_path);

  return (
    <div className="space-y-6 animate-n2a-scale">
      <PageHeader
        eyebrow="Account"
        title="My Profile"
        description="Manage your Notice2Action identity, profile photo, contact details, and workspace preferences."
        backTo={ROUTES.DASHBOARD}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw size={14} />}
              isLoading={refreshing}
              onClick={() => void handleRefresh()}
            >
              Sync Profile
            </Button>
            <Button size="sm" leftIcon={<Edit3 size={14} />} onClick={openEditModal}>
              Edit Profile
            </Button>
          </div>
        }
      />

      <Card>
        <CardContent className="mt-0 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <Avatar
              key={user?.image_path || user?.name || 'avatar'}
              name={user?.name || 'User'}
              imagePath={user?.image_path}
              size="xl"
            />
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-slate-50">
                  {user?.name || 'User'}
                </h2>
                {user?.doc_pin && (
                  <Badge variant="success">
                    <ShieldCheck size={11} className="mr-1" />
                    PIN Configured
                  </Badge>
                )}
              </div>

              <p className="inline-flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-300">
                <Mail size={14} className="text-slate-400" />
                {user?.email}
              </p>

              {(user?.phone || user?.address) && (
                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-500 dark:text-slate-400">
                  {user?.phone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone size={13} />
                      {user.phone}
                    </span>
                  )}
                  {user?.address && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={13} />
                      {user.address}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" leftIcon={<Edit3 size={15} />} onClick={openEditModal}>
              Edit Details
            </Button>
            <Button
              variant="danger"
              leftIcon={<LogOut size={16} />}
              onClick={() => setLogoutOpen(true)}
            >
              Logout
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card variant="interactive" onClick={() => navigate(ROUTES.SETTINGS)}>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
              <Shield size={18} />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Security &amp; OTP PIN
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Privacy &amp; account control</p>
            </div>
          </div>
        </Card>

        <Card variant="interactive" onClick={() => navigate(ROUTES.REMINDERS)}>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
              <Bell size={18} />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">Notifications</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Reminder preferences</p>
            </div>
          </div>
        </Card>

        <Card variant="interactive" onClick={() => navigate(ROUTES.LANGUAGE)}>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <Globe size={18} />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">Language</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {LANGUAGE_LABELS[currentLang] || 'English'}
              </p>
            </div>
          </div>
        </Card>

        <Card variant="interactive" onClick={() => navigate(ROUTES.HELP)}>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <HelpCircle size={18} />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">Help &amp; Support</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">FAQs &amp; workspace guide</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Edit Profile Modal with Photo Upload */}
      <Dialog
        open={editOpen}
        onClose={() => !isSaving && setEditOpen(false)}
        title="Edit Profile"
        subtitle="Update your workspace profile and upload a profile photo to the server."
        maxWidth="lg"
      >
        <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-4">
          <div className="flex flex-col items-center gap-3 sm:flex-row">
            <div className="relative">
              {resolvedCurrentPhoto ? (
                <img
                  src={resolvedCurrentPhoto}
                  alt={nameInput || 'Profile preview'}
                  loading="lazy"
                  decoding="async"
                  className="h-20 w-20 rounded-full object-cover ring-2 ring-blue-500/30"
                />
              ) : (
                <Avatar name={nameInput || 'User'} size="xl" />
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isSaving}
                aria-label="Choose profile photo"
                className="absolute right-0 bottom-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-blue-600 text-white shadow-xs hover:bg-blue-700 cursor-pointer"
              >
                <Camera size={13} />
              </button>
            </div>

            <div className="space-y-1 text-center sm:text-left">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSaving}
                onClick={() => fileInputRef.current?.click()}
              >
                {selectedFile ? `Selected: ${selectedFile.name}` : 'Choose New Photo'}
              </Button>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                JPG, PNG, WEBP or GIF up to 5 MB.
              </p>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handlePhotoSelect}
              className="hidden"
            />
          </div>

          {formError && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              {formError}
            </p>
          )}

          <div className="grid gap-3.5 sm:grid-cols-2">
            <Input
              label="Full Name"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              disabled={isSaving}
              required
            />
            <Input
              type="email"
              label="Email Address"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              disabled={isSaving}
              required
            />
            <Input
              label="Phone Number"
              placeholder="e.g. +91 9876543210"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              disabled={isSaving}
            />
            <Input
              label="Address"
              placeholder="e.g. City, State"
              value={addressInput}
              onChange={(e) => setAddressInput(e.target.value)}
              disabled={isSaving}
            />
          </div>

          {isSaving && selectedFile && uploadProgress > 0 && (
            <div className="space-y-1">
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              <p className="text-right text-[11px] text-slate-500">
                Uploading photo ({uploadProgress}%)...
              </p>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => setEditOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={isSaving} leftIcon={<Check size={15} />}>
              Save Profile
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={handleLogout}
        title="Logout of Notice2Action?"
        description="Are you sure you want to log out of your workspace account?"
        confirmLabel="Logout"
        variant="danger"
      />
    </div>
  );
}
