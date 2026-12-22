import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mail, Lock, LogIn } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getUserProfile } from '@/services/auth';
import { validateEmail } from '@/utils/helpers';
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

  const previous = location.state?.from?.pathname;
  const from = typeof previous === 'string' && /^\/(?![\\/])/.test(previous) ? previous : '/';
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
    } else if (!validateEmail(email)) {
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
    if (!validate()) return;

    setLoading(true);
    try {
      const account = await login(email, password);
      const doctor = from === '/' && (await getUserProfile(account.uid))?.role === 'doctor';
      toast.success(t('toast.loginSuccess'));
      navigate(doctor ? '/doctor' : from, { replace: true });
    } catch (err: unknown) {
      console.error('Login error:', err);
      toast.error(t('auth.errors.wrongPassword'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-md rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 sm:p-10 shadow-xl flex flex-col gap-6 text-start animate-scale-in">
        {/* Brand Logo & Title */}
        <div className="text-center flex flex-col items-center">
          <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-burgundy-primary p-0.5 bg-cream shadow-md mb-3">
            <img src="/nevera-icon.webp" width={160} height={160} alt="NEVERA" className="w-full h-full object-cover rounded-full" />
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            {t('auth.login.title')}
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            {t('auth.login.subtitle')}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input
            label={t('auth.login.email')}
            type="email"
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
              className="text-xs font-semibold text-burgundy-primary dark:text-cream hover:underline"
            >
              {t('auth.login.forgotPassword')}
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
          <span>{t('auth.login.noAccount')} </span>
          <Link
            to="/register"
            className="font-bold text-burgundy-primary dark:text-cream hover:underline ms-1"
          >
            {t('auth.login.register')}
          </Link>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
