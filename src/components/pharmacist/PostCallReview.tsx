import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarDays, ClipboardList } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '@/contexts/AuthContext';
import { bookDoctorReferral, getActiveDoctors, savePharmacistReport } from '@/services/consultations';
import { LinkedReferral } from '@/components/consultation/ReferralDetails';
import Button from '@/components/ui/Button';
import type { Consultation, Doctor } from '@/types';

const field = 'mt-1 block w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-2.5 text-sm font-normal text-[var(--text-primary)]';
const panel = 'space-y-4 rounded-3xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 shadow-sm sm:p-6';

export default function PostCallReview({ session }: { session: Consultation }) {
  const { t } = useTranslation();
  const { user, userProfile } = useAuth();
  const [assessment, setAssessment] = useState(session.pharmacistReport?.problem ?? '');
  const [plan, setPlan] = useState(session.pharmacistReport?.treatment ?? '');
  const [doctors, setDoctors] = useState<Doctor[]>();
  const [failed, setFailed] = useState(false);
  const [doctorId, setDoctorId] = useState('');
  const [reason, setReason] = useState('');
  const [when, setWhen] = useState('');
  const [saving, setSaving] = useState(false);
  const [booking, setBooking] = useState(false);
  useEffect(() => {
    if (session.doctorAppointmentId) return;
    let active = true;
    getActiveDoctors().then(rows => { if (active) setDoctors(rows); }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [session.doctorAppointmentId]);
  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving || !assessment.trim() || !plan.trim()) return;
    setSaving(true);
    try {
      await savePharmacistReport(session.id, { problem: assessment.trim(), treatment: plan.trim() });
      toast.success(t('clinical.saved'));
    } catch { toast.error(t('common.errorMessage')); }
    finally { setSaving(false); }
  }
  async function book(event: FormEvent) {
    event.preventDefault();
    const doctor = doctors?.find(d => d.id === doctorId);
    if (booking || !doctor || !user || !reason.trim()) return;
    const date = new Date(when);
    if (!(date.getTime() > Date.now())) { toast.error(t('clinical.future')); return; }
    setBooking(true);
    try {
      await bookDoctorReferral(session, user.uid, session.pharmacistName || userProfile?.displayName || '', doctor, reason, date.toISOString());
      toast.success(t('clinical.sent'));
    } catch { toast.error(t('common.errorMessage')); }
    finally { setBooking(false); }
  }
  return <section className="grid gap-5 text-start md:grid-cols-2">
    <form onSubmit={save} className={panel}>
      <h2 className="flex items-center gap-2 font-serif text-xl font-bold"><ClipboardList size={20}/>{t('clinical.report')}</h2>
      <p className="rounded-xl bg-[var(--bg-muted)]/60 p-3 text-sm"><strong>{session.customerIntake?.name || session.customerName}</strong>
        {session.customerIntake && <span className="mt-1 block whitespace-pre-wrap break-words">{session.customerIntake.problem}</span>}</p>
      <label className="block text-sm font-medium">{t('clinical.assessment')}<textarea required maxLength={5000} rows={3} className={field} value={assessment} onChange={e=>setAssessment(e.target.value)}/></label>
      <label className="block text-sm font-medium">{t('clinical.plan')}<textarea required maxLength={5000} rows={3} className={field} value={plan} onChange={e=>setPlan(e.target.value)}/></label>
      <Button type="submit" loading={saving} disabled={!assessment.trim() || !plan.trim()}>{t('clinical.save')}</Button>
    </form>
    <section className={panel}>
      <h2 className="flex items-center gap-2 font-serif text-xl font-bold"><CalendarDays size={20}/>{t('clinical.referral')}</h2>
      {session.doctorAppointmentId ? <LinkedReferral key={session.doctorAppointmentId} id={session.doctorAppointmentId}/> :
        failed || !doctors?.length ? <p role="status" className="text-sm">{t(failed ? 'common.errorMessage' : doctors ? 'clinical.noDocs' : 'common.loading')}</p> :
        <form onSubmit={book} className="space-y-4">
          <label className="block text-sm font-medium">{t('clinical.doctor')}<select required className={field} value={doctorId} onChange={e=>setDoctorId(e.target.value)}>
            <option value="">{t('clinical.select')}</option>{doctors.map(d=><option key={d.id} value={d.id}>{d.name} · {d.specialty}</option>)}
          </select></label>
          <label className="block text-sm font-medium">{t('clinical.when')}<input type="datetime-local" required className={field} value={when} onChange={e=>setWhen(e.target.value)}/></label>
          <label className="block text-sm font-medium">{t('clinical.reason')}<textarea required rows={3} maxLength={2000} className={field} value={reason} onChange={e=>setReason(e.target.value)}/></label>
          <Button type="submit" loading={booking} disabled={!doctorId || !reason.trim() || !when}>{t('clinical.book')}</Button>
        </form>}
    </section>
  </section>;
}
