import { allowAttempt } from '@/components/auth/attempts';
import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mail, Lock, LogIn } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getUserProfile } from '@/services/auth';
import { validateEmail } from '@/utils/helpers';
import AuthShell from '@/components/auth/AuthShell';
import { signInDestination } from '@/components/auth/password';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

export const LoginPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [loading, setLoading] = useState(false);

  const from = signInDestination(location.state?.from?.pathname);
  const checkout = from === '/checkout' || from === '/cart';

  React.useEffect(() => {
    if (!checkout) return;
    toast(t('storefront.checkoutLogin'), { id: 'checkout-login' });
    return () => toast.remove('checkout-login');
  }, [checkout, t]);

  const validate = () => {
    const errs: { email?: string; password?: string } = {};
    if (!email.trim()) {
      errs.email = t('validation.required');
    } else if (!validateEmail(email.trim())) {
      errs.email = t('auth.errors.invalidEmail');
    }
    if (!password) {
      errs.password = t('validation.required');
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || !validate()) return;

    if (!allowAttempt('login')) {
      toast.error(t('common.slowDown'));
      return;
    }
    setLoading(true);
    try {
      const account = await login(email.trim(), password);
      const doctor = from === '/' && (await getUserProfile(account.uid))?.role === 'doctor';
      toast.success(t('toast.loginSuccess'));
      navigate(doctor ? '/doctor' : from, { replace: true });
    } catch {
      toast.error(t('account.credentials'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title={t('auth.login.title')} subtitle={t('auth.login.subtitle')}>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input
            label={t('auth.login.email')}
            type="email"
            id="login-email"
            name="email"
            maxLength={254}
            icon={Mail}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
            placeholder={t('auth.login.email')}
            autoComplete="email"
            required
          />

          <Input
            label={t('auth.login.password')}
            type="password"
            id="login-password"
            name="password"
            icon={Lock}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
            placeholder={t('auth.login.password')}
            autoComplete="current-password"
            required
          />

          <div className="flex items-center justify-end">
            <Link
              to="/forgot-password"
              className="inline-flex min-h-11 items-center text-sm font-semibold text-burgundy-primary dark:text-cream hover:underline"
            >
              {t('account.forgot')}
            </Link>
          </div>

          <Button
            type="submit"
            size="lg"
            loading={loading}
            icon={LogIn}
            fullWidth
            className="mt-2 font-bold shadow-md"
          >
            {t('auth.login.button')}
          </Button>
        </form>

        <div className="pt-4 border-t border-[var(--border-subtle)] text-center text-xs text-[var(--text-muted)]">
          <span>{t('account.noAccount')} </span>
          <Link
            to="/register"
            state={{ from: { pathname: from } }}
            className="inline-flex min-h-11 items-center font-bold text-burgundy-primary dark:text-cream hover:underline ms-1"
          >
            {t('auth.login.register')}
          </Link>
        </div>
    </AuthShell>
  );
};

export default LoginPage;
