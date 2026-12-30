import { allowAttempt } from '@/components/auth/attempts';
import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mail, Lock, User, Phone, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { sendSignupVerification } from '@/services/auth';
import { validateEmail, validatePhone } from '@/utils/helpers';
import AuthShell from '@/components/auth/AuthShell';
import { SIGNUP_MIN_LENGTH, passwordStrength, signInDestination } from '@/components/auth/password';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

export const RegisterPage: React.FC = () => {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const navigate = useNavigate();
  const from = signInDestination(useLocation().state?.from?.pathname);
  const { register } = useAuth();
  const [pharmacist, setPharmacist] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [universityName, setUniversityName] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const strength = passwordStrength(password);
  const short = Array.from(password).length < SIGNUP_MIN_LENGTH;
  const mismatch = password !== confirmPassword;
  const switchRole = (isPharmacist: boolean) => {
    setPharmacist(isPharmacist);
    setErrors({});
    setConsent(false);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    const errs: Record<string, string> = {};
    if (!fullName.trim()) errs.fullName = t('validation.required');
    if (!validateEmail(email.trim())) errs.email = t('auth.errors.invalidEmail');
    if (short) errs.password = t('account.passwordShort', { min: SIGNUP_MIN_LENGTH });
    if (mismatch) errs.confirmPassword = t('validation.passwordMismatch');
    if ((pharmacist || phone) && !validatePhone(phone)) errs.phone = t('validation.phoneInvalid');
    if (pharmacist && !universityName.trim()) errs.university = t('validation.required');
    if (pharmacist && !specialization.trim()) errs.specialization = t('validation.required');
    setErrors(errs);
    if (Object.keys(errs).length || (pharmacist && !consent)) return;

    if (!allowAttempt('register')) {
      toast.error(t('common.slowDown'));
      return;
    }
    setLoading(true);
    try {
      const account = await register(email.trim(), password, fullName.trim(), pharmacist ? 'pharmacist' : 'customer',
        pharmacist ? {
          phone: phone.trim(), universityName: universityName.trim(), specialization: specialization.trim(),
          verificationMethod: 'contact',
        } : { phone: phone.trim() });
      toast.success(t('toast.registerSuccess'));
      void sendSignupVerification(account.uid, language).then(
        () => toast.success(t('account.verificationSent')),
        () => toast.error(t('account.verificationFailed')),
      );
      navigate(pharmacist ? '/pharmacist' : from, { replace: true });
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/weak-password' || code === 'auth/password-does-not-meet-requirements') {
        setErrors({ password: t('account.passwordRejected') });
      } else {
        toast.error(t('account.signupFailed'));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell wide title={t('auth.register.title')} subtitle={t('account.signupIntro')}>
      <div className="grid grid-cols-2 gap-1 rounded-2xl border bg-cream p-1">
        {[false, true].map(isPharmacist => (
          <button key={String(isPharmacist)} type="button" disabled={loading}
            aria-pressed={isPharmacist === pharmacist} onClick={() => switchRole(isPharmacist)}
            className="min-h-11 rounded-xl px-2 py-2 text-sm font-semibold text-burgundy-primary aria-pressed:bg-burgundy-primary aria-pressed:text-white">
            {t(isPharmacist ? 'auth.register.asPharmacist' : 'auth.register.asCustomer')}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {pharmacist && (
          <div className="rounded-2xl bg-cream p-4 text-sm leading-relaxed text-burgundy-deep">
            <h2 className="mb-2 flex items-center gap-2 font-bold">
              <ShieldCheck className="size-5 shrink-0" aria-hidden="true" />{t('account.pharmacist.intro')}
            </h2>
            <p>{t('account.pharmacist.explanation')}</p>
            <p className="mt-2">{t('account.pharmacist.files')}</p>
          </div>
        )}
        <Input id="signup-name" name="name" autoComplete="name" maxLength={120}
          label={t('auth.register.fullName')} placeholder={t('auth.register.fullName')} required
          icon={User} value={fullName} onChange={e => setFullName(e.target.value)} error={errors.fullName} />
        <Input id="signup-email" name="email" type="email" autoComplete="email" maxLength={254}
          label={t('auth.register.email')} placeholder={t('auth.register.email')} required
          icon={Mail} value={email} onChange={e => setEmail(e.target.value)} error={errors.email} />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input id="signup-password" type="password" name="password" autoComplete="new-password"
            label={t('auth.register.password')} placeholder={t('auth.register.password')}
            icon={Lock} value={password} aria-describedby="password-help" minLength={SIGNUP_MIN_LENGTH} required
            onChange={e => { setPassword(e.target.value); setErrors(prev => ({ ...prev, password: '' })); }}
            error={errors.password} />
          <Input id="signup-confirm" type="password" name="confirmPassword" autoComplete="new-password"
            label={t('auth.register.confirmPassword')} placeholder={t('auth.register.confirmPassword')}
            icon={Lock} value={confirmPassword} required onChange={e => setConfirmPassword(e.target.value)}
            error={mismatch && confirmPassword ? t('validation.passwordMismatch') : undefined} />
        </div>
        <div id="password-help" className="text-sm leading-relaxed text-[var(--text-secondary)]">
          <p>{t('account.passwordHelp', { min: SIGNUP_MIN_LENGTH })}</p>
          <div role="status" aria-atomic="true">
            {password && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <meter aria-hidden="true" className="h-3 w-20" min={0} max={3} low={2} high={3} optimum={3}
                  value={strength === 'strong' ? 3 : strength === 'fair' ? 2 : 1} />
                <span>{t('account.strength')} · {t('account.' + strength)}</span>
                {short && <span className="text-rose-800">{t('account.passwordShort', { min: SIGNUP_MIN_LENGTH })}</span>}
              </div>
            )}
          </div>
        </div>

        <Input id="signup-phone" name="phone" type="tel" autoComplete="tel" maxLength={32}
          label={t('auth.register.phone')} placeholder={t('auth.register.phone')} required={pharmacist}
          icon={Phone} value={phone} onChange={e => setPhone(e.target.value)} error={errors.phone} />
        {pharmacist && (
          <>
            <Input name="universityName" label={t('auth.register.universityName')} required maxLength={160}
              value={universityName} onChange={e => setUniversityName(e.target.value)} error={errors.university} />
            <Input name="specialization" label={t('auth.register.specialization')} required maxLength={160}
              value={specialization} onChange={e => setSpecialization(e.target.value)} error={errors.specialization} />
            <div className="text-sm leading-relaxed">
              <label className="flex min-h-11 items-start gap-3">
                <input type="checkbox" required checked={consent} onChange={e => setConsent(e.target.checked)}
                  className="mt-0.5 size-5 shrink-0 accent-burgundy-primary" />
                {t('account.pharmacist.agree')}
              </label>
              <Link to="/privacy" target="_blank" rel="noopener noreferrer"
                className="ms-8 inline-flex min-h-11 items-center font-semibold text-burgundy-primary underline">
                {t('footer.privacyPolicy')}
              </Link>
            </div>
          </>
        )}
        <Button type="submit" size="lg" loading={loading} disabled={pharmacist && !consent} fullWidth>
          {t(pharmacist ? 'account.pharmacist.submit' : 'auth.register.button')}
        </Button>
      </form>

      <div className="border-t pt-2 text-center text-sm text-[var(--text-secondary)]">
        <span>{t('account.already')} </span>
        <Link to="/login" state={{ from: { pathname: from } }}
          className="ms-1 inline-flex min-h-11 items-center font-semibold text-burgundy-primary hover:underline">
          {t('auth.register.login')}
        </Link>
      </div>
    </AuthShell>
  );
};

export default RegisterPage;
