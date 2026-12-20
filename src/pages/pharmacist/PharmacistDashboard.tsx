import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import {
  PhoneCall,
  Calendar,
  Star,
  ClipboardList,
  ChevronRight,
  AlertCircle,
  Phone,
  PhoneOff,
  User,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  subscribeToPharmacistProfile,
  subscribeToPharmacistPresence,
  subscribeToPharmacistIncoming,
  subscribeToWaitingQueue,
  acceptConsultation,
  rejectConsultation,
} from '@/services/consultations';
import type { PharmacistAvailability, Consultation } from '@/types';
import { summarizeRatings } from '@/utils/consultationRating';
import StatsCard from '@/components/admin/StatsCard';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

export const PharmacistDashboard: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, userProfile, pharmacistProfile } = useAuth();

  const [availability, setAvailability] = useState<PharmacistAvailability>(
    pharmacistProfile?.availability || 'offline'
  );
  const [isOnline, setIsOnline] = useState(false);
  const [ringingCall, setRingingCall] = useState<Consultation | null>(null);
  const [waitingQueue, setWaitingQueue] = useState<Consultation[]>([]);
  const [consultations, setConsultations] = useState<Consultation[] | null>();
  const [today, setToday] = useState(() => new Date().toDateString());

  useEffect(() => {
    if (!user) return;

    // Sync REAL availability from Firestore
    const unsubscribeProfile = subscribeToPharmacistProfile(user.uid, (prof) => {
      if (prof?.availability) {
        setAvailability(prof.availability);
      } else {
        setAvailability('offline');
      }
    });
    const unsubscribePresence = subscribeToPharmacistPresence(user.uid, setIsOnline);

    // Listen to ringing call for this pharmacist AND waiting queue
    const unsubIncoming = subscribeToPharmacistIncoming(user.uid, setRingingCall, sessions => {
      setToday(new Date().toDateString());
      setConsultations(sessions);
    });
    const unsubWaiting = subscribeToWaitingQueue(setWaitingQueue);

    return () => {
      unsubscribeProfile();
      unsubscribePresence();
      unsubIncoming();
      unsubWaiting();
    };
  }, [user]);

  const handleAccept = async (consultationId: string) => {
    if (!user) return;
    try {
      const displayName = userProfile?.displayName || user.displayName || 'Licensed Pharmacist';
      await acceptConsultation(consultationId, user.uid, displayName);
      navigate('/pharmacist/consultation', { state: { consultationId } });
    } catch (e) {
      console.error('Accept call error:', e);
      toast.error(t('common.errorMessage'));
    }
  };

  const handleReject = async (consultationId: string) => {
    if (!user) return;
    try {
      await rejectConsultation(consultationId, user.uid);
      toast(t('pharmacist.consultation.passed'));
    } catch (e) {
      console.error('Reject call error:', e);
    }
  };

  const completed = (consultations ?? []).filter(session => session.status === 'ended' && session.pharmacistId === user?.uid);
  const pending = completed.filter(session => !session.pharmacistReport).length;
  const todayCount = completed.filter(c => new Date(c.startedAt).toDateString() === today).length;
  const rating = summarizeRatings(consultations ?? [], user?.uid ?? '');
  const ratingInfo = rating.count
    ? t('pharmacist.dashboard.ratingCount', { total: rating.count })
    : t('pharmacist.dashboard.noRatings');

  const liveCalls = [
    ...(ringingCall ? [ringingCall] : []),
    ...waitingQueue.filter((w) => w.id !== ringingCall?.id),
  ];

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

      {/* Live Incoming / Waiting Calls Queue Section */}
      {liveCalls.length > 0 && (
        <div className="rounded-3xl border-2 border-emerald-500/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-5 sm:p-6 shadow-md flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
              <h3 className="font-serif text-lg font-bold">
                {t('pharmacist.consultation.queue', { total: liveCalls.length })}
              </h3>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            {liveCalls.map((call) => (
              <div
                key={call.id}
                className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-burgundy-primary text-white flex items-center justify-center shrink-0">
                    <User className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-serif text-sm font-bold text-[var(--text-primary)]">
                      {call.customerIntake?.name || (call.customerName !== 'Client' && call.customerName) || t('admin.consultations.patient')}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {t(call.status === 'ringing' ? 'pharmacist.consultation.ringing' : 'pharmacist.consultation.waiting')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {call.status === 'ringing' && (
                    <Button
                      size="sm"
                      variant="danger"
                      icon={PhoneOff}
                      onClick={() => handleReject(call.id)}
                    >
                      {t('pharmacist.consultation.reject')}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="primary"
                    icon={Phone}
                    onClick={() => handleAccept(call.id)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    {t('pharmacist.consultation.accept')}
                  </Button>
                </div>
              </div>
            ))}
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

      {consultations ? (
        <section className="rounded-3xl border bg-[var(--bg-surface)] p-5 shadow-sm sm:p-7">
          <h2 className="flex items-center gap-2 font-serif text-xl font-bold">
            <ClipboardList aria-hidden="true" className="size-5 text-burgundy-primary" />
            {t('pharmacist.sidebar.reports')}
          </h2>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            {t(pending ? 'pharmacist.reports.hint' : 'pharmacist.reports.clear')}
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {(['pending', 'submitted'] as const).map(status => (
              <Link key={status} to={status === 'pending' ? '/pharmacist/reports' : '/pharmacist/reports?status=submitted'}
                className="flex items-center gap-3 rounded-2xl bg-[var(--bg-muted)]/60 p-4 text-sm font-semibold hover:bg-[var(--bg-muted)]">
                <span className="grid min-w-9 place-items-center rounded-xl bg-burgundy-primary px-2 py-1.5 text-base text-white tabular-nums">
                  {status === 'pending' ? pending : completed.length - pending}
                </span>
                {t(`pharmacist.reports.${status}`)}
                <ChevronRight aria-hidden="true" className="rtl-flip ms-auto size-4" />
              </Link>
            ))}
          </div>
        </section>
      ) : (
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
