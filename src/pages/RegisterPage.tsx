import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mail, Lock, User, Phone, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { CONTACT_CONFIG } from '@/utils/constants';
import { validateEmail, validatePhone } from '@/utils/helpers';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import type { UserRole } from '@/types';
import toast from 'react-hot-toast';

function VerificationRequest() {
  const { t } = useTranslation();
  const [consent, setConsent] = useState(false);
  const requestContact = (event: React.FormEvent) => {
    event.preventDefault();
    if (!consent) return;
    const url = new URL(CONTACT_CONFIG.socialLinks.whatsapp);
    url.searchParams.set('text', t('legal.requestText'));
    window.location.assign(url.href);
  };

  return (
    <form onSubmit={requestContact} className="flex flex-col gap-4 text-sm leading-relaxed">
      <h3 className="flex items-center gap-2 font-bold text-burgundy-primary">
        <ShieldCheck aria-hidden="true" className="size-5" />{t('legal.verification')}
      </h3>
      <p>{t('legal.verificationText')}</p>
      <p className="rounded-xl bg-cream p-4 text-burgundy-deep">{t('legal.followUp')}</p>
      <div>
        <label className="flex items-start gap-3">
          <input type="checkbox" required checked={consent} onChange={e => setConsent(e.target.checked)}
            className="mt-0.5 size-5 shrink-0 accent-burgundy-primary" />
          {t('legal.consent')}
        </label>
        <Link to="/privacy" target="_blank" rel="noopener noreferrer" className="ms-8 font-semibold text-burgundy-primary underline">
          {t('footer.privacyPolicy')}
        </Link>
      </div>
      <Button type="submit" fullWidth disabled={!consent}>{t('legal.request')}</Button>
    </form>
  );
}

export const RegisterPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { register } = useAuth();

  const [role, setRole] = useState<UserRole>('customer');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!fullName.trim()) errs.fullName = t('validation.required');
    if (!email.trim()) {
      errs.email = t('validation.required');
    } else if (!validateEmail(email)) {
      errs.email = t('auth.errors.invalidEmail');
    }
    if (!password) {
      errs.password = t('validation.required');
    } else if (password.length < 6) {
      errs.password = t('auth.errors.weakPassword');
    }
    if (password !== confirmPassword) {
      errs.confirmPassword = t('validation.passwordMismatch');
    }
    if (phone && !validatePhone(phone)) {
      errs.phone = t('validation.phoneInvalid');
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || !validate()) return;

    setLoading(true);
    try {
      await register(email, password, fullName, 'customer', { phone });
      toast.success(t('toast.registerSuccess'));
      navigate('/');
    } catch (err: unknown) {
      const code = (err as { code?: string } | null)?.code;
      const key = code === 'auth/email-already-in-use' ? 'emailInUse'
        : code === 'auth/network-request-failed' || code === 'unavailable' ? 'networkError'
        : 'generic';
      toast.error(t('auth.errors.' + key));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-lg rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 sm:p-10 shadow-xl flex flex-col gap-6 text-start animate-scale-in">
        {/* Brand Logo & Title */}
        <div className="text-center flex flex-col items-center">
          <div className="w-14 h-14 rounded-full overflow-hidden border-2 border-burgundy-primary p-0.5 bg-cream shadow-md mb-2">
            <img src="/nevera-icon.webp" width={160} height={160} alt="NEVERA" className="w-full h-full object-cover rounded-full" />
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            {t('auth.register.title')}
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            {t('auth.register.subtitle')}
          </p>
        </div>

        {/* Role Switcher Tabs */}
        <div className="grid grid-cols-2 p-1.5 rounded-2xl bg-stone-100 dark:bg-stone-900 border border-[var(--border-color)]">
          <button
            type="button"
            disabled={loading}
            onClick={() => setRole('customer')}
            className={`py-2 text-xs font-bold rounded-xl transition-all ${
              role === 'customer'
                ? 'bg-[var(--bg-surface)] text-burgundy-primary dark:text-cream shadow-sm'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t('auth.register.asCustomer')}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => setRole('pharmacist')}
            className={`py-2 text-xs font-bold rounded-xl transition-all ${
              role === 'pharmacist'
                ? 'bg-burgundy-primary text-white shadow-sm'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t('auth.register.asPharmacist')}
          </button>
        </div>

        {role === 'pharmacist' ? (
          <VerificationRequest />
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Input
              label={t('auth.register.fullName')}
              icon={User}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              error={errors.fullName}
              maxLength={120}
              autoComplete="name"
              placeholder={t('auth.register.fullName')}
              required
            />

            <Input
              label={t('auth.register.email')}
              type="email"
              icon={Mail}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
              maxLength={254}
              autoComplete="email"
              placeholder={t('auth.register.email')}
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={t('auth.register.password')}
                type="password"
                icon={Lock}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={errors.password}
                placeholder={t('auth.register.password')}
                autoComplete="new-password"
                required
              />

              <Input
                label={t('auth.register.confirmPassword')}
                type="password"
                icon={Lock}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                error={errors.confirmPassword}
                placeholder={t('auth.register.confirmPassword')}
                autoComplete="new-password"
                required
              />
            </div>

            <Input
              label={t('auth.register.phone')}
              type="tel"
              icon={Phone}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              error={errors.phone}
              maxLength={32}
              autoComplete="tel"
              placeholder={t('auth.register.phone')}
            />

            <Button
              type="submit"
              size="lg"
              loading={loading}
              fullWidth
              className="mt-2 font-bold shadow-md"
            >
              {t('auth.register.button')}
            </Button>
          </form>
        )}

        <div className="pt-4 border-t border-[var(--border-subtle)] text-center text-xs text-[var(--text-muted)]">
          <span>{t('auth.register.hasAccount')} </span>
          <Link
            to="/login"
            className="font-bold text-burgundy-primary dark:text-cream hover:underline ms-1"
          >
            {t('auth.register.login')}
          </Link>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
