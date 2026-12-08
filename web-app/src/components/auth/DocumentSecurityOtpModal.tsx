import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Copy,
  KeyRound,
  Lock,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { Badge, Button, Dialog, Input, Switch } from '@/components/ui';
import { useAuth, useToast } from '@/hooks';
import { profileService, type SendDocOtpResponse } from '@/services';

interface DocumentSecurityOtpModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: (newPin: string) => void;
}

export function DocumentSecurityOtpModal({
  open,
  onClose,
  onSuccess,
}: DocumentSecurityOtpModalProps) {
  if (!open) return null;
  return <DocumentSecurityOtpDialogContent onClose={onClose} onSuccess={onSuccess} />;
}

function DocumentSecurityOtpDialogContent({
  onClose,
  onSuccess,
}: Omit<DocumentSecurityOtpModalProps, 'open'>) {
  const { user, setUser, setDocLocked } = useAuth();
  const toast = useToast();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [phone, setPhone] = useState(user?.phone || '');
  const [otpResponse, setOtpResponse] = useState<SendDocOtpResponse | null>(null);
  const [inputOtp, setInputOtp] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [enableLock, setEnableLock] = useState<boolean>(true);
  const [resendTimer, setResendTimer] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Resend countdown timer
  useEffect(() => {
    if (step !== 2 || resendTimer <= 0) return;
    const timer = window.setInterval(() => {
      setResendTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, resendTimer]);

  const handleSendOtp = async (e?: FormEvent) => {
    e?.preventDefault();
    setErrorMsg('');
    const cleanPhone = phone.trim();
    if (cleanPhone.length < 5) {
      setErrorMsg('Please enter a valid phone number');
      return;
    }

    setIsLoading(true);
    try {
      const res = await profileService.sendDocOtp(cleanPhone, user?.id);
      setOtpResponse(res);
      setResendTimer(60);
      setStep(2);
      toast.info(
        res.sms_delivered
          ? `Verification OTP sent via ${res.sms_gateway} to ${cleanPhone}`
          : `Verification OTP generated: ${res.otp} (valid ${res.expires_in_minutes} mins)`,
        'OTP Verification'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send verification OTP');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanOtp = inputOtp.trim();
    if (cleanOtp.length < 4) {
      setErrorMsg('Please enter the 6-digit OTP code');
      return;
    }

    setIsLoading(true);
    try {
      const verified = await profileService.verifyDocOtp(phone.trim(), cleanOtp, user?.id);
      if (verified) {
        toast.success('Phone number verified!');
        setStep(3);
      } else {
        setErrorMsg('Invalid or expired OTP code. Please try again.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid or expired OTP code');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSavePin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanPin = newPin.trim();
    if (cleanPin.length < 4) {
      setErrorMsg('Password/PIN must be at least 4 characters or digits');
      return;
    }
    if (cleanPin !== confirmPin.trim()) {
      setErrorMsg('Passwords do not match');
      return;
    }

    setIsLoading(true);
    try {
      const message = await profileService.updateDocPin({
        document_pin: cleanPin,
        user_id: user?.id,
        phone: phone.trim(),
      });
      setDocLocked(enableLock);
      if (user) {
        setUser({
          ...user,
          phone: phone.trim() || user.phone,
          doc_pin: cleanPin,
        });
      }
      toast.success(message || 'Document protection password updated');
      setStep(4);
      onSuccess?.(cleanPin);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update protection password');
    } finally {
      setIsLoading(false);
    }
  };

  const copyOtp = () => {
    if (!otpResponse?.otp) return;
    navigator.clipboard?.writeText(otpResponse.otp);
    toast.success(`OTP ${otpResponse.otp} copied to clipboard`);
  };

  const titles: Record<1 | 2 | 3 | 4, { title: string; subtitle: string }> = {
    1: {
      title: 'Verify Identity via Phone OTP',
      subtitle: 'Step 1 of 3 • Enter your phone number to receive a verification code',
    },
    2: {
      title: 'Enter Verification Code',
      subtitle: `Step 2 of 3 • Code sent to ${phone.trim()}`,
    },
    3: {
      title: 'Set Document Protection PIN',
      subtitle: 'Step 3 of 3 • Create a new password or PIN for sensitive documents',
    },
    4: {
      title: 'Protection Password Updated',
      subtitle: 'Verified • Your document lock security is active',
    },
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={titles[step].title}
      subtitle={titles[step].subtitle}
      preventBackdropClose={isLoading}
      maxWidth="md"
    >
      {errorMsg && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
        >
          <AlertCircle size={15} className="mt-0.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {step === 1 && (
        <form onSubmit={handleSendOtp} className="space-y-4">
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            To set or reset your Document Protection Password, Notice2Action verifies your identity
            by dispatching a 6-digit OTP to your registered phone number.
          </p>

          <Input
            label="Registered Phone Number"
            type="tel"
            placeholder="+91 98765 43210"
            value={phone}
            disabled={isLoading}
            onChange={(e) => {
              setPhone(e.target.value);
              setErrorMsg('');
            }}
            leftIcon={<Phone size={16} />}
          />

          <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
            <ShieldCheck size={16} className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-400" />
            <span>
              Codes expire after 10–15 minutes and are verified directly with the PHP backend.
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={isLoading}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isLoading}>
              Send Verification OTP
            </Button>
          </div>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={handleVerifyOtp} className="space-y-4">
          {otpResponse && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/80 p-3.5 dark:border-blue-800/60 dark:bg-blue-950/40">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-800 dark:text-blue-200">
                  <Bell size={14} />
                  {otpResponse.sms_delivered
                    ? `Delivered via ${otpResponse.sms_gateway}`
                    : 'In-App OTP Notification'}
                </span>
                <Badge variant="primary">Valid {otpResponse.expires_in_minutes}m</Badge>
              </div>

              {!otpResponse.sms_delivered && otpResponse.otp && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 dark:bg-slate-900">
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-slate-400">
                      6-Digit Verification Code
                    </p>
                    <p className="font-mono text-lg font-extrabold tracking-widest text-blue-600 dark:text-blue-400">
                      {otpResponse.otp}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button type="button" size="sm" variant="outline" onClick={copyOtp} leftIcon={<Copy size={13} />}>
                      Copy
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="subtle"
                      onClick={() => {
                        setInputOtp(otpResponse.otp);
                        setErrorMsg('');
                      }}
                    >
                      Auto-Fill
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          <Input
            label="Enter 6-Digit OTP"
            inputMode="numeric"
            maxLength={6}
            placeholder="123456"
            value={inputOtp}
            disabled={isLoading}
            onChange={(e) => {
              setInputOtp(e.target.value);
              setErrorMsg('');
            }}
            leftIcon={<KeyRound size={16} />}
          />

          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              {resendTimer > 0 ? `Resend code in ${resendTimer}s` : "Didn't receive code?"}
            </span>
            <button
              type="button"
              disabled={resendTimer > 0 || isLoading}
              onClick={() => handleSendOtp()}
              className="font-bold text-blue-600 hover:underline disabled:text-slate-400 disabled:no-underline dark:text-blue-400 cursor-pointer"
            >
              Resend Code
            </button>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setStep(1)} disabled={isLoading}>
              Back
            </Button>
            <Button type="submit" isLoading={isLoading}>
              Verify OTP &amp; Proceed
            </Button>
          </div>
        </form>
      )}

      {step === 3 && (
        <form onSubmit={handleSavePin} className="space-y-4">
          <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
            <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
            <span>Identity verified! Set a new PIN or password to lock sensitive notices.</span>
          </div>

          <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
            <Switch
              checked={enableLock}
              onChange={setEnableLock}
              label="Enable Document Protection"
              description="Require this PIN before viewing locked financial or sensitive documents"
            />
          </div>

          <Input
            label="New Document PIN / Password"
            type="password"
            placeholder="Minimum 4 characters or digits"
            value={newPin}
            disabled={isLoading}
            onChange={(e) => {
              setNewPin(e.target.value);
              setErrorMsg('');
            }}
            leftIcon={<Lock size={16} />}
          />

          <Input
            label="Confirm Document PIN / Password"
            type="password"
            placeholder="Re-enter new PIN"
            value={confirmPin}
            disabled={isLoading}
            onChange={(e) => {
              setConfirmPin(e.target.value);
              setErrorMsg('');
            }}
            leftIcon={<Lock size={16} />}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={isLoading}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isLoading}>
              Save Protection Password
            </Button>
          </div>
        </form>
      )}

      {step === 4 && (
        <div className="space-y-5 py-3 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
            <CheckCircle2 size={30} />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
              Document Protection Active
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Your new document protection PIN has been saved to your profile.
            </p>
          </div>
          <Button fullWidth onClick={onClose}>
            Done
          </Button>
        </div>
      )}
    </Dialog>
  );
}
