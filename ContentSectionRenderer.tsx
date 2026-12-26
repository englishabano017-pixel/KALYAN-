import { ArrowUpRight } from 'lucide-react';
import type { ContentSection, ThemeConfig } from '../types/site.ts';
import { isValidHexColor, sanitizeSafeUrl } from '../lib/validation.ts';
import { radiusClass } from '../lib/theme.ts';
import { ImageWithFallback } from './ImageWithFallback.tsx';

interface Props {
  section: ContentSection;
  theme: ThemeConfig;
  previewSelectable?: boolean;
  isSelected?: boolean;
  onSelect?: () => void;
}

export function ContentSectionRenderer({
  section,
  theme,
  previewSelectable = false,
  isSelected = false,
  onSelect,
}: Props) {
  if (!section.visible && !previewSelectable) return null;

  const paddingClass =
    section.style.padding === 'compact'
      ? 'py-10 sm:py-12'
      : section.style.padding === 'spacious'
      ? 'py-20 sm:py-28'
      : 'py-14 sm:py-20';

  const alignClass =
    section.style.alignment === 'center'
      ? 'text-center items-center'
      : section.style.alignment === 'right'
      ? 'text-right items-end'
      : 'text-left items-start';

  const headingFontClass =
    section.style.fontFamily === 'mono'
      ? 'font-numeral'
      : section.style.fontFamily === 'body'
      ? 'font-body'
      : 'font-display';

  const rClass = radiusClass(section.style.borderRadius || theme.borderRadius);

  const bgStyle =
    section.style.background === 'elevated'
      ? { backgroundColor: `color-mix(in srgb, ${theme.surfaceColor} 92%, transparent)` }
      : section.style.background === 'transparent' || !section.style.background
      ? { backgroundColor: 'transparent' }
      : isValidHexColor(section.style.background)
      ? { backgroundColor: section.style.background }
      : { backgroundColor: 'transparent' };

  const textColor = isValidHexColor(section.style.textColor)
    ? section.style.textColor
    : theme.textColor;

  const accentColor = isValidHexColor(section.style.accentColor)
    ? section.style.accentColor
    : theme.accentColor;

  const animClass =
    theme.enableAnimations && section.style.animation === 'rise'
      ? 'animate-gentle-rise'
      : theme.enableAnimations && section.style.animation === 'fade'
      ? 'animate-fade-up'
      : '';

  const wrapperProps = previewSelectable
    ? {
        onClick: onSelect,
        role: 'button' as const,
        tabIndex: 0,
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect?.();
          }
        },
      }
    : {};

  if (section.type === 'divider') {
    return (
      <div
        className={`max-w-6xl mx-auto px-5 sm:px-8 py-6 ${
          previewSelectable ? 'cursor-pointer' : ''
        }`}
        {...wrapperProps}
      >
        <div className="gold-hairline" />
      </div>
    );
  }

  return (
    <section
      id={section.id}
      {...wrapperProps}
      className={`${paddingClass} transition-opacity ${animClass} ${
        !section.visible ? 'opacity-45' : ''
      } ${previewSelectable ? 'cursor-pointer' : ''}`}
      style={{
        ...bgStyle,
        color: textColor,
        outline: isSelected ? `2px solid ${accentColor}` : undefined,
        outlineOffset: isSelected ? '-2px' : undefined,
      }}
    >
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        {/* Section Heading */}
        {(section.kicker || section.heading || section.subheading) && (
          <div className={`flex flex-col ${alignClass} mb-10 max-w-3xl ${section.style.alignment === 'center' ? 'mx-auto' : section.style.alignment === 'right' ? 'ml-auto' : ''}`}>
            {section.kicker && (
              <p
                className="text-xs font-semibold tracking-widest mb-2.5"
                style={{ color: accentColor }}
              >
                {section.kicker}
              </p>
            )}
            {section.heading && (
              <h2
                className={`${headingFontClass} text-2xl sm:text-4xl font-semibold tracking-tight text-balance`}
                style={{ color: textColor }}
              >
                {section.heading}
              </h2>
            )}
            {section.subheading && (
              <p
                className="text-sm sm:text-base mt-3 leading-relaxed"
                style={{ color: theme.mutedTextColor }}
              >
                {section.subheading}
              </p>
            )}
          </div>
        )}

        {/* Type: Hero */}
        {section.type === 'hero' && (
          <div className={`flex flex-col gap-6 ${alignClass}`}>
            {section.imageUrl && (
              <div className={`w-full overflow-hidden aspect-[16/9] ${rClass}`}>
                <ImageWithFallback
                  src={section.imageUrl}
                  alt={section.imageAlt || section.heading}
                  className="w-full h-full object-cover"
                  fallbackLabel={section.heading}
                />
              </div>
            )}
            {section.body && (
              <p
                className="text-base leading-relaxed max-w-2xl whitespace-pre-line"
                style={{ color: theme.mutedTextColor }}
              >
                {section.body}
              </p>
            )}
          </div>
        )}

        {/* Type: Rich Text */}
        {section.type === 'rich_text' && (
          <div
            className={`flex flex-col gap-6 ${
              section.imageUrl ? 'lg:grid lg:grid-cols-12 lg:gap-10 lg:items-center' : ''
            }`}
          >
            <div className={section.imageUrl ? 'lg:col-span-7' : 'max-w-3xl'}>
              <p
                className="text-sm sm:text-base leading-7 whitespace-pre-line"
                style={{ color: theme.mutedTextColor }}
              >
                {section.body}
              </p>
            </div>
            {section.imageUrl && (
              <div className={`lg:col-span-5 overflow-hidden aspect-[4/3] ${rClass}`}>
                <ImageWithFallback
                  src={section.imageUrl}
                  alt={section.imageAlt || section.heading}
                  className="w-full h-full object-cover"
                  fallbackLabel={section.heading}
                />
              </div>
            )}
          </div>
        )}

        {/* Type: Cards */}
        {section.type === 'cards' && section.cards.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
            {section.cards.map((card) => (
              <article
                key={card.id}
                className={`flex flex-col overflow-hidden ${rClass}`}
                style={{
                  backgroundColor: theme.surfaceColor,
                  border: `1px solid color-mix(in srgb, ${accentColor} 18%, transparent)`,
                }}
              >
                {card.imageUrl && (
                  <div className="aspect-[16/10] w-full overflow-hidden">
                    <ImageWithFallback
                      src={card.imageUrl}
                      alt={card.title}
                      className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                      fallbackLabel={card.title}
                    />
                  </div>
                )}
                <div className="flex flex-col flex-1 p-6 sm:p-7">
                  {card.meta && (
                    <p
                      className="text-xs tracking-wide mb-2"
                      style={{ color: accentColor }}
                    >
                      {card.meta}
                    </p>
                  )}
                  <h3 className="font-display text-xl font-semibold tracking-tight mb-2.5">
                    {card.title}
                  </h3>
                  <p
                    className="text-sm leading-relaxed flex-1"
                    style={{ color: theme.mutedTextColor }}
                  >
                    {card.description}
                  </p>
                  {card.buttonLabel && (
                    <div className="mt-5">
                      <a
                        href={sanitizeSafeUrl(card.buttonUrl, '#')}
                        target={card.buttonUrl.startsWith('http') ? '_blank' : undefined}
                        rel={card.buttonUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
                        className="inline-flex items-center gap-1.5 text-sm font-medium transition-opacity hover:opacity-80 whitespace-nowrap"
                        style={{ color: accentColor }}
                      >
                        {card.buttonLabel}
                        <ArrowUpRight className="w-4 h-4" />
                      </a>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Type: Image Gallery */}
        {section.type === 'gallery' && section.mediaUrls.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {section.mediaUrls.map((media) => (
              <figure key={media.id} className="flex flex-col gap-3">
                <div
                  className={`aspect-[4/3] overflow-hidden ${rClass}`}
                  style={{
                    border: `1px solid color-mix(in srgb, ${accentColor} 16%, transparent)`,
                  }}
                >
                  <ImageWithFallback
                    src={media.url}
                    alt={media.alt || media.caption || 'Gallery image'}
                    className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                    fallbackLabel={media.caption}
                  />
                </div>
                {media.caption && (
                  <figcaption
                    className="text-xs tracking-wide"
                    style={{ color: theme.mutedTextColor }}
                  >
                    {media.caption}
                  </figcaption>
                )}
              </figure>
            ))}
          </div>
        )}

        {/* Type: Table */}
        {section.type === 'table' && section.tableHeaders.length > 0 && (
          <div
            className={`overflow-x-auto ${rClass}`}
            style={{
              backgroundColor: theme.surfaceColor,
              border: `1px solid color-mix(in srgb, ${accentColor} 18%, transparent)`,
            }}
          >
            <table className="w-full text-left border-collapse min-w-[480px]">
              <thead>
                <tr
                  style={{
                    borderBottom: `1px solid color-mix(in srgb, ${accentColor} 24%, transparent)`,
                  }}
                >
                  {section.tableHeaders.map((header, idx) => (
                    <th
                      key={idx}
                      className="px-5 py-3.5 text-xs font-semibold tracking-wider whitespace-nowrap"
                      style={{ color: accentColor }}
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {section.tableRows.map((row, rowIdx) => (
                  <tr
                    key={rowIdx}
                    className="transition-colors"
                    style={{
                      borderBottom:
                        rowIdx < section.tableRows.length - 1
                          ? `1px solid color-mix(in srgb, ${theme.textColor} 8%, transparent)`
                          : undefined,
                    }}
                  >
                    {section.tableHeaders.map((_h, colIdx) => (
                      <td
                        key={colIdx}
                        className="px-5 py-3.5 text-sm font-numeral whitespace-nowrap"
                        style={{ color: colIdx === 1 ? textColor : theme.mutedTextColor }}
                      >
                        {row[colIdx] ?? ''}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Type: CTA Banner */}
        {section.type === 'cta_banner' && section.body && (
          <p
            className={`text-sm sm:text-base max-w-2xl leading-relaxed mb-6 whitespace-pre-line ${
              section.style.alignment === 'center' ? 'mx-auto' : ''
            }`}
            style={{ color: theme.mutedTextColor }}
          >
            {section.body}
          </p>
        )}

        {/* Section Buttons */}
        {section.buttons.length > 0 && (
          <div
            className={`flex flex-wrap gap-3 mt-8 ${
              section.style.alignment === 'center'
                ? 'justify-center'
                : section.style.alignment === 'right'
                ? 'justify-end'
                : 'justify-start'
            }`}
          >
            {section.buttons.map((btn) => {
              const safeHref = sanitizeSafeUrl(btn.url, '#');
              const isExternal = safeHref.startsWith('http');
              return (
                <a
                  key={btn.id}
                  href={safeHref}
                  target={isExternal ? '_blank' : undefined}
                  rel={isExternal ? 'noopener noreferrer' : undefined}
                  className={`inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 ${rClass}`}
                  style={
                    btn.variant === 'primary'
                      ? {
                          background: `linear-gradient(135deg, ${theme.accentLightColor}, ${accentColor}, ${theme.accentDeepColor})`,
                          color: '#0b0a08',
                        }
                      : {
                          border: `1px solid color-mix(in srgb, ${accentColor} 45%, transparent)`,
                          color: accentColor,
                          backgroundColor: 'transparent',
                        }
                  }
                >
                  {btn.label}
                  {isExternal && <ArrowUpRight className="w-4 h-4" />}
                </a>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
