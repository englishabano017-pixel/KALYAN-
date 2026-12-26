import { useState } from 'react';
import { ExternalLink, Loader2, Moon, Plus, Sun, Trash2, Upload } from 'lucide-react';
import {
  THEME_PRESETS,
  type SiteSettings,
  type ThemeConfig,
  type ThemePresetId,
  type UploadedMediaRecord,
} from '../../types/site.ts';
import {
  buildWhatsappLink,
  generateId,
  isValidWhatsappNumber,
  sanitizeSafeUrl,
} from '../../lib/validation.ts';
import { uploadMediaAsset } from '../../lib/siteService.ts';

interface Props {
  mode: 'identity' | 'design' | 'contact';
  settings: SiteSettings;
  adminSessionToken: string;
  mediaLibrary: UploadedMediaRecord[];
  onMediaChange: (next: UploadedMediaRecord[]) => void;
  onChange: (next: SiteSettings) => void;
}

const PRESET_LIST: Array<{ id: Exclude<ThemePresetId, 'custom'>; label: string }> = [
  { id: 'obsidian_gold', label: 'Obsidian Gold (Night)' },
  { id: 'royal_ivory', label: 'Royal Ivory (Day)' },
  { id: 'midnight_platinum', label: 'Midnight Platinum' },
  { id: 'emerald_champagne', label: 'Emerald Champagne' },
];

