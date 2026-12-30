import { auditedWrite } from '@/services/audit';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, CalendarDays, ChevronRight, CircleCheck, Clock3, FileClock, Search, Stethoscope, Trash2, UserRound } from 'lucide-react';
import toast from 'react-hot-toast';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Input from '@/components/ui/Input';
import { useLanguage } from '@/contexts/LanguageContext';
import { canDeleteConsultation, deleteConsultation, subscribeToAdminConsultations, type AdminConsultation as Consultation } from '@/services/consultations';
import { cn, formatDate, formatDuration, getInitials } from '@/utils/helpers';
import { isStarRating } from '@/utils/consultationRating';

const filters = {
  all: () => true,
  active: (s: Consultation) => ['ringing', 'accepted', 'inCall'].includes(s.status),
  completed: (s: Consultation) => s.status === 'ended',
  pending: (s: Consultation) => s.status === 'ended' && !s.pharmacistReport,
  submitted: (s: Consultation) => Boolean(s.pharmacistReport),
};
type Filter = keyof typeof filters;
const filterKeys = Object.keys(filters) as Filter[];

function patientName(session: Consultation) {
  return session.customerIntake?.name || (session.customerName === 'Client' ? '' : session.customerName);
}

function sessionCode(session: Consultation) {
  return '#' + session.id.slice(0, 8).toUpperCase();
}

function hasDate(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

function SessionStatus({ session, summary = false }: { session: Consultation; summary?: boolean }) {
  const { t } = useTranslation();
  if (summary && session.status === 'ended') {
    const submitted = Boolean(session.pharmacistReport);
    const Icon = submitted ? CircleCheck : FileClock;
    return (
      <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium', submitted
        ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-800 dark:text-amber-300')}>
        <Icon className="size-3.5" aria-hidden="true" />
        {t(submitted ? 'admin.consultations.submitted' : 'admin.consultations.pending')}
      </span>
    );
  }
  const variant = session.status === 'ended' ? 'success' : filters.active(session) ? 'primary' : 'neutral';
  return <Badge variant={variant}>{t(`admin.consultations.status.${session.status}`)}</Badge>;
}

function SessionRecord({ session, onDelete }: { session: Consultation; onDelete: () => void }) {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const logged = useRef('');
  useEffect(() => {
    if (logged.current === session.id) return;
    logged.current = session.id;
    // Log the selected record only, without copying its medical contents.
    void auditedWrite('intake.read', session.id, () => {}).catch(() => {
      logged.current = '';
      toast.error(t('common.errorMessage'));
    });
  }, [session.id, t]);
  const intake = session.customerIntake;
  const report = session.pharmacistReport;
  const showReport = report || session.status === 'ended' || filters.active(session);
  const label = 'text-xs font-semibold text-[var(--text-muted)]';
  const field = 'mt-1 whitespace-pre-wrap text-sm leading-6 [overflow-wrap:anywhere]';
  const dateTime = (value: string) => new Date(value).toLocaleString(language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', {
    dateStyle: 'medium', timeStyle: 'short',
  });

  return (
    <article aria-label={t('admin.consultations.details')} className="@container min-w-0 [overflow-wrap:anywhere]">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-5 py-4 text-xs text-[var(--text-secondary)] sm:px-7">
        <h2 className="font-semibold">{t('admin.consultations.session')} <bdi dir="ltr">{sessionCode(session)}</bdi></h2>
        <div className="order-last flex basis-full flex-wrap items-center gap-x-4 gap-y-2 @xl:order-none @xl:basis-auto">
          {hasDate(session.startedAt) && (
            <time dateTime={session.startedAt} className="flex items-center gap-1.5">
              <CalendarDays className="size-4" aria-hidden="true" />
              {dateTime(session.startedAt)}
            </time>
          )}
          {session.duration > 0 && (
            <span className="flex items-center gap-1.5 tabular-nums">
              <Clock3 className="size-4" aria-hidden="true" />
              <span className="sr-only">{t('consultation.history.duration')}</span>
              <bdi dir="ltr">{formatDuration(session.duration)}</bdi>
            </span>
          )}
        </div>
        <span className="ms-auto"><SessionStatus session={session} /></span>
      </header>

      <div className="divide-y divide-[var(--border-subtle)] px-5 sm:px-7">
        <section className="space-y-4 py-6">
          <h3 className="flex items-center gap-2.5 font-serif text-xl font-bold">
            <UserRound className="size-5 text-burgundy-primary dark:text-burgundy-rose" aria-hidden="true" />
            {t('admin.consultations.intake')}
          </h3>
          <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-5 gap-y-4 sm:grid-cols-[minmax(0,1fr)_minmax(5rem,30%)]">
            <div>
              <dt className={label}>{t('admin.consultations.patient')}</dt>
              <dd className="mt-1 text-sm font-semibold"><bdi>{patientName(session) || '—'}</bdi></dd>
            </div>
            {intake?.age != null && (
              <div className="pe-4 sm:pe-10">
                <dt className={label}>{t('admin.consultations.age')}</dt>
                <dd className="mt-1 text-sm font-semibold">{intake.age}</dd>
              </div>
            )}
            <div className="col-span-2">
              <dt className={label}>{t('admin.consultations.concern')}</dt>
              <dd dir="auto" className={field}>
                {intake?.problem || t(session.intakeUnavailable ? 'admin.consultations.intakeError' : 'admin.consultations.noIntake')}
              </dd>
            </div>
          </dl>
        </section>

        <section className="space-y-4 py-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="flex items-center gap-2.5 font-serif text-xl font-bold">
              <Stethoscope className="size-5 text-burgundy-primary dark:text-burgundy-rose" aria-hidden="true" />
              {t(showReport ? 'admin.consultations.report' : 'consultation.history.pharmacist')}
            </h3>
            {session.status === 'ended' && <SessionStatus session={session} summary />}
          </div>
          <p className="text-sm font-semibold"><bdi>{session.pharmacistName || t('admin.consultations.unassigned')}</bdi></p>
          {session.status === 'ended' && isStarRating(session.patientRating) && (
            <p className="text-sm text-[var(--text-secondary)]">
              {t('pharmacist.reports.patientRating')} <bdi dir="ltr" className="font-bold">{session.patientRating} / 5</bdi>
            </p>
          )}
          {report ? (
            <dl className="space-y-4">
              <div>
                <dt className={label}>{t('admin.consultations.assessment')}</dt>
                <dd dir="auto" className={field}>{report.problem}</dd>
              </div>
              <div className="rounded-xl bg-[var(--bg-muted)]/60 px-4 py-3.5">
                <dt className="text-sm font-semibold text-[var(--text-secondary)]">{t('admin.consultations.treatment')}</dt>
                <dd dir="auto" className={field}>{report.treatment}</dd>
              </div>
            </dl>
          ) : showReport && (
            <p role="status" className="rounded-xl bg-[var(--bg-primary)] p-4 text-sm leading-6 text-[var(--text-secondary)]">
              {t(session.status === 'ended' ? 'admin.consultations.awaiting' : 'admin.consultations.inProgress')}
            </p>
          )}
          {session.notes && (
            <div>
              <h4 className={label}>{t('consultation.history.notes')}</h4>
              <p dir="auto" className={field}>{session.notes}</p>
            </div>
          )}
          {hasDate(report?.updatedAt) && (
            <p className="text-xs text-[var(--text-muted)]">
              {t('admin.consultations.updated')} <time dateTime={report.updatedAt}>{dateTime(report.updatedAt)}</time>
            </p>
          )}
        </section>
      </div>
      {canDeleteConsultation(session.status) && (
        <footer className="flex justify-end border-t px-5 py-3 sm:px-7">
          <button type="button" onClick={onDelete}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40">
            <Trash2 aria-hidden="true" className="size-4" />
            {t('admin.consultations.delete')}
          </button>
        </footer>
      )}
    </article>
  );
}

