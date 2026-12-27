import { westernDigits } from '@/utils/digits';
import { useEffect, useState, type FormEvent } from 'react';
import { CalendarDays, CheckCircle2, ClipboardList, Send, UserPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import { getUserProfile } from '@/services/auth';
import {
  markDispensed, sendPrescription, watchAppointments, watchDoctor, watchPrescriptions,
} from '@/services/doctorPortal';
import type { Doctor, DoctorAppointment, Prescription } from '@/types';

type View = 'referrals' | 'sent' | 'inbox';
type Draft = DoctorAppointment | 'external';
const card = 'min-w-0 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-sm sm:p-6 [overflow-wrap:anywhere]';
const muted = 'text-sm text-[var(--text-secondary)]';
const dateText = (date: string, ar: boolean) => new Date(date).toLocaleString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', {
  dateStyle: 'medium', timeStyle: 'short',
});

function PrescriptionForm({ doctor, draft, close }: { doctor: Doctor; draft: Draft; close: () => void }) {
  const { isRTL: ar } = useLanguage();
  const [draftId] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? '').trim();
    if (!value('medicines') || (draft === 'external' && !value('patientName'))) {
      setError(ar ? 'أكمل البيانات المطلوبة.' : 'Fill in the required fields.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const patient = draft === 'external'
        ? { kind: 'external' as const, draftId, patientName: value('patientName'), phone: value('phone') }
        : { kind: 'referral' as const, appointment: draft };
      await sendPrescription(doctor, patient, value('medicines'), value('notes'));
      toast.success(ar ? 'وصلت الروشتة للإدارة للصرف.' : 'Prescription sent for dispensing.');
      close();
    } catch {
      setError(ar ? 'تعذّر الإرسال. راجع البيانات وحالة الحجز والروشتات المرسلة.' :
        'Could not send. Check the details, booking status and sent prescriptions.');
    } finally {
      setBusy(false);
    }
  };
  return <Modal isOpen busy={busy} onClose={close} size="lg" title={ar ? 'روشتة جديدة' : 'New prescription'}>
    <form onSubmit={submit} className="grid gap-4 text-start" autoComplete="off">
      {draft === 'external' ? <>
        <Input required label={ar ? 'اسم المريض غير المسجل' : 'Unregistered patient name'} name="patientName" maxLength={160} />
        <Input required label={ar ? 'رقم التواصل' : 'Contact number'} type="tel" name="phone" dir="ltr"
          pattern="[+]?[0-9٠-٩]{8,15}" title={ar ? 'من ٨ إلى ١٥ رقمًا' : '8 to 15 digits'} />
      </> : <div className="rounded-2xl bg-[var(--bg-primary)] p-4 [overflow-wrap:anywhere]">
        <strong>{draft.customerName}</strong>
        <p className={muted}>{dateText(draft.appointmentAt, ar)} · {draft.reason}</p>
      </div>}
      <Input multiline required rows={5} maxLength={4000} name="medicines" dir="auto"
        label={ar ? 'الأدوية والجرعات وطريقة الاستخدام' : 'Medicines, doses and directions'} />
      <Input multiline rows={2} maxLength={2000} name="notes" dir="auto"
        label={ar ? 'ملاحظات للصرف (اختياري)' : 'Dispensing notes (optional)'} />
      <label className="flex items-start gap-2 text-sm">
        <input required type="checkbox" className="mt-1 size-4 shrink-0 accent-burgundy-primary" />
        {ar ? 'راجعت الروشتة ولدي موافقة المريض على مشاركة بياناته مع إدارة NEVERA للصرف.' :
          'I reviewed the prescription and have permission to share the patient’s details with NEVERA for dispensing.'}
      </label>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <Button loading={busy} type="submit" icon={Send}>{ar ? 'إرسال للإدارة' : 'Send to administration'}</Button>
    </form>
  </Modal>;
}

