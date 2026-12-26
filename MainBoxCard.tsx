import type { MainBox, ThemeConfig } from '../types/site.ts';
import { formatPositionValue, isValidHexColor } from '../lib/validation.ts';
import { radiusClass } from '../lib/theme.ts';

interface Props {
  box: MainBox;
  theme: ThemeConfig;
  index: number;
  previewSelectable?: boolean;
  isSelected?: boolean;
  onSelect?: () => void;
}

export function MainBoxCard({
  box,
  theme,
  index,
  previewSelectable = false,
  isSelected = false,
  onSelect,
}: Props) {
  const accent = isValidHexColor(box.accentColor) ? box.accentColor : theme.accentColor;
  const rClass = radiusClass(theme.borderRadius);

  const surfaceStyle: React.CSSProperties =
    box.cardStyle === 'obsidian'
      ? {
          backgroundColor: theme.backgroundColor,
          border: `1px solid ${isSelected ? accent : `color-mix(in srgb, ${accent} 32%, transparent)`}`,
        }
      : box.cardStyle === 'framed'
      ? {
          backgroundColor: theme.surfaceColor,
          border: `1.5px solid ${isSelected ? accent : `color-mix(in srgb, ${accent} 45%, transparent)`}`,
        }
      : {
          background: theme.glassmorphism
            ? `color-mix(in srgb, ${theme.surfaceColor} 82%, transparent)`
            : theme.surfaceColor,
          backdropFilter: theme.glassmorphism ? 'blur(16px)' : undefined,
          WebkitBackdropFilter: theme.glassmorphism ? 'blur(16px)' : undefined,
          border: `1px solid ${isSelected ? accent : `color-mix(in srgb, ${accent} 24%, transparent)`}`,
        };

  return (
    <article
      onClick={previewSelectable ? onSelect : undefined}
      role={previewSelectable ? 'button' : undefined}
      tabIndex={previewSelectable ? 0 : undefined}
      onKeyDown={
        previewSelectable
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelect?.();
              }
            }
          : undefined
      }
      className={`flex flex-col p-6 sm:p-7 transition-transform duration-200 ${rClass} ${
        theme.enableAnimations ? 'animate-fade-up' : ''
      } ${
        previewSelectable
          ? 'cursor-pointer hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2'
          : ''
      }`}
      style={{
        ...surfaceStyle,
        animationDelay: `${index * 60}ms`,
        outlineColor: accent,
        boxShadow: isSelected ? `0 0 0 1px ${accent}` : undefined,
      }}
    >
      {/* Box Header */}
      <div
        className="flex items-baseline justify-between gap-4 pb-4 mb-5"
        style={{
          borderBottom: `1px solid color-mix(in srgb, ${accent} 22%, transparent)`,
        }}
      >
        <div className="min-w-0">
          <h3
            className="font-display text-xl sm:text-2xl font-semibold tracking-wider truncate"
            style={{ color: accent }}
          >
            {box.name}
          </h3>
          {box.subtitle && (
            <p
              className="text-xs mt-1 tracking-wide"
              style={{ color: theme.mutedTextColor }}
            >
              {box.subtitle}
            </p>
          )}
        </div>
        <span
          className="font-numeral text-xs shrink-0"
          style={{ color: theme.mutedTextColor }}
        >
          {String(index + 1).padStart(2, '0')}
        </span>
      </div>

      {/* Three Mandatory Sections: SINGLE (1-9) -> DOUBLE (1-99) -> TRIPLE (1-999), flexible 1–12 positions */}
      <div className="flex flex-col divide-y" style={{ borderColor: `color-mix(in srgb, ${theme.textColor} 10%, transparent)` }}>
        {box.sections.map((section, sectionIdx) => {
          const isSingle = section.tier === 'SINGLE';
          const count = section.positions.length;
          const gridClass =
            count === 1
              ? 'grid-cols-1 max-w-[140px] mx-auto w-full'
              : count === 2
              ? 'grid-cols-2 max-w-xs mx-auto w-full sm:gap-3'
              : count === 3
              ? 'grid-cols-3 sm:gap-3'
              : count === 4
              ? 'grid-cols-4 sm:gap-3'
              : count === 5
              ? 'grid-cols-3 sm:grid-cols-5 sm:gap-2.5'
              : count === 6
              ? 'grid-cols-3 sm:grid-cols-6 sm:gap-2'
              : 'grid-cols-3 sm:grid-cols-4 md:grid-cols-6 sm:gap-2';
          return (
            <div
              key={section.id}
              className={sectionIdx === 0 ? 'pb-4' : sectionIdx === 1 ? 'py-4' : 'pt-4'}
              style={{
                borderColor: `color-mix(in srgb, ${theme.textColor} 9%, transparent)`,
              }}
            >
              <div className="flex items-baseline justify-between gap-2 mb-3">
                <span
                  className="text-xs font-semibold tracking-widest"
                  style={{ color: theme.textColor }}
                >
                  {section.heading}
                </span>
                <span
                  className="text-xs font-numeral"
                  style={{ color: theme.mutedTextColor }}
                >
                  {section.subtitle || `${section.min}–${section.max}`}
                </span>
              </div>

              <div className={`grid gap-2 ${gridClass}`}>
                {section.positions.map((pos) => (
                  <div
                    key={pos.id}
                    className="flex flex-col items-center justify-center py-2.5 px-1 transition-colors duration-150"
                    style={{
                      backgroundColor: `color-mix(in srgb, ${theme.backgroundColor} 58%, transparent)`,
                      borderBottom: `1px solid color-mix(in srgb, ${accent} 38%, transparent)`,
                    }}
                  >
                    <span
                      className={`font-numeral font-semibold leading-none tracking-tight ${
                        section.tier === 'TRIPLE'
                          ? 'text-base sm:text-lg'
                          : section.tier === 'DOUBLE'
                          ? 'text-lg sm:text-xl'
                          : 'text-2xl sm:text-3xl'
                      }`}
                      style={{
                        color: isSingle ? accent : theme.textColor,
                      }}
                    >
                      {formatPositionValue(pos.value, section.tier)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </article>
  );
}
