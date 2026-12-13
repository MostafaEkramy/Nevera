import { useTranslation } from 'react-i18next';
import { isPharmacistModel, type PharmacistModel } from '@/utils/pharmacistAvatar';

export default function AvatarModelSelect({ value, onChange }: {
  value: PharmacistModel;
  onChange: (value: PharmacistModel) => void;
}) {
  const { t } = useTranslation();
  return (
    <label className="flex flex-wrap items-center gap-2 text-sm text-[var(--text-secondary)]">
      {t('clinical.avatarLabel')}
      <select value={value} onChange={({ target }) => {
        if (isPharmacistModel(target.value)) onChange(target.value);
      }} className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-2 py-1.5 text-[var(--text-primary)]">
        <option value="male">{t('clinical.avatarMale')}</option>
        <option value="female">{t('clinical.avatarFemale')}</option>
      </select>
    </label>
  );
}
