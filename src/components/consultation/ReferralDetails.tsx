import { useEffect, useState, type ReactNode } from 'react';
import { CalendarDays, Stethoscope } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { subscribeToPatientAppointments, subscribeToReferral } from '@/services/consultations';
import type { DoctorAppointment } from '@/types';

export function AppointmentDetails({ appointment, children }: { appointment: DoctorAppointment; children?: ReactNode }) {
  const { t, i18n } = useTranslation();
  const date = new Date(appointment.appointmentAt);
  const colors = { requested: 'bg-amber-50 text-amber-900', confirmed: 'bg-emerald-50 text-emerald-800', cancelled: 'bg-rose-50 text-rose-800' };
  return (
    <div className="min-w-0 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-primary)] p-4 text-start">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong className="flex items-center gap-2 break-words text-[var(--text-primary)]"><Stethoscope size={17} />{appointment.doctorName}</strong>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${colors[appointment.status]}`}>{t('clinical.' + appointment.status)}</span>
      </div>
      <p className="mt-3 flex items-center gap-2 text-sm font-medium"><CalendarDays size={16} />
        <time dateTime={appointment.appointmentAt}>{Number.isFinite(date.getTime()) ? date.toLocaleString(i18n.language, {
          day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
        }) : t('clinical.noTime')}</time>
      </p>
      <dl className="mt-3 space-y-2 text-sm">
        <div><dt className="text-xs text-[var(--text-muted)]">{t('clinical.session')}</dt><dd><bdi className="font-mono">#{appointment.consultationId.slice(0, 8).toUpperCase()}</bdi></dd></div>
        <div><dt className="text-xs text-[var(--text-muted)]">{t('clinical.by')}</dt><dd>{appointment.pharmacistName}</dd></div>
        <div><dt className="text-xs text-[var(--text-muted)]">{t('clinical.reason')}</dt><dd className="whitespace-pre-wrap break-words">{appointment.reason}</dd></div>
      </dl>
      {children}
    </div>
  );
}

export function LinkedReferral({ id, actions }: { id: string; actions?: (appointment: DoctorAppointment) => ReactNode }) {
  const { t } = useTranslation();
  const [record, setRecord] = useState<DoctorAppointment | null | undefined>();
  useEffect(() => subscribeToReferral(id, setRecord, () => setRecord(null)), [id]);
  if (!record) return <p role="status" className="text-sm text-[var(--text-muted)]">{t(record === undefined ? 'common.loading' : 'clinical.unavailable')}</p>;
  return <AppointmentDetails appointment={record}>{actions?.(record)}</AppointmentDetails>;
}

export function PatientAppointments({ uid, recentSessionId }: { uid: string; recentSessionId?: string }) {
  const { t } = useTranslation();
  const [appointments, setAppointments] = useState<DoctorAppointment[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => subscribeToPatientAppointments(uid, setAppointments, () => setFailed(true)), [uid]);
  const current = recentSessionId ? appointments?.find(a => a.consultationId === recentSessionId) : undefined;
  const others = appointments?.filter(a => a.id !== current?.id);
  return (
    <section id="doctor-appointments" className="mb-12 rounded-3xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-6 sm:p-8">
      <h2 className="mb-4 flex items-center gap-3 font-serif text-2xl font-bold"><CalendarDays className="text-burgundy-primary" />{t('clinical.title')}</h2>
      {failed || !appointments ? <p role="status">{t(failed ? 'clinical.unavailable' : 'common.loading')}</p> : <>
        {recentSessionId && <div className="mb-4">
          <h3 className="mb-2 text-sm font-bold">{t('clinical.thisSession')}</h3>
          {current ? <AppointmentDetails appointment={current} /> : <p className="text-sm">{t('clinical.noRef')}</p>}
        </div>}
        {!recentSessionId && appointments.length === 0 && <p className="text-sm">{t('clinical.none')}</p>}
        {!!others?.length && <div className="grid gap-4 md:grid-cols-2">{others.map(a => <AppointmentDetails key={a.id} appointment={a} />)}</div>}
      </>}
    </section>
  );
}
