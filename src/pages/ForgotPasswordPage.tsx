import { allowAttempt } from '@/components/auth/attempts';
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mail, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { validateEmail } from '@/utils/helpers';
import AuthShell from '@/components/auth/AuthShell';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

export const ForgotPasswordPage: React.FC = () => {
  const { t } = useTranslation();
  const { resetPassword } = useAuth();

  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (!email.trim()) {
      setError(t('validation.required'));
      return;
    }
    if (!validateEmail(email.trim())) {
      setError(t('auth.errors.invalidEmail'));
      return;
    }

    if (!allowAttempt('reset')) {
      toast.error(t('common.slowDown'));
      return;
    }
    setLoading(true);
    setError('');
    try {
      await resetPassword(email.trim());
      setSent(true);
    } catch {
      toast.error(t('auth.errors.generic'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title={t('auth.forgotPassword.title')} subtitle={t('account.resetIntro')}>
        {sent ? (
          <div role="status" className="p-6 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-center flex flex-col items-center gap-3">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
            <h2 className="font-serif font-bold text-sm text-emerald-800 dark:text-emerald-200">
              {t('account.resetDone')}
            </h2>
            <p className="text-xs text-emerald-700 dark:text-emerald-300 leading-relaxed">
              {t('account.resetMessage')}
            </p>
            <Link
              to="/login"
              className="inline-flex min-h-11 items-center text-sm font-bold text-burgundy-primary hover:underline"
            >
              {t('auth.forgotPassword.backToLogin')}
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Input
              label={t('auth.forgotPassword.email')}
              type="email"
              id="reset-email"
              name="email"
              autoComplete="email"
              maxLength={254}
              icon={Mail}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={error}
              placeholder={t('auth.login.email')}
              required
            />

            <Button
              type="submit"
              size="lg"
              loading={loading}
              fullWidth
              className="mt-2 font-bold shadow-md"
            >
              {t('auth.forgotPassword.button')}
            </Button>

            <Link
              to="/login"
              className="inline-flex min-h-11 items-center justify-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-burgundy-primary font-semibold"
            >
              <ArrowLeft className="w-3.5 h-3.5 rtl-flip" />
              <span>{t('auth.forgotPassword.backToLogin')}</span>
            </Link>
          </form>
        )}
    </AuthShell>
  );
};

export default ForgotPasswordPage;
