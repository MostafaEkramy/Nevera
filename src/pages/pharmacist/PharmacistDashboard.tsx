import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import {
  Video,
  Calendar,
  Sparkles,
  ClipboardList,
  AlertCircle,
  PhoneCall,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  setPharmacistAvailability,
  subscribeToPharmacistProfile,
  tryClaimWaitingConsultation,
  getConsultationHistory,
} from '@/services/consultations';
import type { PharmacistAvailability, Consultation } from '@/types';
import AvailabilityToggle from '@/components/pharmacist/AvailabilityToggle';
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
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) return;

    // Sync REAL availability from Firestore instead of assuming 'available'
    const unsubscribeProfile = subscribeToPharmacistProfile(user.uid, (prof) => {
      if (prof?.availability) {
        setAvailability(prof.availability);
      } else {
        setAvailability('offline');
      }
    });

    // Fetch history
    getConsultationHistory(user.uid, 'pharmacist').then(setConsultations);

    return () => unsubscribeProfile();
  }, [user]);

  const handleAvailabilityChange = async (newStatus: PharmacistAvailability) => {
    if (!user) return;
    setLoading(true);
    try {
      await setPharmacistAvailability(user.uid, newStatus);
      setAvailability(newStatus);
      toast.success(`Status updated to ${newStatus}`);

      if (newStatus === 'available') {
        const displayName = userProfile?.displayName || user.displayName || 'Licensed Pharmacist';
        await tryClaimWaitingConsultation(user.uid, displayName);
      }
    } catch {
      toast.error(t('common.errorMessage'));
    } finally {
      setLoading(false);
    }
  };

  const todayCount = consultations.filter((c) => {
    const today = new Date().toDateString();
    return new Date(c.startedAt).toDateString() === today;
  }).length;

  return (
    <div className="flex flex-col gap-8 text-start">
      {/* Offline Warning Banner so pharmacist always knows why calls wouldn't arrive */}
      {availability !== 'available' && (
        <div className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                {availability === 'offline'
                  ? 'أنت غير متصل حالياً (Offline) — لن تصلك مكالمات العملاء'
                  : 'حالتك الآن مشغول (Busy) — لن تصلك مكالمات جديدة'}
              </h3>
              <p className="text-xs text-amber-700 dark:text-amber-300/80 mt-0.5">
                قم بتفعيل حالة &quot;Available / متاح&quot; لاستقبال طلبات الاستشارة الحية تلقائياً.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            loading={loading}
            onClick={() => handleAvailabilityChange('available')}
            icon={PhoneCall}
            className="bg-emerald-600 hover:bg-emerald-700 text-white shrink-0"
          >
            تفعيل متاح الآن / Go Available
          </Button>
        </div>
      )}

      {/* Welcome & Availability Banner */}
      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-burgundy-muted dark:text-burgundy-rose block mb-1">
            Certified Clinical Portal
          </span>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            {t('pharmacist.dashboard.welcome')},{' '}
            {userProfile?.displayName || 'Dr. Pharmacist'}
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            License: {pharmacistProfile?.licenseNumber || 'Active'} • {pharmacistProfile?.specialization}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          <span className="text-xs font-bold text-[var(--text-secondary)]">
            {t('pharmacist.availability.title')}:
          </span>
          <AvailabilityToggle
            currentStatus={availability}
            onChange={handleAvailabilityChange}
            loading={loading}
          />
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <StatsCard
          label={t('pharmacist.dashboard.todayConsultations')}
          value={todayCount}
          icon={Calendar}
          color="burgundy"
        />
        <StatsCard
          label={t('pharmacist.dashboard.totalConsultations')}
          value={consultations.length}
          icon={Video}
          color="emerald"
        />
        <StatsCard
          label={t('pharmacist.dashboard.averageRating')}
          value="4.9 / 5"
          icon={Sparkles}
          color="amber"
        />
      </div>

      {/* Quick Launch Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm flex flex-col justify-between gap-4">
          <div>
            <h3 className="font-serif text-lg font-bold text-[var(--text-primary)] mb-1">
              {t('pharmacist.sidebar.consultationRoom')}
            </h3>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Open the WebRTC video/audio consultation interface to manage live patient cases with your 3D avatar.
            </p>
          </div>
          <Button
            onClick={() => navigate('/pharmacist/consultation')}
            icon={Video}
            className="w-fit"
          >
            Launch Room
          </Button>
        </div>

        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm flex flex-col justify-between gap-4">
          <div>
            <h3 className="font-serif text-lg font-bold text-[var(--text-primary)] mb-1">
              {t('pharmacist.sidebar.routines')}
            </h3>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Assemble personalized morning and evening product regimens and assign them directly to customer accounts.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => navigate('/pharmacist/routines')}
            icon={ClipboardList}
            className="w-fit"
          >
            Build Routine
          </Button>
        </div>
      </div>
    </div>
  );
};

export default PharmacistDashboard;
