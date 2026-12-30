import { westernDigits } from '@/utils/digits';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarDays, Plus, Stethoscope, Trash2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Input from '@/components/ui/Input';
import { createDoctorAccount, watchAppointments } from '@/services/doctorPortal';
import type { Doctor, DoctorAppointment } from '@/types';
import {
  watchDoctorDirectory,
  removeDoctor,
  saveDoctor,
  updateDoctorAppointmentStatus,
} from '@/services/admin';
import toast from 'react-hot-toast';

const emptyForm = { name: '', specialty: '', clinicAddress: '', phone: '' };

export const DoctorsManagement: React.FC = () => {
  const { t, i18n } = useTranslation();
  const ar = i18n.language === 'ar';
  const statuses = {
    requested: ar ? 'بانتظار التأكيد' : 'Requested',
    confirmed: ar ? 'مؤكد' : 'Confirmed',
    cancelled: ar ? 'ملغي' : 'Cancelled',
  };
  const [deleteTarget, setDeleteTarget] = useState<Doctor | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [appointments, setAppointments] = useState<DoctorAppointment[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  const editing = doctors.find(d => d.id === editingId);
  const [linkAccount, setLinkAccount] = useState(false);
  const needsLogin = !editingId || (!editing?.hasAccount && linkAccount);
  const reset = () => {
    setForm(emptyForm);
    setEditingId(undefined);
    setLinkAccount(false);
  };

  useEffect(() => {
    const fail = () => toast.error(t('common.errorMessage'));
    const stopDoctors = watchDoctorDirectory(setDoctors, fail);
    const stopAppointments = watchAppointments(null, setAppointments, fail);
    return () => { stopDoctors(); stopAppointments(); };
  }, [t]);

  const submitDoctor = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving || !form.name.trim() || !form.specialty.trim()) return;
    const element = event.currentTarget as HTMLFormElement;
    const fields = new FormData(element);
    const doctor = { ...form, name: form.name.trim(), specialty: form.specialty.trim(), active: editing?.active ?? true };
    setSaving(true);
    try {
      if (needsLogin) {
        await createDoctorAccount(doctor, String(fields.get('loginEmail')), String(fields.get('loginPassword')), editingId);
      } else {
        if (!editing) throw new Error('Missing doctor');
        await saveDoctor(doctor, editingId);
      }
      element.reset();
      reset();
      toast.success(needsLogin ? (ar ? 'تم إنشاء حساب الطبيب.' : 'Doctor account created.') :
        (ar ? 'تم حفظ التعديلات.' : 'Doctor details updated.'));
    } catch (error) {
      const code = (error as { code?: string }).code;
      toast.error(code === 'auth/email-already-in-use'
        ? (ar ? 'البريد مستخدم بالفعل. اختر بريدًا آخر.' : 'This email is already registered. Choose another.')
        : ar ? 'تعذّر الحفظ. تحقق من الحساب في Firebase قبل إعادة المحاولة.' :
          'Could not save. Check the account in Firebase before retrying.');
    } finally {
      setSaving(false);
    }
  };

  const editDoctor = (doctor: Doctor) => {
    setEditingId(doctor.id);
    setLinkAccount(!doctor.hasAccount);
    document.getElementById('doctor-form')?.scrollIntoView({ block: 'start' });
    setForm({ name: doctor.name, specialty: doctor.specialty, clinicAddress: doctor.clinicAddress || '', phone: westernDigits(doctor.phone || '') });
  };

  const toggleDoctor = async (doctor: Doctor) => {
    try {
      await saveDoctor({ name: doctor.name, specialty: doctor.specialty, clinicAddress: doctor.clinicAddress, phone: doctor.phone, active: !doctor.active }, doctor.id);
    } catch {
      toast.error(t('common.errorMessage'));
    }
  };

  const deleteDoctor = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await removeDoctor(deleteTarget.id);
      if (editingId === deleteTarget.id) reset();
      setDeleteTarget(null);
      toast.success(t('admin.doctors.deleted'));
    } catch {
      toast.error(t('common.errorMessage'));
    } finally {
      setDeleting(false);
    }
  };

  const changeAppointmentStatus = async (appointment: DoctorAppointment, status: DoctorAppointment['status']) => {
    try {
      await updateDoctorAppointmentStatus(appointment.id, status);
    } catch {
      toast.error(ar ? 'تعذّر تغيير الحجز. لا يمكن إلغاء حجز صدرت له روشتة.' : 'Cannot update. Bookings with prescriptions cannot be cancelled.');
    }
  };

  return (
    <div className="flex flex-col gap-8 text-start">
      <header className="border-b border-[var(--border-subtle)] pb-6">
        <h1 className="font-serif text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">{ar ? 'الأطباء والإحالات' : 'Doctors and referrals'}</h1>
        <p className="mt-1 text-xs text-[var(--text-muted)]">{ar ? 'أنشئ حسابات الأطباء وتابع حجوزات المرضى المحوّلين من الصيادلة.' : 'Create doctor accounts and review pharmacist referral bookings.'}</p>
      </header>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.2fr)]">
        <form id="doctor-form" key={editingId || 'new'} autoComplete="off" onSubmit={submitDoctor} className="h-fit scroll-mt-20 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm">
          <h2 className="mb-4 flex items-center gap-2 font-serif text-lg font-bold text-[var(--text-primary)]"><Stethoscope className="h-5 w-5 text-burgundy-primary" />{editingId ? (ar ? 'تعديل الطبيب' : 'Edit doctor') : (ar ? 'إضافة طبيب' : 'Add a doctor')}</h2>
          {([
            ['name', ar ? 'اسم الطبيب' : 'Doctor name'],
            ['specialty', ar ? 'التخصص' : 'Specialty'],
            ['clinicAddress', ar ? 'عنوان العيادة' : 'Clinic address'],
            ['phone', ar ? 'هاتف العيادة' : 'Clinic phone'],
          ] as const).map(([key, label]) => (
            <label key={key} className="mb-3 flex flex-col gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">{label}
              <input type={key === 'phone' ? 'tel' : 'text'} dir={key === 'phone' ? 'ltr' : undefined} disabled={saving} maxLength={key === 'phone' ? 32 : 120} required={key === 'name' || key === 'specialty'} value={form[key]} onChange={(event) => {
                const value = westernDigits(event.currentTarget.value);
                setForm(current => ({ ...current, [key]: value }));
              }} className="h-10 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 text-sm font-normal text-[var(--text-primary)]" />
            </label>
          ))}
          {editing && !editing.hasAccount && <label className="my-4 flex items-center gap-2 text-sm">
            <input type="checkbox" disabled={saving} checked={linkAccount} onChange={event => setLinkAccount(event.target.checked)} />
            {ar ? 'إنشاء حساب لهذا الطبيب' : 'Create a login for this doctor'}
          </label>}
          {needsLogin && <fieldset disabled={saving} className="mt-5 grid gap-4 border-t pt-4">
            <legend className="pe-2 text-sm font-bold">{ar ? 'بيانات دخول الطبيب' : 'Doctor sign-in'}</legend>
            <Input required type="email" name="loginEmail" autoComplete="off" maxLength={254} dir="ltr"
              label={ar ? 'البريد الإلكتروني للطبيب' : 'Doctor email'} />
            <Input required type="password" name="loginPassword" minLength={15} maxLength={128} dir="ltr" autoComplete="new-password"
              label={ar ? 'كلمة المرور (15 حرفًا على الأقل)' : 'Password (at least 15 characters)'} />
            <p className="text-sm leading-6 text-[var(--text-secondary)]">{ar ?
              'سلّم بيانات الدخول للطبيب بشكل خاص. لن تظهر كلمة المرور بعد الحفظ.' :
              'Give the sign-in details to the doctor privately. The password will not be shown again.'}</p>
            {editing && <p className="text-sm font-medium text-burgundy-primary">{ar ?
              'تأكد من هوية الطبيب. سيطّلع هذا الحساب على الإحالات السابقة لهذا الاسم.' :
              'Verify the doctor’s identity. This account will see the existing referrals for this listing.'}</p>}
          </fieldset>}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="submit" loading={saving} icon={Plus}>{needsLogin ? (ar ? 'إنشاء حساب الطبيب' : 'Create doctor account') : (ar ? 'حفظ التعديلات' : 'Save changes')}</Button>
            {editingId && <Button disabled={saving} type="button" variant="ghost" onClick={reset}>{ar ? 'إلغاء' : 'Cancel'}</Button>}
          </div>
        </form>

        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm">
          <h2 className="mb-4 font-serif text-lg font-bold text-[var(--text-primary)]">{ar ? 'دليل الأطباء' : 'Doctor directory'}</h2>
          <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
            {doctors.length === 0 && <p className="py-8 text-center text-xs text-[var(--text-muted)]">{ar ? 'لم تتم إضافة أطباء بعد.' : 'No doctors have been added.'}</p>}
            {doctors.map((doctor) => (
              <div key={doctor.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div><p className="text-sm font-semibold text-[var(--text-primary)]">{doctor.name}</p><p className="text-xs font-semibold text-burgundy-primary">{doctor.hasAccount ? (ar ? 'حساب مرتبط' : 'Account linked') : (ar ? 'بدون حساب' : 'No login')}</p><p className="text-xs text-[var(--text-muted)]">{doctor.specialty}{doctor.clinicAddress ? ` · ${doctor.clinicAddress}` : ''}</p>{doctor.phone && <p className="text-xs text-[var(--text-muted)]" dir="ltr">{westernDigits(doctor.phone)}</p>}</div>
                <div className="flex items-center gap-2">
                  <button type="button" disabled={saving} onClick={() => void toggleDoctor(doctor)} className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${doctor.active ? 'bg-emerald-100 text-emerald-700' : 'bg-stone-100 text-stone-600'}`}>{doctor.active ? (ar ? 'نشط' : 'Active') : (ar ? 'متوقف' : 'Inactive')}</button>
                  <button type="button" disabled={saving} onClick={() => editDoctor(doctor)} className="text-xs font-semibold text-burgundy-primary hover:underline">{ar ? 'تعديل' : 'Edit'}</button>
                  <button type="button" disabled={saving} onClick={() => setDeleteTarget(doctor)} aria-label={`${t('common.delete')} ${doctor.name}`} className="grid size-11 place-items-center rounded-lg text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="overflow-x-auto rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm">
        <h2 className="mb-4 flex items-center gap-2 font-serif text-lg font-bold text-[var(--text-primary)]"><CalendarDays className="h-5 w-5 text-burgundy-primary" />{ar ? 'حجوزات الإحالة' : 'Referral bookings'}</h2>
        <table className="w-full min-w-[760px] text-start text-xs">
          <thead><tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">{(ar ? ['المريض والطبيب', 'الموعد المطلوب', 'السبب', 'الحالة', 'الإجراء'] : ['Patient / doctor', 'Requested time', 'Reason', 'Status', 'Action']).map(label => <th className="p-3 text-start" key={label}>{label}</th>)}</tr></thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {appointments.length === 0 && <tr><td colSpan={5} className="py-10 text-center text-[var(--text-muted)]">{ar ? 'لا توجد حجوزات بعد.' : 'No referral bookings yet.'}</td></tr>}
            {appointments.map((appointment) => (
              <tr key={appointment.id}>
                <td className="p-3"><p className="font-semibold text-[var(--text-primary)]">{appointment.customerName}</p><p className="text-[var(--text-muted)]">{appointment.doctorName} · {ar ? 'عن طريق' : 'via'} {appointment.pharmacistName}</p></td>
                <td className="p-3 text-[var(--text-secondary)]">{new Date(appointment.appointmentAt).toLocaleString(ar ? 'ar-EG-u-nu-latn' : 'en-GB')}</td>
                <td className="max-w-xs p-3 text-[var(--text-secondary)]">{appointment.reason}</td>
                <td className="p-3">{statuses[appointment.status]}</td>
                <td className="p-3"><div className="flex gap-2">{appointment.status === 'requested' && <><button onClick={() => void changeAppointmentStatus(appointment, 'confirmed')} className="font-semibold text-emerald-700">{ar ? 'تأكيد' : 'Confirm'}</button><button onClick={() => void changeAppointmentStatus(appointment, 'cancelled')} className="font-semibold text-rose-600">{ar ? 'إلغاء' : 'Cancel'}</button></>}</div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={deleteDoctor}
        title={t('admin.doctors.deleteTitle')}
        message={t('admin.doctors.deleteWarning', { name: deleteTarget?.name }) + (deleteTarget?.hasAccount ? (ar ? ' سيتم تعطيل وصول الطبيب دون حذف حساب تسجيل الدخول أو الروشتات.' : ' Portal access will be disabled. Sign-in identity and prescriptions are retained.') : '')}
        confirmLabel={t('common.delete')}
        loading={deleting}
      />
    </div>
  );
};

export default DoctorsManagement;
