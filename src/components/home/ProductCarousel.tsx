import { useLayoutEffect, useRef, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import ProductCard from '@/components/store/ProductCard';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Product } from '@/types';

// Five cards cover the 1280px section even at the narrowest 260px card width.
const edgeCards = 5;
const slideDuration = 220;
const modulo = (value: number, size: number) => ((value % size) + size) % size;

export default function ProductCarousel({ products }: { products: Product[] }) {
  const { t } = useTranslation();
  const { isRTL } = useLanguage();
  const viewport = useRef<HTMLDivElement>(null);
  const step = useRef(0);
  const slide = useRef<{ startedAt: number; distance: number; applied: number } | null>(null);
  const hovered = useRef(false);
  const keyboardFocus = useRef(false);
  const pressed = useRef(false);
  const drag = useRef<{ x: number; scroll: number } | null>(null);
  const dragged = useRef(false);
  const count = products.length;
  const padding = count > 1 ? edgeCards : 0;
  const sign = isRTL ? -1 : 1;

  useLayoutEffect(() => {
    const rail = viewport.current;
    const card = rail?.firstElementChild;
    if (!rail || !card || !padding) return;
    const measure = () => {
      const width = card.getBoundingClientRect().width;
      const index = step.current ? rail.scrollLeft * sign / step.current : padding;
      step.current = width;
      rail.scrollLeft = sign * index * width;
    };
    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(card);
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let lastTime = 0;
    let fraction = 0;
    let visible = false;

    // Equivalent cards at both ends let native swipes and buttons cross the loop seam.
    const center = () => {
      if (pressed.current) return;
      const width = step.current;
      const offset = rail.scrollLeft * sign - padding * width;
      if (width && (offset < 0 || offset >= count * width)) {
        rail.scrollLeft = sign * (padding * width + modulo(offset, count * width));
      }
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
        rail.scrollLeft += sign * (offset - current.applied);
        current.applied = offset;
        center();
        if (progress === 1) slide.current = null;
      } else if (!hovered.current && !pressed.current && !keyboardFocus.current && rail.scrollLeft === lastScroll) {
        // Let native touch and trackpad scrolling finish before advancing.
        const distance = fraction + elapsed * (step.current * count / Math.max(18000, count * 5000));
        const pixels = Math.floor(distance);
        fraction = distance - pixels;
        if (pixels) {
          rail.scrollLeft += sign * pixels;
          center();
        }
      }
      lastScroll = rail.scrollLeft;
      frame = requestAnimationFrame(tick);
    };
    const updatePlayback = () => {
      cancelAnimationFrame(frame);
      lastTime = performance.now();
      if (motion.matches) slide.current = null;
      if (visible && !motion.matches) frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      updatePlayback();
    });
    observer.observe(rail);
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
    };
  }, [count, padding, sign]);

  const move = (direction: number) => {
    const rail = viewport.current;
    if (!rail) return;
    const current = slide.current;
    const remaining = current ? current.distance - current.applied : 0;
    const distance = direction * step.current + remaining;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      rail.scrollLeft += sign * distance;
      return;
    }
    slide.current = { startedAt: performance.now(), distance, applied: 0 };
  };
  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !padding) return;
    slide.current = null;
    pressed.current = true;
    dragged.current = false;
    if (event.pointerType === 'mouse') drag.current = { x: event.clientX, scroll: event.currentTarget.scrollLeft };
  };
  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current || !event.buttons) return;
    const dx = event.clientX - drag.current.x;
    if (!dragged.current && Math.abs(dx) < 6) return;
    dragged.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    const origin = padding * step.current;
    const offset = sign * (drag.current.scroll - dx) - origin;
    event.currentTarget.scrollLeft = sign * (origin + modulo(offset, step.current * count));
  };
  const finishDrag = () => {
    pressed.current = false;
    drag.current = null;
  };
  const buttonClass = 'absolute top-1/2 z-10 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-[var(--border-color)] bg-[var(--bg-surface)] text-burgundy-primary shadow-md hover:bg-blush focus-visible:outline-2 focus-visible:outline-burgundy-primary dark:text-burgundy-rose';

  return (
    <div className="relative rounded-3xl border border-[var(--border-subtle)] bg-gradient-to-b from-[var(--bg-muted)]/35 via-[var(--bg-surface)]/60 to-burgundy-primary/[0.04] shadow-sm dark:to-burgundy-deep/30">
      <div ref={viewport} dir={isRTL ? 'rtl' : 'ltr'} role="region" aria-label={t('home.features.premiumProducts.title')}
        className="no-scrollbar flex overflow-x-auto overscroll-x-contain rounded-3xl py-4 select-none sm:py-6"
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
        {Array.from({ length: count + 2 * padding }, (_, slot) => {
          const index = slot - padding;
          const product = products[modulo(index, count)];
          const copy = index < 0 || index >= count;
          return (
            <div key={`${index}-${product.id}`} aria-hidden={copy || undefined} className="flex-none ps-4 sm:ps-6">
              <ProductCard product={product} tabIndex={copy ? -1 : undefined} className="w-[260px] sm:w-[285px] h-full" />
            </div>
          );
        })}
      </div>
      {padding > 0 && <>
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
