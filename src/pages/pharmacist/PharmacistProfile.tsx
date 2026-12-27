import { westernDigits } from '@/utils/digits';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Award, Briefcase, Clock, ShieldCheck, Save } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import StatusBadge from '@/components/ui/StatusBadge';
import toast from 'react-hot-toast';

export const PharmacistProfile: React.FC = () => {
  const { t } = useTranslation();
  const { user, userProfile, pharmacistProfile, updateProfile } = useAuth();

  const [displayName, setDisplayName] = useState(userProfile?.displayName || '');
  const [phone, setPhone] = useState(westernDigits(userProfile?.phone || ''));
  const [bio, setBio] = useState(pharmacistProfile?.bio || 'Certified Clinical Dermatology & Cosmetic Formulation Specialist.');
  const [loading, setLoading] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await updateProfile({ displayName, phone });
      toast.success(t('profile.saved'));
    } catch {
      toast.error(t('common.errorMessage'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-8 text-start max-w-2xl">
      <div className="pb-6 border-b border-[var(--border-subtle)]">
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
          {t('pharmacist.profile.title')}
        </h1>
        <p className="text-xs text-[var(--text-muted)] mt-1">
          Review your clinical accreditation status and manage personal professional details
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 shadow-sm flex flex-col gap-6"
      >
        <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
          <div>
            <span className="text-[11px] font-bold text-[var(--text-muted)] uppercase block">
              {t('pharmacist.profile.status')}
            </span>
            <div className="mt-1">
              <StatusBadge status={pharmacistProfile?.status || 'approved'} size="md" />
            </div>
          </div>
          <ShieldCheck className="w-8 h-8 text-emerald-500" />
        </div>

        <Input
          label={t('auth.register.fullName')}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          required
        />

        <Input
          label={t('auth.register.email')}
          value={user?.email || ''}
          disabled
          className="opacity-70"
        />

        <Input
          label={t('auth.register.phone')}
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--border-subtle)]">
          <Input
            label={t(pharmacistProfile?.universityName ? 'auth.register.universityName' : 'pharmacist.profile.license')}
            value={pharmacistProfile?.universityName || pharmacistProfile?.licenseNumber || '—'}
            disabled
            className="opacity-70 font-mono"
          />

          <Input
            label={t('pharmacist.profile.specialization')}
            value={pharmacistProfile?.specialization || 'Clinical Skincare'}
            disabled
            className="opacity-70"
          />
        </div>

        <Input
          label={t('pharmacist.profile.bio')}
          multiline
          rows={3}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
        />

        <div className="pt-2">
          <Button type="submit" loading={loading} icon={Save}>
            {t('pharmacist.profile.save')}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default PharmacistProfile;
