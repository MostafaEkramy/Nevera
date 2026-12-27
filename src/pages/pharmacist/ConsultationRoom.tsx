import { normalizeFieldDigits } from '@/utils/digits';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Sparkles,
  Plus,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  addConsultationNotes,
  subscribeToConsultation,
  subscribeToActiveConsultations,
  getActiveDoctors,
  bookDoctorReferral,
} from '@/services/consultations';
import { catalogIndex } from '@/services/catalog';
import type { Consultation, CustomerProfile, Doctor, Product } from '@/types';
import CustomerInfo from '@/components/pharmacist/CustomerInfo';
import ConsultationNotes from '@/components/pharmacist/ConsultationNotes';
import ConsultationReportForm from '@/components/pharmacist/ConsultationReportForm';
import PharmacistAvatar from '@/components/avatar/PharmacistAvatar';
import AvatarModelSelect from '@/components/avatar/AvatarModelSelect';
import { isPharmacistModel, type PharmacistModel } from '@/utils/pharmacistAvatar';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

const AudioCallInterface = React.lazy(() => import('@/components/consultation/AudioCallInterface'));

function currentLocalMinute() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export const ConsultationRoom: React.FC = () => {
  const { state } = useLocation();
  const { user } = useAuth();
  const sessionId = (state as { consultationId?: string } | null)?.consultationId;
  // Changing patients must also clear unsaved notes, products and referral fields.
  return <SessionRoom key={JSON.stringify([user?.uid, sessionId])} initialConsultationId={sessionId} />;
};

