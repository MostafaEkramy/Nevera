import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '@/services/firebase';
import {
  Sparkles,
  Plus,
  ClipboardList,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  addConsultationNotes,
  subscribeToConsultation,
} from '@/services/consultations';
import { getProducts } from '@/services/products';
import type { Consultation, CustomerProfile, Product } from '@/types';
import AudioCallInterface from '@/components/consultation/AudioCallInterface';
import CustomerInfo from '@/components/pharmacist/CustomerInfo';
import ConsultationNotes from '@/components/pharmacist/ConsultationNotes';
import PharmacistAvatar from '@/components/avatar/PharmacistAvatar';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

export const ConsultationRoom: React.FC = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();

  const initialConsultationId = (location.state as { consultationId?: string })?.consultationId;
  const [resolvedConsultationId, setResolvedConsultationId] = useState<string | undefined>(
    initialConsultationId
  );
  const [activeConsultation, setActiveConsultation] = useState<Consultation | null>(null);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);
  const [storeProducts, setStoreProducts] = useState<Product[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [recommendedProducts, setRecommendedProducts] = useState<Product[]>([]);

  useEffect(() => {
    if (initialConsultationId) {
      setResolvedConsultationId(initialConsultationId);
    } else if (user) {
      // Recover active inCall consultation if pharmacist navigated or refreshed directly
      const activeQ = query(
        collection(db, 'consultations'),
        where('pharmacistId', '==', user.uid),
        where('status', '==', 'inCall')
      );
      getDocs(activeQ)
        .then((snap) => {
          if (!snap.empty) {
            setResolvedConsultationId(snap.docs[0].id);
          }
        })
        .catch(() => {});
    }
  }, [initialConsultationId, user]);

  useEffect(() => {
    getProducts({ pageSize: 20 }).then((res) => setStoreProducts(res.products));

    if (resolvedConsultationId) {
      const unsubscribe = subscribeToConsultation(resolvedConsultationId, (data) => {
        setActiveConsultation(data);
      });
      return () => unsubscribe();
    }
  }, [resolvedConsultationId]);

  // Fetch real customer skin profile when consultation loads
  useEffect(() => {
    if (!activeConsultation?.customerId) {
      setCustomerProfile(null);
      return;
    }
    getDoc(doc(db, 'customerProfiles', activeConsultation.customerId))
      .then((snap) => {
        if (snap.exists()) {
          setCustomerProfile(snap.data() as CustomerProfile);
        } else {
          setCustomerProfile(null);
        }
      })
      .catch(() => setCustomerProfile(null));
  }, [activeConsultation?.customerId]);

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

      {/* Main Consultation Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: 3D Avatar Preview or Call Session */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          <div className="w-full aspect-[16/10] min-h-[380px] rounded-3xl overflow-hidden shadow-xl border border-[var(--border-subtle)]">
            <PharmacistAvatar
              audioLevel={0.04}
              pharmacistName={user?.displayName || 'Clinical Pharmacist Avatar'}
            />
          </div>

          {/* Clinical Notes Editor */}
          <ConsultationNotes onSave={handleSaveNotes} />
        </div>

        {/* Right Column: Customer Info & Product Recommendation Tool */}
        <div className="flex flex-col gap-6">
          {/* Customer Skin Profile */}
          <CustomerInfo
            customerName={activeConsultation?.customerName || 'Waiting for active patient'}
            profile={customerProfile}
          />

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
          consultation={activeConsultation}
          role="callee"
          onCallEnded={() => setActiveConsultation(null)}
        />
      )}
    </div>
  );
};

export default ConsultationRoom;
