import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import {
  PhoneCall,
  Calendar,
  Star,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  subscribeToPharmacistPresence,
  subscribeToPharmacistHistory,
} from '@/services/consultations';
import type { Consultation } from '@/types';
import { summarizeRatings } from '@/utils/consultationRating';
import StatsCard from '@/components/admin/StatsCard';
import Button from '@/components/ui/Button';

export const PharmacistDashboard: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, userProfile, pharmacistProfile } = useAuth();

  const availability = pharmacistProfile?.availability;
  const [isOnline, setIsOnline] = useState(false);
  const [consultations, setConsultations] = useState<Consultation[] | null>();
  const [today, setToday] = useState(() => new Date().toDateString());

  useEffect(() => {
    if (!user) return;

    const unsubscribePresence = subscribeToPharmacistPresence(user.uid, setIsOnline);
    const unsubscribeHistory = subscribeToPharmacistHistory(user.uid, sessions => {
      setToday(new Date().toDateString());
      setConsultations(sessions);
    }, () => setConsultations(null));
    return () => {
      unsubscribeHistory();
      unsubscribePresence();
    };
  }, [user]);

  const completed = (consultations ?? []).filter(session => session.status === 'ended' && session.pharmacistId === user?.uid);
  const todayCount = completed.filter(c => new Date(c.startedAt).toDateString() === today).length;
  const rating = summarizeRatings(consultations ?? [], user?.uid ?? '');
  const ratingInfo = rating.count
    ? t('pharmacist.dashboard.ratingCount', { total: rating.count })
    : t('pharmacist.dashboard.noRatings');

  return (
    <div className="flex flex-col gap-8 text-start">
      {/* Offline Warning Banner */}
      {(!isOnline || availability === 'busy') && (
        <div className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                {t(isOnline ? 'pharmacist.dashboard.busyNotice' : 'pharmacist.dashboard.offlineNotice')}
              </h3>
              <p className="text-xs text-amber-700 dark:text-amber-300/80 mt-0.5">
                {t(isOnline ? 'pharmacist.dashboard.busyHint' : 'pharmacist.dashboard.offlineHint')}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Welcome & Availability Banner */}
      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-burgundy-muted dark:text-burgundy-rose block mb-1">
            {t('pharmacist.dashboard.portal')}
          </span>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            {t('pharmacist.dashboard.welcome')} <bdi>{userProfile?.displayName}</bdi>
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            {pharmacistProfile?.universityName
              ? `${t('auth.register.universityName')}: ${pharmacistProfile.universityName}`
              : `${t('pharmacist.profile.license')}: ${pharmacistProfile?.licenseNumber || '—'}`}{' '}
            • {pharmacistProfile?.specialization}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          <span className="text-xs font-bold text-[var(--text-secondary)]">
            {t('pharmacist.availability.title')}:
          </span>
          <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold ${isOnline ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-600'}`}>
            <span className={`h-2 w-2 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-stone-400'}`} />
            {t(!isOnline ? 'pharmacist.availability.offline' : availability === 'busy' ? 'pharmacist.availability.busy' : 'pharmacist.availability.available')}
          </span>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <StatsCard
          label={t('pharmacist.dashboard.todayConsultations')}
          value={consultations ? todayCount : '—'}
          icon={Calendar}
          color="burgundy"
        />
        <StatsCard
          label={t('pharmacist.dashboard.totalConsultations')}
          value={consultations ? completed.length : '—'}
          icon={PhoneCall}
          color="emerald"
        />
        <StatsCard
          label={t('pharmacist.dashboard.averageRating')}
          value={rating.average === null ? '—' : '\u2066' + rating.average.toFixed(1) + ' / 5\u2069'}
          sublabel={consultations ? ratingInfo : undefined}
          icon={Star}
          color="amber"
        />
      </div>

      {!consultations && (
        <p role="status" className="text-sm text-[var(--text-secondary)]">
          {t(consultations === null ? 'pharmacist.reports.loadError' : 'common.loading')}
        </p>
      )}

      <Button onClick={() => navigate('/pharmacist/consultation')} icon={PhoneCall} className="w-fit">
        {t('pharmacist.sidebar.consultationRoom')}
      </Button>
    </div>
  );
};

export default PharmacistDashboard;
