import { useTranslation } from 'react-i18next';
import { Phone, PhoneOff, PhoneIncoming } from 'lucide-react';
import Button from '@/components/ui/Button';

interface Props {
  count: number;
  accepting: boolean;
  onAccept: () => void;
  onReject: () => void;
}

export default function IncomingCallNotification({ count, accepting, onAccept, onReject }: Props) {
  const { t } = useTranslation();
  const title = t('pharmacist.consultation.incoming');
  return (
    <aside aria-label={title}
      className="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[110] max-h-[calc(100dvh-2rem)] w-96 max-w-[calc(100%-2rem)] overflow-y-auto rounded-3xl border border-burgundy-primary/40 bg-[var(--bg-surface)] p-5 text-start shadow-2xl animate-slide-up sm:right-6 sm:bottom-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="mb-5 flex items-center gap-3" role="status">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-burgundy-primary/10 text-burgundy-primary dark:text-cream">
          <PhoneIncoming aria-hidden="true" className="size-6" />
        </span>
        <div>
          <h3 className="font-serif text-lg font-bold text-[var(--text-primary)]">{title}</h3>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {count > 1 ? t('pharmacist.consultation.waitCount', { total: count }) : t('pharmacist.consultation.firstAnswer')}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button className="min-h-11" variant="outline" disabled={accepting} onClick={onReject} icon={PhoneOff}>
          {t('pharmacist.consultation.skip')}
        </Button>
        <Button className="min-h-11" loading={accepting} onClick={onAccept} icon={Phone}>
          {t('pharmacist.consultation.accept')}
        </Button>
      </div>
    </aside>
  );
}
