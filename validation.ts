import type { MainBox, NumberSection, SiteDocument } from '../types/site.ts';

/**
 * Validates URLs to prevent javascript:, vbscript:, or unsafe data: scheme injection.
 * Allows relative paths (/...), anchor links (#...), http://, https://, mailto:, tel:.
 */
export function sanitizeSafeUrl(raw: string | undefined | null, fallback = '#'): string {
  const value = (raw ?? '').trim();
  if (!value) return fallback;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  if (value.startsWith('#')) return value;
  const lower = value.toLowerCase();
  if (
    lower.startsWith('https://') ||
    lower.startsWith('http://') ||
    lower.startsWith('mailto:') ||
    lower.startsWith('tel:')
  ) {
    return value;
  }
  return fallback;
}

/**
 * Validates image URLs (blocks javascript: and arbitrary data: URIs).
 */
export function sanitizeImageUrl(raw: string | undefined | null): string {
  const value = (raw ?? '').trim();
  if (!value) return '';
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  const lower = value.toLowerCase();
  if (lower.startsWith('https://') || lower.startsWith('http://')) {
    return value;
  }
  return '';
}

/**
 * Normalizes a WhatsApp phone number to digits-only for wa.me links.
 */
export function normalizeWhatsappDigits(phone: string): string {
  return phone.replace(/[^\d]/g, '');
}

export function isValidWhatsappNumber(phone: string): boolean {
  const digits = normalizeWhatsappDigits(phone);
  return digits.length >= 8 && digits.length <= 15;
}

export function buildWhatsappLink(phoneOrLink: string, message?: string): string {
  const trimmed = phoneOrLink.trim();
  let baseUrl = '';

  if (trimmed.toLowerCase().startsWith('https://wa.me/')) {
    const clean = trimmed.split('?')[0];
    baseUrl = clean;
  } else {
    const digits = normalizeWhatsappDigits(trimmed);
    if (digits.length < 8) return '';
    baseUrl = `https://wa.me/${digits}`;
  }

  if (message && message.trim().length > 0) {
    return `${baseUrl}?text=${encodeURIComponent(message.trim())}`;
  }
  return baseUrl;
}

export function isValidWhatsappUrl(url: string): boolean {
  const trimmed = url.trim();
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'wa.me' || parsed.hostname === 'api.whatsapp.com') &&
      parsed.pathname.length > 1
    );
  } catch {
    return false;
  }
}

export interface ValidationIssue {
  field: string;
  message: string;
}

export function validateNumberSection(section: NumberSection, boxName: string): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!section.heading.trim()) {
    issues.push({
      field: `${boxName}.${section.tier}.heading`,
      message: `${boxName}: ${section.tier} section heading cannot be empty.`,
    });
  }
  if (section.positions.length < 1 || section.positions.length > 12) {
    issues.push({
      field: `${boxName}.${section.tier}.positions`,
      message: `${boxName}: ${section.heading} must have between 1 and 12 positions.`,
    });
  }
  section.positions.forEach((pos, idx) => {
    if (pos.value === null || pos.value === undefined) {
      return;
    }
    if (!Number.isInteger(pos.value) || pos.value < section.min || pos.value > section.max) {
      issues.push({
        field: `${boxName}.${section.tier}.${idx}`,
        message: `${boxName} · ${section.heading} position ${idx + 1} must be a whole number between ${section.min} and ${section.max}.`,
      });
    }
  });
  return issues;
}

export function validateMainBox(box: MainBox): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!box.name.trim()) {
    issues.push({ field: `box.${box.id}.name`, message: 'Box name cannot be empty.' });
  }
  if (box.sections.length !== 3) {
    issues.push({ field: `box.${box.id}.sections`, message: `${box.name} must contain exactly 3 sections (SINGLE, DOUBLE, TRIPLE).` });
  } else {
    const expectedOrder: Array<'SINGLE' | 'DOUBLE' | 'TRIPLE'> = ['SINGLE', 'DOUBLE', 'TRIPLE'];
    expectedOrder.forEach((tier, i) => {
      if (box.sections[i].tier !== tier) {
        issues.push({
          field: `box.${box.id}.order`,
          message: `${box.name} sections must stay in mandatory order: SINGLE, DOUBLE, TRIPLE.`,
        });
      }
      issues.push(...validateNumberSection(box.sections[i], box.name || 'Box'));
    });
  }
  return issues;
}

export function validateSiteForPublish(doc: SiteDocument): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!doc.siteSettings.title.trim()) {
    issues.push({ field: 'siteSettings.title', message: 'Website title is required.' });
  }
  if (!isValidWhatsappNumber(doc.siteSettings.whatsappNumber)) {
    issues.push({
      field: 'siteSettings.whatsappNumber',
      message: 'WhatsApp number must contain 8 to 15 digits (include country code).',
    });
  }
  if (!isValidWhatsappUrl(doc.siteSettings.whatsappLink)) {
    issues.push({
      field: 'siteSettings.whatsappLink',
      message: 'WhatsApp link must be a valid https://wa.me/... link.',
    });
  }
  if (doc.mainBoxes.length === 0) {
    issues.push({ field: 'mainBoxes', message: 'At least one main box is required.' });
  }
  doc.mainBoxes.forEach((box) => {
    issues.push(...validateMainBox(box));
  });
  return issues;
}

export function formatPositionValue(value: number | null, tier: 'SINGLE' | 'DOUBLE' | 'TRIPLE'): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  if (tier === 'SINGLE') return String(value);
  if (tier === 'DOUBLE') return String(value).padStart(2, '0');
  return String(value).padStart(3, '0');
}

export function formatRelativeTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recently';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function generateId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${rand}`;
}

export function isValidHexColor(value: string): boolean {
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim());
}