function PatientContact({ row }: { row: Prescription }) {
  const { isRTL: ar } = useLanguage();
  const [phone, setPhone] = useState<string | null>(row.phone || null);
  const [busy, setBusy] = useState(false);
  if (phone !== null) return <bdi dir="ltr">{westernDigits(phone) || (ar ? 'لا يوجد رقم مسجّل' : 'No number on file')}</bdi>;
  return <button type="button" disabled={busy} className="min-h-11 font-semibold text-burgundy-primary underline"
    onClick={async () => {
      setBusy(true);
      const account = await getUserProfile(row.customerId);
      setPhone(account?.phone || '');
      setBusy(false);
    }}>{ar ? 'عرض رقم الحساب' : 'Show account phone'}</button>;
}

function PrescriptionList({ rows, admin }: { rows: Prescription[]; admin: boolean }) {
  const { isRTL: ar } = useLanguage();
  const { t } = useTranslation();
  const [filter, setFilter] = useState<'pending' | 'dispensed' | 'all'>(admin ? 'pending' : 'all');
  const [selected, setSelected] = useState<Prescription | null>(null);
  const [saving, setSaving] = useState(false);
  const labels = {
    pending: ar ? 'بانتظار الصرف' : 'Pending',
    dispensed: ar ? 'تم الصرف' : 'Dispensed',
    all: ar ? 'الكل' : 'All',
  };
  const confirm = async () => {
    if (saving || !selected) return;
    setSaving(true);
    try {
      await markDispensed(selected.id);
      toast.success(labels.dispensed);
    } catch {
      toast.error(t('common.errorMessage'));
    } finally {
      setSaving(false);
      setSelected(null);
    }
  };
  const visible = rows.filter(r => filter === 'all' || r.status === filter);
  return <>
    <div className="flex flex-wrap gap-2">
      {(['pending', 'dispensed', 'all'] as const).map(key => (
        <Button key={key} aria-pressed={filter === key} variant={filter === key ? 'primary' : 'outline'}
          onClick={() => setFilter(key)}>{labels[key]} ({key === 'all' ? rows.length : rows.filter(r => r.status === key).length})</Button>
      ))}
    </div>
    {!visible.length && <p className={card}>{ar ? 'لا توجد روشتات هنا.' : 'No prescriptions here.'}</p>}
    {visible.map(row => <article key={row.id} className={card}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold"><bdi>{row.patientName}</bdi></h2>
            <span className="rounded-full bg-blush/50 px-3 py-1 text-xs font-bold text-burgundy-primary">
              {row.kind === 'external' ? (ar ? 'غير مسجل' : 'Unregistered') : (ar ? 'إحالة' : 'Referral')}
            </span>
          </div>
          <p className={muted}><bdi>{row.doctorName}</bdi> · {dateText(row.createdAt, ar)}</p>
          {admin && <div className={muted}><PatientContact row={row} /></div>}
          {!admin && row.phone && <bdi dir="ltr" className={muted}>{westernDigits(row.phone)}</bdi>}
        </div>
        <span className={row.status === 'dispensed' ? 'font-semibold text-emerald-700' : 'font-semibold text-amber-800'}>
          {labels[row.status]}
        </span>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div><h3 className="font-bold">{ar ? 'الأدوية والتعليمات' : 'Medicines and directions'}</h3>
          <p dir="auto" className="mt-1 whitespace-pre-wrap">{row.medicines}</p></div>
        {row.notes && <div><h3 className="font-bold">{ar ? 'ملاحظات' : 'Notes'}</h3>
          <p dir="auto" className="mt-1 whitespace-pre-wrap">{row.notes}</p></div>}
      </div>
      {admin && row.status === 'pending' && <Button className="mt-5" icon={CheckCircle2} onClick={() => setSelected(row)}>
        {ar ? 'تسجيل الصرف' : 'Mark dispensed'}
      </Button>}
    </article>)}
    <ConfirmDialog isOpen={!!selected} onClose={() => setSelected(null)} onConfirm={confirm} variant="primary" loading={saving}
      title={ar ? 'تأكيد صرف الروشتة' : 'Confirm dispensing'}
      message={<>{ar ? 'هل تم تسليم الأدوية للمريض' : 'Have the medicines been given to'} <bdi>{selected?.patientName}</bdi>{ar ? '؟' : '?'}</>}
      confirmLabel={ar ? 'نعم، تم الصرف' : 'Confirm dispensing'} />
  </>;
}

