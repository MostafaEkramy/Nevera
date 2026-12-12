import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { collection, doc, getDoc, onSnapshot, orderBy, query } from 'firebase/firestore';
import { CalendarDays, CheckCircle2, ChevronDown, ClipboardList, Clock, FileText, Phone, UserRound } from 'lucide-react';
import { db } from '@/services/firebase';
import { updateDoctorAppointmentStatus } from '@/services/admin';
import type { Consultation, ConsultationIntake, DoctorAppointment } from '@/types';
import { formatDate, formatDuration } from '@/utils/helpers';
import { LinkedReferral } from '@/components/consultation/ReferralDetails';
import StatsCard from '@/components/admin/StatsCard';
import StatusBadge from '@/components/ui/StatusBadge';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

function BookingActions({ appointment }: { appointment: DoctorAppointment }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  async function update(status: 'confirmed' | 'cancelled') {
    if (busy || (status === 'cancelled' && !window.confirm(t('clinical.confirmCancel')))) return;
    setBusy(true);
    try { await updateDoctorAppointmentStatus(appointment.id, status); }
    catch { toast.error(t('common.errorMessage')); }
    finally { setBusy(false); }
  }
  if (appointment.status !== 'requested') return null;
  return <div className="mt-4 flex flex-wrap gap-2">
    <Button size="sm" disabled={busy} onClick={() => void update('confirmed')}>{t('clinical.confirm')}</Button>
    <Button size="sm" variant="ghost" disabled={busy} onClick={() => void update('cancelled')}>{t('clinical.cancel')}</Button>
  </div>;
}

function SessionFile({ session, expanded, toggle }: { session: Consultation; expanded: boolean; toggle: () => void }) {
  const { t, i18n } = useTranslation();
  const [intake, setIntake] = useState<ConsultationIntake | null | undefined>(session.customerIntake);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    getDoc(doc(db, 'consultationPrivateData', session.id)).then(snap => {
      if (active) setIntake(snap.data()?.customerIntake ?? session.customerIntake ?? null);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [session.id, session.customerIntake]);
  const patient = intake?.name || (session.customerName !== 'Client' && session.customerName) || t('clinical.unknown');
  const report = session.pharmacistReport;
  const heading = 'mb-3 flex items-center gap-2 text-sm font-bold text-[var(--text-secondary)]';
  return <article className="overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] shadow-sm">
    <button type="button" aria-expanded={expanded} aria-controls={'session-' + session.id} onClick={toggle}
      className="flex w-full items-center justify-between gap-3 px-5 py-4 text-start hover:bg-[var(--bg-muted)]/40 sm:px-7">
      <span className="min-w-0">
        <span className="mb-1 block text-xs text-[var(--text-muted)]">{t('clinical.session')} <bdi className="font-mono">#{session.id.slice(0, 8).toUpperCase()}</bdi></span>
        <span className="block break-words font-serif text-xl font-bold">{patient}</span>
        <span className="mt-1 block text-xs text-[var(--text-muted)]">{formatDate(session.startedAt, i18n.language)} · {session.pharmacistName || t('clinical.unassigned')}{session.duration > 0 && ' · ' + formatDuration(session.duration)}</span>
      </span>
      <span className="flex shrink-0 items-center gap-2">{session.status === 'ended' ? <span className="rounded-full bg-[var(--bg-muted)] px-3 py-1 text-xs">{t('clinical.statusEnded')}</span> : <StatusBadge status={session.status} size="sm" />}<ChevronDown size={17} className={expanded ? 'rotate-180' : ''}/></span>
    </button>
    {expanded && <div id={'session-' + session.id} className="border-t border-[var(--border-subtle)] px-5 py-5 sm:px-7">
      <div className="grid gap-5 md:grid-cols-2">
        <section className="min-w-0 rounded-xl bg-[var(--bg-primary)] p-4">
          <h3 className={heading}><UserRound size={17}/>{t('clinical.intake')}</h3>
          {intake ? <><p className="text-sm font-medium">{intake.name} · {t('clinical.years', { age: intake.age })}</p>
          <p className="mt-3 text-xs text-[var(--text-muted)]">{t('clinical.problem')}</p><p className="mt-1 whitespace-pre-wrap break-words text-sm">{intake.problem}</p></> :
          <p role="status" className="text-sm">{t(failed ? 'common.errorMessage' : intake === undefined ? 'common.loading' : 'clinical.noIntake')}</p>}
        </section>
        <section className="min-w-0 rounded-xl border border-[var(--border-subtle)] p-4">
          <h3 className={heading}><ClipboardList size={17}/>{t('clinical.report')}</h3>
          {report ? <dl className="space-y-3 text-sm">{[['assessment',report.problem],['plan',report.treatment]].map(([label,value]) =>
            <div key={label}><dt className="text-xs text-[var(--text-muted)]">{t('clinical.' + label)}</dt><dd className="mt-1 whitespace-pre-wrap break-words">{value}</dd></div>)}</dl>
            : <p className="text-sm text-[var(--text-muted)]">{t('clinical.noReport')}</p>}
        </section>
      </div>
      <section className="mt-5"><h3 className={heading}><CalendarDays size={17}/>{t('clinical.referral')}</h3>
        {session.doctorAppointmentId ? <LinkedReferral key={session.doctorAppointmentId} id={session.doctorAppointmentId} actions={a => <BookingActions appointment={a} />} /> :
        <p className="text-sm text-[var(--text-muted)]">{t('clinical.noRef')}</p>}
      </section>
    </div>}
  </article>;
}

export default function ConsultationsManagement() {
  const { t } = useTranslation();
  const [sessions, setSessions] = useState<Consultation[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [visible, setVisible] = useState(10);
  const [open, setOpen] = useState<string | null | undefined>();
  useEffect(() => onSnapshot(query(collection(db, 'consultations'), orderBy('createdAt', 'desc')), snap => {
    setSessions(snap.docs.map(d => ({ ...d.data(), id: d.id } as Consultation)));
    setState('ready');
  }, () => setState('error')), []);
  const selected = open === undefined ? sessions[0]?.id : open;
  return <div className="space-y-6 text-start">
    <h1 className="font-serif text-3xl font-bold">{t('admin.consultations.title')}</h1>
    <div className="grid gap-3 sm:grid-cols-3">
      <StatsCard label={t('admin.consultations.total')} value={sessions.length} icon={Phone} color="burgundy" />
      <StatsCard label={t('admin.consultations.active')} value={sessions.filter(s => ['ringing','inCall','accepted'].includes(s.status)).length} icon={Clock} color="amber" />
      <StatsCard label={t('admin.consultations.completed')} value={sessions.filter(s => s.status === 'ended').length} icon={CheckCircle2} color="emerald" />
    </div>
    <h2 className="flex items-center gap-2 font-serif text-xl font-bold"><FileText size={20}/>{t('clinical.sessions')}</h2>
    {state !== 'ready' || !sessions.length ? <p role="status">{t(state === 'error' ? 'common.errorMessage' : state === 'loading' ? 'common.loading' : 'clinical.empty')}</p> :
      <div className="space-y-3">{sessions.slice(0, visible).map(session => <SessionFile key={session.id} session={session} expanded={selected === session.id} toggle={() => setOpen(selected === session.id ? null : session.id)} />)}</div>}
    {sessions.length > visible && <Button variant="ghost" onClick={() => setVisible(v => v + 10)}>{t('clinical.loadMore')}</Button>}
  </div>;
}
