import { useState, type FormEvent } from 'react';
import { AlertCircle, Lock, Mail, User as UserIcon } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Card, Input } from '@/components/ui';
import { useAuth, useToast } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import { authService } from '@/services';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function CreateAccountPage() {
  const { lastEmail, setUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(lastEmail || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [fieldErrors, setFieldErrors] = useState<{
    fullName?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
  }>({});
  const [formError, setFormError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const validate = (): boolean => {
    const errors: typeof fieldErrors = {};
    if (!fullName.trim()) {
      errors.fullName = 'Please enter your full name';
    }
    const cleanEmail = email.trim();
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      errors.email = 'Please enter a valid email address';
    }
    if (password.trim().length < 6) {
      errors.password = 'Password must be at least 6 characters';
    }
    if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!validate()) return;

    setIsLoading(true);
    try {
      const createdUser = await authService.signup({
        name: fullName.trim(),
        email: email.trim(),
        password: password.trim(),
      });
      setUser(createdUser);
      toast.success('Workspace account created successfully!', 'Welcome to Notice2Action');
      navigate(ROUTES.DASHBOARD, { replace: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Registration failed.';
      setFormError(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card padding="lg" className="shadow-sm animate-n2a-scale">
      <div className="space-y-1.5">
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
          Create Workspace Account
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Register once to sync notices, tasks, and reminders across mobile and web.
        </p>
      </div>

      {formError && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
        >
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
        <Input
          label="Full Name"
          autoComplete="name"
          placeholder="Your full name"
          value={fullName}
          disabled={isLoading}
          error={fieldErrors.fullName}
          onChange={(e) => {
            setFullName(e.target.value);
            setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
            setFormError('');
          }}
          leftIcon={<UserIcon size={16} />}
        />

        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="your.email@example.com"
          value={email}
          disabled={isLoading}
          error={fieldErrors.email}
          onChange={(e) => {
            setEmail(e.target.value);
            setFieldErrors((prev) => ({ ...prev, email: undefined }));
            setFormError('');
          }}
          leftIcon={<Mail size={16} />}
        />

        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          placeholder="Create password (min. 6 characters)"
          value={password}
          disabled={isLoading}
          error={fieldErrors.password}
          onChange={(e) => {
            setPassword(e.target.value);
            setFieldErrors((prev) => ({ ...prev, password: undefined }));
            setFormError('');
          }}
          leftIcon={<Lock size={16} />}
        />

        <Input
          label="Confirm Password"
          type="password"
          autoComplete="new-password"
          placeholder="Re-enter password"
          value={confirmPassword}
          disabled={isLoading}
          error={fieldErrors.confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
            setFormError('');
          }}
          leftIcon={<Lock size={16} />}
        />

        <Button type="submit" fullWidth size="lg" isLoading={isLoading}>
          {isLoading ? 'Creating Account...' : 'Create Account'}
        </Button>
      </form>

      <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
        Already have an account?{' '}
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
