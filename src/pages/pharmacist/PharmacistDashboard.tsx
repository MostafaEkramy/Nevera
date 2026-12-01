import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import {
  Video,
  Calendar,
  Clock,
  Sparkles,
  ClipboardList,
  CheckCircle,
  Activity,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  setPharmacistAvailability,
  subscribeToPharmacistIncoming,
  acceptConsultation,
  rejectConsultation,
  getConsultationHistory,
} from '@/services/consultations';
import type { PharmacistAvailability, Consultation } from '@/types';
import AvailabilityToggle from '@/components/pharmacist/AvailabilityToggle';
import IncomingCallNotification from '@/components/consultation/IncomingCallNotification';
import StatsCard from '@/components/admin/StatsCard';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

export const PharmacistDashboard: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, userProfile, pharmacistProfile } = useAuth();

  const [availability, setAvailability] = useState<PharmacistAvailability>('available');
  const [incomingCall, setIncomingCall] = useState<Consultation | null>(null);
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) return;

    // Listen for incoming ringing consultation requests
    const unsubscribe = subscribeToPharmacistIncoming(user.uid, (call) => {
      setIncomingCall(call);
    });

    // Fetch history
    getConsultationHistory(user.uid, 'pharmacist').then(setConsultations);

    return () => unsubscribe();
  }, [user]);

  const handleAvailabilityChange = async (newStatus: PharmacistAvailability) => {
    if (!user) return;
    setLoading(true);
    try {
      await setPharmacistAvailability(user.uid, newStatus);
      setAvailability(newStatus);
      toast.success(`Status updated to ${newStatus}`);
    } catch {
      toast.error(t('common.errorMessage'));
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptCall = async (consultationId: string) => {
    try {
      await acceptConsultation(consultationId);
      setIncomingCall(null);
      navigate('/pharmacist/consultation', { state: { consultationId } });
    } catch (e) {
      console.error('Accept call error:', e);
    }
  };

  const handleRejectCall = async (consultationId: string) => {
    if (!user) return;
    try {
      await rejectConsultation(consultationId, user.uid);
      setIncomingCall(null);
      toast('Call passed to next available pharmacist');
    } catch (e) {
      console.error('Reject call error:', e);
    }
  };

  const todayCount = consultations.filter((c) => {
    const today = new Date().toDateString();
    return new Date(c.startedAt).toDateString() === today;
  }).length;

  return (
    <div className="flex flex-col gap-8 text-start">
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

      {/* Floating Incoming Ringing Call Notification */}
      {incomingCall && (
        <IncomingCallNotification
          consultation={incomingCall}
          onAccept={handleAcceptCall}
          onReject={handleRejectCall}
        />
      )}
    </div>
  );
};

export default PharmacistDashboard;
