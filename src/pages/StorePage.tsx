import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SlidersHorizontal, Sparkles } from 'lucide-react';
import type { Product, Category, Brand } from '@/types';
import { readActiveProducts, selectProducts, getCategories, getBrands } from '@/services/products';
import ProductGrid from '@/components/store/ProductGrid';
import ProductFilters from '@/components/store/ProductFilters';
import ProductSort, { type SortOption } from '@/components/store/ProductSort';
import SearchInput from '@/components/ui/SearchInput';
import Button from '@/components/ui/Button';

export const StorePage: React.FC = () => {
  const { t } = useTranslation();

  const [catalog, setCatalog] = useState<Product[]>([]);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Filters State
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedBrand, setSelectedBrand] = useState<string>('');
  const [minPrice, setMinPrice] = useState<number | ''>('');
  const [maxPrice, setMaxPrice] = useState<number | ''>('');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState<boolean>(false);

  useEffect(() => {
    Promise.all([getCategories(), getBrands()]).then(([cats, brs]) => {
      setCategories(cats);
      setBrands(brs);
    });
  }, []);

  useEffect(() => {
    let active = true;
    readActiveProducts()
      .then(items => { if (active) setCatalog(items); })
      .catch(() => { if (active) setFailed(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);

  const products = useMemo(() => selectProducts(catalog, {
    categoryId: selectedCategory,
    brandId: selectedBrand,
    searchTerm,
    minPrice: minPrice === '' ? undefined : minPrice,
    maxPrice: maxPrice === '' ? undefined : maxPrice,
    sortBy,
  }), [catalog, selectedCategory, selectedBrand, minPrice, maxPrice, searchTerm, sortBy]);

  const handleResetFilters = () => {
    setSelectedCategory('');
    setSelectedBrand('');
    setMinPrice('');
    setMaxPrice('');
    setSearchTerm('');
    setSortBy('featured');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Store Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[var(--border-subtle)] text-start">
        <div>
          <div className="flex items-center gap-2 text-burgundy-primary dark:text-cream text-xs font-bold uppercase tracking-widest mb-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t('shopUI.store')}</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-[var(--text-primary)]">
            {t('store.title')}
          </h1>
        </div>

        {/* Search & Sort Controls */}
        <div className="flex flex-wrap items-end gap-3 w-full md:w-auto">
          <SearchInput
            label={t('storefront.search')}
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder={t('store.searchPlaceholder')}
            className="w-full sm:w-72"
          />

          <ProductSort value={sortBy} onChange={setSortBy} className="flex-1 sm:flex-initial" />

          {/* Mobile Filter Toggle Button */}
          <button
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            className="lg:hidden p-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-burgundy-primary shrink-0"
            aria-label={t('storefront.filters')}
            aria-expanded={mobileFiltersOpen}
          >
            <SlidersHorizontal className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Store Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 pt-8 items-start">
        {/* Desktop Sidebar Filters */}
        <div className="hidden lg:block lg:col-span-1 sticky top-28">
          <ProductFilters
            categories={categories}
            brands={brands}
            selectedCategory={selectedCategory}
            selectedBrand={selectedBrand}
            minPrice={minPrice}
            maxPrice={maxPrice}
            onCategoryChange={setSelectedCategory}
            onBrandChange={setSelectedBrand}
            onMinPriceChange={setMinPrice}
            onMaxPriceChange={setMaxPrice}
            onResetFilters={handleResetFilters}
          />
        </div>

        {/* Mobile Filter Drawer */}
        {mobileFiltersOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-stone-950/60 backdrop-blur-sm"
              onClick={() => setMobileFiltersOpen(false)}
            />
            <div className="relative ms-auto w-full max-w-xs h-full bg-[var(--bg-surface)] p-6 overflow-y-auto z-10 shadow-2xl animate-slide-left">
              <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)] mb-4">
                <span className="font-serif font-bold text-base">{t('store.filters')}</span>
                <button
                  onClick={() => setMobileFiltersOpen(false)}
                  className="text-sm font-semibold text-burgundy-primary"
                >
                  {t('common.close')}
                </button>
              </div>
              <ProductFilters
                categories={categories}
                brands={brands}
                selectedCategory={selectedCategory}
                selectedBrand={selectedBrand}
                minPrice={minPrice}
                maxPrice={maxPrice}
                onCategoryChange={(c) => {
                  setSelectedCategory(c);
                  setMobileFiltersOpen(false);
                }}
                onBrandChange={(b) => {
                  setSelectedBrand(b);
                  setMobileFiltersOpen(false);
                }}
                onMinPriceChange={setMinPrice}
                onMaxPriceChange={setMaxPrice}
                onResetFilters={() => {
                  handleResetFilters();
                  setMobileFiltersOpen(false);
                }}
              />
            </div>
          </div>
        )}

        {/* Product Grid Area */}
        <div className="lg:col-span-3">
          {failed ? (
            <div role="alert" className="py-12 text-center">
              <p className="mb-4">{t('catalog.unavailable')}</p>
              <Button onClick={() => { setLoading(true); setFailed(false); setAttempt(n => n + 1); }}>
                {t('common.retry')}
              </Button>
            </div>
          ) : (
            <>
              <p className="mb-6 px-1 text-xs text-[var(--text-muted)]">{products.length} {t('store.results')}</p>
              <ProductGrid products={products} loading={loading} />
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default StorePage;
