import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  User,
  Heart,
  ClipboardList,
  Save,
  ShoppingBag,
  Sparkles,
  Sun,
  Moon,
  Clock,
  Plus,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';
import { PatientAppointments } from '@/components/consultation/ReferralDetails';
import { getCustomerRoutines } from '@/services/consultations';
import { getProduct } from '@/services/products';
import { SKIN_TYPES, SKIN_CONCERNS } from '@/utils/constants';
import type { SkincareRoutine, Product } from '@/types';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

export const ProfilePage: React.FC = () => {
  const { t } = useTranslation();
  const { user, userProfile, customerProfile, updateProfile } = useAuth();
  const { addMultipleItems } = useCart();

  const [activeTab, setActiveTab] = useState<'personal' | 'skin' | 'routines' | 'appointments'>('personal');
  const [displayName, setDisplayName] = useState(userProfile?.displayName || '');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [skinType, setSkinType] = useState(customerProfile?.skinType || 'normal');
  const [skinConcerns, setSkinConcerns] = useState<string[]>(customerProfile?.skinConcerns || []);
  const [allergies, setAllergies] = useState<string>(customerProfile?.allergies?.join(', ') || '');
  const [routines, setRoutines] = useState<SkincareRoutine[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (userProfile) {
      setDisplayName(userProfile.displayName || '');
      setPhone(userProfile.phone || '');
    }
    if (customerProfile) {
      setSkinType(customerProfile.skinType || 'normal');
      setSkinConcerns(customerProfile.skinConcerns || []);
      setAllergies(customerProfile.allergies?.join(', ') || '');
    }
    if (user) {
      getCustomerRoutines(user.uid).then(setRoutines);
    }
  }, [userProfile, customerProfile, user]);

  const handleSavePersonal = async (e: React.FormEvent) => {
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

  const toggleConcern = (concern: string) => {
    setSkinConcerns((prev) =>
      prev.includes(concern) ? prev.filter((c) => c !== concern) : [...prev, concern]
    );
  };

  const handleAddRoutineToCart = async (routine: SkincareRoutine) => {
    const allItems = [...routine.morningProducts, ...routine.eveningProducts];
    const itemsToAdd: { product: Product; quantity: number }[] = [];

    toast.loading('Checking product stock availability...', { id: 'routine-add' });

    for (const item of allItems) {
      const prod = await getProduct(item.productId);
      if (prod && prod.stock > 0) {
        itemsToAdd.push({ product: prod, quantity: 1 });
      }
    }

    toast.dismiss('routine-add');

    if (itemsToAdd.length > 0) {
      addMultipleItems(itemsToAdd);
    } else {
      toast.error('Products in this routine are currently out of stock');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 text-start">
      <div className="pb-6 mb-8 border-b border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-[var(--text-primary)]">
            {t('profile.title')}
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Manage your personal skincare journey and clinical routine plans
          </p>
        </div>

        <div className="flex items-center gap-2 p-1 rounded-2xl bg-stone-100 dark:bg-stone-900 border border-[var(--border-color)] w-full sm:w-auto overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('personal')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              activeTab === 'personal'
                ? 'bg-[var(--bg-surface)] text-burgundy-primary dark:text-cream shadow-sm'
                : 'text-[var(--text-muted)]'
            }`}
          >
            {t('profile.personalInfo')}
          </button>
          <button
            onClick={() => setActiveTab('skin')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              activeTab === 'skin'
                ? 'bg-[var(--bg-surface)] text-burgundy-primary dark:text-cream shadow-sm'
                : 'text-[var(--text-muted)]'
            }`}
          >
            {t('profile.skinProfile')}
          </button>
          <button
            onClick={() => setActiveTab('routines')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              activeTab === 'routines'
                ? 'bg-[var(--bg-surface)] text-burgundy-primary dark:text-cream shadow-sm'
                : 'text-[var(--text-muted)]'
            }`}
          >
            {t('profile.skincareRoutines')} ({routines.length})
          </button>
          {userProfile?.role === 'customer' && <button onClick={() => setActiveTab('appointments')} aria-pressed={activeTab === 'appointments'} className="whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold aria-pressed:bg-[var(--bg-surface)] aria-pressed:text-burgundy-primary">{t('clinical.title')}</button>}
        </div>
      </div>

      {activeTab === 'appointments' && user && userProfile?.role === 'customer' && <PatientAppointments key={user.uid} uid={user.uid} />}

      {/* Tab: Personal Info */}
      {activeTab === 'personal' && (
        <form
          onSubmit={handleSavePersonal}
          className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-10 shadow-sm max-w-2xl flex flex-col gap-5"
        >
          <h3 className="font-serif text-lg font-bold text-[var(--text-primary)]">
            {t('profile.personalInfo')}
          </h3>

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
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />

          <div className="pt-2">
            <Button type="submit" loading={loading} icon={Save}>
              {t('profile.saveProfile')}
            </Button>
          </div>
        </form>
      )}

      {/* Tab: Skin Profile */}
      {activeTab === 'skin' && (
        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-10 shadow-sm max-w-2xl flex flex-col gap-6">
          <div>
            <h3 className="font-serif text-lg font-bold text-[var(--text-primary)]">
              {t('profile.skinProfile')}
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Used by your pharmacist to customize formulas and treatments
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              {t('profile.skinType')}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {SKIN_TYPES.map((st) => (
                <button
                  key={st.value}
                  type="button"
                  onClick={() => setSkinType(st.value)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold capitalize transition-all border ${
                    skinType === st.value
                      ? 'bg-burgundy-primary text-white border-burgundy-primary shadow-sm'
                      : 'border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-burgundy-primary/40'
                  }`}
                >
                  {t(st.labelKey)}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              {t('profile.skinConcerns')}
            </label>
            <div className="flex flex-wrap gap-2">
              {SKIN_CONCERNS.map((concern) => {
                const isSelected = skinConcerns.includes(concern);
                return (
                  <button
                    key={concern}
                    type="button"
                    onClick={() => toggleConcern(concern)}
                    className={`py-1.5 px-3 rounded-xl text-xs font-medium transition-all border ${
                      isSelected
                        ? 'bg-burgundy-primary/10 text-burgundy-primary border-burgundy-primary dark:text-cream'
                        : 'border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-stone-400'
                    }`}
                  >
                    {concern}
                  </button>
                );
              })}
            </div>
          </div>

          <Input
            label={t('profile.allergies')}
            multiline
            rows={2}
            value={allergies}
            onChange={(e) => setAllergies(e.target.value)}
            placeholder="e.g. Salicylic acid, Fragrance, Retinoids"
          />

          <Button
            onClick={() => toast.success(t('profile.saved'))}
            icon={Save}
            className="w-fit"
          >
            {t('profile.saveProfile')}
          </Button>
        </div>
      )}

      {/* Tab: Assigned Skincare Routines */}
      {activeTab === 'routines' && (
        <div className="flex flex-col gap-8">
          {routines.length === 0 ? (
            <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-12 text-center flex flex-col items-center gap-3">
              <Sparkles className="w-12 h-12 text-burgundy-rose" />
              <h3 className="font-serif text-lg font-bold text-[var(--text-primary)]">
                {t('profile.noRoutines')}
              </h3>
              <p className="text-xs text-[var(--text-muted)] max-w-sm">
                Book a live consultation with a licensed pharmacist to receive your custom morning and evening skincare regimen.
              </p>
            </div>
          ) : (
            routines.map((routine) => (
              <div
                key={routine.id}
                className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 shadow-sm flex flex-col gap-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-burgundy-muted dark:text-burgundy-rose block">
                      Pharmacist Clinical Routine
                    </span>
                    <h3 className="font-serif text-2xl font-bold text-[var(--text-primary)]">
                      {routine.name}
                    </h3>
                  </div>

                  {/* Add All To Cart Action */}
                  <Button
                    onClick={() => handleAddRoutineToCart(routine)}
                    icon={ShoppingBag}
                    variant="primary"
                    size="sm"
                  >
                    {t('profile.addAllToCart')}
                  </Button>
                </div>

                {/* Morning & Evening Regimens */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {/* Morning Routine */}
                  <div className="flex flex-col gap-4 p-5 rounded-2xl bg-amber-50/40 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40">
                    <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400 font-serif font-bold text-base">
                      <Sun className="w-4 h-4" />
                      <h4>{t('profile.morningRoutine')}</h4>
                    </div>

                    <div className="flex flex-col gap-3">
                      {routine.morningProducts.map((p, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-start gap-3 text-xs"
                        >
                          <span className="font-bold text-burgundy-primary dark:text-cream">
                            {idx + 1}.
                          </span>
                          <div className="flex-1">
                            <h5 className="font-semibold text-[var(--text-primary)]">
                              {p.productName}
                            </h5>
                            <p className="text-[var(--text-muted)] text-[11px] mt-0.5">
                              {p.instructions} ({p.frequency})
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Evening Routine */}
                  <div className="flex flex-col gap-4 p-5 rounded-2xl bg-purple-50/40 dark:bg-purple-950/20 border border-purple-200/60 dark:border-purple-900/40">
                    <div className="flex items-center gap-2 text-purple-700 dark:text-purple-400 font-serif font-bold text-base">
                      <Moon className="w-4 h-4" />
                      <h4>{t('profile.eveningRoutine')}</h4>
                    </div>

                    <div className="flex flex-col gap-3">
                      {routine.eveningProducts.map((p, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-start gap-3 text-xs"
                        >
                          <span className="font-bold text-burgundy-primary dark:text-cream">
                            {idx + 1}.
                          </span>
                          <div className="flex-1">
                            <h5 className="font-semibold text-[var(--text-primary)]">
                              {p.productName}
                            </h5>
                            <p className="text-[var(--text-muted)] text-[11px] mt-0.5">
                              {p.instructions} ({p.frequency})
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {routine.notes && (
                  <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-xs text-[var(--text-secondary)] italic">
                    Clinical Notes: "{routine.notes}"
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default ProfilePage;
