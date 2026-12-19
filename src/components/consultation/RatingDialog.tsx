import { useEffect, useId, useRef, useState } from 'react';
import { Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import { rateConsultation } from '@/services/consultations';
import { cn } from '@/utils/helpers';

interface Props {
  sessionId: string;
  pharmacistName: string;
  onClose: () => void;
}

export default function RatingDialog({ sessionId, pharmacistName, onClose }: Props) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [stars, setStars] = useState(0);
  const [hover, setHover] = useState(0);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!stars || saving) return;
    setSaving(true);
    setFailed(false);
    try {
      const result = await rateConsultation(sessionId, stars);
      toast.success(t(result === 'submitted' ? 'consultation.rating.thanks' : 'consultation.rating.already'));
      onClose();
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby={title} onCancel={event => {
      event.preventDefault();
      if (!saving) onClose();
    }} className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-3xl bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl backdrop:bg-stone-950/60 backdrop:backdrop-blur-sm">
      <form onSubmit={submit} className="px-5 py-7 text-center sm:px-8">
        <p className="text-sm font-medium text-[var(--text-muted)]">{t('toast.consultationEnded')}</p>
        <h2 id={title} className="mt-2 font-serif text-2xl font-bold">{t('consultation.rating.title')}</h2>
        <p className="mt-2 text-sm font-semibold [overflow-wrap:anywhere]"><bdi>{pharmacistName || t('clinical.avatarLabel')}</bdi></p>
        <fieldset disabled={saving} className="mt-5">
          <legend className="sr-only">{t('consultation.rating.choose')}</legend>
          <div className="flex justify-center" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map(n => (
              <label key={n} className="grid size-12 cursor-pointer place-items-center" onMouseEnter={() => setHover(n)}>
                <input type="radio" name="rating" value={n} required checked={stars === n}
                  aria-label={t('consultation.rating.score', { score: n })}
                  onChange={() => { setStars(n); setHover(0); }} className="peer sr-only" />
                <Star aria-hidden="true" strokeWidth={1.6} className={cn(
                  'size-9 rounded transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-burgundy-primary',
                  (hover || stars) >= n ? 'fill-amber-400 text-amber-600' : 'text-[var(--text-muted)]'
                )} />
              </label>
            ))}
          </div>
          <p aria-live="polite" className="mt-2 text-sm text-[var(--text-secondary)]">
            {stars ? t('consultation.rating.score', { score: stars }) : t('consultation.rating.choose')}
          </p>
        </fieldset>
        {failed && <p role="alert" className="mt-3 text-sm text-rose-700">{t('consultation.rating.error')}</p>}
        <Button type="submit" fullWidth disabled={!stars} loading={saving} className="mt-6">{t('consultation.rating.send')}</Button>
        <Button type="button" variant="ghost" fullWidth disabled={saving} onClick={onClose} className="mt-1">
          {t('consultation.rating.skip')}
        </Button>
      </form>
    </dialog>
  );
}
