import { buildWhatsappLink, sanitizeSafeUrl } from '../lib/validation.ts';
import { WhatsAppIcon } from './WhatsAppIcon.tsx';

interface Props {
  number: string;
  link: string;
  message?: string;
  visible: boolean;
}

export function WhatsAppButton({ number, link, message, visible }: Props) {
  if (!visible) return null;
  const href = sanitizeSafeUrl(
    buildWhatsappLink(link || number, message) || 'https://wa.me/919729259127',
    'https://wa.me/919729259127'
  );

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Chat on WhatsApp (${number})`}
      title={`WhatsApp · ${number}`}
      className="fixed bottom-5 right-5 z-40 group flex items-center justify-center w-13 h-13 rounded-full shadow-xl transition-transform duration-200 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2"
      style={{
        backgroundColor: '#25D366',
        color: '#ffffff',
        boxShadow: '0 10px 28px rgba(37, 211, 102, 0.42)',
        outlineColor: 'var(--bb-gold)',
      }}
    >
      <WhatsAppIcon className="w-7 h-7" />
    </a>
  );
}
