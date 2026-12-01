import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mail, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { validateEmail } from '@/utils/helpers';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import logoImg from '@/assets/logo.jpg';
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
    if (!email.trim()) {
      setError(t('validation.required'));
      return;
    }
    if (!validateEmail(email)) {
      setError(t('auth.errors.invalidEmail'));
      return;
    }

    setLoading(true);
    setError('');
    try {
      await resetPassword(email);
      setSent(true);
      toast.success(t('auth.forgotPassword.sent'));
    } catch (err) {
      console.error('Password reset error:', err);
      toast.error(t('auth.errors.generic'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-md rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 sm:p-10 shadow-xl flex flex-col gap-6 text-start animate-scale-in">
        <div className="text-center flex flex-col items-center">
          <div className="w-14 h-14 rounded-full overflow-hidden border-2 border-burgundy-primary p-0.5 bg-cream shadow-md mb-2">
            <img src={logoImg} alt="NEVERA Logo" className="w-full h-full object-cover rounded-full" />
          </div>
          <h2 className="font-serif text-2xl font-bold text-[var(--text-primary)]">
            {t('auth.forgotPassword.title')}
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-1 max-w-xs">
            {t('auth.forgotPassword.subtitle')}
          </p>
        </div>

        {sent ? (
          <div className="p-6 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-center flex flex-col items-center gap-3">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
            <h4 className="font-serif font-bold text-sm text-emerald-800 dark:text-emerald-200">
              {t('auth.forgotPassword.sent')}
            </h4>
            <p className="text-xs text-emerald-700 dark:text-emerald-300 leading-relaxed">
              {t('auth.forgotPassword.sentMessage')}
            </p>
            <Link
              to="/login"
              className="text-xs font-bold text-burgundy-primary dark:text-cream hover:underline mt-2"
            >
              {t('auth.forgotPassword.backToLogin')}
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Input
              label={t('auth.forgotPassword.email')}
              type="email"
              icon={Mail}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={error}
              placeholder="name@example.com"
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
              className="inline-flex items-center justify-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-burgundy-primary font-semibold mt-2"
            >
              <ArrowLeft className="w-3.5 h-3.5 rtl-flip" />
              <span>{t('auth.forgotPassword.backToLogin')}</span>
            </Link>
          </form>
        )}
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
