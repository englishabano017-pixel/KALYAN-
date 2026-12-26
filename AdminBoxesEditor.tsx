import { Eye, EyeOff, Minus, Plus, Trash2, X } from 'lucide-react';
import { createDefaultBox, type MainBox } from '../../types/site.ts';
import { generateId } from '../../lib/validation.ts';

interface Props {
  boxes: MainBox[];
  onChange: (next: MainBox[]) => void;
  focusBoxId?: string | null;
}

export function AdminBoxesEditor({ boxes, onChange, focusBoxId }: Props) {
  function updateBox(boxId: string, updater: (box: MainBox) => MainBox) {
    onChange(boxes.map((b) => (b.id === boxId ? updater(b) : b)));
  }

  function handleAddBox() {
    const num = boxes.length + 1;
    const id = generateId('box');
    const newBox = createDefaultBox(
      id,
      `HOUSE ${num}`,
      'Additional Board',
      {
        single: [1, 2, 3, 4],
        double: [10, 20, 30, 40, 50, 60],
        triple: [100, 200, 300, 400, 500, 600],
      }
    );
    onChange([...boxes, newBox]);
  }

  function handleRemoveBox(boxId: string) {
    if (boxes.length <= 1) return;
    onChange(boxes.filter((b) => b.id !== boxId));
  }

  function handlePositionChange(
    boxId: string,
    sectionIndex: 0 | 1 | 2,
    posIndex: number,
    raw: string
  ) {
    const trimmed = raw.trim();
    updateBox(boxId, (box) => {
      const nextSections = [...box.sections] as MainBox['sections'];
      const sec = nextSections[sectionIndex];
      const parsed = trimmed === '' ? null : Number(trimmed);
      const nextValue =
        parsed === null
          ? null
          : Number.isNaN(parsed)
          ? sec.positions[posIndex].value
          : Math.trunc(parsed);

      const nextPositions = sec.positions.map((pos, idx) =>
        idx === posIndex ? { ...pos, value: nextValue } : pos
      );
      nextSections[sectionIndex] = { ...sec, positions: nextPositions };
      return { ...box, sections: nextSections };
    });
  }

  function handleSetSectionCount(
    boxId: string,
    sectionIndex: 0 | 1 | 2,
    targetCount: number
  ) {
    const clamped = Math.max(1, Math.min(12, targetCount));
    updateBox(boxId, (box) => {
      const nextSections = [...box.sections] as MainBox['sections'];
      const sec = nextSections[sectionIndex];
      let nextPositions = sec.positions.slice(0, clamped);
      while (nextPositions.length < clamped) {
        const idx = nextPositions.length + 1;
        nextPositions = [
          ...nextPositions,
          {
            id: generateId(`${box.id}-${sec.tier.toLowerCase()}`),
            label: `P${idx}`,
            value: null,
          },
        ];
      }
      nextSections[sectionIndex] = {
        ...sec,
        subtitle: `Range ${sec.min}–${sec.max} · ${clamped} ${clamped === 1 ? 'Position' : 'Positions'}`,
        positions: nextPositions,
      };
      return { ...box, sections: nextSections };
    });
  }

  function handleRemoveSpecificPosition(
    boxId: string,
    sectionIndex: 0 | 1 | 2,
    posIndex: number
  ) {
    updateBox(boxId, (box) => {
      const nextSections = [...box.sections] as MainBox['sections'];
      const sec = nextSections[sectionIndex];
      if (sec.positions.length <= 1) return box;
      const nextPositions = sec.positions.filter((_, idx) => idx !== posIndex);
      nextSections[sectionIndex] = {
        ...sec,
        subtitle: `Range ${sec.min}–${sec.max} · ${nextPositions.length} ${nextPositions.length === 1 ? 'Position' : 'Positions'}`,
        positions: nextPositions,
      };
      return { ...box, sections: nextSections };
    });
  }

  const totalPositions = boxes.reduce(
    (sum, b) => sum + b.sections.reduce((s, sec) => s + sec.positions.length, 0),
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold">Main Boxes & Numbers</h2>
          <p className="text-xs mt-1" style={{ color: 'var(--bb-text-muted)' }}>
            {boxes.length} boxes · {totalPositions} positions · Set 1 to 12 numbers freely in SINGLE, DOUBLE, or TRIPLE for each box
          </p>
        </div>
        <button
          type="button"
          onClick={handleAddBox}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer"
          style={{
            border: '1px solid var(--bb-border)',
            color: 'var(--bb-gold)',
            backgroundColor: 'var(--bb-surface)',
          }}
        >
          <Plus className="w-4 h-4" />
          Add Box
        </button>
      </div>

      <div className="space-y-6">
        {boxes.map((box, boxIdx) => {
          const isFocused = focusBoxId === box.id;
          return (
            <div
              key={box.id}
              className="rounded-xl p-5 sm:p-6 space-y-5"
              style={{
                backgroundColor: 'var(--bb-surface)',
                border: isFocused
                  ? '1.5px solid var(--bb-gold)'
                  : '1px solid var(--bb-border-subtle)',
              }}
            >
              {/* Box Metadata */}
              <div className="flex items-start justify-between gap-3 pb-4" style={{ borderBottom: '1px solid var(--bb-border-subtle)' }}>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1">
                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: 'var(--bb-text-muted)' }}>
                      Box {boxIdx + 1} Name
                    </label>
                    <input
                      type="text"
                      value={box.name}
                      onChange={(e) =>
                        updateBox(box.id, (b) => ({ ...b, name: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg text-sm font-semibold outline-none"
                      style={{
                        backgroundColor: 'var(--bb-bg)',
                        border: '1px solid var(--bb-border-subtle)',
                        color: 'var(--bb-text)',
                      }}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: 'var(--bb-text-muted)' }}>
                      Subtitle
                    </label>
                    <input
                      type="text"
                      value={box.subtitle}
                      onChange={(e) =>
                        updateBox(box.id, (b) => ({ ...b, subtitle: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg text-sm outline-none"
                      style={{
                        backgroundColor: 'var(--bb-bg)',
                        border: '1px solid var(--bb-border-subtle)',
                        color: 'var(--bb-text)',
                      }}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: 'var(--bb-text-muted)' }}>
                      Accent Color
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={box.accentColor || '#d4af37'}
                        onChange={(e) =>
                          updateBox(box.id, (b) => ({ ...b, accentColor: e.target.value }))
                        }
                        className="w-9 h-9 rounded cursor-pointer border-0 bg-transparent"
                      />
                      <input
                        type="text"
                        value={box.accentColor}
                        onChange={(e) =>
                          updateBox(box.id, (b) => ({ ...b, accentColor: e.target.value }))
                        }
                        className="flex-1 min-w-0 px-3 py-2 rounded-lg text-xs font-numeral outline-none"
                        style={{
                          backgroundColor: 'var(--bb-bg)',
                          border: '1px solid var(--bb-border-subtle)',
                          color: 'var(--bb-text)',
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: 'var(--bb-text-muted)' }}>
                      Card Design
                    </label>
                    <select
                      value={box.cardStyle}
                      onChange={(e) =>
                        updateBox(box.id, (b) => ({
                          ...b,
                          cardStyle: e.target.value as MainBox['cardStyle'],
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg text-sm outline-none"
                      style={{
                        backgroundColor: 'var(--bb-bg)',
                        border: '1px solid var(--bb-border-subtle)',
                        color: 'var(--bb-text)',
                      }}
                    >
                      <option value="glass">Glass</option>
                      <option value="obsidian">Obsidian</option>
                      <option value="framed">Framed Gold</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-1 pt-5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      updateBox(box.id, (b) => ({ ...b, visible: !b.visible }))
                    }
                    title={box.visible ? 'Hide box' : 'Show box'}
                    className="p-2 rounded-lg cursor-pointer opacity-75 hover:opacity-100"
                    style={{ color: 'var(--bb-text)' }}
                  >
                    {box.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                  {boxes.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveBox(box.id)}
                      title="Remove box"
                      className="p-2 rounded-lg cursor-pointer text-red-400 hover:bg-red-500/10"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Three Mandatory Tiers with Flexible Count (1–12) */}
              <div className="space-y-6">
                {box.sections.map((section, sIdx) => {
                  const sectionIdx = sIdx as 0 | 1 | 2;
                  const count = section.positions.length;
                  const quickCounts = section.tier === 'SINGLE' ? [1, 2, 3, 4] : [1, 2, 3, 4, 5, 6];
                  const gridClass =
                    count <= 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3 sm:grid-cols-6';

                  return (
                    <div
                      key={section.id}
                      className="space-y-3 pt-4 first:pt-0"
                      style={sIdx > 0 ? { borderTop: '1px solid var(--bb-border-subtle)' } : undefined}
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                        <div>
                          <label className="block text-[11px] mb-1" style={{ color: 'var(--bb-gold)' }}>
                            {sIdx === 0 ? '1st Section' : sIdx === 1 ? '2nd Section' : '3rd Section'} Heading ({section.tier})
                          </label>
                          <input
                            type="text"
                            value={section.heading}
                            onChange={(e) =>
                              updateBox(box.id, (b) => {
                                const next = [...b.sections] as MainBox['sections'];
                                next[sectionIdx] = { ...next[sectionIdx], heading: e.target.value };
                                return { ...b, sections: next };
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg text-sm font-medium outline-none"
                            style={{
                              backgroundColor: 'var(--bb-bg)',
                              border: '1px solid var(--bb-border-subtle)',
                              color: 'var(--bb-text)',
                            }}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] mb-1" style={{ color: 'var(--bb-text-muted)' }}>
                            Range Caption
                          </label>
                          <input
                            type="text"
                            value={section.subtitle}
                            onChange={(e) =>
                              updateBox(box.id, (b) => {
                                const next = [...b.sections] as MainBox['sections'];
                                next[sectionIdx] = { ...next[sectionIdx], subtitle: e.target.value };
                                return { ...b, sections: next };
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg text-xs outline-none"
                            style={{
                              backgroundColor: 'var(--bb-bg)',
                              border: '1px solid var(--bb-border-subtle)',
                              color: 'var(--bb-text-muted)',
                            }}
                          />
                        </div>
                      </div>

                      {/* Flexible Count Selector Bar (Tap 1, 2, 3, 4, 5, 6 or - / +) */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] mr-1" style={{ color: 'var(--bb-text-muted)' }}>
                            Count:
                          </span>
                          {quickCounts.map((num) => (
                            <button
                              key={num}
                              type="button"
                              onClick={() => handleSetSectionCount(box.id, sectionIdx, num)}
                              className="w-8 h-8 rounded-lg text-xs font-numeral font-semibold cursor-pointer transition-colors"
                              style={
                                count === num
                                  ? {
                                      backgroundColor: 'var(--bb-gold)',
                                      color: '#0b0a08',
                                    }
                                  : {
                                      backgroundColor: 'var(--bb-bg)',
                                      color: 'var(--bb-text)',
                                      border: '1px solid var(--bb-border-subtle)',
                                    }
                              }
                            >
                              {num}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={count <= 1}
                            onClick={() => handleSetSectionCount(box.id, sectionIdx, count - 1)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer disabled:opacity-30"
                            style={{
                              border: '1px solid var(--bb-border-subtle)',
                              color: 'var(--bb-text)',
                            }}
                            title="Remove last number"
                          >
                            <Minus className="w-3 h-3" />
                            Remove
                          </button>
                          <button
                            type="button"
                            disabled={count >= 12}
                            onClick={() => handleSetSectionCount(box.id, sectionIdx, count + 1)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-30"
                            style={{
                              border: '1px solid var(--bb-border)',
                              color: 'var(--bb-gold)',
                            }}
                            title="Add another number"
                          >
                            <Plus className="w-3 h-3" />
                            Add
                          </button>
                        </div>
                      </div>

                      {/* Editable Number Slots */}
                      <div className={`grid gap-2 sm:gap-3 ${gridClass}`}>
                        {section.positions.map((pos, pIdx) => {
                          const invalid =
                            pos.value !== null &&
                            (!Number.isInteger(pos.value) ||
                              pos.value < section.min ||
                              pos.value > section.max);
                          return (
                            <div key={pos.id} className="relative">
                              <div className="flex items-center justify-between mb-1">
                                <label
                                  className="text-[10px] font-numeral"
                                  style={{ color: invalid ? '#f87171' : 'var(--bb-text-muted)' }}
                                >
                                  #{pIdx + 1} ({section.min}–{section.max})
                                </label>
                                {count > 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRemoveSpecificPosition(box.id, sectionIdx, pIdx)
                                    }
                                    aria-label={`Remove position ${pIdx + 1}`}
                                    className="text-red-400/80 hover:text-red-400 cursor-pointer p-0.5"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                              <input
                                type="number"
                                inputMode="numeric"
                                min={section.min}
                                max={section.max}
                                value={pos.value === null ? '' : pos.value}
                                onChange={(e) =>
                                  handlePositionChange(box.id, sectionIdx, pIdx, e.target.value)
                                }
                                placeholder="—"
                                className="w-full px-2 py-2.5 rounded-lg text-center font-numeral text-base font-semibold outline-none"
                                style={{
                                  backgroundColor: 'var(--bb-bg)',
                                  border: invalid
                                    ? '1px solid #ef4444'
                                    : '1px solid var(--bb-border)',
                                  color: invalid ? '#fca5a5' : 'var(--bb-text)',
                                }}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
