import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mail, Lock, User, Phone, GraduationCap, Briefcase, Clock, ShieldCheck, AlertCircle, FileText, MapPin } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { VerificationFileError, verificationKinds } from '@/services/verificationRegistration';
import { VERIFICATION_CONTENT_TYPES, VERIFICATION_MAX_BYTES } from '@/utils/verificationCodec';
import { validateEmail, validatePhone } from '@/utils/helpers';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import logoImg from '@/assets/logo.jpg';
import type { UserRole } from '@/types';
import toast from 'react-hot-toast';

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
  const [address, setAddress] = useState('');

  // Pharmacist specific fields
  const [universityName, setUniversityName] = useState('');
  const [specialization, setSpecialization] = useState('Dermatological Clinical Skincare');
  const [experience, setExperience] = useState('3');
  const [verificationDocuments, setVerificationDocuments] = useState<{
    nationalId: File | null;
    syndicateCard: File | null;
    practiceLicense: File | null;
  }>({ nationalId: null, syndicateCard: null, practiceLicense: null });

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

    if (role === 'pharmacist') {
      if (!address.trim()) errs.address = t('validation.required');
      if (!phone.trim()) errs.phone = t('validation.required');
      if (!universityName.trim()) {
        errs.universityName = t('validation.required');
      }
      for (const [field, file] of Object.entries(verificationDocuments)) {
        if (!file) errs[field] = t('validation.required');
        else if (!VERIFICATION_CONTENT_TYPES.includes(file.type)) {
          errs[field] = t('auth.register.fileType');
        } else if (file.size === 0 || file.size > VERIFICATION_MAX_BYTES) {
          errs[field] = t('auth.register.fileSize');
        }
      }
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || !validate()) return;

    setLoading(true);
    try {
      await register(email, password, fullName, role, {
        phone,
        address,
        universityName,
        specialization,
        yearsOfExperience: Number(experience) || 0,
        ...(role === 'pharmacist' && verificationDocuments.nationalId && verificationDocuments.syndicateCard && verificationDocuments.practiceLicense
          ? {
              verificationDocuments: {
                nationalId: verificationDocuments.nationalId,
                syndicateCard: verificationDocuments.syndicateCard,
                practiceLicense: verificationDocuments.practiceLicense,
              },
            }
          : {}),
      });

      toast.success(t('toast.registerSuccess'));

      if (role === 'pharmacist') {
        toast(t('auth.register.pharmacistNote'), {
          duration: 6000,
          icon: '⏳',
        });
      }

      navigate('/');
    } catch (err: unknown) {
      if (err instanceof VerificationFileError) {
        const message = t('auth.register.unreadableDocument');
        setErrors(current => ({ ...current, [err.kind]: message }));
        toast.error(message);
      } else {
        const code = (err as { code?: string } | null)?.code;
        const key = code === 'auth/email-already-in-use' ? 'emailInUse'
          : code === 'auth/network-request-failed' || code === 'unavailable' ? 'networkError'
          : 'generic';
        toast.error(t('auth.errors.' + key));
      }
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
            <img src={logoImg} alt="NEVERA Logo" className="w-full h-full object-cover rounded-full" />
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
            onClick={() => {
              setRole('customer');
              setVerificationDocuments({ nationalId: null, syndicateCard: null, practiceLicense: null });
            }}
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

        {/* Pharmacist Verification Note */}
        {role === 'pharmacist' && (
          <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">{t('auth.register.pharmacistNote')}</p>
          </div>
        )}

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
              placeholder="••••••••"
              required
            />

            <Input
              label={t('auth.register.confirmPassword')}
              type="password"
              icon={Lock}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              error={errors.confirmPassword}
              placeholder="••••••••"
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
            required={role === 'pharmacist'}
          />

          {/* Pharmacist Education and Specialty Inputs */}
          {role === 'pharmacist' && (
            <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-col gap-4">
              <Input
                label={t('auth.register.practiceAddress')}
                icon={MapPin}
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                error={errors.address}
                maxLength={300}
                placeholder={t('auth.register.practiceAddress')}
              />
              <Input
                label={t('auth.register.universityName')}
                icon={GraduationCap}
                required
                value={universityName}
                onChange={(e) => setUniversityName(e.target.value)}
                error={errors.universityName}
                maxLength={160}
                placeholder={t('auth.register.universityName')}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label={t('auth.register.specialization')}
                  icon={Briefcase}
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  maxLength={160}
                  placeholder={t('auth.register.specialization')}
                />

                <Input
                  label={t('auth.register.experience')}
                  type="number"
                  icon={Clock}
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                  min="0"
                  max="80"
                />
              </div>

              <div className="grid grid-cols-1 gap-3">
                {verificationKinds.map(field => (
                  <label key={field} className="flex flex-col gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                    <span className="flex items-center gap-2"><FileText className="w-4 h-4 text-burgundy-primary" />{t('auth.register.' + field)} *</span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                      required
                      disabled={loading}
                      aria-invalid={Boolean(errors[field])}
                      aria-describedby={errors[field] ? field + '-error' : 'verification-file-hint'}
                      onChange={(event) => {
                        const file = event.target.files?.[0] || null;
                        setVerificationDocuments((current) => ({ ...current, [field]: file }));
                        setErrors((current) => ({ ...current, [field]: '' }));
                      }}
                      className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-2.5 text-xs text-[var(--text-primary)] file:me-3 file:rounded-lg file:border-0 file:bg-burgundy-primary/10 file:px-3 file:py-1.5 file:text-burgundy-primary"
                    />
                    {errors[field] && <span id={field + '-error'} className="text-rose-600 font-normal">{errors[field]}</span>}
                  </label>
                ))}
                <p id="verification-file-hint" className="text-[11px] text-[var(--text-muted)]">{t('auth.register.fileHint')}</p>
              </div>
            </div>
          )}

          <Button
            type="submit"
            size="lg"
            loading={loading}
            fullWidth
            className="mt-2 font-bold shadow-md"
          >
            {t(loading && role === 'pharmacist' ? 'auth.register.savingDocuments' : 'auth.register.button')}
          </Button>
        </form>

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
