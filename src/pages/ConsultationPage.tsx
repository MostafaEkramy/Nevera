import { normalizeFieldDigits } from '@/utils/digits';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ClipboardList,
  PhoneCall,
  Sparkles,
  ShieldCheck,
  Award,
  Heart,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { requestConsultation } from '@/services/consultations';
import type { Consultation } from '@/types';
import Button from '@/components/ui/Button';
import AgeField from '@/components/consultation/AgeField';
import { isValidAge } from '@/utils/ageInput';
import ConsultationQueue from '@/components/consultation/ConsultationQueue';
import RatingDialog from '@/components/consultation/RatingDialog';
import { canRateConsultation } from '@/utils/consultationRating';
import toast from 'react-hot-toast';

const AudioCallInterface = React.lazy(() => import('@/components/consultation/AudioCallInterface'));

export const ConsultationPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, userProfile, customerProfile } = useAuth();

  const [activeConsultationId, setActiveConsultationId] = useState<string | null>(null);
  const [activeConsultation, setActiveConsultation] = useState<Consultation | null>(null);
  const [ratingSession, setRatingSession] = useState<Pick<Consultation, 'id' | 'customerId' | 'pharmacistName'> | null>(null);
  const [inQueue, setInQueue] = useState<boolean>(false);
  const [inCall, setInCall] = useState<boolean>(false);
  const [requesting, setRequesting] = useState<boolean>(false);
  const [intakeOpen, setIntakeOpen] = useState(false);
  const [patientName, setPatientName] = useState('');
  const [patientAge, setPatientAge] = useState('');
  const [patientProblem, setPatientProblem] = useState('');

  const handleStartConsultation = () => {
    if (!user) {
      toast.error(t('consultation.loginToConsult'));
      navigate('/login');
      return;
    }
    setPatientName(userProfile?.displayName || user.displayName || '');
    setIntakeOpen(true);
  };

  const handleSubmitIntake = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || !patientName.trim() || !isValidAge(patientAge) || !patientProblem.trim()) return;
    setRequesting(true);
    try {
      const skinSummary = customerProfile
        ? {
            skinType: customerProfile.skinType || 'normal',
            skinConcerns: customerProfile.skinConcerns || [],
            allergies: customerProfile.allergies || [],
          }
        : undefined;
      const cId = await requestConsultation(user.uid, skinSummary, {
        name: patientName.trim(),
        age: Number(patientAge),
        problem: patientProblem.trim(),
      });
      setActiveConsultationId(cId);
      setInQueue(true);
      setIntakeOpen(false);
      toast.success(t('toast.consultationRequested'));
    } catch (err) {
      console.error('Failed to initiate consultation request:', err);
      toast.error(t('common.errorMessage'));
    } finally {
      setRequesting(false);
    }
  };

  const handleConnected = (consultation: Consultation) => {
    setInQueue(false);
    setActiveConsultation(consultation);
    setInCall(true);
  };

  const handleCancelled = () => {
    setInQueue(false);
    setActiveConsultationId(null);
  };

  const handleCallEnded = (status: 'ended' | 'cancelled' | 'error') => {
    if (status === 'error') {
      toast.error(t('common.errorMessage'));
      return;
    }
    setInCall(false);
    setActiveConsultationId(null);
    setActiveConsultation(null);
    if (status === 'ended' && activeConsultation && user &&
      canRateConsultation({ ...activeConsultation, status }, user.uid)) {
      const { id, customerId, pharmacistName } = activeConsultation;
      setRatingSession({ id, customerId, pharmacistName });
    } else {
      toast.success(t('toast.consultationEnded'));
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-start">
      {/* Hero Header Card */}
      <div className="relative mx-auto max-w-4xl rounded-3xl overflow-hidden bg-gradient-to-br from-[#3D0024] via-[#5C0039] to-[#250016] text-white px-5 py-9 sm:p-12 mb-12 shadow-2xl">
        <div className="absolute top-0 end-0 w-96 h-96 rounded-full bg-burgundy-rose/20 blur-3xl pointer-events-none" />

        <div className="mx-auto max-w-2xl flex flex-col items-center text-center gap-5 relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-xs font-semibold text-burgundy-rose border border-white/15 w-fit">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t('shopUI.consult')}</span>
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-cream leading-tight">
            {t('consultation.title')}
          </h1>

          <p className="text-sm sm:text-base text-stone-200 leading-relaxed">
            {t('consultation.description')}
          </p>

          <div className="pt-2">
            <Button
              size="lg"
              variant="cream"
              onClick={handleStartConsultation}
              loading={requesting}
              icon={PhoneCall}
              style={{ color: '#4A002D', backgroundColor: '#FFF9F0' }}
              className="btn-cream !bg-[#FFF9F0] !text-[#4A002D] hover:!bg-white font-bold px-8 shadow-xl text-base"
            >
              {t('consultation.callPharmacist')}
            </Button>
            <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-cream/90">{t('legal.disclaimer')}</p>
          </div>

          {intakeOpen && (
            <form onSubmit={handleSubmitIntake} className="w-full max-w-xl rounded-2xl bg-white p-4 text-start text-burgundy-deep shadow-xl sm:p-6">
              <h2 className="mb-5 flex items-center gap-3 border-b border-[var(--border-subtle)] pb-4 font-serif text-xl font-bold">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-cream text-burgundy-primary">
                  <ClipboardList aria-hidden="true" className="size-5" />
                </span>
                {t('shopUI.patient')}
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_minmax(12rem,0.8fr)]">
                <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold">{t('shopUI.name')}
                  <input onInput={e => normalizeFieldDigits(e.currentTarget)} required maxLength={120} autoComplete="name" value={patientName} onChange={(e) => setPatientName(e.target.value)} className="h-12 min-w-0 rounded-xl border px-3 text-base font-normal outline-none focus:border-burgundy-primary focus:ring-2 focus:ring-burgundy-primary/15" />
                </label>
                <AgeField value={patientAge} onChange={setPatientAge} />
              </div>
              <label className="mt-4 flex flex-col gap-1.5 text-sm font-semibold">{t('shopUI.problem')}
                <textarea onInput={e => normalizeFieldDigits(e.currentTarget)} required rows={3} maxLength={2000} value={patientProblem} onChange={(e) => setPatientProblem(e.target.value)} className="resize-y rounded-xl border px-3 py-2 text-base font-normal outline-none focus:border-burgundy-primary focus:ring-2 focus:ring-burgundy-primary/15" />
              </label>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button type="submit" loading={requesting} className="min-h-11 flex-1 font-semibold sm:flex-none">{t('shopUI.send')}</Button>
                <Button type="button" variant="ghost" className="min-h-11" onClick={() => setIntakeOpen(false)}>{t('shopUI.cancel')}</Button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* How it works 3-step grid */}
      <div className="mb-20">
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mb-8 text-center">
          {t('consultation.howItWorks')}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="p-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col gap-4 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-burgundy-primary/10 text-burgundy-primary dark:text-cream flex items-center justify-center font-bold text-lg">
              1
            </div>
            <h3 className="font-serif text-lg font-bold text-[var(--text-primary)]">
              {t('consultation.steps.0.title')}
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
              {t('consultation.steps.0.desc')}
            </p>
          </div>

          <div className="p-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col gap-4 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-burgundy-primary/10 text-burgundy-primary dark:text-cream flex items-center justify-center font-bold text-lg">
              2
            </div>
            <h3 className="font-serif text-lg font-bold text-[var(--text-primary)]">
              {t('consultation.steps.1.title')}
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
              {t('consultation.steps.1.desc')}
            </p>
          </div>

          <div className="p-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col gap-4 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-burgundy-primary/10 text-burgundy-primary dark:text-cream flex items-center justify-center font-bold text-lg">
              3
            </div>
            <h3 className="font-serif text-lg font-bold text-[var(--text-primary)]">
              {t('consultation.steps.2.title')}
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
              {t('consultation.steps.2.desc')}
            </p>
          </div>
        </div>
      </div>

      {/* Benefits Section */}
      <div className="p-8 sm:p-12 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm">
        <h2 className="font-serif text-2xl font-bold text-[var(--text-primary)] mb-8">
          {t('consultation.benefits.title')}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-burgundy-primary dark:text-cream font-semibold text-sm">
              <Award className="w-4 h-4" />
              <h4>{t('consultation.benefits.items.0.title')}</h4>
            </div>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              {t('consultation.benefits.items.0.desc')}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-burgundy-primary dark:text-cream font-semibold text-sm">
              <Heart className="w-4 h-4" />
              <h4>{t('consultation.benefits.items.1.title')}</h4>
            </div>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              {t('consultation.benefits.items.1.desc')}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-burgundy-primary dark:text-cream font-semibold text-sm">
              <Sparkles className="w-4 h-4" />
              <h4>{t('consultation.benefits.items.2.title')}</h4>
            </div>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              {t('consultation.benefits.items.2.desc')}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-burgundy-primary dark:text-cream font-semibold text-sm">
              <ShieldCheck className="w-4 h-4" />
              <h4>{t('consultation.benefits.items.3.title')}</h4>
            </div>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              {t('consultation.benefits.items.3.desc')}
            </p>
          </div>
        </div>
      </div>

      {ratingSession && ratingSession.customerId === user?.uid && (
        <RatingDialog key={ratingSession.id} sessionId={ratingSession.id} pharmacistName={ratingSession.pharmacistName}
          onClose={() => setRatingSession(null)} />
      )}
      {inQueue && activeConsultationId && (
        <ConsultationQueue
          consultationId={activeConsultationId}
          onConnected={handleConnected}
          onCancelled={handleCancelled}
        />
      )}

      {/* Live Audio Call Modal Overlay with 3D Avatar */}
      {inCall && activeConsultation && (
        <AudioCallInterface
          key={activeConsultation.id}
          consultation={activeConsultation}
          role="caller"
          onCallEnded={handleCallEnded}
        />
      )}
    </div>
  );
};

export default ConsultationPage;
