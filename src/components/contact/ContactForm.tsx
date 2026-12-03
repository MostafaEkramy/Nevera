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
      <div className="rounded-[2rem] border border-[#06483e] bg-[#030a08] p-8 sm:p-12 text-center flex flex-col items-center gap-4 shadow-[0_16px_50px_rgba(0,0,0,0.2)]">
        <div className="w-16 h-16 rounded-full bg-[#05251f] text-[#00bfa5] flex items-center justify-center">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <h3 className="font-serif text-2xl font-bold text-white">
          {t('contact.form.sent')}
        </h3>
        <p className="text-sm text-[#9aa9a5] max-w-sm">
          {t('contact.form.sentMessage')}
        </p>
        <Button
          variant="outline"
          onClick={() => setSubmitted(false)}
          className="!border-[#00bfa5] !text-[#00bfa5] hover:!bg-[#00bfa5] hover:!text-[#02110e]"
        >
          Send Another Message
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-[2rem] border border-[#06483e] bg-[#030a08] p-6 sm:p-10 lg:p-12 flex flex-col gap-5 text-start shadow-[0_16px_50px_rgba(0,0,0,0.2)]"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          label={t('contact.form.name')}
          labelClassName="normal-case text-sm font-semibold tracking-normal text-white"
          required
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          error={errors.name}
          placeholder={t('contact.form.name')}
          className="!h-[54px] !border-[#083f38] !bg-[#020706] !text-white placeholder:!text-[#83938f] focus:!border-[#00bfa5] focus:!ring-[#00bfa5]/25"
        />
        <Input
          label={t('contact.form.email')}
          labelClassName="normal-case text-sm font-semibold tracking-normal text-white"
          required
          type="email"
          value={formData.email}
          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
          error={errors.email}
          placeholder={t('contact.form.email')}
          className="!h-[54px] !border-[#083f38] !bg-[#020706] !text-white placeholder:!text-[#83938f] focus:!border-[#00bfa5] focus:!ring-[#00bfa5]/25"
        />
      </div>

      <Input
        label={t('contact.form.subject')}
        labelClassName="normal-case text-sm font-semibold tracking-normal text-white"
        required
        value={formData.subject}
        onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
        error={errors.subject}
        placeholder={t('contact.form.subject')}
        className="!h-[54px] !border-[#083f38] !bg-[#020706] !text-white placeholder:!text-[#83938f] focus:!border-[#00bfa5] focus:!ring-[#00bfa5]/25"
      />

      <Input
        label={t('contact.form.message')}
        labelClassName="normal-case text-sm font-semibold tracking-normal text-white"
        required
        multiline
        rows={5}
        value={formData.message}
        onChange={(e) => setFormData({ ...formData, message: e.target.value })}
        error={errors.message}
        placeholder={t('contact.form.message')}
        className="!min-h-[150px] !border-[#083f38] !bg-[#020706] !text-white placeholder:!text-[#83938f] focus:!border-[#00bfa5] focus:!ring-[#00bfa5]/25"
      />

      <Button
        type="submit"
        size="lg"
        loading={loading}
        icon={Send}
        fullWidth
        style={{ backgroundColor: '#00BFA5', color: '#02110E' }}
        className="mt-2 h-16 rounded-full text-lg font-semibold shadow-[0_8px_24px_rgba(0,191,165,0.16)]"
      >
        {loading ? t('contact.form.sending') : t('contact.form.submit')}
      </Button>
    </form>
  );
};

export default ContactForm;
