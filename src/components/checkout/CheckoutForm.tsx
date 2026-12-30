import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Truck, CheckCircle2 } from 'lucide-react';
import type { DeliveryInfo } from '@/types';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';

export interface CheckoutFormProps {
  onSubmit: (info: DeliveryInfo) => Promise<void>;
  loading?: boolean;
}

export const CheckoutForm: React.FC<CheckoutFormProps> = ({ onSubmit, loading = false }) => {
  const { t } = useTranslation();

  const [formData, setFormData] = useState<DeliveryInfo>({
    fullName: '',
    phone: '',
    address: '',
    city: '',
    notes: '',
  });

  const [errors, setErrors] = useState<Partial<Record<keyof DeliveryInfo, string>>>({});
  const isSubmittingRef = React.useRef(false);

  const validate = (): boolean => {
    const newErrors: Partial<Record<keyof DeliveryInfo, string>> = {};

    if (!formData.fullName.trim()) {
      newErrors.fullName = t('validation.required');
    }
    if (!formData.phone.trim()) {
      newErrors.phone = t('validation.required');
    } else if (!/^\+?[\d ()-]+$/.test(formData.phone.trim()) || !/^\d{8,15}$/.test(formData.phone.replace(/\D/g, ''))) {
      newErrors.phone = t('validation.phoneInvalid');
    }
    if (!formData.address.trim()) {
      newErrors.address = t('validation.required');
    }
    if (!formData.city.trim()) {
      newErrors.city = t('validation.required');
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || isSubmittingRef.current) return;
    if (!validate()) return;
    isSubmittingRef.current = true;
    try {
      await onSubmit(formData);
    } finally {
      setTimeout(() => {
        isSubmittingRef.current = false;
      }, 1000);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 flex flex-col gap-6 text-start shadow-sm"
    >
      <div className="flex items-center gap-3 pb-4 border-b border-[var(--border-subtle)]">
        <div className="p-2.5 rounded-xl bg-burgundy-primary/10 text-burgundy-primary dark:text-cream">
          <Truck className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)]">
            {t('checkout.deliveryInfo')}
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            {t('checkout.notesPlaceholder')}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          label={t('checkout.fullName')}
          required
          maxLength={120} value={formData.fullName}
          onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
          error={errors.fullName}
          placeholder={t('checkout.fullName')}
        />

        <Input
          label={t('checkout.phone')}
          required
          type="tel"
          maxLength={32} value={formData.phone}
          onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
          error={errors.phone}
          placeholder="+20 10 1234 5678"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="sm:col-span-2">
          <Input
            label={t('checkout.address')}
            required
            maxLength={500} value={formData.address}
            onChange={(e) => setFormData({ ...formData, address: e.target.value })}
            error={errors.address}
            placeholder={t('shopDetail.address')}
          />
        </div>

        <Input
          label={t('checkout.city')}
          required
          maxLength={100} value={formData.city}
          onChange={(e) => setFormData({ ...formData, city: e.target.value })}
          error={errors.city}
          placeholder={t('checkout.city')}
        />
      </div>

      <Input
        label={t('checkout.notes')}
        multiline
        rows={3}
        maxLength={1000} value={formData.notes}
        onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
        placeholder={t('checkout.notesPlaceholder')}
      />

      {/* Notice regarding order management model (No online payments) */}
      <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-xs text-[var(--text-secondary)] flex items-start gap-3">
        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
        <span>
          {t('shopDetail.notice')}
        </span>
      </div>

      <Button
        type="submit"
        size="lg"
        loading={loading}
        fullWidth
        className="mt-2"
      >
        {loading ? t('checkout.placing') : t('checkout.placeOrder')}
      </Button>
    </form>
  );
};

export default CheckoutForm;
