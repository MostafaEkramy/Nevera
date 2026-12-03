import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Send, CheckCircle2 } from 'lucide-react';
import { submitContactMessage } from '@/services/contact';
import { validateEmail } from '@/utils/helpers';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

export const ContactForm: React.FC = () => {
  const { t } = useTranslation();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });

  const [errors, setErrors] = useState<Partial<Record<keyof typeof formData, string>>>({});
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const validate = () => {
    const errs: Partial<Record<keyof typeof formData, string>> = {};
    if (!formData.name.trim()) errs.name = t('validation.required');
    if (!formData.email.trim()) {
      errs.email = t('validation.required');
    } else if (!validateEmail(formData.email)) {
      errs.email = t('validation.invalidEmail');
    }
    if (!formData.subject.trim()) errs.subject = t('validation.required');
    if (!formData.message.trim()) errs.message = t('validation.required');

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      await submitContactMessage(formData);
      setSubmitted(true);
      toast.success(t('toast.messageSent'));
      setFormData({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      console.error('Error sending message:', err);
      toast.error(t('common.errorMessage'));
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="h-full rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 text-center flex flex-col items-center justify-center gap-4 shadow-sm">
        <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 flex items-center justify-center">
          <CheckCircle2 className="w-7 h-7" />
        </div>
        <h3 className="font-serif text-2xl font-bold text-[var(--text-primary)]">
          {t('contact.form.sent')}
        </h3>
        <p className="text-sm text-[var(--text-muted)] max-w-sm">
          {t('contact.form.sentMessage')}
        </p>
        <Button
          variant="outline"
          onClick={() => setSubmitted(false)}
        >
          Send Another Message
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="h-full rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-8 lg:p-9 flex flex-col gap-4 text-start shadow-sm"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        <Input
          label={t('contact.form.name')}
          required
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          error={errors.name}
          placeholder={t('contact.form.name')}
          className="!h-[50px]"
        />
        <Input
          label={t('contact.form.email')}
          required
          type="email"
          value={formData.email}
          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
          error={errors.email}
          placeholder={t('contact.form.email')}
          className="!h-[50px]"
        />
      </div>

      <Input
        label={t('contact.form.subject')}
        required
        value={formData.subject}
        onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
        error={errors.subject}
        placeholder={t('contact.form.subject')}
        className="!h-[50px]"
      />

      <Input
        label={t('contact.form.message')}
        required
        multiline
        rows={5}
        value={formData.message}
        onChange={(e) => setFormData({ ...formData, message: e.target.value })}
        error={errors.message}
        placeholder={t('contact.form.message')}
        className="!min-h-[125px]"
      />

      <Button
        type="submit"
        size="lg"
        loading={loading}
        icon={Send}
        fullWidth
        className="mt-1 h-14 rounded-xl text-base font-semibold"
      >
        {loading ? t('contact.form.sending') : t('contact.form.submit')}
      </Button>
    </form>
  );
};

export default ContactForm;
