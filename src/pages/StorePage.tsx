import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SlidersHorizontal, Sparkles } from 'lucide-react';
import type { Category, Brand } from '@/types';
import { publicCategories, publicBrands } from '@/services/products';
import { catalogPriceRange, storePage, type CatalogPage, type GetProductsOptions, type PriceRange } from '@/services/catalog';
import ProductGrid from '@/components/store/ProductGrid';
import ProductFilters from '@/components/store/ProductFilters';
import ProductSort, { type SortOption } from '@/components/store/ProductSort';
import { CatalogComingSoon, CatalogError, CatalogLoading } from '@/components/store/CatalogState';
import SearchInput from '@/components/ui/SearchInput';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';

export function StorePage() {
  const { t } = useTranslation();
  const [first, setFirst] = useState<CatalogPage>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    storePage({})
      .then(page => { if (active) setFirst(page); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [attempt]);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 text-start sm:px-6 lg:px-8 lg:py-10">
      <div className="mb-6">
        <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-burgundy-primary">
          <Sparkles className="size-4" aria-hidden="true" />
          {t('shopUI.store')}
        </div>
        <h1 className="font-serif text-3xl font-bold text-[var(--text-primary)] sm:text-5xl">
          {t('store.title')}
        </h1>
      </div>
      {failed ? <CatalogError retry={() => { setFailed(false); setAttempt(n => n + 1); }} />
        : !first ? <CatalogLoading />
        : !first.products.length ? <CatalogComingSoon />
        : <ActiveCatalog first={first} />}
    </div>
  );
}

function ActiveCatalog({ first }: { first: CatalogPage }) {
  const { t } = useTranslation();
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [range, setRange] = useState<PriceRange | null>(null);
  const [filterAttempt, setFilterAttempt] = useState(0);
  const [filterError, setFilterError] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  // Filters are optional. A slow filter query must not hide the actual products.
  useEffect(() => {
    let active = true;
    const fail = () => { if (active) setFilterError(true); };
    publicCategories().then(items => { if (active) setCategories(items); }).catch(fail);
    publicBrands().then(items => { if (active) setBrands(items); }).catch(fail);
    catalogPriceRange(first).then(bounds => { if (active) setRange(bounds); }).catch(fail);
    return () => { active = false; };
  }, [first, filterAttempt]);

  const options = useMemo(() => ({
    categoryId: selectedCategory,
    brandId: selectedBrand,
    searchTerm: searchTerm.trim(),
    minPrice: minPrice === '' ? undefined : Number(minPrice),
    maxPrice: maxPrice === '' ? undefined : Number(maxPrice),
    sortBy,
  }), [selectedCategory, selectedBrand, minPrice, maxPrice, searchTerm, sortBy]);
  const filtered = !!(selectedCategory || selectedBrand || options.searchTerm || minPrice || maxPrice || sortBy !== 'featured');
  const invalid = options.minPrice !== undefined && options.maxPrice !== undefined && options.minPrice > options.maxPrice;
  const hasFilters = !!(categories.length || brands.length || range);

  const reset = () => {
    setSelectedCategory('');
    setSelectedBrand('');
    setMinPrice('');
    setMaxPrice('');
    setSearchTerm('');
    setSortBy('featured');
  };
  const closeFilters = () => {
    setMobileFiltersOpen(false);
    toggle.current?.focus();
  };
  const filters = {
    categories, brands, range, selectedCategory, selectedBrand, minPrice, maxPrice,
    onCategoryChange: setSelectedCategory, onBrandChange: setSelectedBrand,
    onMinPriceChange: setMinPrice, onMaxPriceChange: setMaxPrice, onResetFilters: reset,
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end gap-3 border-b border-[var(--border-subtle)] pb-5">
        <SearchInput
          label={t('storefront.search')} value={searchTerm} onChange={setSearchTerm}
          placeholder={t('store.searchPlaceholder')} className="sm:flex-1 sm:min-w-48"
        />
        <ProductSort value={sortBy} onChange={setSortBy} className="min-w-0 flex-1 sm:flex-initial sm:ms-auto" />
        {hasFilters && (
          <button ref={toggle} type="button" onClick={() => setMobileFiltersOpen(true)}
            className="grid size-11 shrink-0 place-items-center rounded-xl border bg-[var(--bg-surface)] text-burgundy-primary lg:hidden"
            aria-label={t('storefront.filters')} aria-haspopup="dialog" aria-expanded={mobileFiltersOpen}>
            <SlidersHorizontal className="size-5" aria-hidden="true" />
          </button>
        )}
      </div>
      {filterError && (
        <div className="mb-6">
          <CatalogError message={t('experience.filterError')} retry={() => { setFilterError(false); setFilterAttempt(n => n + 1); }} />
        </div>
      )}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-4 lg:gap-8">
        {hasFilters && (
          <aside className="hidden rounded-2xl border bg-[var(--bg-surface)] p-4 lg:block xl:p-5">
            <h2 className="mb-5 font-serif text-lg font-semibold">{t('store.filters')}</h2>
            <ProductFilters {...filters} />
          </aside>
        )}
        <div className={hasFilters ? 'min-w-0 lg:col-span-3' : 'min-w-0 lg:col-span-4'}>
          {invalid ? <p role="alert">{t('experience.invalidPrice')}</p> : (
            <CatalogResults key={JSON.stringify(options)} options={options} initial={filtered ? undefined : first} reset={reset} />
          )}
        </div>
      </div>
      <Modal isOpen={mobileFiltersOpen} onClose={closeFilters} title={t('store.filters')} size="sm"
        footer={<Button autoFocus onClick={closeFilters} className="min-h-11">{t('common.close')}</Button>}>
        <ProductFilters {...filters} />
        {invalid && <p role="alert" className="mt-3 text-sm text-rose-800">{t('experience.invalidPrice')}</p>}
      </Modal>
    </>
  );
}

