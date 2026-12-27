import { normalizeFieldDigits } from '@/utils/digits';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CircleCheck, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import { savePharmacistReport } from '@/services/consultations';
import type { Consultation } from '@/types';

export type ReportDraft = Pick<NonNullable<Consultation['pharmacistReport']>, 'problem' | 'treatment'>;

interface Props {
  session: Consultation;
  draft?: ReportDraft;
  onDraftChange?: (draft: ReportDraft | undefined) => void;
}

export default function ConsultationReportForm({ session, draft, onDraftChange }: Props) {
  const { t } = useTranslation();
  const [original] = useState(session.pharmacistReport);
  const [localDraft, setLocalDraft] = useState<ReportDraft>(original ?? { problem: '', treatment: '' });
  const { problem, treatment } = draft ?? localDraft;
  const setDraft = onDraftChange ?? setLocalDraft;
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const intake = session.customerIntake;
  const ready = Boolean(problem.trim() && treatment.trim());
  const field = 'w-full rounded-xl border bg-[var(--bg-surface)] p-3 text-sm font-normal leading-6 text-[var(--text-primary)] focus:outline-burgundy-primary';

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready || saving) return;
    setSaving(true);
    setFailed(false);
    try {
      await savePharmacistReport(session.id, { problem: problem.trim(), treatment: treatment.trim() }, original);
      onDraftChange?.(undefined);
      toast.success(t('pharmacist.reports.sent'));
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 text-start">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-serif text-lg font-bold">{t('admin.consultations.report')}</h3>
        {original && (
          <span className="flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <CircleCheck className="size-4" /> {t('admin.consultations.submitted')}
          </span>
        )}
      </div>
      <div className="rounded-xl bg-[var(--bg-muted)]/60 p-4 text-sm [overflow-wrap:anywhere]">
        <p className="font-semibold">
          <bdi>{intake?.name || (session.customerName !== 'Client' && session.customerName) || t('admin.consultations.patient')}</bdi>
          {intake?.age && <span className="ms-3 text-xs font-medium">{t('admin.consultations.age')} {intake.age}</span>}
        </p>
        <p dir="auto" className="mt-1 whitespace-pre-wrap leading-6">{intake?.problem || t('admin.consultations.noIntake')}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t('admin.consultations.assessment')}
          <textarea onInput={e => normalizeFieldDigits(e.currentTarget)} required dir="auto" rows={3} maxLength={3000} value={problem} disabled={saving}
            onChange={e => setDraft({ problem: e.target.value, treatment })} className={field} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t('admin.consultations.treatment')}
          <textarea onInput={e => normalizeFieldDigits(e.currentTarget)} required dir="auto" rows={3} maxLength={3000} value={treatment} disabled={saving}
            onChange={e => setDraft({ problem, treatment: e.target.value })} className={field} />
        </label>
      </div>
      {failed && <p role="alert" className="text-sm text-rose-700">{t('pharmacist.reports.error')}</p>}
      <Button type="submit" icon={Send} disabled={!ready} loading={saving}>
        {t(original ? 'pharmacist.reports.update' : 'pharmacist.reports.submit')}
      </Button>
    </form>
  );
}
