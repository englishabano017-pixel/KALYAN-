import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  ContentPage,
  ContentSection,
  ContentSectionType,
  UploadedMediaRecord,
} from '../../types/site.ts';
import { generateId } from '../../lib/validation.ts';
import { deleteMediaAsset, uploadMediaAsset } from '../../lib/siteService.ts';
import { ImageWithFallback } from '../ImageWithFallback.tsx';

interface Props {
  pages: ContentPage[];
  sections: ContentSection[];
  mediaLibrary: UploadedMediaRecord[];
  adminSessionToken: string;
  onChangePages: (pages: ContentPage[]) => void;
  onChangeSections: (sections: ContentSection[]) => void;
  onMediaChange: (next: UploadedMediaRecord[]) => void;
  focusSectionId?: string | null;
}

const SECTION_TYPE_LABELS: Array<{ type: ContentSectionType; label: string }> = [
  { type: 'rich_text', label: 'Heading & Text' },
  { type: 'hero', label: 'Feature Banner' },
  { type: 'cards', label: 'Card Grid' },
  { type: 'gallery', label: 'Image Gallery' },
  { type: 'table', label: 'Data Table' },
  { type: 'cta_banner', label: 'Button Banner' },
  { type: 'divider', label: 'Gold Divider' },
];

function createEmptySection(type: ContentSectionType, pageId: string, order: number): ContentSection {
  const id = generateId('sec');
  return {
    id,
    pageId,
    type,
    visible: true,
    order,
    kicker: type === 'divider' ? '' : 'New Section',
    heading: type === 'divider' ? '' : 'Untitled Section',
    subheading: type === 'divider' ? '' : 'Customize this heading, layout, and colors.',
    body: type === 'rich_text' ? 'Write unlimited paragraphs and announcements here.' : '',
    imageUrl: '',
    imageAlt: '',
    mediaUrls:
      type === 'gallery'
        ? [
            {
              id: generateId('img'),
              url: '/src/assets/images/hero_obsidian_gold_1798266623795.jpg',
              caption: 'Gallery Image',
              alt: 'Gallery item',
            },
          ]
        : [],
    cards:
      type === 'cards'
        ? [
            {
              id: generateId('card'),
              title: 'Featured Highlight',
              description: 'Describe your offering or announcement here.',
              meta: 'Featured',
              imageUrl: '/src/assets/images/showcase_lounge_1798266623027.jpg',
              buttonLabel: 'Learn More',
              buttonUrl: '#boards',
            },
          ]
        : [],
    tableHeaders: type === 'table' ? ['Column 1', 'Column 2', 'Column 3'] : [],
    tableRows:
      type === 'table'
        ? [
            ['Item A', 'Value 1', 'Note'],
            ['Item B', 'Value 2', 'Note'],
          ]
        : [],
    buttons:
      type === 'cta_banner'
        ? [
            {
              id: generateId('btn'),
              label: 'Contact Us',
              url: 'https://wa.me/919729259127',
              variant: 'primary',
            },
          ]
        : [],
    style: {
      background: 'transparent',
      textColor: '',
      accentColor: '',
      fontFamily: 'display',
      padding: 'normal',
      alignment: type === 'cta_banner' ? 'center' : 'left',
      borderRadius: 'subtle',
      animation: 'fade',
    },
  };
}

