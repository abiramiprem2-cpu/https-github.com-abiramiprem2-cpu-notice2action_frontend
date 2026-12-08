import { useState, type FormEvent } from 'react';
import { AlertCircle, Lock, Mail } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button, Card, Input } from '@/components/ui';
import { useAuth, useToast } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import { authService, profileService } from '@/services';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginPage() {
  const { lastEmail, setUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState(lastEmail || '');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const redirectTo =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || ROUTES.DASHBOARD;

  const validate = (): boolean => {
    const errors: { email?: string; password?: string } = {};
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      errors.email = 'Please enter your email address';
    } else if (!EMAIL_REGEX.test(cleanEmail)) {
      errors.email = 'Please enter a valid email address';
    }
    if (!password.trim()) {
      errors.password = 'Please enter your password';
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
      const loggedInUser = await authService.login({
        email: email.trim(),
        password,
      });

      // Hydrate extended profile fields (such as doc_pin and updated_at) if available
      let hydratedUser = loggedInUser;
      try {
        hydratedUser = await profileService.getProfile(loggedInUser.id);
      } catch {
        // Login user object already contains core profile fields
      }

      setUser(hydratedUser);
      toast.success(`Welcome back, ${hydratedUser.name}!`, 'Login Successful');
      navigate(redirectTo, { replace: true });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Login failed. Please check your credentials.';
      setFormError(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card padding="lg" className="shadow-sm animate-n2a-scale">
      <div className="space-y-1.5">
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
          Welcome back
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Log in to your Notice2Action workspace.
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
          autoComplete="current-password"
          placeholder="Enter your password"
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

        <div className="flex items-center justify-between text-xs">
          <Link
            to={ROUTES.ONBOARDING}
            className="font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
          >
            View intro
          </Link>
          <Link
            to={ROUTES.FORGOT_PASSWORD}
            className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
          >
            Forgot password?
          </Link>
        </div>

        <Button type="submit" fullWidth size="lg" isLoading={isLoading}>
          {isLoading ? 'Signing in...' : 'Log In'}
        </Button>
      </form>

      <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
        Don&apos;t have an account?{' '}
        <Link
          to={ROUTES.SIGNUP}
          className="font-bold text-blue-600 hover:underline dark:text-blue-400"
        >
          Create Account
        </Link>
      </p>
    </Card>
  );
}
