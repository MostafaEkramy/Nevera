import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Send } from 'lucide-react';
import { validateEmail } from '@/utils/helpers';
import { CONTACT_CONFIG } from '@/utils/constants';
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const message = [
      `${t('contact.form.name')}: ${formData.name}`,
      `${t('contact.form.email')}: ${formData.email}`,
      `${t('contact.form.subject')}: ${formData.subject}`,
      `${t('contact.form.message')}: ${formData.message}`,
    ].join('\n');
    const phone = CONTACT_CONFIG.phone.replace(/\D/g, '');
    const whatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
    const whatsappWindow = window.open(whatsappUrl, '_blank');

    if (whatsappWindow) {
      whatsappWindow.opener = null;
      toast.success(t('contact.form.whatsappOpened'));
    } else {
      window.location.assign(whatsappUrl);
    }
  };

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
        icon={Send}
        fullWidth
        className="mt-1 h-14 rounded-xl text-base font-semibold"
      >
        {t('contact.form.submit')}
      </Button>
    </form>
  );
};

export default ContactForm;
