import { useState } from 'react';
import { ArrowDown, Lock, Menu, X } from 'lucide-react';
import type { SiteDocument } from '../types/site.ts';
import {
  buildWhatsappLink,
  formatRelativeTimestamp,
  sanitizeSafeUrl,
} from '../lib/validation.ts';
import { radiusClass } from '../lib/theme.ts';
import { MainBoxCard } from './MainBoxCard.tsx';
import { ContentSectionRenderer } from './ContentSectionRenderer.tsx';
import { ImageWithFallback } from './ImageWithFallback.tsx';
import { WhatsAppButton } from './WhatsAppButton.tsx';
import { WhatsAppIcon } from './WhatsAppIcon.tsx';

interface Props {
  siteDoc: SiteDocument;
  activePageId: string;
  onSelectPage: (pageId: string) => void;
  onOpenAdmin: () => void;
  liveBannerVersion?: number | null;
  onDismissLiveBanner?: () => void;
  previewMode?: boolean;
  selectedTargetId?: string | null;
  onSelectPreviewTarget?: (target: { kind: 'box' | 'section'; id: string }) => void;
}

export function PublicWebsite({
  siteDoc,
  activePageId,
  onSelectPage,
  onOpenAdmin,
  liveBannerVersion = null,
  onDismissLiveBanner,
  previewMode = false,
  selectedTargetId = null,
  onSelectPreviewTarget,
}: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { siteSettings, mainBoxes, contentPages, contentSections } = siteDoc;
  const { theme } = siteSettings;
  const rClass = radiusClass(theme.borderRadius);

  const visibleBoxes = mainBoxes.filter((b) => b.visible !== false);
  const navPages = contentPages
    .filter((p) => p.showInNav && p.id !== 'home')
    .sort((a, b) => a.order - b.order);

  const activeSections = contentSections
    .filter((s) => s.pageId === activePageId)
    .sort((a, b) => a.order - b.order);

  const whatsappHref = sanitizeSafeUrl(
    buildWhatsappLink(
      siteSettings.whatsappLink || siteSettings.whatsappNumber,
      siteSettings.whatsappMessage
    ) || 'https://wa.me/919729259127',
    'https://wa.me/919729259127'
  );

  const navLinks = [
    ...siteSettings.headerLinks.slice(0, 4).map((l) => ({
      id: l.id,
      label: l.label,
      onClick: () => {
        if (l.isExternal) return;
        if (activePageId !== 'home') onSelectPage('home');
        setMenuOpen(false);
      },
      href: l.isExternal ? sanitizeSafeUrl(l.target, '#') : sanitizeSafeUrl(l.target, '#boards'),
      external: l.isExternal,
    })),
    ...navPages.slice(0, Math.max(0, 5 - siteSettings.headerLinks.length)).map((p) => ({
      id: p.id,
      label: p.title,
      onClick: () => {
        onSelectPage(p.id);
        setMenuOpen(false);
      },
      href: `#page-${p.slug}`,
      external: false,
    })),
  ].slice(0, 5);

  const activePage = contentPages.find((p) => p.id === activePageId);
  const menuServices = Array.isArray(siteSettings.menuServices)
    ? siteSettings.menuServices.filter((line) => line.trim().length > 0)
    : [];

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        backgroundColor: theme.backgroundColor,
        color: theme.textColor,
      }}
    >
      {/* Live Published Notification Banner */}
      {liveBannerVersion !== null && !previewMode && (
        <div
          className="sticky top-0 z-50 px-4 py-2.5 text-center text-xs flex items-center justify-center gap-3"
          style={{
            backgroundColor: theme.accentColor,
            color: '#0b0a08',
          }}
        >
          <span className="font-semibold">
            Updated live to {siteSettings.editionLabelPrefix || 'Edition'} v{liveBannerVersion}
          </span>
          {onDismissLiveBanner && (
            <button
              type="button"
              onClick={onDismissLiveBanner}
              className="underline font-medium cursor-pointer"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* Top Navigation Bar — Brand | Clean Nav | Green WhatsApp Logo + 3-Line Menu */}
      <header
        className={`${previewMode ? 'relative' : 'sticky top-0'} z-30 h-16 flex items-center justify-between gap-4 sm:gap-8 px-4 sm:px-8`}
        style={{
          backgroundColor: `color-mix(in srgb, ${theme.backgroundColor} 90%, transparent)`,
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          borderBottom: `1px solid color-mix(in srgb, ${theme.accentColor} 18%, transparent)`,
        }}
      >
        {/* Zone 1: Single clean brand wordmark */}
        <button
          type="button"
          onClick={() => {
            onSelectPage('home');
            setMenuOpen(false);
            if (!previewMode) window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="font-display text-lg sm:text-xl font-semibold tracking-widest whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2.5"
          style={{ color: theme.accentColor }}
        >
          {siteSettings.logoUrl && (
            <img
              src={siteSettings.logoUrl}
              alt=""
              className="w-7 h-7 object-cover rounded-sm shrink-0"
              referrerPolicy="no-referrer"
            />
          )}
          <span>{siteSettings.title || 'BIG BOSS'}</span>
        </button>

        {/* Zone 2: Clean desktop nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
          {navLinks.map((link) => (
            <a
              key={link.id}
              href={link.href}
              target={link.external ? '_blank' : undefined}
              rel={link.external ? 'noopener noreferrer' : undefined}
              onClick={(e) => {
                if (!link.external && link.href.startsWith('#page-')) {
                  e.preventDefault();
                }
                link.onClick();
              }}
              className="whitespace-nowrap shrink-0 transition-opacity hover:opacity-100 opacity-80"
              style={{ color: theme.textColor }}
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Green WhatsApp Logo + 3-Line Menu (ALL screen sizes) */}
        <div className="flex items-center gap-2.5 shrink-0">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Chat on WhatsApp (${siteSettings.whatsappNumber})`}
            title={`WhatsApp · ${siteSettings.whatsappNumber}`}
            className="inline-flex items-center justify-center w-9 h-9 rounded-full shadow-md transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{
              backgroundColor: '#25D366',
              color: '#ffffff',
              outlineColor: theme.accentColor,
            }}
          >
            <WhatsAppIcon className="w-5 h-5" />
          </a>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg cursor-pointer transition-colors hover:opacity-85"
            style={{
              color: theme.textColor,
              border: `1px solid color-mix(in srgb, ${theme.accentColor} 28%, transparent)`,
            }}
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Three-Line Slide-Out Drawer (Services + Navigation + Small Admin Panel at Bottom) */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="absolute inset-0 bg-black/55 backdrop-blur-xs"
            onClick={() => setMenuOpen(false)}
          />
          <aside
            className="relative z-10 w-80 max-w-[88vw] h-full flex flex-col justify-between p-6 overflow-y-auto shadow-2xl"
            style={{
              backgroundColor: theme.surfaceColor,
              borderLeft: `1px solid color-mix(in srgb, ${theme.accentColor} 25%, transparent)`,
              color: theme.textColor,
            }}
          >
            <div className="space-y-6">
              {/* Drawer Top */}
              <div
                className="flex items-center justify-between pb-4"
                style={{ borderBottom: `1px solid color-mix(in srgb, ${theme.textColor} 10%, transparent)` }}
              >
                <span
                  className="font-display text-base font-semibold tracking-widest"
                  style={{ color: theme.accentColor }}
                >
                  {siteSettings.title}
                </span>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close menu"
                  className="p-2 rounded-lg cursor-pointer opacity-75 hover:opacity-100"
                  style={{ color: theme.textColor }}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Navigation Links */}
              <nav className="flex flex-col gap-1">
                {navLinks.map((link) => (
                  <a
                    key={link.id}
                    href={link.href}
                    target={link.external ? '_blank' : undefined}
                    rel={link.external ? 'noopener noreferrer' : undefined}
                    onClick={(e) => {
                      if (!link.external && link.href.startsWith('#page-')) {
                        e.preventDefault();
                      }
                      link.onClick();
                    }}
                    className="py-2.5 px-2 text-sm font-medium rounded-lg transition-opacity hover:opacity-100 opacity-90"
                    style={{ color: theme.textColor }}
                  >
                    {link.label}
                  </a>
                ))}
              </nav>

              {/* Services Info (4–5 Editable Lines) */}
              {menuServices.length > 0 && (
                <div
                  className="pt-5 space-y-3"
                  style={{ borderTop: `1px solid color-mix(in srgb, ${theme.accentColor} 20%, transparent)` }}
                >
                  <p
                    className="text-xs font-semibold tracking-widest"
                    style={{ color: theme.accentColor }}
                  >
                    {siteSettings.menuServicesHeading || 'Our Services'}
                  </p>
                  <ul className="space-y-2.5">
                    {menuServices.map((line, idx) => (
                      <li
                        key={idx}
                        className="text-xs leading-relaxed"
                        style={{ color: theme.mutedTextColor }}
                      >
                        {line}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Direct WhatsApp Button */}
              <div className="pt-2">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold ${rClass}`}
                  style={{
                    backgroundColor: '#25D366',
                    color: '#ffffff',
                  }}
                >
                  <WhatsAppIcon className="w-4 h-4" />
                  WhatsApp · {siteSettings.whatsappNumber}
                </a>
              </div>
            </div>

            {/* Small Discreet Admin Panel Link at Very Bottom */}
            {!previewMode && (
              <div
                className="pt-5 mt-6 flex items-center justify-center"
                style={{ borderTop: `1px solid color-mix(in srgb, ${theme.textColor} 8%, transparent)` }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenAdmin();
                  }}
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium opacity-65 hover:opacity-100 transition-opacity cursor-pointer py-1.5 px-3 rounded"
                  style={{ color: theme.mutedTextColor }}
                >
                  <Lock className="w-3 h-3" />
                  <span>{siteSettings.adminMenuLabel || 'Admin Panel'}</span>
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">
        {activePageId === 'home' ? (
          <>
            {/* Atmospheric Luxury Hero */}
            <section className="relative overflow-hidden py-14 sm:py-20 lg:py-24">
              {siteSettings.heroImageUrl && (
                <>
                  <div className="absolute inset-0">
                    <ImageWithFallback
                      src={siteSettings.heroImageUrl}
                      alt={siteSettings.title}
                      className="w-full h-full object-cover opacity-55"
                    />
                  </div>
                  <div
                    className="absolute inset-0"
                    style={{
                      background: `linear-gradient(180deg, color-mix(in srgb, ${theme.backgroundColor} 68%, transparent) 0%, color-mix(in srgb, ${theme.backgroundColor} 80%, transparent) 55%, ${theme.backgroundColor} 100%)`,
                    }}
                  />
                </>
              )}
              <div className="relative max-w-6xl mx-auto px-5 sm:px-8 text-center flex flex-col items-center">
                {siteSettings.tagline && (
                  <p
                    className="text-xs font-semibold tracking-[0.22em] mb-4"
                    style={{ color: theme.accentColor }}
                  >
                    {siteSettings.tagline}
                  </p>
                )}
                <h1
                  className="font-display font-semibold tracking-tight text-balance max-w-3xl"
                  style={{
                    fontSize: 'clamp(2rem, 4.5vw, 3.75rem)',
                    lineHeight: 1.12,
                    color: theme.textColor,
                  }}
                >
                  {siteSettings.heroTitle}
                </h1>
                {siteSettings.heroSubtitle && (
                  <p
                    className="text-sm sm:text-base mt-4 max-w-xl leading-relaxed"
                    style={{ color: theme.mutedTextColor }}
                  >
                    {siteSettings.heroSubtitle}
                  </p>
                )}
                <div className="mt-7 flex flex-wrap items-center justify-center gap-4">
                  <a
                    href={sanitizeSafeUrl(siteSettings.heroCtaTarget, '#boards')}
                    className={`inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold whitespace-nowrap transition-opacity hover:opacity-90 ${rClass}`}
                    style={{
                      background: `linear-gradient(135deg, ${theme.accentLightColor}, ${theme.accentColor}, ${theme.accentDeepColor})`,
                      color: '#0b0a08',
                    }}
                  >
                    {siteSettings.heroCtaLabel || 'Explore Boards'}
                    <ArrowDown className="w-4 h-4" />
                  </a>
                </div>
              </div>
            </section>

            {/* THE FOUR MAIN BOXES (MOHIN, INDIA, AMERICA, ENGLAND) */}
            <section id="boards" className="py-8 sm:py-14 scroll-mt-20">
              <div className="max-w-6xl mx-auto px-5 sm:px-8">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8 sm:mb-10">
                  <div>
                    <h2
                      className="font-display text-2xl sm:text-3xl font-semibold tracking-tight"
                      style={{ color: theme.textColor }}
                    >
                      {siteSettings.registryHeading || 'The Four Houses'}
                    </h2>
                    {siteSettings.registrySubheading && (
                      <p
                        className="text-xs sm:text-sm mt-1.5 tracking-wide"
                        style={{ color: theme.mutedTextColor }}
                      >
                        {siteSettings.registrySubheading}
                      </p>
                    )}
                  </div>
                  <p
                    className="text-xs font-numeral whitespace-nowrap"
                    style={{ color: theme.mutedTextColor }}
                  >
                    {siteSettings.editionLabelPrefix || 'Edition'} v{siteDoc.version} · {formatRelativeTimestamp(siteDoc.publishedAt)}
                  </p>
                </div>

                <div
                  className={`grid grid-cols-1 gap-5 sm:gap-6 ${
                    theme.boxGridColumns === 4
                      ? 'md:grid-cols-2 xl:grid-cols-4'
                      : 'md:grid-cols-2'
                  }`}
                >
                  {visibleBoxes.map((box, idx) => (
                    <MainBoxCard
                      key={box.id}
                      box={box}
                      theme={theme}
                      index={idx}
                      previewSelectable={previewMode}
                      isSelected={selectedTargetId === box.id}
                      onSelect={() => onSelectPreviewTarget?.({ kind: 'box', id: box.id })}
                    />
                  ))}
                </div>
              </div>
            </section>
          </>
        ) : (
          <section className="pt-14 pb-6">
            <div className="max-w-6xl mx-auto px-5 sm:px-8">
              <button
                type="button"
                onClick={() => onSelectPage('home')}
                className="text-xs mb-4 hover:underline cursor-pointer"
                style={{ color: theme.accentColor }}
              >
                ← Back to Home
              </button>
              <h1
                className="font-display text-3xl sm:text-5xl font-semibold tracking-tight"
                style={{ color: theme.textColor }}
              >
                {activePage?.title || 'Page'}
              </h1>
              {activePage?.description && (
                <p
                  className="text-sm sm:text-base mt-3 max-w-2xl"
                  style={{ color: theme.mutedTextColor }}
                >
                  {activePage.description}
                </p>
              )}
            </div>
          </section>
        )}

        {/* Unlimited Dynamic Content Sections Below Main Boxes */}
        {activeSections.map((section) => (
          <ContentSectionRenderer
            key={section.id}
            section={section}
            theme={theme}
            previewSelectable={previewMode}
            isSelected={selectedTargetId === section.id}
            onSelect={() => onSelectPreviewTarget?.({ kind: 'section', id: section.id })}
          />
        ))}
      </main>

      {/* Quiet Luxury Footer */}
      <footer
        id="contact"
        className="mt-12 py-12 px-5 sm:px-8"
        style={{
          borderTop: `1px solid color-mix(in srgb, ${theme.accentColor} 18%, transparent)`,
          backgroundColor: `color-mix(in srgb, ${theme.surfaceColor} 45%, ${theme.backgroundColor})`,
        }}
      >
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-start md:items-end justify-between gap-8">
          <div className="space-y-2 max-w-md">
            <p
              className="font-display text-lg font-semibold tracking-widest"
              style={{ color: theme.accentColor }}
            >
              {siteSettings.title}
            </p>
            {siteSettings.contactAddress && (
              <p className="text-xs leading-relaxed" style={{ color: theme.mutedTextColor }}>
                {siteSettings.contactAddress}
              </p>
            )}
            <p className="text-xs font-numeral" style={{ color: theme.mutedTextColor }}>
              WhatsApp {siteSettings.whatsappNumber}
              {siteSettings.contactEmail ? ` · ${siteSettings.contactEmail}` : ''}
            </p>
          </div>

          <div className="flex flex-col md:items-end gap-2 text-xs" style={{ color: theme.mutedTextColor }}>
            <p>{siteSettings.footerText}</p>
            {siteSettings.footerSubtext && <p>{siteSettings.footerSubtext}</p>}
            {!previewMode && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="mt-2 inline-flex items-center gap-1.5 opacity-60 hover:opacity-100 transition-opacity cursor-pointer"
                style={{ color: theme.mutedTextColor }}
                aria-label="Private Administrator Access"
              >
                <Lock className="w-3 h-3" />
                <span>{siteSettings.footerPrivateLabel || 'Private Access'}</span>
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Floating Bottom-Right WhatsApp Integration */}
      {!previewMode && (
        <WhatsAppButton
          number={siteSettings.whatsappNumber}
          link={siteSettings.whatsappLink}
          message={siteSettings.whatsappMessage}
          visible={siteSettings.showWhatsappButton}
        />
      )}
    </div>
  );
}
