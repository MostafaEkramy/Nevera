import { useTranslation } from 'react-i18next';
import { PhoneCall, ShoppingBag } from 'lucide-react';

export function HowItWorks() {
  const { t } = useTranslation();
  const flows = [
    { Icon: PhoneCall, title: t('experience.call'), steps: [
      t('experience.callSteps.0'), t('experience.callSteps.1'), t('experience.callSteps.2'),
    ] },
    { Icon: ShoppingBag, title: t('experience.shop'), steps: [
      t('experience.shopSteps.0'), t('experience.shopSteps.1'), t('experience.shopSteps.2'),
    ] },
  ];

  return (
    <section className="mx-auto max-w-7xl px-4 pb-12 pt-4 text-start sm:px-6 sm:pb-16 lg:px-8">
      <h2 className="mb-6 font-serif text-3xl font-bold text-burgundy-deep sm:text-4xl">
        {t('home.howItWorks.title')}
      </h2>
      <div className="grid gap-6 md:grid-cols-2 md:gap-12">
        {flows.map(({ Icon, title, steps }) => (
          <div key={title} className="border-t border-[var(--border-color)] pt-5">
            <h3 className="flex items-center gap-3 font-serif text-xl font-semibold text-burgundy-primary">
              <Icon className="size-5 shrink-0" aria-hidden="true" /> {title}
            </h3>
            <ol className="mt-4 list-decimal space-y-3 ps-5 text-sm leading-relaxed text-[var(--text-secondary)] marker:font-bold marker:text-burgundy-primary">
              {steps.map(step => <li key={step} className="ps-2">{step}</li>)}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}

export default HowItWorks;
