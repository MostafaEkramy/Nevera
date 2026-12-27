import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SlidersHorizontal, Sparkles } from 'lucide-react';
import type { Category, Brand } from '@/types';
import { publicCategories, publicBrands } from '@/services/products';
import { storePage, type CatalogPage, type GetProductsOptions } from '@/services/catalog';
import ProductGrid from '@/components/store/ProductGrid';
import ProductFilters from '@/components/store/ProductFilters';
import ProductSort, { type SortOption } from '@/components/store/ProductSort';
import SearchInput from '@/components/ui/SearchInput';
import Button from '@/components/ui/Button';

export const StorePage: React.FC = () => {
  const { t } = useTranslation();

  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);

  // Filters State
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedBrand, setSelectedBrand] = useState<string>('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState<boolean>(false);

  useEffect(() => {
    Promise.all([publicCategories(), publicBrands()]).then(([cats, brs]) => {
      setCategories(cats);
      setBrands(brs);
    });
  }, []);

  const options = useMemo(() => ({
    categoryId: selectedCategory,
    brandId: selectedBrand,
    searchTerm,
    minPrice: minPrice === '' ? undefined : Number(minPrice),
    maxPrice: maxPrice === '' ? undefined : Number(maxPrice),
    sortBy,
  }), [selectedCategory, selectedBrand, minPrice, maxPrice, searchTerm, sortBy]);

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
          <CatalogResults key={JSON.stringify(options)} options={options} />
        </div>
      </div>
    </div>
  );
};

function CatalogResults({ options }: { options: GetProductsOptions }) {
  const { t } = useTranslation();
  const [page, setPage] = useState<CatalogPage>({ products: [], total: 0 });
  const [moreFailed, setMoreFailed] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    storePage(options)
      .then(result => { if (active) setPage(result); })
      .catch(() => { if (active) setFailed(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [options, attempt]);

  useEffect(() => {
    if (loading || !page.next || !sentinel.current || moreFailed) return;
    let active = true;
    let pending = false;
    const loadNext = async () => {
      if (pending || !active) return;
      pending = true;
      try {
        const result = await storePage(options, page.next);
        if (!active) return;
        const seen = new Set(page.products.map(item => item.id));
        const products = [...page.products, ...result.products.filter(item => !seen.has(item.id))];
        setPage({ products, total: result.total, next: products.length < result.total ? result.next : undefined });
      } catch {
        if (active) setMoreFailed(true);
      }
    };
    if (typeof IntersectionObserver === 'undefined') {
      void loadNext();
      return () => { active = false; };
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void loadNext();
    }, { rootMargin: '160px' });
    observer.observe(sentinel.current);
    return () => { active = false; observer.disconnect(); };
  }, [page, options, loading, moreFailed]);

  if (failed) {
    return (
      <div role="alert" className="py-12 text-center">
        <p className="mb-4">{t('catalog.unavailable')}</p>
        <Button onClick={() => { setLoading(true); setFailed(false); setAttempt(n => n + 1); }}>
          {t('common.retry')}
        </Button>
      </div>
    );
  }
  return (
    <>
      <p className="mb-6 px-1 text-xs text-[var(--text-muted)]">{page.total} {t('store.results')}</p>
      <ProductGrid products={page.products} loading={loading} />
      {page.next && (
        <div ref={sentinel} className="text-center" aria-live="polite">
          {moreFailed ? (
            <Button onClick={() => setMoreFailed(false)}>{t('common.retry')}</Button>
          ) : <span className="sr-only">{t('store.loadMore')}</span>}
        </div>
      )}
    </>
  );
}

export default StorePage;
