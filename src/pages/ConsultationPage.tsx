import { normalizeFieldDigits } from '@/utils/digits';
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ClipboardList,
  PhoneCall,
  Sparkles,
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
  // Discard any unsent health information or open call when the account changes.
  const { user } = useAuth();
  return <ConsultationSession key={user?.uid || 'guest'} />;
};

const ConsultationSession: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, userProfile, customerProfile, loading } = useAuth();

  const [consent, setConsent] = useState(false);
  const [shareSummary, setShareSummary] = useState(false);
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

  const resetIntake = () => {
    setIntakeOpen(false);
    setPatientName('');
    setPatientAge('');
    setPatientProblem('');
    setConsent(false);
    setShareSummary(false);
  };

  const handleStartConsultation = () => {
    if (!user) {
      toast.error(t('account.call.signIn'));
      navigate('/login', { state: { from: { pathname: '/consultation' } } });
      return;
    }
    if (!userProfile || userProfile.uid !== user.uid || userProfile.disabled) {
      navigate('/unauthorized');
      return;
    }
    setPatientName(userProfile.displayName || user.displayName || '');
    setIntakeOpen(true);
  };

  const handleSubmitIntake = async (event: React.FormEvent) => {
    event.preventDefault();
    if (requesting || !user || userProfile?.uid !== user.uid || userProfile.disabled) return;
    if (!consent || !patientName.trim() || !isValidAge(patientAge) || !patientProblem.trim()) {
      toast.error(t('account.call.required'));
      return;
    }
    setRequesting(true);
    try {
      const skinSummary = shareSummary && customerProfile?.userId === user.uid
        ? {
            skinType: customerProfile.skinType || '',
            skinConcerns: customerProfile.skinConcerns || [],
            allergies: customerProfile.allergies || [],
          }
        : undefined;
      const cId = await requestConsultation(user.uid, skinSummary, {
        name: patientName.trim(),
        age: Number(patientAge),
        problem: patientProblem.trim(),
      }, consent);
      setActiveConsultationId(cId);
      setInQueue(true);
      resetIntake();
      toast.success(t('toast.consultationRequested'));
    } catch {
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
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-xs font-semibold text-cream border border-white/15 w-fit">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t('account.call.eyebrow')}</span>
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-cream leading-tight">
            {t('consultation.title')}
          </h1>

          <p className="text-sm sm:text-base text-stone-200 leading-relaxed">
            {t('account.call.intro')}
          </p>

          <div className="grid w-full gap-3 rounded-2xl border border-white/20 bg-black/15 p-4 text-start text-sm leading-relaxed text-cream sm:p-5">
            <p>
              {t('account.call.terms')}{' '}
              <Link to="/contact" className="font-semibold underline underline-offset-4">{t('nav.contact')}</Link>
            </p>
            <p>{t('account.call.media')}</p>
            <p>
              {t('account.call.records')}{' '}
              <Link to="/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-4">
                {t('footer.privacyPolicy')}
              </Link>
            </p>
            <p className="border-t border-white/20 pt-3 font-medium">
              {t('legal.disclaimer')} {t('account.call.safety')}
            </p>
          </div>
          {!intakeOpen && (
            <Button
              size="lg"
              variant="cream"
              onClick={handleStartConsultation}
              disabled={loading || inQueue || inCall}
              loading={requesting}
              icon={PhoneCall}
              className="max-w-full font-bold shadow-xl"
            >
              {t('consultation.callPharmacist')}
            </Button>
          )}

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
                  <input onInput={e => normalizeFieldDigits(e.currentTarget)} required autoFocus maxLength={120} autoComplete="name" value={patientName} onChange={(e) => setPatientName(e.target.value)} className="h-12 min-w-0 rounded-xl border px-3 text-base font-normal outline-none focus:border-burgundy-primary focus:ring-2 focus:ring-burgundy-primary/15" />
                </label>
                <AgeField value={patientAge} onChange={setPatientAge} />
              </div>
              <label className="mt-4 flex flex-col gap-1.5 text-sm font-semibold">{t('shopUI.problem')}
                <textarea onInput={e => normalizeFieldDigits(e.currentTarget)} required autoComplete="off" rows={3} maxLength={2000} value={patientProblem} onChange={(e) => setPatientProblem(e.target.value)} className="resize-y rounded-xl border px-3 py-2 text-base font-normal outline-none focus:border-burgundy-primary focus:ring-2 focus:ring-burgundy-primary/15" />
              </label>
              <div className="mt-4 grid gap-2 text-sm leading-relaxed">
                {customerProfile?.userId && customerProfile.userId === user?.uid && (
                  <label className="flex min-h-11 items-start gap-3">
                    <input type="checkbox" checked={shareSummary} onChange={event => setShareSummary(event.target.checked)}
                      className="mt-0.5 size-5 shrink-0 accent-burgundy-primary" />
                    {t('account.call.summary')}
                  </label>
                )}
                <label className="flex min-h-11 items-start gap-3">
                  <input type="checkbox" required checked={consent} onChange={event => setConsent(event.target.checked)}
                    className="mt-0.5 size-5 shrink-0 accent-burgundy-primary" />
                  {t('account.call.consent')}
                </label>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button type="submit" disabled={!consent} loading={requesting} className="min-h-11 flex-1 font-semibold sm:flex-none">{t('shopUI.send')}</Button>
                <Button type="button" variant="ghost" className="min-h-11" disabled={requesting} onClick={resetIntake}>{t('shopUI.cancel')}</Button>
              </div>
            </form>
          )}
        </div>
      </div>

      <section className="mx-auto max-w-4xl">
        <h2 className="mb-6 text-center font-serif text-2xl font-bold sm:text-3xl">
          {t('consultation.howItWorks')}
        </h2>
        <ol className="grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map(index => (
            <li key={index} className="rounded-2xl border bg-[var(--bg-surface)] p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-cream font-semibold text-burgundy-primary">
                  {index + 1}
                </span>
                <h3 className="font-serif text-lg font-bold">{t(`account.call.steps.${index}.title`)}</h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">{t(`account.call.steps.${index}.text`)}</p>
            </li>
          ))}
        </ol>
      </section>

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
