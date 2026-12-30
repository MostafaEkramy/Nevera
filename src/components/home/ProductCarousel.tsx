import { useCallback, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import ProductCard from '@/components/store/ProductCard';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Product } from '@/types';

const slideDuration = 220;
const modulo = (value: number, size: number) => ((value % size) + size) % size;

export default function ProductCarousel({ products }: { products: Product[] }) {
  const { t } = useTranslation();
  const { isRTL } = useLanguage();
  const viewport = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const step = useRef(0);
  const slide = useRef<{ startedAt: number; distance: number; applied: number } | null>(null);
  const hovered = useRef(false);
  const keyboardFocus = useRef(false);
  const pressed = useRef(false);
  const drag = useRef<{ x: number; scroll: number } | null>(null);
  const dragged = useRef(false);
  const count = products.length;
  const loop = count > 1;
  const sign = isRTL ? -1 : 1;

  // Wrap before assigning scrollLeft so a reverse step at the first card
  // isn't clamped to zero. A complete cycle must cover the whole viewport.
  const scrollToOffset = useCallback((rail: HTMLDivElement, offset: number) => {
    const cycle = step.current * count;
    if (!cycle) return;
    const start = Math.floor(Math.max(0, cycle - rail.clientWidth) / 2);
    rail.scrollLeft = sign * (start + modulo(offset - start, cycle));
  }, [count, sign]);

  useLayoutEffect(() => {
    const rail = viewport.current;
    const card = rail?.firstElementChild;
    if (!rail || !card || !loop) return;
    const measure = () => {
      const width = card.getBoundingClientRect().width;
      const index = step.current ? rail.scrollLeft * sign / step.current : 0;
      step.current = width;
      rail.style.maxWidth = (width * count) + 'px';
      scrollToOffset(rail, index * width);
    };
    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(card);
    sizes.observe(rail);
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let lastTime = 0;
    let fraction = 0;

    const center = () => {
      if (!pressed.current && !keyboardFocus.current) scrollToOffset(rail, rail.scrollLeft * sign);
    };
    let lastScroll = rail.scrollLeft;
    const tick = (now: number) => {
      const elapsed = Math.max(0, Math.min(now - lastTime, 50));
      lastTime = now;
      const current = slide.current;
      if (current) {
        // Use one animation clock so autoplay continues as soon as the arrow finishes.
        const progress = Math.min(1, Math.max(0, now - current.startedAt) / slideDuration);
        const offset = Math.round(current.distance * (1 - (1 - progress) ** 2));
        scrollToOffset(rail, rail.scrollLeft * sign + offset - current.applied);
        current.applied = offset;
        if (progress === 1) slide.current = null;
      } else if (!hovered.current && !pressed.current && !keyboardFocus.current && rail.scrollLeft === lastScroll) {
        // Let native touch and trackpad scrolling finish before advancing.
        const distance = fraction + elapsed * (step.current * count / Math.max(18000, count * 5000));
        const pixels = Math.floor(distance);
        fraction = distance - pixels;
        if (pixels) scrollToOffset(rail, rail.scrollLeft * sign + pixels);
      }
      lastScroll = rail.scrollLeft;
      frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(entries => {
      cancelAnimationFrame(frame);
      lastTime = performance.now();
      if (entries[entries.length - 1].isIntersecting && !motion.matches && !paused) {
        frame = requestAnimationFrame(tick);
      }
    });
    const updatePlayback = () => {
      // Request a fresh visibility check when motion is enabled again.
      observer.disconnect();
      cancelAnimationFrame(frame);
      setReduced(motion.matches);
      if (motion.matches || paused) slide.current = null;
      else observer.observe(rail);
    };
    updatePlayback();
    motion.addEventListener('change', updatePlayback);
    rail.addEventListener('scrollend', center);
    return () => {
      observer.disconnect();
      sizes.disconnect();
      motion.removeEventListener('change', updatePlayback);
      rail.removeEventListener('scrollend', center);
      cancelAnimationFrame(frame);
      slide.current = null;
      step.current = 0;
      rail.style.removeProperty('max-width');
    };
  }, [count, loop, sign, scrollToOffset, paused]);

  const move = (direction: number) => {
    const rail = viewport.current;
    if (!rail) return;
    const current = slide.current;
    const remaining = current ? current.distance - current.applied : 0;
    const distance = direction * step.current + remaining;
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      scrollToOffset(rail, rail.scrollLeft * sign + distance);
      return;
    }
    slide.current = { startedAt: performance.now(), distance, applied: 0 };
  };
  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !loop) return;
    slide.current = null;
    pressed.current = true;
    dragged.current = false;
    drag.current = { x: event.clientX, scroll: event.currentTarget.scrollLeft };
  };
  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current || (!event.buttons && event.pointerType === 'mouse')) return;
    const dx = event.clientX - drag.current.x;
    if (!dragged.current && Math.abs(dx) < 6) return;
    dragged.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    scrollToOffset(event.currentTarget, sign * (drag.current.scroll - dx));
  };
  const finishDrag = () => {
    pressed.current = false;
    drag.current = null;
  };
  const buttonClass = 'absolute top-1/2 z-10 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-[var(--border-color)] bg-[var(--bg-surface)] text-burgundy-primary shadow-md hover:bg-blush focus-visible:outline-2 focus-visible:outline-burgundy-primary dark:text-burgundy-rose';

  return (
    <div className="relative mx-auto w-fit max-w-full rounded-3xl border border-[var(--border-subtle)] bg-gradient-to-b from-[var(--bg-muted)]/35 via-[var(--bg-surface)]/60 to-burgundy-primary/[0.04] shadow-sm dark:to-burgundy-deep/30">
      <div ref={viewport} dir={isRTL ? 'rtl' : 'ltr'} role="region" aria-label={t('home.features.premiumProducts.title')}
        className="no-scrollbar flex max-w-full touch-pan-y touch-pinch-zoom overflow-x-auto overscroll-x-contain rounded-3xl py-4 select-none sm:py-6"
        onPointerEnter={e => { if (e.pointerType === 'mouse') hovered.current = true; }}
        onPointerLeave={e => {
          hovered.current = false;
          if (e.pointerType === 'mouse' && !e.currentTarget.hasPointerCapture(e.pointerId)) finishDrag();
        }}
        onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={finishDrag} onPointerCancel={finishDrag}
        onFocusCapture={e => { keyboardFocus.current = e.target.matches(':focus-visible'); }}
        onBlurCapture={() => { keyboardFocus.current = false; }}
        onWheel={e => { if (e.deltaX || e.shiftKey) slide.current = null; }}
        onDragStart={e => e.preventDefault()}
        onClickCapture={e => { if (dragged.current) { e.preventDefault(); e.stopPropagation(); dragged.current = false; } }}>
        {Array.from({ length: loop ? 2 * count : count }, (_, index) => {
          const product = products[modulo(index, count)];
          // Loop copies skip Tab, but their links and buttons still take pointer focus.
          const copy = index >= count;
          return (
            <div key={`${index}-${product.id}`} className="flex-none ps-4 sm:ps-6">
              <ProductCard product={product} tabIndex={copy ? -1 : undefined} className="w-[260px] sm:w-[285px] h-full" />
            </div>
          );
        })}
      </div>
      {loop && <>
        {!reduced && (
          <button type="button" onClick={() => setPaused(value => !value)}
            className="absolute end-2 top-2 z-10 grid size-11 place-items-center rounded-full border border-[var(--border-color)] bg-[var(--bg-surface)] text-burgundy-primary shadow-sm hover:bg-blush"
            aria-label={paused ? t('experience.play') : t('experience.pause')}>
            {paused ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
          </button>
        )}
        <button type="button" className={`${buttonClass} start-2`} aria-label={t('common.previous')} onClick={() => move(-1)}>
          <ChevronLeft aria-hidden="true" className="rtl-flip size-5" />
        </button>
        <button type="button" className={`${buttonClass} end-2`} aria-label={t('common.next')} onClick={() => move(1)}>
          <ChevronRight aria-hidden="true" className="rtl-flip size-5" />
        </button>
      </>}
    </div>
  );
}
