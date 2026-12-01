import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Plus, Trash2, Sun, Moon, Save, Sparkles, User } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getProducts } from '@/services/products';
import { createSkincareRoutine } from '@/services/consultations';
import type { Product, RoutineProduct } from '@/types';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

export const SkincareRoutineBuilder: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [routineName, setRoutineName] = useState('Radiance & Barrier Repair Regimen');
  const [customerEmail, setCustomerEmail] = useState('');
  const [clinicalNotes, setClinicalNotes] = useState('Apply sunscreen generously every morning. Use gentle motions when applying eye cream.');
  const [storeProducts, setStoreProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);

  const [morningProducts, setMorningProducts] = useState<RoutineProduct[]>([]);
  const [eveningProducts, setEveningProducts] = useState<RoutineProduct[]>([]);

  useEffect(() => {
    getProducts({ pageSize: 30 }).then((res) => {
      setStoreProducts(res.products);
      // Preload 2 sample items to demonstrate immediate routine design
      if (res.products.length >= 2) {
        setMorningProducts([
          {
            productId: res.products[0].id,
            productName: res.products[0].name,
            productNameAr: res.products[0].nameAr,
            productImage: res.products[0].images[0] || '',
            instructions: 'Apply 3-4 drops to cleansed face and neck, followed by moisturizer and SPF.',
            instructionsAr: 'توضع 3-4 قطرات على الوجه والرقبة بعد الغسول، ثم يوضع المرطب وواقي الشمس.',
            frequency: 'Daily',
          },
        ]);
        setEveningProducts([
          {
            productId: res.products[1].id,
            productName: res.products[1].name,
            productNameAr: res.products[1].nameAr,
            productImage: res.products[1].images[0] || '',
            instructions: 'Massage evenly as final step in night routine.',
            instructionsAr: 'يدلك بلطف كخطوة أخيرة في روتين المساء.',
            frequency: 'Daily',
          },
        ]);
      }
    });
  }, []);

  const addProductToRegimen = (time: 'morning' | 'evening', product: Product) => {
    const newRoutineItem: RoutineProduct = {
      productId: product.id,
      productName: product.name,
      productNameAr: product.nameAr,
      productImage: product.images[0] || '',
      instructions: 'Apply as directed by clinical pharmacist.',
      instructionsAr: 'يستخدم حسب إرشادات الصيدلي.',
      frequency: 'Daily',
    };

    if (time === 'morning') {
      setMorningProducts([...morningProducts, newRoutineItem]);
    } else {
      setEveningProducts([...eveningProducts, newRoutineItem]);
    }
    toast.success(`Added ${product.name} to ${time} regimen`);
  };

  const removeProduct = (time: 'morning' | 'evening', index: number) => {
    if (time === 'morning') {
      setMorningProducts(morningProducts.filter((_, i) => i !== index));
    } else {
      setEveningProducts(eveningProducts.filter((_, i) => i !== index));
    }
  };

  const handleSaveRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (morningProducts.length === 0 && eveningProducts.length === 0) {
      toast.error('Please add at least one product to the routine');
      return;
    }

    setLoading(true);
    try {
      await createSkincareRoutine({
        customerId: user.uid, // In production, linked to specific selected consultation patient
        pharmacistId: user.uid,
        consultationId: 'direct_prescribed',
        name: routineName,
        nameAr: 'خطة العناية المخصصة',
        morningProducts,
        eveningProducts,
        notes: clinicalNotes,
      });

      toast.success(t('pharmacist.routine.saved'));
      navigate('/pharmacist/history');
    } catch (err) {
      console.error('Error saving routine:', err);
      toast.error(t('common.errorMessage'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSaveRoutine} className="flex flex-col gap-8 text-start max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            {t('pharmacist.routine.create')}
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Build bespoke clinical routines with direct one-click cart ordering for customers
          </p>
        </div>

        <Button type="submit" loading={loading} icon={Save} size="lg">
          {t('pharmacist.routine.save')}
        </Button>
      </div>

      {/* Routine Metadata */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm">
        <Input
          label={t('pharmacist.routine.name')}
          required
          value={routineName}
          onChange={(e) => setRoutineName(e.target.value)}
          placeholder="e.g. Acne Recovery Protocol"
        />

        <Input
          label="Customer / Client Email"
          type="email"
          value={customerEmail}
          onChange={(e) => setCustomerEmail(e.target.value)}
          placeholder="client@example.com (optional)"
        />
      </div>

      {/* Two columns for Morning and Evening */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Morning Regimen Card */}
        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm flex flex-col gap-4">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400 font-serif font-bold text-base">
              <Sun className="w-5 h-5" />
              <h3>{t('pharmacist.routine.morning')}</h3>
            </div>
            <span className="text-xs text-[var(--text-muted)]">
              {morningProducts.length} Products
            </span>
          </div>

          {/* Added items list */}
          <div className="flex flex-col gap-3 min-h-[140px]">
            {morningProducts.map((p, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-muted)]/20 flex flex-col gap-2 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-serif font-bold text-sm text-[var(--text-primary)]">
                    {idx + 1}. {p.productName}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeProduct('morning', idx)}
                    className="text-stone-400 hover:text-rose-600 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <input
                  type="text"
                  value={p.instructions}
                  onChange={(e) => {
                    const next = [...morningProducts];
                    next[idx].instructions = e.target.value;
                    setMorningProducts(next);
                  }}
                  className="w-full p-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] text-[11px]"
                  placeholder="Usage instructions..."
                />
              </div>
            ))}
          </div>

          {/* Add product dropdown */}
          <div className="pt-3 border-t border-[var(--border-subtle)]">
            <span className="text-xs font-semibold text-[var(--text-muted)] block mb-2">
              Add Store Product to Morning:
            </span>
            <select
              onChange={(e) => {
                const prod = storeProducts.find((p) => p.id === e.target.value);
                if (prod) addProductToRegimen('morning', prod);
                e.target.value = '';
              }}
              defaultValue=""
              className="w-full h-10 px-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
            >
              <option value="" disabled>
                Select product to add...
              </option>
              {storeProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Evening Regimen Card */}
        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm flex flex-col gap-4">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2 text-purple-700 dark:text-purple-400 font-serif font-bold text-base">
              <Moon className="w-5 h-5" />
              <h3>{t('pharmacist.routine.evening')}</h3>
            </div>
            <span className="text-xs text-[var(--text-muted)]">
              {eveningProducts.length} Products
            </span>
          </div>

          {/* Added items list */}
          <div className="flex flex-col gap-3 min-h-[140px]">
            {eveningProducts.map((p, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-muted)]/20 flex flex-col gap-2 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-serif font-bold text-sm text-[var(--text-primary)]">
                    {idx + 1}. {p.productName}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeProduct('evening', idx)}
                    className="text-stone-400 hover:text-rose-600 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <input
                  type="text"
                  value={p.instructions}
                  onChange={(e) => {
                    const next = [...eveningProducts];
                    next[idx].instructions = e.target.value;
                    setEveningProducts(next);
                  }}
                  className="w-full p-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] text-[11px]"
                  placeholder="Usage instructions..."
                />
              </div>
            ))}
          </div>

          {/* Add product dropdown */}
          <div className="pt-3 border-t border-[var(--border-subtle)]">
            <span className="text-xs font-semibold text-[var(--text-muted)] block mb-2">
              Add Store Product to Evening:
            </span>
            <select
              onChange={(e) => {
                const prod = storeProducts.find((p) => p.id === e.target.value);
                if (prod) addProductToRegimen('evening', prod);
                e.target.value = '';
              }}
              defaultValue=""
              className="w-full h-10 px-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
            >
              <option value="" disabled>
                Select product to add...
              </option>
              {storeProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Clinical Notes Field */}
      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm">
        <Input
          label="Clinical Usage Instructions & Notes"
          multiline
          rows={3}
          value={clinicalNotes}
          onChange={(e) => setClinicalNotes(e.target.value)}
          placeholder="Special instructions for patient regarding sun exposure, patch testing, or layering..."
        />
      </div>
    </form>
  );
};

export default SkincareRoutineBuilder;
