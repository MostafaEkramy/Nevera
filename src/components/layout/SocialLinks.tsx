import { Mail } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { FacebookIcon, InstagramIcon, TikTokIcon, WhatsAppIcon } from '@/components/ui/SocialIcons';
import { CONTACT_CONFIG } from '@/utils/constants';

export default function SocialLinks({ inFooter = false }: { inFooter?: boolean }) {
  const { t } = useTranslation();
  const { socialLinks, email } = CONTACT_CONFIG;
  const links = [
    { name: 'Facebook', href: socialLinks.facebook, Icon: FacebookIcon },
    { name: 'Instagram', href: socialLinks.instagram, Icon: InstagramIcon },
    { name: 'TikTok', href: socialLinks.tiktok, Icon: TikTokIcon },
    { name: t('contact.info.whatsapp'), href: socialLinks.whatsapp, Icon: WhatsAppIcon },
    { name: t('contact.info.email'), href: `mailto:${email}`, Icon: Mail },
  ];
  return (
    <ul aria-label={t('footer.followUs')} className="flex flex-wrap items-center gap-1.5 sm:gap-2">
      {links.map(({ name, href, Icon }) => (
        <li key={href}>
          <a href={href} target={href.startsWith('https:') ? '_blank' : undefined} rel="noopener noreferrer"
            aria-label={name} className={`grid size-11 place-items-center rounded-full transition-colors ${inFooter
              ? 'bg-white/10 text-cream hover:bg-cream hover:text-burgundy-deep'
              : 'bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:bg-burgundy-primary hover:text-white'}`}>
            <Icon className="size-5" />
          </a>
        </li>
      ))}
    </ul>
  );
}
