import { useState, type FormEvent } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, KeyRound, Lock, Mail } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Card, Input } from '@/components/ui';
import { useAuth, useToast } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import { authService } from '@/services';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ForgotPasswordPage() {
  const { lastEmail } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState(lastEmail || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [step, setStep] = useState<'email' | 'reset' | 'success'>('email');
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleVerifyEmail = (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    const cleanEmail = email.trim();
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      setErrorMessage('Please enter a valid email address');
      return;
    }
    setStep('reset');
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!newPassword.trim()) {
      setErrorMessage('Please enter a new password');
      return;
    }
    if (newPassword.length < 6) {
      setErrorMessage('Password must be at least 6 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match');
      return;
    }

    setIsLoading(true);
    try {
      const msg = await authService.resetPassword({
        email: email.trim(),
        password: newPassword,
      });
      toast.success(msg || 'Password reset successfully');
      setStep('success');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to reset password.';
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card padding="lg" className="shadow-sm animate-n2a-scale">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
            Reset your password
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {step === 'email'
              ? 'Enter your registered email address to verify your account and set a new password.'
              : step === 'reset'
              ? `Set a new secure password for ${email.trim()}.`
              : 'Your password has been updated in Notice2Action.'}
          </p>
        </div>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
          <KeyRound size={18} />
        </span>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
        >
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {step === 'email' && (
        <form className="mt-6 space-y-4" onSubmit={handleVerifyEmail} noValidate>
          <Input
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="your.email@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setErrorMessage('');
            }}
            leftIcon={<Mail size={16} />}
          />
          <Button type="submit" fullWidth size="lg">
            Verify Email &amp; Continue
          </Button>
        </form>
      )}

      {step === 'reset' && (
        <form className="mt-6 space-y-4" onSubmit={handleResetPassword} noValidate>
          <Input
            label="New Password"
            type="password"
            autoComplete="new-password"
            placeholder="Minimum 6 characters"
            value={newPassword}
            disabled={isLoading}
            onChange={(e) => {
              setNewPassword(e.target.value);
              setErrorMessage('');
            }}
            leftIcon={<Lock size={16} />}
          />
          <Input
            label="Confirm New Password"
            type="password"
            autoComplete="new-password"
            placeholder="Re-enter new password"
            value={confirmPassword}
            disabled={isLoading}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              setErrorMessage('');
            }}
            leftIcon={<Lock size={16} />}
          />
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={isLoading}
              leftIcon={<ArrowLeft size={16} />}
              onClick={() => {
                setStep('email');
                setErrorMessage('');
              }}
            >
              Back
            </Button>
            <Button type="submit" fullWidth size="lg" isLoading={isLoading}>
              {isLoading ? 'Saving...' : 'Save New Password'}
            </Button>
          </div>
        </form>
      )}

      {step === 'success' && (
        <div className="mt-6 space-y-5">
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800/60 dark:bg-emerald-950/40">
            <CheckCircle2 size={22} className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div>
              <p className="text-sm font-bold text-emerald-800 dark:text-emerald-200">
                Password Reset Complete!
              </p>
              <p className="mt-1 text-xs leading-relaxed text-emerald-700 dark:text-emerald-300">
                Your password has been changed successfully. Return to Login to sign in with your
                new credentials.
              </p>
            </div>
          </div>

          <Button
            fullWidth
            size="lg"
            onClick={() => navigate(ROUTES.LOGIN)}
            className="bg-emerald-600 hover:bg-emerald-700"
          >
            Done • Return to Login
          </Button>
        </div>
      )}

      <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
        Remembered your password?{' '}
        <Link
          to={ROUTES.LOGIN}
          className="font-bold text-blue-600 hover:underline dark:text-blue-400"
        >
          Log In
        </Link>
      </p>
    </Card>
  );
}
