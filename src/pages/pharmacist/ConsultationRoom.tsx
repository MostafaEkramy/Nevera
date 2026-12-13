import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '@/services/firebase';
import {
  Sparkles,
  Plus,
  ClipboardList,
  Phone,
  PhoneOff,
  User,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  addConsultationNotes,
  subscribeToConsultation,
  subscribeToPharmacistIncoming,
  subscribeToWaitingQueue,
  acceptConsultation,
  claimConsultation,
  rejectConsultation,
} from '@/services/consultations';
import { getProducts } from '@/services/products';
import type { Consultation, CustomerProfile, Product } from '@/types';
import PostCallReview from '@/components/pharmacist/PostCallReview';
import CustomerInfo from '@/components/pharmacist/CustomerInfo';
import ConsultationNotes from '@/components/pharmacist/ConsultationNotes';
import PharmacistAvatar from '@/components/avatar/PharmacistAvatar';
import AvatarModelSelect from '@/components/avatar/AvatarModelSelect';
import { isPharmacistModel, type PharmacistModel } from '@/utils/pharmacistAvatar';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

const AudioCallInterface = React.lazy(() => import('@/components/consultation/AudioCallInterface'));

export const ConsultationRoom: React.FC = () => {
  const { t } = useTranslation();
  const location = useLocation();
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

  const initialConsultationId = (location.state as { consultationId?: string })?.consultationId;
  const [resolvedConsultationId, setResolvedConsultationId] = useState<string | undefined>(
    initialConsultationId
  );
  const [activeConsultation, setActiveConsultation] = useState<Consultation | null>(null);
  const [ringingCall, setRingingCall] = useState<Consultation | null>(null);
  const [waitingQueue, setWaitingQueue] = useState<Consultation[]>([]);
  const [storeProducts, setStoreProducts] = useState<Product[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [recommendedProducts, setRecommendedProducts] = useState<Product[]>([]);

  useEffect(() => {
    let active = true;
    if (initialConsultationId) {
      setResolvedConsultationId(initialConsultationId);
    } else if (user) {
      // Single-field query to recover active consultation without composite index
      getDocs(query(collection(db, 'consultations'), where('pharmacistId', '==', user.uid)))
        .then((snap) => {
          const activeDoc = snap.docs.find((d) => d.data().status === 'inCall') ||
            snap.docs.filter(d => d.data().status === 'ended').sort((a, b) => String(b.data().endedAt).localeCompare(String(a.data().endedAt)))[0];
          if (active && activeDoc) {
            setResolvedConsultationId(activeDoc.id);
          }
        })
        .catch(() => {});
    }
    return () => { active = false; };
  }, [initialConsultationId, user]);

  useEffect(() => {
    if (!user) return;
    const unsubIncoming = subscribeToPharmacistIncoming(user.uid, setRingingCall);
    const unsubWaiting = subscribeToWaitingQueue(setWaitingQueue);
    return () => {
      unsubIncoming();
      unsubWaiting();
    };
  }, [user]);

  useEffect(() => {
    getProducts({ pageSize: 20 }).then((res) => setStoreProducts(res.products));

    if (resolvedConsultationId) {
      let active = true;
      setActiveConsultation(null);
      const unsubscribe = subscribeToConsultation(resolvedConsultationId, (data) => {
        if (active && data.pharmacistId === user?.uid) setActiveConsultation(data);
      });
      return () => { active = false; unsubscribe(); };
    }
  }, [resolvedConsultationId, user?.uid]);

  // Read patient skin summary directly from the assigned consultation (least-privilege)
  const customerProfile: CustomerProfile | null = activeConsultation?.customerSkinSummary
    ? {
        userId: activeConsultation.customerId,
        skinType: activeConsultation.customerSkinSummary.skinType,
        skinConcerns: activeConsultation.customerSkinSummary.skinConcerns,
        allergies: activeConsultation.customerSkinSummary.allergies,
      }
    : null;

  const handleAcceptCall = async (call: Consultation) => {
    if (!user) return;
    try {
      const displayName = userProfile?.displayName || user.displayName || 'Licensed Pharmacist';
      if (call.status === 'waiting' && !await claimConsultation(call.id, user.uid, displayName)) {
        toast.error(t('clinical.claimUnavailable'));
        return;
      }
      await acceptConsultation(call.id, user.uid, displayName);
      setResolvedConsultationId(call.id);
    } catch (e) {
      console.error('Error accepting consultation:', e);
      toast.error(t('common.errorMessage'));
    }
  };

  const handleRejectCall = async (consultationId: string) => {
    if (!user) return;
    try {
      await rejectConsultation(consultationId, user.uid);
      toast('Call passed to queue');
    } catch (e) {
      console.error('Error rejecting consultation:', e);
    }
  };

  const handleSaveNotes = async (notes: string) => {
    if (!activeConsultation) {
      toast.success(t('pharmacist.consultation.savedNotes'));
      return;
    }
    try {
      await addConsultationNotes(activeConsultation.id, notes);
      toast.success(t('pharmacist.consultation.savedNotes'));
    } catch {
      toast.error(t('common.errorMessage'));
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

  const liveCalls = [
    ...(ringingCall ? [ringingCall] : []),
    ...waitingQueue.filter((w) => w.id !== ringingCall?.id),
  ];

  return (
    <div className="flex flex-col gap-8 text-start">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            {t('pharmacist.sidebar.consultationRoom')}
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Live patient session, notes documentation, and clinical product assignment
          </p>
        </div>

        <Button
          onClick={() => navigate('/pharmacist/routines')}
          icon={ClipboardList}
          size="sm"
        >
          {t('pharmacist.routine.create')}
        </Button>
      </div>

      {/* Live Incoming / Waiting Queue Inside Room */}
      {(!activeConsultation || activeConsultation.status !== 'inCall') && liveCalls.length > 0 && (
        <div className="rounded-3xl border-2 border-emerald-500/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-5 shadow-md flex flex-col gap-3">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
            <h3 className="font-serif text-base font-bold">
              طلبات استشارة حالية ({liveCalls.length})
            </h3>
          </div>
          {liveCalls.map((call) => (
            <div
              key={call.id}
              className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-burgundy-primary text-white flex items-center justify-center shrink-0">
                  <User className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-serif text-sm font-bold text-[var(--text-primary)]">
                    {call.customerName || 'Client Consultation'}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {call.status === 'ringing' ? 'Ringing for you...' : 'Waiting in queue'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {call.status === 'ringing' && (
                  <Button
                    size="sm"
                    variant="danger"
                    icon={PhoneOff}
                    onClick={() => handleRejectCall(call.id)}
                  >
                    {t('pharmacist.consultation.reject')}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="primary"
                  icon={Phone}
                  onClick={() => handleAcceptCall(call)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  {t('pharmacist.consultation.accept')}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeConsultation?.status === 'ended' && activeConsultation.pharmacistId === user?.uid && (
        <PostCallReview key={activeConsultation.id} session={activeConsultation} />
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
          <ConsultationNotes onSave={handleSaveNotes} />
        </div>

        {/* Right Column: Customer Info & Product Recommendation Tool */}
        <div className="flex flex-col gap-6">
          {/* Customer Skin Profile */}
          <CustomerInfo
            customerName={activeConsultation?.customerIntake?.name || activeConsultation?.customerName || 'Waiting for active patient'}
            profile={customerProfile}
          />

          {activeConsultation?.customerIntake && (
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
          onCallEnded={() => setActiveConsultation((current) => current ? { ...current, status: 'ended' } : current)}
        />
      )}
    </div>
  );
};

export default ConsultationRoom;