export function AdminContentEditor({
  pages,
  sections,
  mediaLibrary,
  adminSessionToken,
  onChangePages,
  onChangeSections,
  onMediaChange,
  focusSectionId,
}: Props) {
  const [selectedPageId, setSelectedPageId] = useState<string>(pages[0]?.id || 'home');
  const [expandedId, setExpandedId] = useState<string | null>(focusSectionId || null);
  const [newPageTitle, setNewPageTitle] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const pageSections = sections
    .filter((s) => s.pageId === selectedPageId)
    .sort((a, b) => a.order - b.order);

  function updateSection(id: string, updater: (sec: ContentSection) => ContentSection) {
    onChangeSections(sections.map((s) => (s.id === id ? updater(s) : s)));
  }

  function handleAddSection(type: ContentSectionType) {
    const next = createEmptySection(type, selectedPageId, pageSections.length + 1);
    onChangeSections([...sections, next]);
    setExpandedId(next.id);
  }

  function handleDuplicate(sec: ContentSection) {
    const copy: ContentSection = {
      ...structuredClone(sec),
      id: generateId('sec'),
      heading: sec.heading ? `${sec.heading} (Copy)` : '',
      order: sec.order + 0.5,
    };
    const reordered = [...sections, copy]
      .sort((a, b) => a.order - b.order)
      .map((item, idx) => ({ ...item, order: idx + 1 }));
    onChangeSections(reordered);
    setExpandedId(copy.id);
  }

  function handleDelete(id: string) {
    onChangeSections(sections.filter((s) => s.id !== id));
    if (expandedId === id) setExpandedId(null);
  }

  function handleMove(id: string, direction: -1 | 1) {
    const idx = pageSections.findIndex((s) => s.id === id);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= pageSections.length) return;
    const copy = [...pageSections];
    const [moved] = copy.splice(idx, 1);
    copy.splice(swapIdx, 0, moved);
    const orderMap = new Map(copy.map((item, i) => [item.id, i + 1]));
    onChangeSections(
      sections.map((s) => (orderMap.has(s.id) ? { ...s, order: orderMap.get(s.id)! } : s))
    );
  }

  function handleCreatePage() {
    const title = newPageTitle.trim();
    if (!title) return;
    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || `page-${pages.length + 1}`;
    const page: ContentPage = {
      id: generateId('page'),
      slug,
      title,
      description: '',
      showInNav: true,
      order: pages.length,
    };
    onChangePages([...pages, page]);
    setSelectedPageId(page.id);
    setNewPageTitle('');
  }

  function handleDeletePage(pageId: string) {
    if (pageId === 'home') return;
    onChangePages(pages.filter((p) => p.id !== pageId));
    onChangeSections(sections.filter((s) => s.pageId !== pageId));
    setSelectedPageId('home');
  }

  async function handleFileUpload(
    file: File | null,
    targetSectionId?: string,
    target?: { kind: 'card' | 'gallery'; itemId: string }
  ) {
    if (!file) return;
    setUploadError('');
    setUploading(true);
    try {
      const record = await uploadMediaAsset(file, file.name, adminSessionToken);
      onMediaChange([record, ...mediaLibrary]);
      if (targetSectionId) {
        updateSection(targetSectionId, (sec) => {
          if (target?.kind === 'card') {
            return {
              ...sec,
              cards: sec.cards.map((c) =>
                c.id === target.itemId ? { ...c, imageUrl: record.url } : c
              ),
            };
          }
          if (target?.kind === 'gallery') {
            return {
              ...sec,
              mediaUrls: sec.mediaUrls.map((m) =>
                m.id === target.itemId ? { ...m, url: record.url, alt: record.alt } : m
              ),
            };
          }
          if (sec.type === 'gallery') {
            return {
              ...sec,
              mediaUrls: [
                ...sec.mediaUrls,
                { id: record.id, url: record.url, caption: record.alt, alt: record.alt },
              ],
            };
          }
          return { ...sec, imageUrl: record.url, imageAlt: record.alt };
        });
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteMedia(media: UploadedMediaRecord) {
    try {
      await deleteMediaAsset(media, adminSessionToken);
      onMediaChange(mediaLibrary.filter((m) => m.id !== media.id));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not delete image.');
    }
  }

  return (
    <div className="space-y-7">
      <div>
        <h2 className="font-display text-xl sm:text-2xl font-semibold">Content & Pages</h2>
        <p className="text-xs mt-1" style={{ color: 'var(--bb-text-muted)' }}>
          Add unlimited sections, galleries, tables, buttons, and additional pages below the four main boxes.
        </p>
      </div>

      {/* Pages Selector & Creator */}
      <div
        className="rounded-xl p-4 sm:p-5 space-y-4"
        style={{
          backgroundColor: 'var(--bb-surface)',
          border: '1px solid var(--bb-border-subtle)',
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          {pages.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedPageId(p.id)}
              className="px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors"
              style={
                selectedPageId === p.id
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
              {p.title}
            </button>
          ))}
          {selectedPageId !== 'home' && (
            <button
              type="button"
              onClick={() => handleDeletePage(selectedPageId)}
              className="px-3 py-2 rounded-lg text-xs text-red-400 hover:bg-red-500/10 cursor-pointer"
            >
              Delete Page
            </button>
          )}
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={newPageTitle}
            onChange={(e) => setNewPageTitle(e.target.value)}
            placeholder="New page name (e.g., About, Rules, Updates)"
            className="flex-1 min-w-0 px-3 py-2 rounded-lg text-xs outline-none"
            style={{
              backgroundColor: 'var(--bb-bg)',
              border: '1px solid var(--bb-border-subtle)',
              color: 'var(--bb-text)',
            }}
          />
          <button
            type="button"
            onClick={handleCreatePage}
            className="px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer"
            style={{
              border: '1px solid var(--bb-border)',
              color: 'var(--bb-gold)',
            }}
          >
            + Add Page
          </button>
        </div>
      </div>

      {/* Add Section Bar */}
      <div className="flex flex-wrap gap-2">
        {SECTION_TYPE_LABELS.map((item) => (
          <button
            key={item.type}
            type="button"
            onClick={() => handleAddSection(item.type)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors"
            style={{
              backgroundColor: 'var(--bb-surface)',
              border: '1px solid var(--bb-border-subtle)',
              color: 'var(--bb-text)',
            }}
          >
            <Plus className="w-3.5 h-3.5" style={{ color: 'var(--bb-gold)' }} />
            {item.label}
          </button>
        ))}
      </div>

      {/* Sections List */}
      <div className="space-y-4">
        {pageSections.length === 0 ? (
          <div
            className="rounded-xl p-8 text-center text-sm"
            style={{
              backgroundColor: 'var(--bb-surface)',
              border: '1px dashed var(--bb-border-subtle)',
              color: 'var(--bb-text-muted)',
            }}
          >
            No content sections on this page yet. Choose a section type above to start building.
          </div>
        ) : (
          pageSections.map((sec, idx) => {
            const isOpen = expandedId === sec.id || focusSectionId === sec.id;
            return (
              <div
                key={sec.id}
                className="rounded-xl overflow-hidden"
                style={{
                  backgroundColor: 'var(--bb-surface)',
                  border: isOpen
                    ? '1px solid var(--bb-gold)'
                    : '1px solid var(--bb-border-subtle)',
                }}
              >
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : sec.id)}
                    className="flex-1 text-left min-w-0 cursor-pointer"
                  >
                    <p className="text-sm font-semibold truncate">
                      {sec.heading || sec.type.replace('_', ' ')}
                    </p>
                    <p className="text-[11px]" style={{ color: 'var(--bb-text-muted)' }}>
                      {sec.type.replace('_', ' ')} · {sec.visible ? 'Visible' : 'Hidden'}
                    </p>
                  </button>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMove(sec.id, -1)}
                      aria-label="Move up"
                      className="p-1.5 rounded cursor-pointer disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === pageSections.length - 1}
                      onClick={() => handleMove(sec.id, 1)}
                      aria-label="Move down"
                      className="p-1.5 rounded cursor-pointer disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSection(sec.id, (s) => ({ ...s, visible: !s.visible }))}
                      aria-label="Toggle visibility"
                      className="p-1.5 rounded cursor-pointer"
                    >
                      {sec.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDuplicate(sec)}
                      aria-label="Duplicate section"
                      className="p-1.5 rounded cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(sec.id)}
                      aria-label="Delete section"
                      className="p-1.5 rounded cursor-pointer text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {isOpen && sec.type !== 'divider' && (
                  <div
                    className="p-4 sm:p-5 space-y-4"
                    style={{ borderTop: '1px solid var(--bb-border-subtle)' }}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={sec.kicker}
                        onChange={(e) => updateSection(sec.id, (s) => ({ ...s, kicker: e.target.value }))}
                        placeholder="Small label (kicker)"
                        className="px-3 py-2 rounded-lg text-xs outline-none"
                        style={{
                          backgroundColor: 'var(--bb-bg)',
                          border: '1px solid var(--bb-border-subtle)',
                          color: 'var(--bb-text)',
                        }}
                      />
                      <input
                        type="text"
                        value={sec.heading}
                        onChange={(e) => updateSection(sec.id, (s) => ({ ...s, heading: e.target.value }))}
                        placeholder="Section heading"
                        className="px-3 py-2 rounded-lg text-sm font-medium outline-none"
                        style={{
                          backgroundColor: 'var(--bb-bg)',
                          border: '1px solid var(--bb-border-subtle)',
                          color: 'var(--bb-text)',
                        }}
                      />
                    </div>
                    <input
                      type="text"
                      value={sec.subheading}
                      onChange={(e) => updateSection(sec.id, (s) => ({ ...s, subheading: e.target.value }))}
                      placeholder="Subheading"
                      className="w-full px-3 py-2 rounded-lg text-xs outline-none"
                      style={{
                        backgroundColor: 'var(--bb-bg)',
                        border: '1px solid var(--bb-border-subtle)',
                        color: 'var(--bb-text)',
                      }}
                    />

                    {(sec.type === 'rich_text' || sec.type === 'hero' || sec.type === 'cta_banner') && (
                      <textarea
                        rows={4}
                        value={sec.body}
                        onChange={(e) => updateSection(sec.id, (s) => ({ ...s, body: e.target.value }))}
                        placeholder="Write paragraphs or announcements..."
                        className="w-full px-3 py-2.5 rounded-lg text-xs leading-relaxed outline-none"
                        style={{
                          backgroundColor: 'var(--bb-bg)',
                          border: '1px solid var(--bb-border-subtle)',
                          color: 'var(--bb-text)',
                        }}
                      />
                    )}

                    {(sec.type === 'hero' || sec.type === 'rich_text') && (
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={sec.imageUrl}
                          onChange={(e) => updateSection(sec.id, (s) => ({ ...s, imageUrl: e.target.value }))}
                          placeholder="Image URL (https://... or upload)"
                          className="flex-1 min-w-0 px-3 py-2 rounded-lg text-xs outline-none"
                          style={{
                            backgroundColor: 'var(--bb-bg)',
                            border: '1px solid var(--bb-border-subtle)',
                            color: 'var(--bb-text)',
                          }}
                        />
                        <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer shrink-0" style={{ border: '1px solid var(--bb-border)', color: 'var(--bb-gold)' }}>
                          <Upload className="w-3.5 h-3.5" />
                          Upload
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/gif"
                            className="hidden"
                            onChange={(e) => void handleFileUpload(e.target.files?.[0] || null, sec.id)}
                          />
                        </label>
                      </div>
                    )}

                    {/* Cards Editor */}
                    {sec.type === 'cards' && (
                      <div className="space-y-3">
                        {sec.cards.map((card, cIdx) => (
                          <div
                            key={card.id}
                            className="p-3 rounded-lg space-y-2"
                            style={{ backgroundColor: 'var(--bb-bg)', border: '1px solid var(--bb-border-subtle)' }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-medium" style={{ color: 'var(--bb-gold)' }}>
                                Card {cIdx + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateSection(sec.id, (s) => ({
                                    ...s,
                                    cards: s.cards.filter((c) => c.id !== card.id),
                                  }))
                                }
                                className="text-red-400 text-[11px] cursor-pointer"
                              >
                                Remove
                              </button>
                            </div>
                            <input
                              type="text"
                              value={card.title}
                              onChange={(e) =>
                                updateSection(sec.id, (s) => ({
                                  ...s,
                                  cards: s.cards.map((c) =>
                                    c.id === card.id ? { ...c, title: e.target.value } : c
                                  ),
                                }))
                              }
                              placeholder="Card title"
                              className="w-full px-2.5 py-1.5 rounded text-xs outline-none"
                              style={{ backgroundColor: 'var(--bb-surface)', color: 'var(--bb-text)' }}
                            />
                            <textarea
                              rows={2}
                              value={card.description}
                              onChange={(e) =>
                                updateSection(sec.id, (s) => ({
                                  ...s,
                                  cards: s.cards.map((c) =>
                                    c.id === card.id ? { ...c, description: e.target.value } : c
                                  ),
                                }))
                              }
                              placeholder="Description"
                              className="w-full px-2.5 py-1.5 rounded text-xs outline-none"
                              style={{ backgroundColor: 'var(--bb-surface)', color: 'var(--bb-text)' }}
                            />
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <div className="flex gap-1.5 items-center">
                                <input
                                  type="text"
                                  value={card.imageUrl}
                                  onChange={(e) =>
                                    updateSection(sec.id, (s) => ({
                                      ...s,
                                      cards: s.cards.map((c) =>
                                        c.id === card.id ? { ...c, imageUrl: e.target.value } : c
                                      ),
                                    }))
                                  }
                                  placeholder="Image URL"
                                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded text-xs outline-none"
                                  style={{ backgroundColor: 'var(--bb-surface)', color: 'var(--bb-text)' }}
                                />
                                <label
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-[11px] font-medium cursor-pointer shrink-0"
                                  style={{ border: '1px solid var(--bb-border)', color: 'var(--bb-gold)' }}
                                >
                                  <Upload className="w-3 h-3" />
                                  Photo
                                  <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp,image/gif"
                                    className="hidden"
                                    onChange={(e) =>
                                      void handleFileUpload(e.target.files?.[0] || null, sec.id, {
                                        kind: 'card',
                                        itemId: card.id,
                                      })
                                    }
                                  />
                                </label>
                              </div>
                              <input
                                type="text"
                                value={card.buttonLabel}
                                onChange={(e) =>
                                  updateSection(sec.id, (s) => ({
                                    ...s,
                                    cards: s.cards.map((c) =>
                                      c.id === card.id ? { ...c, buttonLabel: e.target.value } : c
                                    ),
                                  }))
                                }
                                placeholder="Button label"
                                className="px-2.5 py-1.5 rounded text-xs outline-none"
                                style={{ backgroundColor: 'var(--bb-surface)', color: 'var(--bb-text)' }}
                              />
                            </div>
                            <input
                              type="text"
                              value={card.buttonUrl}
                              onChange={(e) =>
                                updateSection(sec.id, (s) => ({
                                  ...s,
                                  cards: s.cards.map((c) =>
                                    c.id === card.id ? { ...c, buttonUrl: e.target.value } : c
                                  ),
                                }))
                              }
                              placeholder="Button link (https://... or #boards)"
                              className="w-full px-2.5 py-1.5 rounded text-xs outline-none"
                              style={{ backgroundColor: 'var(--bb-surface)', color: 'var(--bb-text)' }}
                            />
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            updateSection(sec.id, (s) => ({
                              ...s,
                              cards: [
                                ...s.cards,
                                {
                                  id: generateId('card'),
                                  title: 'New Card',
                                  description: 'Details...',
                                  meta: '',
                                  imageUrl: '',
                                  buttonLabel: '',
                                  buttonUrl: '#',
                                },
                              ],
                            }))
                          }
                          className="text-xs font-medium cursor-pointer"
                          style={{ color: 'var(--bb-gold)' }}
                        >
                          + Add Card
                        </button>
                      </div>
                    )}

                    {/* Gallery Editor */}
                    {sec.type === 'gallery' && (
                      <div className="space-y-3">
                        {sec.mediaUrls.map((item) => (
                          <div key={item.id} className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                            <div className="flex flex-1 min-w-0 gap-1.5 items-center">
                              <input
                                type="text"
                                value={item.url}
                                onChange={(e) =>
                                  updateSection(sec.id, (s) => ({
                                    ...s,
                                    mediaUrls: s.mediaUrls.map((m) =>
                                      m.id === item.id ? { ...m, url: e.target.value } : m
                                    ),
                                  }))
                                }
                                placeholder="Image URL"
                                className="flex-1 min-w-0 px-2.5 py-1.5 rounded text-xs outline-none"
                                style={{ backgroundColor: 'var(--bb-bg)', color: 'var(--bb-text)' }}
                              />
                              <label
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-[11px] font-medium cursor-pointer shrink-0"
                                style={{ border: '1px solid var(--bb-border)', color: 'var(--bb-gold)' }}
                              >
                                <Upload className="w-3 h-3" />
                                Replace
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp,image/gif"
                                  className="hidden"
                                  onChange={(e) =>
                                    void handleFileUpload(e.target.files?.[0] || null, sec.id, {
                                      kind: 'gallery',
                                      itemId: item.id,
                                    })
                                  }
                                />
                              </label>
                            </div>
                            <input
                              type="text"
                              value={item.caption}
                              onChange={(e) =>
                                updateSection(sec.id, (s) => ({
                                  ...s,
                                  mediaUrls: s.mediaUrls.map((m) =>
                                    m.id === item.id ? { ...m, caption: e.target.value } : m
                                  ),
                                }))
                              }
                              placeholder="Caption"
                              className="sm:w-44 px-2.5 py-1.5 rounded text-xs outline-none"
                              style={{ backgroundColor: 'var(--bb-bg)', color: 'var(--bb-text)' }}
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateSection(sec.id, (s) => ({
                                  ...s,
                                  mediaUrls: s.mediaUrls.filter((m) => m.id !== item.id),
                                }))
                              }
                              className="text-red-400 text-xs cursor-pointer px-2"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                        <div className="flex flex-wrap gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              updateSection(sec.id, (s) => ({
                                ...s,
                                mediaUrls: [
                                  ...s.mediaUrls,
                                  { id: generateId('img'), url: '', caption: '', alt: '' },
                                ],
                              }))
                            }
                            className="text-xs font-medium cursor-pointer"
                            style={{ color: 'var(--bb-gold)' }}
                          >
                            + Add Image Slot
                          </button>
                          <label className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer" style={{ color: 'var(--bb-gold)' }}>
                            <ImagePlus className="w-3.5 h-3.5" />
                            Upload Photo
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/gif"
                              className="hidden"
                              onChange={(e) => void handleFileUpload(e.target.files?.[0] || null, sec.id)}
                            />
                          </label>
                        </div>
                      </div>
                    )}

                    {/* Table Editor */}
                    {sec.type === 'table' && (
                      <div className="space-y-3 overflow-x-auto">
                        <div className="flex gap-2">
                          {sec.tableHeaders.map((h, hIdx) => (
                            <input
                              key={hIdx}
                              type="text"
                              value={h}
                              onChange={(e) =>
                                updateSection(sec.id, (s) => ({
                                  ...s,
                                  tableHeaders: s.tableHeaders.map((val, i) =>
                                    i === hIdx ? e.target.value : val
                                  ),
                                }))
                              }
                              className="min-w-[110px] flex-1 px-2.5 py-1.5 rounded text-xs font-semibold outline-none"
                              style={{ backgroundColor: 'var(--bb-bg)', color: 'var(--bb-gold)' }}
                            />
                          ))}
                        </div>
                        {sec.tableRows.map((row, rIdx) => (
                          <div key={rIdx} className="flex gap-2 items-center">
                            {sec.tableHeaders.map((_h, cIdx) => (
                              <input
                                key={cIdx}
                                type="text"
                                value={row[cIdx] ?? ''}
                                onChange={(e) =>
                                  updateSection(sec.id, (s) => ({
                                    ...s,
                                    tableRows: s.tableRows.map((r, ri) =>
                                      ri === rIdx
                                        ? s.tableHeaders.map((_hh, ci) =>
                                            ci === cIdx ? e.target.value : (r[ci] ?? '')
                                          )
                                        : r
                                    ),
                                  }))
                                }
                                className="min-w-[110px] flex-1 px-2.5 py-1.5 rounded text-xs outline-none"
                                style={{ backgroundColor: 'var(--bb-bg)', color: 'var(--bb-text)' }}
                              />
                            ))}
                            <button
                              type="button"
                              onClick={() =>
                                updateSection(sec.id, (s) => ({
                                  ...s,
                                  tableRows: s.tableRows.filter((_r, ri) => ri !== rIdx),
                                }))
                              }
                              className="text-red-400 text-xs cursor-pointer px-1"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            updateSection(sec.id, (s) => ({
                              ...s,
                              tableRows: [...s.tableRows, s.tableHeaders.map(() => '')],
                            }))
                          }
                          className="text-xs font-medium cursor-pointer"
                          style={{ color: 'var(--bb-gold)' }}
                        >
                          + Add Row
                        </button>
                      </div>
                    )}

                    {/* Buttons Editor */}
                    <div className="space-y-2 pt-2" style={{ borderTop: '1px solid var(--bb-border-subtle)' }}>
                      {sec.buttons.map((btn) => (
                        <div key={btn.id} className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                          <input
                            type="text"
                            value={btn.label}
                            onChange={(e) =>
                              updateSection(sec.id, (s) => ({
                                ...s,
                                buttons: s.buttons.map((b) =>
                                  b.id === btn.id ? { ...b, label: e.target.value } : b
                                ),
                              }))
                            }
                            placeholder="Button text"
                            className="sm:w-40 px-2.5 py-1.5 rounded text-xs outline-none"
                            style={{ backgroundColor: 'var(--bb-bg)', color: 'var(--bb-text)' }}
                          />
                          <input
                            type="text"
                            value={btn.url}
                            onChange={(e) =>
                              updateSection(sec.id, (s) => ({
                                ...s,
                                buttons: s.buttons.map((b) =>
                                  b.id === btn.id ? { ...b, url: e.target.value } : b
                                ),
                              }))
                            }
                            placeholder="https://... or #boards"
                            className="flex-1 min-w-0 px-2.5 py-1.5 rounded text-xs outline-none"
                            style={{ backgroundColor: 'var(--bb-bg)', color: 'var(--bb-text)' }}
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateSection(sec.id, (s) => ({
                                ...s,
                                buttons: s.buttons.filter((b) => b.id !== btn.id),
                              }))
                            }
                            className="text-red-400 text-xs cursor-pointer px-2"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          updateSection(sec.id, (s) => ({
                            ...s,
                            buttons: [
                              ...s.buttons,
                              { id: generateId('btn'), label: 'Learn More', url: '#', variant: 'primary' },
                            ],
                          }))
                        }
                        className="text-xs font-medium cursor-pointer"
                        style={{ color: 'var(--bb-gold)' }}
                      >
                        + Add Button
                      </button>
                    </div>

                    {/* Section Styling Controls */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3" style={{ borderTop: '1px solid var(--bb-border-subtle)' }}>
                      <select
                        value={sec.style.alignment}
                        onChange={(e) =>
                          updateSection(sec.id, (s) => ({
                            ...s,
                            style: { ...s.style, alignment: e.target.value as 'left' | 'center' | 'right' },
                          }))
                        }
                        className="px-2.5 py-1.5 rounded text-xs outline-none"
                        style={{ backgroundColor: 'var(--bb-bg)', color: 'var(--bb-text)' }}
                      >
                        <option value="left">Align Left</option>
                        <option value="center">Align Center</option>
                        <option value="right">Align Right</option>
                      </select>
                      <select
                        value={sec.style.padding}
                        onChange={(e) =>
                          updateSection(sec.id, (s) => ({
                            ...s,
                            style: { ...s.style, padding: e.target.value as 'compact' | 'normal' | 'spacious' },
                          }))
                        }
                        className="px-2.5 py-1.5 rounded text-xs outline-none"
                        style={{ backgroundColor: 'var(--bb-bg)', color: 'var(--bb-text)' }}
                      >
                        <option value="compact">Compact Space</option>
                        <option value="normal">Normal Space</option>
                        <option value="spacious">Spacious</option>
                      </select>
                      <select
                        value={sec.style.fontFamily}
                        onChange={(e) =>
                          updateSection(sec.id, (s) => ({
                            ...s,
                            style: { ...s.style, fontFamily: e.target.value as 'display' | 'body' | 'mono' },
                          }))
                        }
                        className="px-2.5 py-1.5 rounded text-xs outline-none"
                        style={{ backgroundColor: 'var(--bb-bg)', color: 'var(--bb-text)' }}
                      >
                        <option value="display">Display Serif</option>
                        <option value="body">Modern Sans</option>
                        <option value="mono">Monospace</option>
                      </select>
                      <select
                        value={sec.style.background}
                        onChange={(e) =>
                          updateSection(sec.id, (s) => ({
                            ...s,
                            style: { ...s.style, background: e.target.value },
                          }))
                        }
                        className="px-2.5 py-1.5 rounded text-xs outline-none"
                        style={{ backgroundColor: 'var(--bb-bg)', color: 'var(--bb-text)' }}
                      >
                        <option value="transparent">Transparent BG</option>
                        <option value="elevated">Surface BG</option>
                        <option value="#14110b">Warm Obsidian</option>
                        <option value="#0b1016">Slate Navy</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Media Library */}
      <div
        className="rounded-xl p-5 space-y-4"
        style={{
          backgroundColor: 'var(--bb-surface)',
          border: '1px solid var(--bb-border-subtle)',
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-semibold">Uploaded Media Library</h3>
            <p className="text-xs" style={{ color: 'var(--bb-text-muted)' }}>
              JPG, PNG, WebP, or GIF up to 5 MB.
            </p>
          </div>
          <label
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: 'var(--bb-gold)',
              color: '#0b0a08',
            }}
          >
            {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            Upload Image
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              disabled={uploading}
              onChange={(e) => void handleFileUpload(e.target.files?.[0] || null)}
            />
          </label>
        </div>

        {uploadError && (
          <p className="text-xs text-red-400">{uploadError}</p>
        )}

        {mediaLibrary.length === 0 ? (
          <p className="text-xs py-4" style={{ color: 'var(--bb-text-muted)' }}>
            No custom uploads yet. Uploaded images will appear here with copyable URLs.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {mediaLibrary.map((media) => (
              <div
                key={media.id}
                className="rounded-lg overflow-hidden flex flex-col"
                style={{ backgroundColor: 'var(--bb-bg)', border: '1px solid var(--bb-border-subtle)' }}
              >
                <div className="aspect-square overflow-hidden">
                  <ImageWithFallback src={media.url} alt={media.alt} className="w-full h-full object-cover" />
                </div>
                <div className="p-2 flex items-center justify-between gap-1 text-[10px]">
                  <button
                    type="button"
                    onClick={() => void navigator.clipboard?.writeText(media.url)}
                    className="truncate hover:underline cursor-pointer"
                    style={{ color: 'var(--bb-gold)' }}
                    title="Copy URL"
                  >
                    Copy URL
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteMedia(media)}
                    className="text-red-400 cursor-pointer shrink-0"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
