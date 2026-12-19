import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ClipboardList, CircleCheck } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import Button from '@/components/ui/Button';
import { getConsultationIntake } from '@/services/consultations';
import type { Consultation } from '@/types';
import { cn, formatDate, formatDuration } from '@/utils/helpers';
import ConsultationReportForm, { type ReportDraft } from './ConsultationReportForm';

const pageSize = 4;

function PendingRow({ session, expanded, toggle, draft, onDraftChange }: {
  session: Consultation;
  expanded: boolean;
  toggle: () => void;
  draft?: ReportDraft;
  onDraftChange: (draft: ReportDraft | undefined) => void;
}) {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const panelId = useId();
  const [intake, setIntake] = useState(session.customerIntake);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(!intake);
  const [attempt, setAttempt] = useState(0);

  // Only fetch private intake for the visible page, never the pharmacist's full history.
  useEffect(() => {
    if (session.customerIntake) return;
    let active = true;
    getConsultationIntake(session.id)
      .then(data => { if (active) setIntake(data); })
      .catch(() => { if (active) setFailed(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [session.id, session.customerIntake, attempt]);

  const name = intake?.name || (session.customerName !== 'Client' && session.customerName);
  return (
    <li>
      <button type="button" onClick={toggle} aria-expanded={expanded} aria-controls={panelId}
        className="flex w-full flex-wrap items-center justify-between gap-3 py-4 text-start">
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold">
            <bdi className="truncate">{name || t('admin.consultations.session')}</bdi>
            <bdi dir="ltr" className="font-mono text-xs font-normal text-[var(--text-muted)]">#{session.id.slice(0, 8).toUpperCase()}</bdi>
          </span>
          <span className="mt-1 flex flex-wrap gap-x-3 text-xs text-[var(--text-muted)]">
            {formatDate(session.startedAt, language)}
            {session.duration > 0 && <bdi dir="ltr">{formatDuration(session.duration)}</bdi>}
          </span>
        </span>
        <span className="flex items-center gap-2 rounded-xl bg-[var(--bg-muted)] px-3 py-2 text-xs font-semibold text-[var(--text-secondary)]">
          {t(expanded ? 'pharmacist.reports.close' : 'pharmacist.reports.write')}
          <ChevronDown aria-hidden="true" className={cn('size-4', expanded && 'rotate-180')} />
        </span>
      </button>
      <div id={panelId} hidden={!expanded} className="pb-5">
        {expanded && (loading ? <p role="status">{t('common.loading')}</p> : failed ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-sm">
            {t('admin.consultations.intakeError')}
            <Button size="sm" onClick={() => { setLoading(true); setFailed(false); setAttempt(n => n + 1); }}>{t('common.retry')}</Button>
          </div>
        ) : <ConsultationReportForm session={{ ...session, customerIntake: intake }} draft={draft} onDraftChange={onDraftChange} />)}
      </div>
    </li>
  );
}

export default function PendingReports({ sessions }: { sessions: Consultation[] }) {
  const { t } = useTranslation();
  const [expandedId, setExpandedId] = useState('');
  // Keep drafts separate when switching patients or pages. Nothing is persisted on this device.
  const [drafts, setDrafts] = useState<Record<string, ReportDraft | undefined>>({});
  const [page, setPage] = useState(0);
  const pending = sessions.filter(s => s.status === 'ended' && !s.pharmacistReport)
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
  const pageCount = Math.ceil(pending.length / pageSize);
  const current = Math.max(0, Math.min(page, pageCount - 1));
  const visible = pending.slice(current * pageSize, (current + 1) * pageSize);

  return (
    <section className="min-w-0 rounded-3xl border bg-[var(--bg-surface)] px-5 py-5 shadow-sm sm:px-7">
      <div className="flex items-center gap-3">
        <ClipboardList aria-hidden="true" className="size-5 text-burgundy-primary dark:text-cream" />
        <h2 className="font-serif text-xl font-bold">{t('pharmacist.reports.pending')}</h2>
        <span aria-live="polite" className="rounded-full bg-burgundy-primary px-3 py-1 text-sm font-bold text-white">{pending.length}</span>
      </div>
      {pending.length ? (
        <>
          <p className="mb-4 mt-2 text-sm text-[var(--text-muted)]">{t('pharmacist.reports.hint')}</p>
          <ul className="divide-y border-t">
            {visible.map(session => (
              <PendingRow key={session.id} session={session} expanded={expandedId === session.id}
                draft={drafts[session.id]} onDraftChange={draft => setDrafts(old => ({ ...old, [session.id]: draft }))}
                toggle={() => setExpandedId(expandedId === session.id ? '' : session.id)} />
            ))}
          </ul>
          {pageCount > 1 && (
            <div className="flex items-center justify-between border-t pt-3 text-sm">
              <Button size="sm" variant="ghost" disabled={!current} onClick={() => setPage(current - 1)}>{t('common.previous')}</Button>
              <bdi dir="ltr">{current + 1} / {pageCount}</bdi>
              <Button size="sm" variant="ghost" disabled={current + 1 === pageCount} onClick={() => setPage(current + 1)}>{t('common.next')}</Button>
            </div>
          )}
        </>
      ) : (
        <p className="mt-4 flex items-center gap-2 text-sm text-[var(--text-secondary)]">
          <CircleCheck aria-hidden="true" className="size-5 text-emerald-700" />{t('pharmacist.reports.clear')}
        </p>
      )}
    </section>
  );
}