function PortalContent({ view, uid, doctorId }: { view: View; uid: string; doctorId?: string }) {
  const { isRTL: ar } = useLanguage();
  const admin = view === 'inbox';
  const [doctor, setDoctor] = useState<Doctor>();
  const [appointments, setAppointments] = useState<DoctorAppointment[]>();
  const [prescriptions, setPrescriptions] = useState<Prescription[]>();
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState<Draft>();
  useEffect(() => {
    if (!admin && !doctorId) return;
    const fail = () => setFailed(true);
    const stop = [watchPrescriptions(admin ? null : { doctorId: doctorId!, uid }, setPrescriptions, fail)];
    if (!admin && doctorId) {
      stop.push(watchDoctor(doctorId, setDoctor, fail));
      if (view === 'referrals') stop.push(watchAppointments(doctorId, setAppointments, fail));
    }
    return () => stop.forEach(unsubscribe => unsubscribe());
  }, [admin, doctorId, uid, view]);

  if (failed || (!admin && !doctorId)) return <p role="alert" className={card}>
    {ar ? 'تعذّر فتح السجل. تحقق من اتصالك وتفعيل الحساب مع الإدارة.' :
      'Records unavailable. Check your connection and account access with administration.'}
  </p>;
  if (!prescriptions || (!admin && !doctor) || (view === 'referrals' && !appointments)) {
    return <p role="status">{ar ? 'جارٍ التحميل…' : 'Loading…'}</p>;
  }
  const titles = {
    referrals: ar ? 'إحالات المرضى' : 'Patient referrals',
    sent: ar ? 'الروشتات المرسلة' : 'Sent prescriptions',
    inbox: ar ? 'الروشتات الواردة' : 'Prescription inbox',
  };
  const statuses = {
    requested: ar ? 'بانتظار التأكيد' : 'Requested',
    confirmed: ar ? 'مؤكد' : 'Confirmed',
    cancelled: ar ? 'ملغي' : 'Cancelled',
  };
  const issued = new Set(prescriptions.map(row => row.appointmentId));
  return <div className="grid min-w-0 gap-5 text-start">
    <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-5">
      <h1 className="text-2xl font-bold sm:text-3xl">{titles[view]}</h1>
      {!admin && <Button icon={UserPlus} onClick={() => setDraft('external')}>
        {ar ? 'روشتة لشخص غير مسجل' : 'Prescription for a non-member'}
      </Button>}
    </header>
    {view !== 'referrals' ? <PrescriptionList rows={prescriptions} admin={admin} /> : <>
      {!appointments?.length && <p className={card}>{ar ? 'لا توجد إحالات حتى الآن.' : 'No referrals yet.'}</p>}
      {appointments?.map(row => <article key={row.id} className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold"><bdi>{row.customerName}</bdi></h2>
          <span className="rounded-full bg-blush/50 px-3 py-1 text-sm font-semibold text-burgundy-primary">{statuses[row.status]}</span>
        </div>
        <p className="mt-2 flex items-center gap-2 text-sm"><CalendarDays className="size-4" />
          {dateText(row.appointmentAt, ar)} · {ar ? 'عن طريق' : 'From'} <bdi>{row.pharmacistName}</bdi>
        </p>
        <div className="my-4 rounded-2xl bg-[var(--bg-primary)] p-4">
          <h3 className="font-bold">{ar ? 'سبب الإحالة' : 'Referral reason'}</h3>
          <p dir="auto" className="mt-1 whitespace-pre-wrap">{row.reason}</p>
        </div>
        {issued.has(row.id) ? <p className="font-semibold text-emerald-700">{ar ? 'تم إرسال الروشتة' : 'Prescription sent'}</p>
          : row.status !== 'cancelled' && <Button icon={ClipboardList} onClick={() => setDraft(row)}>
            {ar ? 'كتابة روشتة' : 'Write prescription'}
          </Button>}
      </article>)}
    </>}
    {doctor && draft && <PrescriptionForm doctor={doctor} draft={draft} close={() => setDraft(undefined)} />}
  </div>;
}

export default function DoctorPortal({ view }: { view: View }) {
  const { userProfile } = useAuth();
  if (!userProfile) return null;
  return <PortalContent key={[view, userProfile.uid, userProfile.doctorId].join('/')}
    view={view} uid={userProfile.uid} doctorId={userProfile.doctorId} />;
}
