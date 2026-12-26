import type { SiteSettings, ThemeConfig } from '../types/site.ts';
import { sanitizeImageUrl } from './validation.ts';

function resolveFontStack(font: ThemeConfig['displayFont'] | ThemeConfig['bodyFont']): string {
  switch (font) {
    case 'Cinzel':
      return "'Cinzel', Georgia, serif";
    case 'Cormorant Garamond':
      return "'Cormorant Garamond', Georgia, serif";
    case 'Playfair Display':
      return "'Playfair Display', Georgia, serif";
    case 'DM Sans':
      return "'DM Sans', system-ui, -apple-system, sans-serif";
    case 'Plus Jakarta Sans':
    default:
      return "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif";
  }
}

function resolveRadius(radius: ThemeConfig['borderRadius']): string {
  if (radius === 'sharp') return '2px';
  if (radius === 'rounded') return '20px';
  return '12px';
}

export function applySiteThemeToDocument(settings: SiteSettings): void {
  const { theme } = settings;
  const root = document.documentElement;
  root.style.setProperty('--bb-bg', theme.backgroundColor);
  root.style.setProperty('--bb-surface', theme.surfaceColor);
  root.style.setProperty('--bb-surface-elevated', theme.surfaceColor);
  root.style.setProperty('--bb-text', theme.textColor);
  root.style.setProperty('--bb-text-muted', theme.mutedTextColor);
  root.style.setProperty('--bb-gold', theme.accentColor);
  root.style.setProperty('--bb-gold-light', theme.accentLightColor);
  root.style.setProperty('--bb-gold-deep', theme.accentDeepColor);
  root.style.setProperty('--bb-font-display', resolveFontStack(theme.displayFont));
  root.style.setProperty('--bb-font-body', resolveFontStack(theme.bodyFont));
  root.style.setProperty('--bb-radius', resolveRadius(theme.borderRadius));

  // Derive subtle hairline border from accent color
  root.style.setProperty('--bb-border', `color-mix(in srgb, ${theme.accentColor} 24%, transparent)`);
  root.style.setProperty('--bb-border-subtle', `color-mix(in srgb, ${theme.textColor} 10%, transparent)`);

  document.title = settings.title || 'BIG BOSS';
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) {
    metaDesc.setAttribute('content', settings.description || settings.tagline);
  }
  const safeFavicon = sanitizeImageUrl(settings.faviconUrl);
  if (safeFavicon) {
    let iconLink = document.querySelector('link[rel="icon"]') as HTMLLinkElement | null;
    if (!iconLink) {
      iconLink = document.createElement('link');
      iconLink.rel = 'icon';
      document.head.appendChild(iconLink);
    }
    iconLink.href = safeFavicon;
  }
}

export function radiusClass(radius: 'sharp' | 'subtle' | 'rounded'): string {
  if (radius === 'sharp') return 'rounded-none';
  if (radius === 'rounded') return 'rounded-2xl';
  return 'rounded-lg';
}

export function getThemeCssVars(theme: ThemeConfig): Record<string, string> {
  return {
    '--bb-bg': theme.backgroundColor,
    '--bb-surface': theme.surfaceColor,
    '--bb-text': theme.textColor,
    '--bb-text-muted': theme.mutedTextColor,
    '--bb-gold': theme.accentColor,
    '--bb-gold-light': theme.accentLightColor,
    '--bb-gold-deep': theme.accentDeepColor,
    '--bb-font-display': resolveFontStack(theme.displayFont),
    '--bb-font-body': resolveFontStack(theme.bodyFont),
    '--bb-radius': resolveRadius(theme.borderRadius),
    '--bb-border': `color-mix(in srgb, ${theme.accentColor} 24%, transparent)`,
    '--bb-border-subtle': `color-mix(in srgb, ${theme.textColor} 10%, transparent)`,
  };
}
