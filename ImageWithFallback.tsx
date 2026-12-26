import { useState } from 'react';
import { Crown } from 'lucide-react';
import { sanitizeImageUrl } from '../lib/validation.ts';

interface Props {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function ImageWithFallback({ src, alt, className = '', fallbackLabel }: Props) {
  const [failed, setFailed] = useState(false);
  const safeSrc = sanitizeImageUrl(src);

  if (!safeSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 ${className}`}
        style={{
          background:
            'radial-gradient(circle at 30% 25%, color-mix(in srgb, var(--bb-gold) 16%, transparent), transparent 65%), linear-gradient(145deg, var(--bb-surface), var(--bb-bg))',
          border: '1px solid var(--bb-border-subtle)',
        }}
        role="img"
        aria-label={alt}
      >
        <Crown className="w-6 h-6" style={{ color: 'var(--bb-gold)', opacity: 0.7 }} />
        {fallbackLabel && (
          <span className="text-xs tracking-wide" style={{ color: 'var(--bb-text-muted)' }}>
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={safeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