function CatalogResults({ options, initial, reset }: {
  options: GetProductsOptions;
  initial?: CatalogPage;
  reset: () => void;
}) {
  const { t } = useTranslation();
  const [page, setPage] = useState(initial);
  const [moreFailed, setMoreFailed] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [manualPage, setManualPage] = useState(false);

  useEffect(() => {
    if (initial) return;
    let active = true;
    storePage(options)
      .then(result => { if (active) setPage(result); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [options, attempt, initial]);

  useEffect(() => {
    if (!page?.next || !sentinel.current || moreFailed) return;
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
      } finally {
        if (active) setManualPage(false);
      }
    };
    if (manualPage) {
      void loadNext();
      return () => { active = false; };
    }
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void loadNext();
    }, { rootMargin: '160px' });
    observer.observe(sentinel.current);
    return () => { active = false; observer.disconnect(); };
  }, [page, options, moreFailed, manualPage]);

  if (failed) return <CatalogError retry={() => { setFailed(false); setAttempt(n => n + 1); }} />;
  if (!page) return <CatalogLoading />;
  if (!page.products.length) {
    return (
      <div className="rounded-2xl border bg-[var(--bg-surface)] p-6 text-center">
        <p role="status" className="mb-3">{t('store.noResults')}</p>
        <Button variant="outline" className="min-h-11" onClick={reset}>{t('store.clearFilters')}</Button>
      </div>
    );
  }
  return (
    <>
      <p role="status" className="mb-5 text-sm text-[var(--text-secondary)]">
        {page.total === 1 ? t('experience.singleResult') : t('experience.results', { count: page.total })}
      </p>
      <ProductGrid products={page.products} />
      {page.next && (
        <div ref={sentinel} className="mt-5 text-center" aria-live="polite">
          {moreFailed ? (
            <CatalogError message={t('experience.moreError')} retry={() => { setMoreFailed(false); setManualPage(true); }} />
          ) : (
            <Button variant="outline" className="min-h-11" loading={manualPage} onClick={() => setManualPage(true)}>
              {t('store.loadMore')}
            </Button>
          )}
        </div>
      )}
    </>
  );
}

export default StorePage;
