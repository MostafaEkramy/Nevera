import { normalizeFieldDigits, westernDigits } from '@/utils/digits';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, X, Ban, GraduationCap, Clock, Download, Loader2 } from 'lucide-react';
import {
  getPharmacistApplications,
  approvePharmacist,
  rejectPharmacist,
  suspendPharmacist,
  getPharmacistVerificationDocument,
  VerificationDocumentError,
} from '@/services/admin';
import type { PharmacistProfile, PharmacistVerificationKind } from '@/types';
import StatusBadge from '@/components/ui/StatusBadge';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import toast from 'react-hot-toast';

export const PharmacistsManagement: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language.startsWith('ar');
  const [activeTab, setActiveTab] = useState<'pending' | 'approved' | 'suspended'>('pending');
  const [pharmacists, setPharmacists] = useState<
    (PharmacistProfile & { displayName?: string; email?: string; phone?: string; address?: string })[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [downloading, setDownloading] = useState('');

  // Reject modal state
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [selectedPharmacistId, setSelectedPharmacistId] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');

  const loadData = () => setRefresh((previous) => previous + 1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadFailed(false);
    getPharmacistApplications(activeTab)
      .then((items) => { if (active) setPharmacists(items); })
      .catch(() => { if (active) setLoadFailed(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [activeTab, refresh]);

  const handleApprove = async (userId: string) => {
    try {
      await approvePharmacist(userId);
      toast.success(t('toast.pharmacistApproved'));
      loadData();
    } catch {
      toast.error(t('common.errorMessage'));
    }
  };

  const handleReject = async () => {
    if (!selectedPharmacistId || !rejectionReason.trim()) return;
    try {
      await rejectPharmacist(selectedPharmacistId, rejectionReason);
      toast.success(t('toast.pharmacistRejected'));
      setRejectModalOpen(false);
      setRejectionReason('');
      loadData();
    } catch {
      toast.error(t('common.errorMessage'));
    }
  };

  const handleSuspend = async (userId: string) => {
    try {
      await suspendPharmacist(userId);
      toast.success('Pharmacist suspended');
      loadData();
    } catch {
      toast.error(t('common.errorMessage'));
    }
  };

  const handleDocumentDownload = async (userId: string, kind: PharmacistVerificationKind) => {
    if (downloading) return;
    setDownloading(`${userId}/${kind}`);
    try {
      const file = await getPharmacistVerificationDocument(userId, kind);
      if (!file) {
        toast.error(isArabic ? 'لم يتم رفع هذا المستند.' : 'This document was not uploaded.');
        return;
      }
      const extensions: Record<string, string> = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
      const link = document.createElement('a');
      const url = URL.createObjectURL(file);
      try {
        link.href = url;
        link.download = `${userId}-${kind}.${extensions[file.type]}`;
        document.body.appendChild(link);
        link.click();
      } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
      }
    } catch (error) {
      if (error instanceof VerificationDocumentError && error.reason === 'legacyUnavailable') {
        toast.error(isArabic
          ? 'تعذّر تحميل المستند القديم من Firebase Storage. تأكّد من أن الملف ما زال متاحًا وأن لديك صلاحية الوصول.'
          : 'This older file could not be retrieved from Firebase Storage. Check that the original file and bucket are accessible.');
      } else if (error instanceof VerificationDocumentError) {
        toast.error(isArabic ? 'بيانات المستند غير مكتملة أو غير صالحة.' : 'This document is incomplete or invalid.');
      } else {
        toast.error(t('common.errorMessage'));
      }
    } finally {
      setDownloading('');
    }
  };

  const filtered = pharmacists.filter((p) => p.status === activeTab);

  return (
    <div className="flex flex-col gap-8 text-start">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            {t('admin.pharmacists.title')}
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Clinical license verification, application vetting, and accreditation status
          </p>
        </div>

        {/* Status Tabs */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-stone-100 dark:bg-stone-900 border border-[var(--border-color)] w-full sm:w-auto overflow-x-auto no-scrollbar">
          {(['pending', 'approved', 'suspended'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded-xl text-xs font-bold capitalize transition-all whitespace-nowrap ${
                activeTab === tab
                  ? 'bg-burgundy-primary text-white shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t(`admin.pharmacists.${tab}`)}
            </button>
          ))}
        </div>
      </div>

      {/* Grid of Application Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {loading || loadFailed ? (
          <p role="status" className="col-span-full py-16 text-center text-xs text-[var(--text-muted)]">
            {t(loading ? 'common.loading' : 'common.errorMessage')}
            {loadFailed && <button type="button" onClick={loadData} className="ms-2 underline">{isArabic ? 'حاول مرة أخرى' : 'Retry'}</button>}
          </p>
        ) : filtered.length === 0 ? (
          <p className="col-span-full py-16 text-center text-xs text-[var(--text-muted)]">
            No pharmacists found under the "{activeTab}" category.
          </p>
        ) : (
          filtered.map((pharm) => (
            <div
              key={pharm.userId}
              className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm flex flex-col justify-between gap-6"
            >
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-lg font-bold text-[var(--text-primary)]">
                    {pharm.displayName || 'Licensed Pharmacist'}
                  </h3>
                  <StatusBadge status={pharm.status} />
                </div>

                <p className="text-xs text-[var(--text-muted)]">{pharm.email}</p>
                <p className="text-xs text-[var(--text-secondary)]">Phone: <bdi dir="ltr">{westernDigits(pharm.phone || '—')}</bdi></p>
                <p className="text-xs text-[var(--text-secondary)]">Address: {pharm.address || '—'}</p>

                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[var(--border-subtle)] text-xs">
                  <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                    <GraduationCap className="w-4 h-4 text-burgundy-primary dark:text-cream" />
                    <span>{pharm.universityName || pharm.licenseNumber || '—'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                    <Clock className="w-4 h-4 text-burgundy-primary dark:text-cream" />
                    <span>{pharm.yearsOfExperience} Years Exp.</span>
                  </div>
                </div>

                <div className="text-xs text-[var(--text-muted)]">
                  <span className="font-semibold block text-[var(--text-primary)]">
                    Specialization:
                  </span>
                  <span>{pharm.specialization}</span>
                </div>

                {pharm.verificationMethod === 'contact' ? (
                  activeTab === 'pending' && (
                    <p className="rounded-xl bg-cream p-3 text-sm text-burgundy-deep">{t('account.pharmacist.review')}</p>
                  )
                ) : <div className="flex flex-wrap gap-2 pt-1">
                  {([
                    ['nationalId', isArabic ? 'البطاقة الشخصية' : 'National ID'],
                    ['syndicateCard', isArabic ? 'كارنيه النقابة' : 'Syndicate card'],
                    ['practiceLicense', isArabic ? 'ترخيص مزاولة المهنة' : 'Practice license'],
                  ] as const).map(([kind, label]) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => handleDocumentDownload(pharm.userId, kind)}
                      disabled={Boolean(downloading)}
                      aria-busy={downloading === `${pharm.userId}/${kind}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] hover:border-burgundy-primary hover:text-burgundy-primary disabled:opacity-60"
                    >
                      {downloading === `${pharm.userId}/${kind}` ? <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" /> : <Download aria-hidden="true" className="h-3.5 w-3.5" />}
                      {label}
                    </button>
                  ))}
                </div>}
              </div>

              {/* Action Buttons depending on status */}
              <div className="flex items-center gap-2 pt-4 border-t border-[var(--border-subtle)]">
                {pharm.status === 'pending' && (
                  <>
                    <Button
                      size="sm"
                      variant="primary"
                      icon={Check}
                      onClick={() => handleApprove(pharm.userId)}
                      className="bg-emerald-600 hover:bg-emerald-700"
                    >
                      {t('admin.pharmacists.approve')}
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      icon={X}
                      onClick={() => {
                        setSelectedPharmacistId(pharm.userId);
                        setRejectModalOpen(true);
                      }}
                    >
                      {t('admin.pharmacists.reject')}
                    </Button>
                  </>
                )}

                {pharm.status === 'approved' && (
                  <Button
                    size="sm"
                    variant="danger"
                    icon={Ban}
                    onClick={() => handleSuspend(pharm.userId)}
                  >
                    {t('admin.pharmacists.suspend')}
                  </Button>
                )}

                {pharm.status === 'suspended' && (
                  <Button
                    size="sm"
                    variant="primary"
                    icon={Check}
                    onClick={() => handleApprove(pharm.userId)}
                  >
                    {t('admin.pharmacists.restore')}
                  </Button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Reject Modal */}
      <Modal
        isOpen={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        title={t('admin.pharmacists.reject')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setRejectModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" onClick={handleReject}>
              {t('admin.pharmacists.reject')}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4 text-start">
          <p className="text-xs text-[var(--text-muted)]">
            Please provide a clinical or verification reason for declining this pharmacist registration application.
          </p>
          <textarea onInput={e => normalizeFieldDigits(e.currentTarget)}
            rows={3}
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            placeholder="e.g. Unverified license number with health authority..."
            className="w-full p-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
          />
        </div>
      </Modal>
    </div>
  );
};

export default PharmacistsManagement;
