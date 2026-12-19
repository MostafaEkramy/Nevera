import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarDays, Plus, Stethoscope, Trash2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import StatusBadge from '@/components/ui/StatusBadge';
import type { Doctor, DoctorAppointment } from '@/types';
import {
  getDoctorsForAdmin,
  getDoctorAppointments,
  removeDoctor,
  saveDoctor,
  updateDoctorAppointmentStatus,
} from '@/services/admin';
import toast from 'react-hot-toast';

const emptyForm = { name: '', specialty: '', clinicAddress: '', phone: '' };

export const DoctorsManagement: React.FC = () => {
  const { t } = useTranslation();
  const [deleteTarget, setDeleteTarget] = useState<Doctor | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [appointments, setAppointments] = useState<DoctorAppointment[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const [doctorList, appointmentList] = await Promise.all([getDoctorsForAdmin(), getDoctorAppointments()]);
    setDoctors(doctorList);
    setAppointments(appointmentList);
  };

  useEffect(() => { void load(); }, []);

  const submitDoctor = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.name.trim() || !form.specialty.trim()) return;
    setSaving(true);
    try {
      const currentDoctor = editingId ? doctors.find((doctor) => doctor.id === editingId) : undefined;
      await saveDoctor({ ...form, name: form.name.trim(), specialty: form.specialty.trim(), active: currentDoctor?.active ?? true }, editingId);
      setForm(emptyForm);
      setEditingId(undefined);
      await load();
      toast.success(editingId ? 'Doctor details updated.' : 'Doctor added.');
    } catch (error) {
      console.error('Could not save doctor:', error);
      toast.error('Could not save doctor.');
    } finally {
      setSaving(false);
    }
  };

  const editDoctor = (doctor: Doctor) => {
    setEditingId(doctor.id);
    setForm({ name: doctor.name, specialty: doctor.specialty, clinicAddress: doctor.clinicAddress || '', phone: doctor.phone || '' });
  };

  const toggleDoctor = async (doctor: Doctor) => {
    try {
      await saveDoctor({ name: doctor.name, specialty: doctor.specialty, clinicAddress: doctor.clinicAddress, phone: doctor.phone, active: !doctor.active }, doctor.id);
      await load();
    } catch {
      toast.error('Could not update doctor status.');
    }
  };

  const deleteDoctor = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await removeDoctor(deleteTarget.id);
      setDoctors(previous => previous.filter(doctor => doctor.id !== deleteTarget.id));
      if (editingId === deleteTarget.id) {
        setForm(emptyForm);
        setEditingId(undefined);
      }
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
      await load();
    } catch {
      toast.error('Could not update booking status.');
    }
  };

  return (
    <div className="flex flex-col gap-8 text-start">
      <header className="border-b border-[var(--border-subtle)] pb-6">
        <h1 className="font-serif text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">Doctors and referrals</h1>
        <p className="mt-1 text-xs text-[var(--text-muted)]">Manage the doctor directory and review pharmacist referral bookings.</p>
      </header>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.2fr)]">
        <form onSubmit={submitDoctor} className="h-fit rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm">
          <h2 className="mb-4 flex items-center gap-2 font-serif text-lg font-bold text-[var(--text-primary)]"><Stethoscope className="h-5 w-5 text-burgundy-primary" />{editingId ? 'Edit doctor' : 'Add a doctor'}</h2>
          {([
            ['name', 'Doctor name'],
            ['specialty', 'Specialty'],
            ['clinicAddress', 'Clinic address'],
            ['phone', 'Phone'],
          ] as const).map(([key, label]) => (
            <label key={key} className="mb-3 flex flex-col gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">{label}
              <input required={key === 'name' || key === 'specialty'} value={form[key]} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))} className="h-10 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 text-sm font-normal text-[var(--text-primary)]" />
            </label>
          ))}
          <div className="mt-4 flex gap-2">
            <Button type="submit" loading={saving} icon={Plus}>{editingId ? 'Save changes' : 'Add doctor'}</Button>
            {editingId && <Button type="button" variant="ghost" onClick={() => { setEditingId(undefined); setForm(emptyForm); }}>Cancel</Button>}
          </div>
        </form>

        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm">
          <h2 className="mb-4 font-serif text-lg font-bold text-[var(--text-primary)]">Doctor directory</h2>
          <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
            {doctors.length === 0 && <p className="py-8 text-center text-xs text-[var(--text-muted)]">No doctors have been added.</p>}
            {doctors.map((doctor) => (
              <div key={doctor.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div><p className="text-sm font-semibold text-[var(--text-primary)]">{doctor.name}</p><p className="text-xs text-[var(--text-muted)]">{doctor.specialty}{doctor.clinicAddress ? ` · ${doctor.clinicAddress}` : ''}</p>{doctor.phone && <p className="text-xs text-[var(--text-muted)]">{doctor.phone}</p>}</div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => void toggleDoctor(doctor)} className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${doctor.active ? 'bg-emerald-100 text-emerald-700' : 'bg-stone-100 text-stone-600'}`}>{doctor.active ? 'Active' : 'Inactive'}</button>
                  <button type="button" onClick={() => editDoctor(doctor)} className="text-xs font-semibold text-burgundy-primary hover:underline">Edit</button>
                  <button type="button" disabled={saving} onClick={() => setDeleteTarget(doctor)} aria-label={`${t('common.delete')} ${doctor.name}`} className="grid size-11 place-items-center rounded-lg text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="overflow-x-auto rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm">
        <h2 className="mb-4 flex items-center gap-2 font-serif text-lg font-bold text-[var(--text-primary)]"><CalendarDays className="h-5 w-5 text-burgundy-primary" />Referral bookings</h2>
        <table className="w-full min-w-[760px] text-start text-xs">
          <thead><tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]"><th className="p-3">Patient / doctor</th><th className="p-3">Requested time</th><th className="p-3">Reason</th><th className="p-3">Status</th><th className="p-3">Action</th></tr></thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {appointments.length === 0 && <tr><td colSpan={5} className="py-10 text-center text-[var(--text-muted)]">No referral bookings yet.</td></tr>}
            {appointments.map((appointment) => (
              <tr key={appointment.id}>
                <td className="p-3"><p className="font-semibold text-[var(--text-primary)]">{appointment.customerName}</p><p className="text-[var(--text-muted)]">{appointment.doctorName} · via {appointment.pharmacistName}</p></td>
                <td className="p-3 text-[var(--text-secondary)]">{new Date(appointment.appointmentAt).toLocaleString()}</td>
                <td className="max-w-xs p-3 text-[var(--text-secondary)]">{appointment.reason}</td>
                <td className="p-3"><StatusBadge status={appointment.status} size="sm" /></td>
                <td className="p-3"><div className="flex gap-2">{appointment.status === 'requested' && <><button onClick={() => void changeAppointmentStatus(appointment, 'confirmed')} className="font-semibold text-emerald-700">Confirm</button><button onClick={() => void changeAppointmentStatus(appointment, 'cancelled')} className="font-semibold text-rose-600">Cancel</button></>}</div></td>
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
        message={t('admin.doctors.deleteWarning', { name: deleteTarget?.name })}
        confirmLabel={t('common.delete')}
        loading={deleting}
      />
    </div>
  );
};

export default DoctorsManagement;