export function AdminDesignContactEditor({
  mode,
  settings,
  adminSessionToken,
  mediaLibrary,
  onMediaChange,
  onChange,
}: Props) {
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState('');

  function updateTheme(partial: Partial<ThemeConfig>) {
    onChange({
      ...settings,
      theme: { ...settings.theme, ...partial },
    });
  }

  function applyPreset(presetId: Exclude<ThemePresetId, 'custom'>) {
    onChange({
      ...settings,
      theme: {
        ...settings.theme,
        presetId,
        ...THEME_PRESETS[presetId],
      },
    });
  }

  async function handleImageUpload(
    file: File | null,
    field: 'logoUrl' | 'faviconUrl' | 'heroImageUrl'
  ) {
    if (!file) return;
    setUploadError('');
    setUploadingField(field);
    try {
      const record = await uploadMediaAsset(file, file.name, adminSessionToken);
      onMediaChange([record, ...mediaLibrary]);
      onChange({ ...settings, [field]: record.url });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingField(null);
    }
  }

  const isDayMode = settings.theme.presetId === 'royal_ivory' ||
    settings.theme.backgroundColor.toLowerCase() === '#f6f3ec' ||
    settings.theme.backgroundColor.toLowerCase() === '#ffffff' ||
    settings.theme.backgroundColor.toLowerCase() === '#faf9f6';

  if (mode === 'identity') {
    const services = Array.isArray(settings.menuServices) ? settings.menuServices : [];
    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold">Website Identity & All Text</h2>
          <p className="text-xs mt-1" style={{ color: 'var(--bb-text-muted)' }}>
            Edit every photo, title, button, menu service line, and footer word across the entire site.
          </p>
        </div>

        {uploadError && (
          <p className="text-xs text-red-400 p-3 rounded-lg bg-red-500/10 border border-red-500/30">
            {uploadError}
          </p>
        )}

        <div
          className="rounded-xl p-5 space-y-5"
          style={{
            backgroundColor: 'var(--bb-surface)',
            border: '1px solid var(--bb-border-subtle)',
          }}
        >
          {/* Brand Title & Tagline */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs mb-1.5" style={{ color: 'var(--bb-text-muted)' }}>
                Website Title
              </label>
              <input
                type="text"
                value={settings.title}
                onChange={(e) => onChange({ ...settings, title: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bb-bg)',
                  border: '1px solid var(--bb-border-subtle)',
                  color: 'var(--bb-text)',
                }}
              />
            </div>
            <div>
              <label className="block text-xs mb-1.5" style={{ color: 'var(--bb-text-muted)' }}>
                Top Tagline
              </label>
              <input
                type="text"
                value={settings.tagline}
                onChange={(e) => onChange({ ...settings, tagline: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bb-bg)',
                  border: '1px solid var(--bb-border-subtle)',
                  color: 'var(--bb-text)',
                }}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs mb-1.5" style={{ color: 'var(--bb-text-muted)' }}>
              Website Description (SEO)
            </label>
            <textarea
              rows={2}
              value={settings.description}
              onChange={(e) => onChange({ ...settings, description: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
              style={{
                backgroundColor: 'var(--bb-bg)',
                border: '1px solid var(--bb-border-subtle)',
                color: 'var(--bb-text)',
              }}
            />
          </div>

          {/* Direct Photo Uploaders for Logo, Favicon, Hero Image */}
          <div className="space-y-4 pt-3" style={{ borderTop: '1px solid var(--bb-border-subtle)' }}>
            <p className="text-xs font-semibold" style={{ color: 'var(--bb-gold)' }}>
              Website Photos (Upload from Phone or Paste URL)
            </p>
            {(
              [
                ['logoUrl', 'Logo Photo'],
                ['faviconUrl', 'Browser Icon (Favicon)'],
                ['heroImageUrl', 'Hero Banner Background Photo'],
              ] as const
            ).map(([field, label]) => (
              <div key={field} className="space-y-1.5">
                <label className="block text-xs" style={{ color: 'var(--bb-text-muted)' }}>
                  {label}
                </label>
                <div className="flex items-center gap-2">
                  {settings[field] && (
                    <img
                      src={settings[field]}
                      alt={label}
                      className="w-10 h-10 object-cover rounded shrink-0"
                      style={{ border: '1px solid var(--bb-border-subtle)' }}
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <input
                    type="text"
                    value={settings[field]}
                    onChange={(e) => onChange({ ...settings, [field]: e.target.value })}
                    placeholder="https://... or click Upload"
                    className="flex-1 min-w-0 px-3 py-2.5 rounded-lg text-xs outline-none"
                    style={{
                      backgroundColor: 'var(--bb-bg)',
                      border: '1px solid var(--bb-border-subtle)',
                      color: 'var(--bb-text)',
                    }}
                  />
                  <label
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-semibold cursor-pointer shrink-0 whitespace-nowrap"
                    style={{
                      border: '1px solid var(--bb-border)',
                      color: 'var(--bb-gold)',
                    }}
                  >
                    {uploadingField === field ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    Upload
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      disabled={uploadingField !== null}
                      onChange={(e) => void handleImageUpload(e.target.files?.[0] || null, field)}
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>

          {/* Hero Texts & Button */}
          <div className="space-y-4 pt-3" style={{ borderTop: '1px solid var(--bb-border-subtle)' }}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs mb-1.5" style={{ color: 'var(--bb-text-muted)' }}>
                  Hero Headline
                </label>
                <input
                  type="text"
                  value={settings.heroTitle}
                  onChange={(e) => onChange({ ...settings, heroTitle: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--bb-bg)',
                    border: '1px solid var(--bb-border-subtle)',
                    color: 'var(--bb-text)',
                  }}
                />
              </div>
              <div>
                <label className="block text-xs mb-1.5" style={{ color: 'var(--bb-text-muted)' }}>
                  Hero Subtitle
                </label>
                <input
                  type="text"
                  value={settings.heroSubtitle}
                  onChange={(e) => onChange({ ...settings, heroSubtitle: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--bb-bg)',
                    border: '1px solid var(--bb-border-subtle)',
                    color: 'var(--bb-text)',
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs mb-1.5" style={{ color: 'var(--bb-text-muted)' }}>
                  Hero Button Text
                </label>
                <input
                  type="text"
                  value={settings.heroCtaLabel}
                  onChange={(e) => onChange({ ...settings, heroCtaLabel: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--bb-bg)',
                    border: '1px solid var(--bb-border-subtle)',
                    color: 'var(--bb-text)',
                  }}
                />
              </div>
              <div>
                <label className="block text-xs mb-1.5" style={{ color: 'var(--bb-text-muted)' }}>
                  Hero Button Link
                </label>
                <input
                  type="text"
                  value={settings.heroCtaTarget}
                  onChange={(e) => onChange({ ...settings, heroCtaTarget: e.target.value })}
                  placeholder="#boards or https://..."
                  className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--bb-bg)',
                    border: '1px solid var(--bb-border-subtle)',
                    color: 'var(--bb-text)',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Boards Section Headings */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3" style={{ borderTop: '1px solid var(--bb-border-subtle)' }}>
            <div>
              <label className="block text-xs mb-1.5" style={{ color: 'var(--bb-text-muted)' }}>
                Boards Section Title
              </label>
              <input
                type="text"
                value={settings.registryHeading}
                onChange={(e) => onChange({ ...settings, registryHeading: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bb-bg)',
                  border: '1px solid var(--bb-border-subtle)',
                  color: 'var(--bb-text)',
                }}
              />
            </div>
            <div>
              <label className="block text-xs mb-1.5" style={{ color: 'var(--bb-text-muted)' }}>
                Boards Subheading
              </label>
              <input
                type="text"
                value={settings.registrySubheading}
                onChange={(e) => onChange({ ...settings, registrySubheading: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bb-bg)',
                  border: '1px solid var(--bb-border-subtle)',
                  color: 'var(--bb-text)',
                }}
              />
            </div>
            <div>
              <label className="block text-xs mb-1.5" style={{ color: 'var(--bb-text-muted)' }}>
                Edition Label Text
              </label>
              <input
                type="text"
                value={settings.editionLabelPrefix || 'Edition'}
                onChange={(e) => onChange({ ...settings, editionLabelPrefix: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bb-bg)',
                  border: '1px solid var(--bb-border-subtle)',
                  color: 'var(--bb-text)',
                }}
              />
            </div>
          </div>

          {/* 3-Line Menu Services Lines */}
          <div className="space-y-3 pt-3" style={{ borderTop: '1px solid var(--bb-border-subtle)' }}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold" style={{ color: 'var(--bb-gold)' }}>
                Three-Line Menu Services Info (4–5 Lines)
              </span>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...settings,
                    menuServices: [...services, 'New service line'],
                  })
                }
                className="inline-flex items-center gap-1 text-xs cursor-pointer"
                style={{ color: 'var(--bb-gold)' }}
              >
                <Plus className="w-3.5 h-3.5" /> Add Line
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] mb-1" style={{ color: 'var(--bb-text-muted)' }}>
                  Services Heading
                </label>
                <input
                  type="text"
                  value={settings.menuServicesHeading || 'Our Services'}
                  onChange={(e) => onChange({ ...settings, menuServicesHeading: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg text-xs outline-none"
                  style={{ backgroundColor: 'var(--bb-bg)', color: 'var(--bb-text)' }}
                />
              </div>
              <div>
                <label className="block text-[11px] mb-1" style={{ color: 'var(--bb-text-muted)' }}>
                  Bottom Admin Button Text
                </label>
                <input
                  type="text"
                  value={settings.adminMenuLabel || 'Admin Panel'}
                  onChange={(e) => onChange({ ...settings, adminMenuLabel: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg text-xs outline-none"
                  style={{ backgroundColor: 'var(--bb-bg)', color: 'var(--bb-text)' }}
                />
              </div>
            </div>
            {services.map((line, idx) => (
              <div key={idx} className="flex gap-2 items-center">
                <input
                  type="text"
                  value={line}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      menuServices: services.map((s, i) => (i === idx ? e.target.value : s)),
                    })
                  }
                  placeholder={`Service line ${idx + 1}`}
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg text-xs outline-none"
                  style={{ backgroundColor: 'var(--bb-bg)', color: 'var(--bb-text)' }}
                />
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...settings,
                      menuServices: services.filter((_, i) => i !== idx),
                    })
                  }
                  className="p-2 text-red-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Footer Texts */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3" style={{ borderTop: '1px solid var(--bb-border-subtle)' }}>
            <div>
              <label className="block text-xs mb-1.5" style={{ color: 'var(--bb-text-muted)' }}>
                Footer Copyright Text
              </label>
              <input
                type="text"
                value={settings.footerText}
                onChange={(e) => onChange({ ...settings, footerText: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bb-bg)',
                  border: '1px solid var(--bb-border-subtle)',
                  color: 'var(--bb-text)',
                }}
              />
            </div>
            <div>
              <label className="block text-xs mb-1.5" style={{ color: 'var(--bb-text-muted)' }}>
                Footer Note
              </label>
              <input
                type="text"
                value={settings.footerSubtext}
                onChange={(e) => onChange({ ...settings, footerSubtext: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bb-bg)',
                  border: '1px solid var(--bb-border-subtle)',
                  color: 'var(--bb-text)',
                }}
              />
            </div>
            <div>
              <label className="block text-xs mb-1.5" style={{ color: 'var(--bb-text-muted)' }}>
                Footer Access Label
              </label>
              <input
                type="text"
                value={settings.footerPrivateLabel || 'Private Access'}
                onChange={(e) => onChange({ ...settings, footerPrivateLabel: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bb-bg)',
                  border: '1px solid var(--bb-border-subtle)',
                  color: 'var(--bb-text)',
                }}
              />
            </div>
          </div>

          {/* Header Navigation Links */}
          <div className="space-y-3 pt-3" style={{ borderTop: '1px solid var(--bb-border-subtle)' }}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Navigation Links</span>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...settings,
                    headerLinks: [
                      ...settings.headerLinks,
                      { id: generateId('nav'), label: 'Link', target: '#boards', isExternal: false },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 text-xs cursor-pointer"
                style={{ color: 'var(--bb-gold)' }}
              >
                <Plus className="w-3.5 h-3.5" /> Add Link
              </button>
            </div>
            {settings.headerLinks.map((link) => (
              <div key={link.id} className="flex gap-2 items-center">
                <input
                  type="text"
                  value={link.label}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      headerLinks: settings.headerLinks.map((l) =>
                        l.id === link.id ? { ...l, label: e.target.value } : l
                      ),
                    })
                  }
                  placeholder="Label"
                  className="w-32 px-2.5 py-2 rounded-lg text-xs outline-none"
                  style={{ backgroundColor: 'var(--bb-bg)', color: 'var(--bb-text)' }}
                />
                <input
                  type="text"
                  value={link.target}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      headerLinks: settings.headerLinks.map((l) =>
                        l.id === link.id ? { ...l, target: e.target.value } : l
                      ),
                    })
                  }
                  placeholder="#boards or https://..."
                  className="flex-1 min-w-0 px-2.5 py-2 rounded-lg text-xs outline-none"
                  style={{ backgroundColor: 'var(--bb-bg)', color: 'var(--bb-text)' }}
                />
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...settings,
                      headerLinks: settings.headerLinks.filter((l) => l.id !== link.id),
                    })
                  }
                  className="p-2 text-red-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'design') {
    const { theme } = settings;
    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold">Design Control</h2>
          <p className="text-xs mt-1" style={{ color: 'var(--bb-text-muted)' }}>
            Switch between Black (Night) and White (Day), or customize every color, font, and layout globally.
          </p>
        </div>

        {/* One-Tap Day / Night Switch */}
        <div
          className="rounded-xl p-5 space-y-3"
          style={{
            backgroundColor: 'var(--bb-surface)',
            border: '1px solid var(--bb-border)',
          }}
        >
          <p className="text-xs font-semibold" style={{ color: 'var(--bb-gold)' }}>
            Quick Mode — Black (Night) / White (Day)
          </p>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => applyPreset('obsidian_gold')}
              className="flex items-center justify-center gap-2.5 py-3.5 px-4 rounded-xl text-sm font-semibold cursor-pointer transition-transform active:scale-[0.98]"
              style={{
                backgroundColor: '#09090b',
                color: '#f0d78c',
                border: !isDayMode ? '2px solid #d4af37' : '1px solid rgba(255,255,255,0.16)',
              }}
            >
              <Moon className="w-4 h-4" />
              Night (Black)
            </button>
            <button
              type="button"
              onClick={() => applyPreset('royal_ivory')}
              className="flex items-center justify-center gap-2.5 py-3.5 px-4 rounded-xl text-sm font-semibold cursor-pointer transition-transform active:scale-[0.98]"
              style={{
                backgroundColor: '#fdfbf7',
                color: '#171512',
                border: isDayMode ? '2px solid #9c7822' : '1px solid rgba(0,0,0,0.18)',
              }}
            >
              <Sun className="w-4 h-4" />
              Day (White)
            </button>
          </div>
        </div>

        {/* Presets */}
        <div
          className="rounded-xl p-5 space-y-4"
          style={{
            backgroundColor: 'var(--bb-surface)',
            border: '1px solid var(--bb-border-subtle)',
          }}
        >
          <p className="text-xs font-semibold">Curated Luxury Themes</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {PRESET_LIST.map((preset) => {
              const p = THEME_PRESETS[preset.id];
              const active = theme.presetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  className="p-3 rounded-lg text-left cursor-pointer transition-transform active:scale-[0.98]"
                  style={{
                    backgroundColor: p.backgroundColor,
                    border: active ? `2px solid ${p.accentColor}` : `1px solid ${p.accentColor}40`,
                  }}
                >
                  <div className="flex gap-1.5 mb-2">
                    <span className="w-4 h-4 rounded-full" style={{ backgroundColor: p.accentColor }} />
                    <span className="w-4 h-4 rounded-full" style={{ backgroundColor: p.surfaceColor, border: `1px solid ${p.textColor}30` }} />
                  </div>
                  <p className="text-xs font-semibold" style={{ color: p.textColor }}>
                    {preset.label}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Colors */}
        <div
          className="rounded-xl p-5 grid grid-cols-2 sm:grid-cols-3 gap-4"
          style={{
            backgroundColor: 'var(--bb-surface)',
            border: '1px solid var(--bb-border-subtle)',
          }}
        >
          {(
            [
              ['backgroundColor', 'Background'],
              ['surfaceColor', 'Card Surface'],
              ['textColor', 'Primary Text'],
              ['mutedTextColor', 'Muted Text'],
              ['accentColor', 'Accent Gold'],
              ['accentLightColor', 'Accent Highlight'],
            ] as const
          ).map(([key, label]) => (
            <div key={key}>
              <label className="block text-[11px] mb-1.5" style={{ color: 'var(--bb-text-muted)' }}>
                {label}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={theme[key]}
                  onChange={(e) =>
                    updateTheme({ [key]: e.target.value, presetId: 'custom' })
                  }
                  className="w-9 h-9 rounded cursor-pointer border-0 bg-transparent"
                />
                <input
                  type="text"
                  value={theme[key]}
                  onChange={(e) =>
                    updateTheme({ [key]: e.target.value, presetId: 'custom' })
                  }
                  className="flex-1 min-w-0 px-2.5 py-2 rounded-lg text-xs font-numeral outline-none"
                  style={{
                    backgroundColor: 'var(--bb-bg)',
                    border: '1px solid var(--bb-border-subtle)',
                    color: 'var(--bb-text)',
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Typography & Shapes */}
        <div
          className="rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          style={{
            backgroundColor: 'var(--bb-surface)',
            border: '1px solid var(--bb-border-subtle)',
          }}
        >
          <div>
            <label className="block text-[11px] mb-1.5" style={{ color: 'var(--bb-text-muted)' }}>
              Display Font
            </label>
            <select
              value={theme.displayFont}
              onChange={(e) => updateTheme({ displayFont: e.target.value as ThemeConfig['displayFont'] })}
              className="w-full px-3 py-2.5 rounded-lg text-xs outline-none"
              style={{ backgroundColor: 'var(--bb-bg)', color: 'var(--bb-text)' }}
            >
              <option value="Cinzel">Cinzel (Royal Serif)</option>
              <option value="Cormorant Garamond">Cormorant Garamond</option>
              <option value="Playfair Display">Playfair Display</option>
              <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] mb-1.5" style={{ color: 'var(--bb-text-muted)' }}>
              Body Font
            </label>
            <select
              value={theme.bodyFont}
              onChange={(e) => updateTheme({ bodyFont: e.target.value as ThemeConfig['bodyFont'] })}
              className="w-full px-3 py-2.5 rounded-lg text-xs outline-none"
              style={{ backgroundColor: 'var(--bb-bg)', color: 'var(--bb-text)' }}
            >
              <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
              <option value="DM Sans">DM Sans</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] mb-1.5" style={{ color: 'var(--bb-text-muted)' }}>
              Card Shape
            </label>
            <select
              value={theme.borderRadius}
              onChange={(e) => updateTheme({ borderRadius: e.target.value as ThemeConfig['borderRadius'] })}
              className="w-full px-3 py-2.5 rounded-lg text-xs outline-none"
              style={{ backgroundColor: 'var(--bb-bg)', color: 'var(--bb-text)' }}
            >
              <option value="sharp">Sharp Architectural</option>
              <option value="subtle">Subtle Luxury</option>
              <option value="rounded">Soft Rounded</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] mb-1.5" style={{ color: 'var(--bb-text-muted)' }}>
              Desktop Box Columns
            </label>
            <select
              value={theme.boxGridColumns}
              onChange={(e) => updateTheme({ boxGridColumns: Number(e.target.value) === 4 ? 4 : 2 })}
              className="w-full px-3 py-2.5 rounded-lg text-xs outline-none"
              style={{ backgroundColor: 'var(--bb-bg)', color: 'var(--bb-text)' }}
            >
              <option value={2}>2 × 2 Grid (Spacious)</option>
              <option value={4}>4 Columns (Compact)</option>
            </select>
          </div>
        </div>

        {/* Toggles */}
        <div
          className="rounded-xl p-5 flex flex-wrap gap-6"
          style={{
            backgroundColor: 'var(--bb-surface)',
            border: '1px solid var(--bb-border-subtle)',
          }}
        >
          <label className="inline-flex items-center gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={theme.glassmorphism}
              onChange={(e) => updateTheme({ glassmorphism: e.target.checked })}
              className="accent-amber-500 w-4 h-4"
            />
            Glassmorphism Surfaces
          </label>
          <label className="inline-flex items-center gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={theme.enableAnimations}
              onChange={(e) => updateTheme({ enableAnimations: e.target.checked })}
              className="accent-amber-500 w-4 h-4"
            />
            Smooth Entrance Animations
          </label>
        </div>
      </div>
    );
  }

  // Contact Management (WhatsApp + Email + Address)
  const phoneValid = isValidWhatsappNumber(settings.whatsappNumber);
  const previewLink = sanitizeSafeUrl(
    buildWhatsappLink(settings.whatsappLink || settings.whatsappNumber, settings.whatsappMessage)
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl sm:text-2xl font-semibold">Contact & WhatsApp</h2>
        <p className="text-xs mt-1" style={{ color: 'var(--bb-text-muted)' }}>
          Manage the top-right and floating WhatsApp buttons plus official contact details.
        </p>
      </div>

      <div
        className="rounded-xl p-5 space-y-4"
        style={{
          backgroundColor: 'var(--bb-surface)',
          border: '1px solid var(--bb-border-subtle)',
        }}
      >
        <label className="inline-flex items-center gap-2.5 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={settings.showWhatsappButton}
            onChange={(e) => onChange({ ...settings, showWhatsappButton: e.target.checked })}
            className="accent-amber-500 w-4 h-4"
          />
          Show floating bottom-right WhatsApp icon (top-right logo always visible)
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs mb-1.5" style={{ color: 'var(--bb-text-muted)' }}>
              WhatsApp Number (with country code)
            </label>
            <input
              type="tel"
              value={settings.whatsappNumber}
              onChange={(e) => {
                const nextNum = e.target.value;
                const autoLink = buildWhatsappLink(nextNum);
                onChange({
                  ...settings,
                  whatsappNumber: nextNum,
                  whatsappLink: autoLink || settings.whatsappLink,
                });
              }}
              placeholder="+91 9729259127"
              className="w-full px-3.5 py-2.5 rounded-lg text-sm font-numeral outline-none"
              style={{
                backgroundColor: 'var(--bb-bg)',
                border: phoneValid ? '1px solid var(--bb-border-subtle)' : '1px solid #ef4444',
                color: 'var(--bb-text)',
              }}
            />
            {!phoneValid && (
              <p className="text-[11px] text-red-400 mt-1">
                Enter 8 to 15 digits including country code.
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs mb-1.5" style={{ color: 'var(--bb-text-muted)' }}>
              Direct WhatsApp Link
            </label>
            <input
              type="url"
              value={settings.whatsappLink}
              onChange={(e) => onChange({ ...settings, whatsappLink: e.target.value })}
              placeholder="https://wa.me/919729259127"
              className="w-full px-3.5 py-2.5 rounded-lg text-sm font-numeral outline-none"
              style={{
                backgroundColor: 'var(--bb-bg)',
                border: '1px solid var(--bb-border-subtle)',
                color: 'var(--bb-text)',
              }}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs mb-1.5" style={{ color: 'var(--bb-text-muted)' }}>
            Default Greeting Message (optional)
          </label>
          <input
            type="text"
            value={settings.whatsappMessage}
            onChange={(e) => onChange({ ...settings, whatsappMessage: e.target.value })}
            placeholder="Hello BIG BOSS, I would like to connect."
            className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
            style={{
              backgroundColor: 'var(--bb-bg)',
              border: '1px solid var(--bb-border-subtle)',
              color: 'var(--bb-text)',
            }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3" style={{ borderTop: '1px solid var(--bb-border-subtle)' }}>
          <div>
            <label className="block text-xs mb-1.5" style={{ color: 'var(--bb-text-muted)' }}>
              Public Contact Email
            </label>
            <input
              type="email"
              value={settings.contactEmail}
              onChange={(e) => onChange({ ...settings, contactEmail: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
              style={{
                backgroundColor: 'var(--bb-bg)',
                border: '1px solid var(--bb-border-subtle)',
                color: 'var(--bb-text)',
              }}
            />
          </div>
          <div>
            <label className="block text-xs mb-1.5" style={{ color: 'var(--bb-text-muted)' }}>
              Location / Desk Info
            </label>
            <input
              type="text"
              value={settings.contactAddress}
              onChange={(e) => onChange({ ...settings, contactAddress: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
              style={{
                backgroundColor: 'var(--bb-bg)',
                border: '1px solid var(--bb-border-subtle)',
                color: 'var(--bb-text)',
              }}
            />
          </div>
        </div>

        {phoneValid && previewLink !== '#' && (
          <div className="pt-2">
            <a
              href={previewLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-xs font-medium hover:underline"
              style={{ color: '#4ade80' }}
            >
              Test WhatsApp link ({settings.whatsappLink})
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
