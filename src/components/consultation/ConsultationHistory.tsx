import { useEffect, useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarDays, ChevronDown, CircleCheck, Clock3, FileClock, Star } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { getConsultationIntake } from '@/services/consultations';
import type { Consultation } from '@/types';
import { cn, formatDuration } from '@/utils/helpers';
import { isStarRating } from '@/utils/consultationRating';
import Button from '@/components/ui/Button';
import ConsultationReportForm, { type ReportDraft } from '@/components/pharmacist/ConsultationReportForm';

const pageSize = 6;

function SessionRow({ session, expanded, toggle, draft, onDraftChange }: {
  session: Consultation;
  expanded: boolean;
  toggle: () => void;
  draft?: ReportDraft;
  onDraftChange: (draft?: ReportDraft) => void;
}) {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const panelId = useId();
  const [intake, setIntake] = useState(session.customerIntake);
  const [reportConsent, setReportConsent] = useState(session.reportConsent === true);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(!intake);
  const [attempt, setAttempt] = useState(0);
  const report = session.pharmacistReport;
  const ended = session.status === 'ended';
  const started = new Date(session.startedAt);
  const name = intake?.name || (session.customerName !== 'Client' && session.customerName);
  const action = !ended || !reportConsent ? t('pharmacist.history.view')
    : t(report ? 'pharmacist.reports.view' : 'pharmacist.reports.write');

  // The shared queue contains no patient names. Only fetch intake for this visible page.
  useEffect(() => {
    if (session.customerIntake) return;
    let active = true;
    getConsultationIntake(session.id)
      .then(data => {
        if (!active) return;
        setIntake(data.intake);
        setReportConsent(data.reportConsent);
      })
      .catch(() => { if (active) setFailed(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [session.id, session.customerIntake, attempt]);

  return (
    <li className="min-w-0">
      <button type="button" onClick={toggle} aria-expanded={expanded} aria-controls={panelId}
        className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl px-2 py-4 text-start hover:bg-[var(--bg-muted)]/40">
        <span className="flex min-w-0 flex-auto flex-col gap-2">
          <span className="flex flex-wrap items-center gap-2">
            <bdi className="max-w-full truncate font-semibold">{name || t('admin.consultations.patient')}</bdi>
            <bdi dir="ltr" className="font-mono text-xs text-[var(--text-muted)]">#{session.id.slice(0, 8).toUpperCase()}</bdi>
          </span>
          <span className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[var(--text-secondary)]">
            {Number.isFinite(started.getTime()) && (
              <time dateTime={session.startedAt} className="inline-flex items-center gap-1.5">
                <CalendarDays aria-hidden="true" className="size-4" />
                {started.toLocaleString(language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' })}
              </time>
            )}
            <span className="inline-flex items-center gap-1.5">
              <Clock3 aria-hidden="true" className="size-4" />
              {session.duration > 0 ? <><span className="sr-only">{t('pharmacist.history.duration')}</span>
                <bdi dir="ltr" className="tabular-nums">{formatDuration(session.duration)}</bdi></> : '—'}
            </span>
            {ended ? (
              <span className={cn('inline-flex items-center gap-1.5 font-semibold', report ? 'text-emerald-700' : 'text-amber-800')}>
                {report ? <CircleCheck aria-hidden="true" className="size-4" /> : <FileClock aria-hidden="true" className="size-4" />}
                {t(report ? 'admin.consultations.submitted' : 'admin.consultations.pending')}
              </span>
            ) : t(`admin.consultations.status.${session.status}`)}
          </span>
        </span>
        <span className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--bg-muted)] px-3 text-xs font-semibold text-burgundy-primary dark:text-cream">
          {expanded ? t('pharmacist.reports.close') : action}
          <ChevronDown aria-hidden="true" className={cn('size-4', expanded && 'rotate-180')} />
        </span>
      </button>
      <div id={panelId} hidden={!expanded} className="space-y-4 px-2 pb-6 pt-2 text-sm [overflow-wrap:anywhere]">
        {expanded && <>
          {failed && (
            <div role="alert" className="flex flex-wrap items-center gap-3">
              {t('admin.consultations.intakeError')}
              <Button size="sm" onClick={() => { setLoading(true); setFailed(false); setAttempt(n => n + 1); }}>
                {t('common.retry')}
              </Button>
            </div>
          )}
          {ended && !loading && !failed && !reportConsent && <p>{t('account.call.readOnly')}</p>}
          {loading ? <p role="status">{t('common.loading')}</p> : ended && !report && reportConsent ? (
            <ConsultationReportForm session={{ ...session, customerIntake: intake }} draft={draft} onDraftChange={onDraftChange} />
          ) : (
            <dl className="grid gap-4 rounded-2xl bg-[var(--bg-muted)]/50 p-4 leading-6 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <dt className="font-semibold">{t('admin.consultations.intake')}</dt>
                <dd><bdi>{name || '—'}</bdi>{intake?.age != null && <> · {t('admin.consultations.age')} {intake.age}</>}</dd>
                <dd className="whitespace-pre-wrap" dir="auto">{intake?.problem || t('admin.consultations.noIntake')}</dd>
              </div>
              {report && <>
                <div>
                  <dt className="font-semibold">{t('admin.consultations.assessment')}</dt>
                  <dd className="whitespace-pre-wrap" dir="auto">{report.problem}</dd>
                </div>
                <div>
                  <dt className="font-semibold">{t('admin.consultations.treatment')}</dt>
                  <dd className="whitespace-pre-wrap" dir="auto">{report.treatment}</dd>
                </div>
              </>}
            </dl>
          )}
          {session.notes && <div>
            <h3 className="font-semibold">{t('pharmacist.consultation.notes')}</h3>
            <p dir="auto" className="mt-1 whitespace-pre-wrap leading-6">{session.notes}</p>
          </div>}
          {isStarRating(session.patientRating) && (
            <p className="flex items-center gap-2"><Star aria-hidden="true" className="size-4 fill-amber-400 text-amber-600" />
              {t('pharmacist.reports.patientRating')} <bdi dir="ltr">{session.patientRating} / 5</bdi>
            </p>
          )}
          {ended && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
              {session.doctorAppointmentId && <span>{t('pharmacist.reports.referred')}</span>}
              {report && reportConsent && (
                <Link className="inline-flex min-h-11 items-center font-semibold text-burgundy-primary hover:underline dark:text-cream"
                  to="/pharmacist/consultation" state={{ consultationId: session.id }}>
                  {t('pharmacist.reports.update')}
                </Link>
              )}
              {!session.doctorAppointmentId && (
                <Link className="inline-flex min-h-11 items-center rounded-xl bg-burgundy-primary px-4 font-semibold text-white"
                  to="/pharmacist/consultation" state={{ consultationId: session.id, referral: true }}>
                  {t('pharmacist.reports.referral')}
                </Link>
              )}
            </div>
          )}
        </>}
      </div>
    </li>
  );
}

export default function ConsultationHistory({ consultations }: {
  consultations: Consultation[];
}) {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const [expandedId, setExpandedId] = useState('');
  const [drafts, setDrafts] = useState<Record<string, ReportDraft | undefined>>({});
  const [page, setPage] = useState(0);
  const completed = consultations.filter(s => s.status === 'ended');
  const groups = {
    all: consultations,
    pending: completed.filter(s => !s.pharmacistReport),
    submitted: completed.filter(s => !!s.pharmacistReport),
  };
  const filter = params.get('status');
  const status = filter === 'submitted' || filter === 'pending' ? filter : 'all';
  const rows = groups[status];
  const pageCount = Math.ceil(rows.length / pageSize);
  const current = Math.max(0, Math.min(page, pageCount - 1));
  const visible = rows.slice(current * pageSize, (current + 1) * pageSize);

  return (
    <section className="min-w-0 rounded-3xl border bg-[var(--bg-surface)] p-4 shadow-sm sm:p-6">
      <div role="group" aria-label={t('common.filter')} className="flex flex-wrap gap-2 border-b pb-4">
        {(['all', 'pending', 'submitted'] as const).map(key => (
          <button key={key} type="button" aria-pressed={status === key}
            onClick={() => {
              const next = new URLSearchParams(params);
              if (key === 'all') next.delete('status');
              else next.set('status', key);
              setParams(next, { replace: true });
              setExpandedId('');
              setPage(0);
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--bg-muted)]/60 px-3 text-sm font-semibold aria-pressed:bg-burgundy-primary aria-pressed:text-white">
            {t(key === 'all' ? 'admin.consultations.all' : `pharmacist.reports.${key}`)}
            <span className="rounded-lg bg-[var(--bg-surface)] px-2 py-0.5 text-xs text-burgundy-primary">{groups[key].length}</span>
          </button>
        ))}
      </div>
      {rows.length ? (
        <ul className="divide-y">
          {visible.map(session => (
            <SessionRow key={session.id} session={session} expanded={expandedId === session.id}
              draft={drafts[session.id]} onDraftChange={draft => setDrafts(old => ({ ...old, [session.id]: draft }))}
              toggle={() => setExpandedId(expandedId === session.id ? '' : session.id)} />
          ))}
        </ul>
      ) : (
        <p role="status" className="py-10 text-center text-sm text-[var(--text-secondary)]">
          {t(status === 'all' ? 'pharmacist.history.noHistory' : status === 'pending' ? 'pharmacist.reports.clear' : 'pharmacist.reports.noSubmitted')}
        </p>
      )}
      {pageCount > 1 && (
        <div className="flex items-center justify-between border-t pt-3 text-sm">
          <Button variant="ghost" disabled={!current} onClick={() => setPage(current - 1)}>{t('common.previous')}</Button>
          <bdi dir="ltr">{current + 1} / {pageCount}</bdi>
          <Button variant="ghost" disabled={current + 1 === pageCount} onClick={() => setPage(current + 1)}>{t('common.next')}</Button>
        </div>
      )}
    </section>
  );
}
