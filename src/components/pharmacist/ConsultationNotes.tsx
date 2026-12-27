import { normalizeFieldDigits } from '@/utils/digits';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Save, FileText } from 'lucide-react';
import Button from '@/components/ui/Button';

export interface ConsultationNotesProps {
  initialNotes?: string;
  onSave: (notes: string) => Promise<void>;
}

export const ConsultationNotes: React.FC<ConsultationNotesProps> = ({
  initialNotes = '',
  onSave,
}) => {
  const { t } = useTranslation();
  const [notes, setNotes] = useState(initialNotes);
  const [loading, setLoading] = useState(false);

  const handleSave = async () => {
    setLoading(true);
    try {
      await onSave(notes);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex flex-col gap-3 text-start shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-burgundy-primary dark:text-cream" />
          <h4 className="font-serif text-sm font-semibold text-[var(--text-primary)]">
            {t('pharmacist.consultation.notes')}
          </h4>
        </div>
        <Button size="sm" onClick={handleSave} loading={loading} icon={Save}>
          {t('pharmacist.consultation.saveNotes')}
        </Button>
      </div>

      <textarea onInput={e => normalizeFieldDigits(e.currentTarget)}
        rows={4}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Document clinical diagnosis, recommended active ingredients, cautions, and patient skin condition..."
        className="w-full p-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-xs placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-burgundy-primary/40 focus:border-burgundy-primary"
      />
    </div>
  );
};

export default ConsultationNotes;