function SessionRoom({ initialConsultationId }: { initialConsultationId?: string }) {
  const { t, i18n } = useTranslation();
  const ar = i18n.language === 'ar';
  const referralRequested = useLocation().state?.referral === true;
  const referralPanel = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { user, userProfile } = useAuth();
  const preferenceKey = user && `nevera.pharmacistModel.${user.uid}`;
  const savedModel = useMemo(() => {
    try {
      const saved = preferenceKey && localStorage.getItem(preferenceKey);
      if (isPharmacistModel(saved)) return saved;
    } catch { /* Storage may be disabled on this device. */ }
    return 'male';
  }, [preferenceKey]);
  const [choice, setChoice] = useState<{ key: string; model: PharmacistModel } | null>(null);
  const avatarModel = choice && choice.key === preferenceKey ? choice.model : savedModel;
  const chooseAvatar = (model: PharmacistModel) => {
    if (!preferenceKey) return;
    setChoice({ key: preferenceKey, model });
    try { localStorage.setItem(preferenceKey, model); } catch { /* The in-call choice still applies. */ }
  };

  const [recoveredId, setRecoveredId] = useState<string>();
  const resolvedConsultationId = initialConsultationId ?? recoveredId;
  const reportPanel = useRef<HTMLElement>(null);
  const [loaded, setActiveConsultation] = useState<Consultation | null>(null);
  const activeConsultation = loaded && loaded.id === resolvedConsultationId && loaded.pharmacistId === user?.uid ? loaded : null;
  const [storeProducts, setStoreProducts] = useState<Product[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [recommendedProducts, setRecommendedProducts] = useState<Product[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [doctorId, setDoctorId] = useState('');
  const [referralReason, setReferralReason] = useState('');
  const [appointmentAt, setAppointmentAt] = useState('');
  const [minimumAppointment, setMinimumAppointment] = useState(currentLocalMinute);
  const [bookingReferral, setBookingReferral] = useState(false);

  useEffect(() => {
    if (!user || initialConsultationId) return;
    return subscribeToActiveConsultations(user.uid, sessions => {
      const live = sessions.find(s => s.status === 'inCall');
      if (live) setRecoveredId(live.id);
    });
  }, [user, initialConsultationId]);

  useEffect(() => {
    let current = true;
    catalogIndex().then(items => { if (current) setStoreProducts(items); })
      .catch(() => { if (current) toast.error(t('catalog.unavailable')); });
    return () => { current = false; };
  }, [t]);

  useEffect(() => {
    if (!resolvedConsultationId || !user) return;
    return subscribeToConsultation(resolvedConsultationId, data => {
      setActiveConsultation(data.pharmacistId === user.uid ? data : null);
    }, () => {
      setActiveConsultation(null);
      setRecoveredId(undefined);
      setReferralReason('');
      setAppointmentAt('');
      setDoctorId('');
    });
  }, [resolvedConsultationId, user]);

  useEffect(() => {
    if (activeConsultation?.status === 'ended') {
      const panel = referralRequested ? referralPanel : reportPanel;
      panel.current?.focus({ preventScroll: true });
      panel.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }, [activeConsultation?.status, activeConsultation?.id, referralRequested]);

  useEffect(() => {
    if (activeConsultation?.status !== 'ended') return;
    getActiveDoctors().then(setDoctors).catch(() => {
      toast.error(t('common.errorMessage'));
    });
  }, [activeConsultation?.status, t]);

  // Read patient skin summary directly from the assigned consultation (least-privilege)
  const customerProfile: CustomerProfile | null = activeConsultation?.customerSkinSummary
    ? {
        userId: activeConsultation.customerId,
        skinType: activeConsultation.customerSkinSummary.skinType,
        skinConcerns: activeConsultation.customerSkinSummary.skinConcerns,
        allergies: activeConsultation.customerSkinSummary.allergies,
      }
    : null;

  const handleSaveNotes = async (notes: string) => {
    if (!activeConsultation) return;
    try {
      await addConsultationNotes(activeConsultation.id, notes);
      toast.success(t('pharmacist.consultation.savedNotes'));
    } catch {
      toast.error(t('common.errorMessage'));
    }
  };

  const handleBookReferral = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeConsultation || !user || !doctorId || !referralReason.trim() || !appointmentAt) return;
    const doctor = doctors.find((item) => item.id === doctorId);
    if (!doctor || bookingReferral) return;
    if (!(new Date(appointmentAt).getTime() > Date.now())) {
      toast.error(ar ? 'اختر موعدًا في المستقبل.' : 'Select a future appointment time.');
      return;
    }
    setBookingReferral(true);
    try {
      await bookDoctorReferral(
        activeConsultation,
        user.uid,
        userProfile?.displayName || user.displayName || 'Licensed Pharmacist',
        doctor,
        referralReason,
        new Date(appointmentAt).toISOString()
      );
      toast.success(doctor.hasAccount
        ? (ar ? 'أُرسلت الإحالة للطبيب والإدارة.' : 'Referral sent to the doctor and administration.')
        : (ar ? 'أُرسلت الإحالة للإدارة.' : 'Referral sent to administration.'));
      setReferralReason('');
      setAppointmentAt('');
    } catch {
      toast.error(ar ? 'تعذّر حجز الكشف.' : 'Could not send this referral.');
    } finally {
      setBookingReferral(false);
    }
  };

  const handleAddRecommendation = (product: Product) => {
    if (!recommendedProducts.some((p) => p.id === product.id)) {
      setRecommendedProducts([...recommendedProducts, product]);
      toast.success(`${product.name} added to recommendations`);
    }
  };

  const filteredProducts = storeProducts.filter((p) =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex flex-col gap-8 text-start">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            {t('pharmacist.sidebar.consultationRoom')}
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            {t('pharmacist.consultation.roomIntro')}
          </p>
        </div>

      </div>

      {activeConsultation?.status === 'ended' && (
        <section ref={reportPanel} tabIndex={-1} aria-label={t('admin.consultations.report')}
          className="scroll-mt-20 rounded-3xl border bg-[var(--bg-surface)] p-5 shadow-sm outline-none sm:p-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b pb-4">
            <div>
              <p className="text-sm font-bold text-burgundy-primary dark:text-cream">{t('toast.consultationEnded')}</p>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                {t(activeConsultation.pharmacistReport ? 'pharmacist.reports.sent' : 'pharmacist.reports.afterCall')}
              </p>
            </div>
            <Button variant="ghost" onClick={() => navigate(activeConsultation.pharmacistReport ? '/pharmacist/history?status=submitted' : '/pharmacist/history?status=pending')}>
              {t(activeConsultation.pharmacistReport ? 'pharmacist.sidebar.history' : 'pharmacist.reports.later')}
            </Button>
          </div>
          <ConsultationReportForm
            key={activeConsultation.id + (activeConsultation.pharmacistReport?.updatedAt ?? '')}
            session={activeConsultation}
          />
        </section>
      )}

      {activeConsultation?.status === 'ended' && (
        <div ref={referralPanel} tabIndex={-1} className="scroll-mt-20 outline-none">
          {!activeConsultation.doctorAppointmentId && (
            <form onSubmit={handleBookReferral} className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm">
              <h3 className="font-serif text-lg font-bold text-[var(--text-primary)]">{t('pharmacist.reports.referral')}</h3>
              <p className="mb-4 mt-1 text-xs text-[var(--text-muted)]">{ar ? 'اختر الطبيب واكتب سبب الكشف ليصله مع اسم المريض والموعد المطلوب.' : 'The doctor receives the patient name, referral reason and requested time.'}</p>
              <label className="mb-3 flex flex-col gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">{ar ? 'الطبيب' : 'Doctor'}
                <select required value={doctorId} onChange={(e) => setDoctorId(e.target.value)} className="h-11 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]">
                  <option value="">{ar ? 'اختر الطبيب' : 'Select a doctor'}</option>
                  {doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name} · {doctor.specialty}{!doctor.hasAccount && (ar ? ' · عبر الإدارة' : ' · via admin')}</option>)}
                </select>
              </label>
              {doctors.some(d => d.id === doctorId && !d.hasAccount) && <p className="mb-3 text-sm text-amber-800">
                {ar ? 'هذا الطبيب ليس لديه حساب بعد. ستتابع الإدارة الحجز لحين ربط الحساب.' : 'This doctor has no login yet. Administration will receive the request until an account is linked.'}
              </p>}
              <label className="mb-3 flex flex-col gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">{ar ? 'سبب الإحالة' : 'Referral reason'}
                <textarea onInput={e => normalizeFieldDigits(e.currentTarget)} required rows={3} maxLength={2000} value={referralReason} onChange={(e) => setReferralReason(e.target.value)} className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-3 text-sm font-normal text-[var(--text-primary)]" />
              </label>
              <label className="mb-4 flex flex-col gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">{ar ? 'موعد الكشف المطلوب' : 'Requested appointment time'}
                <input required lang="en-GB" dir="ltr" type="datetime-local" min={minimumAppointment} onFocus={() => setMinimumAppointment(currentLocalMinute())} value={appointmentAt} onChange={(e) => setAppointmentAt(e.target.value)} className="h-11 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]" />
              </label>
              <Button type="submit" loading={bookingReferral} disabled={doctors.length === 0}>{ar ? 'إرسال طلب الكشف' : 'Submit doctor booking'}</Button>
              {doctors.length === 0 && <p className="mt-3 text-xs text-[var(--text-muted)]">{ar ? 'لا يوجد أطباء متاحون الآن.' : 'No active doctors are listed yet.'}</p>}
            </form>
          )}
          {activeConsultation.doctorAppointmentId && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm font-semibold text-emerald-800">{ar ? 'تم إرسال طلب الكشف لهذه الجلسة.' : 'Referral submitted for this session.'}</div>
          )}
        </div>
      )}

      {/* Main Consultation Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: 3D Avatar Preview or Call Session */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          {activeConsultation?.status !== 'inCall' && (
            <>
              <AvatarModelSelect value={avatarModel} onChange={chooseAvatar} />
              <div className="w-full aspect-[16/10] min-h-[280px] sm:min-h-[380px] rounded-3xl overflow-hidden shadow-xl border border-[var(--border-subtle)]">
                <PharmacistAvatar model={avatarModel} pharmacistName={userProfile?.displayName || user?.displayName || t('clinical.avatarLabel')} />
              </div>
            </>
          )}

          {/* Clinical Notes Editor */}
          {activeConsultation && <ConsultationNotes key={activeConsultation.id} initialNotes={activeConsultation.notes} onSave={handleSaveNotes} />}
        </div>

        {/* Right Column: Customer Info & Product Recommendation Tool */}
        <div className="flex flex-col gap-6">
          {/* Customer Skin Profile */}
          <CustomerInfo
            customerName={activeConsultation?.customerIntake?.name || activeConsultation?.customerName || t('pharmacist.consultation.noIncoming')}
            profile={customerProfile}
          />

          {activeConsultation?.status !== 'ended' && activeConsultation?.customerIntake && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-sm">
              <h4 className="font-serif text-sm font-bold text-[var(--text-primary)]">Patient intake</h4>
              <p className="mt-2 text-xs text-[var(--text-secondary)]">
                Name: {activeConsultation.customerIntake.name} · Age: {activeConsultation.customerIntake.age}
              </p>
              <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-[var(--text-muted)]">
                {activeConsultation.customerIntake.problem}
              </p>
            </div>
          )}

          {/* Search Store Products to Recommend */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex flex-col gap-4 shadow-sm">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-burgundy-primary dark:text-cream" />
              <h4 className="font-serif text-sm font-semibold text-[var(--text-primary)]">
                {t('pharmacist.consultation.recommend')}
              </h4>
            </div>

            <input
              type="text"
              onInput={e => normalizeFieldDigits(e.currentTarget)}
              placeholder={t('pharmacist.consultation.searchProducts')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full h-10 px-3.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
            />

            <div className="flex flex-col gap-2 max-h-60 overflow-y-auto">
              {filteredProducts.slice(0, 5).map((prod) => (
                <div
                  key={prod.id}
                  className="p-2.5 rounded-xl border border-[var(--border-subtle)] hover:border-burgundy-primary/40 flex items-center justify-between gap-2 text-xs transition-colors"
                >
                  <span className="font-medium truncate max-w-[170px]">
                    {prod.name}
                  </span>
                  <button
                    onClick={() => handleAddRecommendation(prod)}
                    className="p-1 rounded-lg bg-burgundy-primary/10 text-burgundy-primary hover:bg-burgundy-primary hover:text-white transition-colors"
                    title="Recommend"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {recommendedProducts.length > 0 && (
              <div className="pt-3 border-t border-[var(--border-subtle)]">
                <span className="text-[11px] font-bold text-[var(--text-muted)] uppercase block mb-1.5">
                  Selected Recommendations:
                </span>
                <div className="flex flex-wrap gap-1">
                  {recommendedProducts.map((p) => (
                    <span
                      key={p.id}
                      className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold"
                    >
                      {p.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Active Call Overlay if live call active */}
      {activeConsultation && activeConsultation.status === 'inCall' && (
        <AudioCallInterface
          key={activeConsultation.id}
          consultation={activeConsultation}
          role="callee"
          avatarModel={avatarModel}
          onAvatarModelChange={chooseAvatar}
          onCallEnded={status => {
            if (status === 'error') {
              toast.error(t('common.errorMessage'));
              return;
            }
            setActiveConsultation(current => {
              if (current?.id !== activeConsultation.id) return current;
              return status === 'ended' ? { ...current, status } : null;
            });
          }}
        />
      )}
    </div>
  );
}

export default ConsultationRoom;