export default function ConsultationsManagement() {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const [sessions, setSessions] = useState<Consultation[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [selectedId, setSelectedId] = useState('');
  const [mobileDetails, setMobileDetails] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Consultation | null>(null);
  const [deleting, setDeleting] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const previousRow = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLButtonElement>(null);

  useEffect(() => subscribeToAdminConsultations(rows => {
    setSessions(rows);
    setSelectedId(id => id || rows[0]?.id || '');
    setState('ready');
  }, () => setState('error')), [attempt]);

  const term = search.trim().toLowerCase();
  const matches = sessions.filter(session => !term || [
    patientName(session), session.pharmacistName, session.id, sessionCode(session),
  ].some(value => value?.toLowerCase().includes(term)));
  const results = matches.filter(filters[filter]);
  const selected = results.find(row => row.id === selectedId);
  const current = selected ?? results[0];
  const detailOnly = mobileDetails && !!selected;

  function resetSelection() {
    setSelectedId('');
    setMobileDetails(false);
    list.current?.scrollTo(0, 0);
  }

  function showList() {
    setMobileDetails(false);
    requestAnimationFrame(() => previousRow.current?.focus());
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const deleted = await deleteConsultation(deleteTarget);
      setDeleteTarget(null);
      if (!deleted) {
        toast.error(t('admin.consultations.changed'));
        return;
      }
      resetSelection();
      toast.success(t('admin.consultations.deleted'));
      requestAnimationFrame(() => {
        const firstRow = list.current?.querySelector('button');
        (firstRow ?? heading.current)?.focus();
      });
    } catch {
      toast.error(t('admin.consultations.deleteError'));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-col gap-5 text-start">
      <div className={cn('flex flex-wrap items-center justify-between gap-4', detailOnly && 'max-md:hidden')}>
        <h1 ref={heading} tabIndex={-1} className="scroll-mt-20 font-serif text-2xl font-bold sm:text-3xl">{t('admin.consultations.title')}</h1>
        <div className="w-full sm:max-w-sm">
          <Input type="search" icon={Search} autoComplete="off" value={search}
            aria-label={t('admin.consultations.search')} placeholder={t('admin.consultations.search')}
            onChange={event => { setSearch(event.target.value); resetSelection(); }} />
        </div>
      </div>

      {state === 'ready' && (
        <div role="group" aria-label={t('common.filter')}
          className={cn('flex flex-wrap gap-2 md:gap-x-3 md:border-b', detailOnly && 'max-md:hidden')}>
          {filterKeys.map(key => (
            <button key={key} type="button" aria-pressed={filter === key}
              onClick={() => { setFilter(key); resetSelection(); }}
              className="flex items-center gap-2 rounded-lg px-2 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]/60 aria-pressed:font-semibold aria-pressed:text-burgundy-primary max-md:aria-pressed:bg-[var(--bg-muted)] sm:text-sm md:rounded-none md:border-b-2 md:border-transparent! md:py-3 md:aria-pressed:border-burgundy-primary! dark:aria-pressed:text-cream">
              {t(`admin.consultations.${key}`)}
              <span className={cn('min-w-6 rounded-full px-1.5 py-0.5 text-xs tabular-nums',
                filter === key ? 'bg-burgundy-primary text-white' : 'bg-[var(--bg-muted)]')}>
                {matches.filter(filters[key]).length}
              </span>
            </button>
          ))}
        </div>
      )}

      {state !== 'ready' || !current ? (
        <div role="status" className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-14 text-center text-sm">
          {state === 'loading' && t('common.loading')}
          {state === 'error' && (
            <>
              <p className="mb-3">{t('admin.consultations.loadError')}</p>
              <Button onClick={() => { setState('loading'); setAttempt(n => n + 1); }}>{t('common.retry')}</Button>
            </>
          )}
          {state === 'ready' && t(sessions.length ? 'common.noResults' : 'admin.consultations.empty')}
        </div>
      ) : (
        <div className="grid overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] shadow-sm md:grid-cols-[minmax(16rem,32%)_minmax(0,1fr)]">
          <div ref={list} className={cn('min-w-0 divide-y divide-[var(--border-subtle)] md:max-h-[max(30rem,calc(100dvh-16rem))] md:overflow-y-auto md:border-e md:[scrollbar-width:thin] md:[scrollbar-color:var(--border-color)_transparent]', detailOnly && 'hidden md:block')}>
            {results.map(session => {
              const name = patientName(session) || t('admin.consultations.patient');
              const active = current.id === session.id;
              return (
                <button key={session.id} type="button" aria-pressed={active}
                  onClick={event => {
                    previousRow.current = event.currentTarget;
                    setSelectedId(session.id);
                    setMobileDetails(true);
                    requestAnimationFrame(() => back.current?.focus());
                  }}
                  className="flex w-full scroll-mt-16 items-center gap-3 border-s-[3px] border-s-transparent! px-4 py-4 text-start hover:bg-[var(--bg-muted)]/40 focus-visible:outline-offset-[-3px] md:aria-pressed:border-s-burgundy-primary! md:aria-pressed:bg-[var(--bg-muted)]/60">
                  <span aria-hidden="true" className={cn('grid size-9 shrink-0 place-items-center rounded-full bg-[var(--bg-muted)] text-xs font-semibold text-[var(--text-secondary)]',
                    active && 'md:bg-burgundy-primary md:text-white')}>{getInitials(name)}</span>
                  <span className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
                    <bdi className="max-w-full truncate text-sm font-semibold">{name}</bdi>
                    <span className="flex flex-wrap items-center gap-x-2 text-xs text-[var(--text-muted)]">
                      <bdi dir="ltr" className="font-mono">{sessionCode(session)}</bdi>
                      {hasDate(session.startedAt) && formatDate(session.startedAt, language)}
                    </span>
                    <SessionStatus session={session} summary />
                  </span>
                  <ChevronRight aria-hidden="true" className="rtl-flip size-4 shrink-0 text-[var(--text-muted)]" />
                </button>
              );
            })}
          </div>
          <div className={cn('min-w-0', !detailOnly && 'hidden md:block')}>
            <button ref={back} type="button" onClick={showList}
              className="flex scroll-mt-20 items-center gap-2 px-5 pt-5 text-sm font-semibold text-[var(--text-secondary)] md:hidden">
              <ArrowLeft aria-hidden="true" className="rtl-flip size-4" />
              {t('admin.consultations.back')}
            </button>
            <SessionRecord session={current} onDelete={() => setDeleteTarget(current)} />
          </div>
        </div>
      )}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title={t('admin.consultations.deleteTitle')}
        message={deleteTarget && (
          <>
            <span className="mb-2 block font-semibold text-[var(--text-primary)]">
              <bdi>{patientName(deleteTarget) || t('admin.consultations.patient')}</bdi>
              {' · '}<bdi dir="ltr">{sessionCode(deleteTarget)}</bdi>
            </span>
            {t('admin.consultations.deleteWarning')}
          </>
        )}
        confirmLabel={t('admin.consultations.deleteForever')}
      />
    </div>
  );
}
