import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Eye,
  Grid,
  History,
  LayoutDashboard,
  Layers,
  Loader2,
  MessageCircle,
  Moon,
  Palette,
  Redo2,
  Save,
  Send,
  Shield,
  Sun,
  Type,
  Undo2,
} from 'lucide-react';
import {
  THEME_PRESETS,
  type AdminSessionRecord,
  type PublishedVersionRecord,
  type SecurityEventRecord,
  type SiteDocument,
  type UploadedMediaRecord,
} from '../../types/site.ts';
import {
  fetchAdminSessions,
  fetchSecurityEvents,
  listPublishedVersions,
  listUploadedMedia,
  loadAdminDraft,
  logoutAdminVault,
  publishSiteGlobally,
  saveDraftToCloud,
} from '../../lib/siteService.ts';
import { formatRelativeTimestamp, validateSiteForPublish } from '../../lib/validation.ts';
import { PublicWebsite } from '../PublicWebsite.tsx';
import { AdminBoxesEditor } from './AdminBoxesEditor.tsx';
import { AdminContentEditor } from './AdminContentEditor.tsx';
import { AdminDesignContactEditor } from './AdminDesignContactEditor.tsx';
import { AdminSecurityPanel, AdminVersionsPanel } from './AdminSecurityVersions.tsx';

type AdminTab =
  | 'overview'
  | 'identity'
  | 'boxes'
  | 'content'
  | 'design'
  | 'contact'
  | 'versions'
  | 'security';

interface Props {
  adminSessionToken: string;
  onExitAdmin: () => void;
  onLoggedOut: () => void;
  onPublishedLocally: (doc: SiteDocument) => void;
}

const NAV_ITEMS: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'boxes', label: 'Boxes', icon: Grid },
  { id: 'content', label: 'Content', icon: Layers },
  { id: 'identity', label: 'Identity', icon: Type },
  { id: 'design', label: 'Design', icon: Palette },
  { id: 'contact', label: 'WhatsApp', icon: MessageCircle },
  { id: 'versions', label: 'Versions', icon: History },
  { id: 'security', label: 'Security', icon: Shield },
];

export function AdminDashboard({
  adminSessionToken,
  onExitAdmin,
  onLoggedOut,
  onPublishedLocally,
}: Props) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<SiteDocument | null>(null);
  const [historyPast, setHistoryPast] = useState<SiteDocument[]>([]);
  const [historyFuture, setHistoryFuture] = useState<SiteDocument[]>([]);
  const [publishedVersion, setPublishedVersion] = useState(1);
  const [publishedExists, setPublishedExists] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewPageId, setPreviewPageId] = useState('home');
  const [selectedTarget, setSelectedTarget] = useState<{ kind: 'box' | 'section'; id: string } | null>(null);

  const [savingDraft, setSavingDraft] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [publishNote, setPublishNote] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const [versions, setVersions] = useState<PublishedVersionRecord[]>([]);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [mediaLibrary, setMediaLibrary] = useState<UploadedMediaRecord[]>([]);
  const [sessions, setSessions] = useState<AdminSessionRecord[]>([]);
  const [securityEvents, setSecurityEvents] = useState<SecurityEventRecord[]>([]);

  const loadAllSecurity = useCallback(async () => {
    try {
      const [sessRes, evRes] = await Promise.all([
        fetchAdminSessions(adminSessionToken),
        fetchSecurityEvents(adminSessionToken),
      ]);
      setSessions(sessRes.sessions);
      setSecurityEvents(evRes.events);
    } catch (err) {
      console.error('Security panel refresh error:', err);
    }
  }, [adminSessionToken]);

  useEffect(() => {
    let active = true;
    async function init() {
      setLoading(true);
      try {
        const [draftRes, verRes, medRes] = await Promise.all([
          loadAdminDraft(),
          listPublishedVersions().catch(() => []),
          listUploadedMedia().catch(() => []),
        ]);
        if (!active) return;
        setDraft(draftRes.draft);
        setPublishedVersion(draftRes.publishedVersion);
        setPublishedExists(draftRes.publishedExists);
        setVersions(verRes);
        setMediaLibrary(medRes);
        void loadAllSecurity();
      } catch (err) {
        if (!active) return;
        setErrorMessage(err instanceof Error ? err.message : 'Unable to load dashboard.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [loadAllSecurity]);

  function applyDraftChange(next: SiteDocument) {
    if (!draft) return;
    setHistoryPast((prev) => [...prev.slice(-24), draft]);
    setHistoryFuture([]);
    setDraft(next);
    setHasUnsavedChanges(true);
    setStatusMessage('');
  }

  function handleUndo() {
    if (!draft || historyPast.length === 0) return;
    const previous = historyPast[historyPast.length - 1];
    setHistoryPast((prev) => prev.slice(0, -1));
    setHistoryFuture((prev) => [draft, ...prev.slice(0, 24)]);
    setDraft(previous);
    setHasUnsavedChanges(true);
  }

  function handleRedo() {
    if (!draft || historyFuture.length === 0) return;
    const next = historyFuture[0];
    setHistoryFuture((prev) => prev.slice(1));
    setHistoryPast((prev) => [...prev.slice(-24), draft]);
    setDraft(next);
    setHasUnsavedChanges(true);
  }

  async function handleSaveDraft() {
    if (!draft) return;
    setSavingDraft(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      await saveDraftToCloud(draft);
      setHasUnsavedChanges(false);
      setStatusMessage('Draft saved to cloud.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not save draft.');
    } finally {
      setSavingDraft(false);
    }
  }

  async function handleConfirmPublish() {
    if (!draft) return;
    const issues = validateSiteForPublish(draft);
    if (issues.length > 0) {
      setErrorMessage(issues[0].message);
      setPublishModalOpen(false);
      return;
    }
    setPublishing(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const published = await publishSiteGlobally(
        draft,
        publishNote || `Edition v${publishedVersion + 1}`,
        adminSessionToken,
        'published'
      );
      setDraft(published);
      setPublishedVersion(published.version);
      setPublishedExists(true);
      setHasUnsavedChanges(false);
      setPublishNote('');
      setPublishModalOpen(false);
      setStatusMessage(`Published globally as Edition v${published.version}.`);
      onPublishedLocally(published);
      const updatedVersions = await listPublishedVersions().catch(() => versions);
      setVersions(updatedVersions);
      void loadAllSecurity();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Publish failed.');
    } finally {
      setPublishing(false);
    }
  }

  async function handleRestoreVersion(record: PublishedVersionRecord) {
    setRestoringId(record.id);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const restored = await publishSiteGlobally(
        record.snapshot,
        `Restored from v${record.version}`,
        adminSessionToken,
        'restored'
      );
      setDraft(restored);
      setPublishedVersion(restored.version);
      setPublishedExists(true);
      setHasUnsavedChanges(false);
      setStatusMessage(`Restored v${record.version} globally as Edition v${restored.version}.`);
      onPublishedLocally(restored);
      const updatedVersions = await listPublishedVersions().catch(() => versions);
      setVersions(updatedVersions);
      void loadAllSecurity();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Restore failed.');
    } finally {
      setRestoringId(null);
    }
  }

  async function handleLogout() {
    try {
      await logoutAdminVault(adminSessionToken);
    } catch {
      // Clear local session regardless
    }
    onLoggedOut();
  }

  if (loading || !draft) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center gap-3"
        style={{ backgroundColor: 'var(--bb-bg)', color: 'var(--bb-text)' }}
      >
        <Loader2 className="w-7 h-7 animate-spin" style={{ color: 'var(--bb-gold)' }} />
        <p className="text-xs" style={{ color: 'var(--bb-text-muted)' }}>
          Loading private workspace...
        </p>
      </div>
    );
  }

  const validationIssues = validateSiteForPublish(draft);

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: '#09090b', color: '#f5f2ea' }}
    >
      {/* Top Action Bar */}
      <header
        className="sticky top-0 z-40 h-15 px-3 sm:px-5 flex items-center justify-between gap-2"
        style={{
          backgroundColor: 'rgba(12, 12, 16, 0.94)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          borderBottom: '1px solid rgba(212, 175, 55, 0.2)',
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onExitAdmin}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs cursor-pointer hover:bg-white/5 shrink-0"
            style={{ color: '#d4af37' }}
            aria-label="View public site"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Site</span>
          </button>
          <span className="font-display text-sm sm:text-base font-semibold tracking-wider truncate">
            {draft.siteSettings.title}
          </span>
          <span className="hidden md:inline text-[11px] font-numeral text-stone-400">
            · v{publishedVersion}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={handleUndo}
            disabled={historyPast.length === 0}
            aria-label="Undo"
            className="p-2 rounded-lg cursor-pointer disabled:opacity-30 hover:bg-white/5"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={historyFuture.length === 0}
            aria-label="Redo"
            className="p-2 rounded-lg cursor-pointer disabled:opacity-30 hover:bg-white/5"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setPreviewOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg text-xs font-medium cursor-pointer"
            style={{
              backgroundColor: previewOpen ? 'rgba(212, 175, 55, 0.16)' : 'transparent',
              border: '1px solid rgba(212, 175, 55, 0.28)',
              color: '#d4af37',
            }}
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{previewOpen ? 'Editor' : 'Preview'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSaveDraft()}
            disabled={savingDraft}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-50"
            style={{
              border: '1px solid rgba(255, 255, 255, 0.14)',
              color: '#f5f2ea',
            }}
          >
            {savingDraft ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">Draft</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setErrorMessage('');
              setPublishModalOpen(true);
            }}
            className="gold-button inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            Publish
          </button>
        </div>
      </header>

      {/* Status / Error Feedback */}
      {(statusMessage || errorMessage || validationIssues.length > 0) && (
        <div className="px-4 py-2.5 text-xs flex items-center justify-between gap-3" style={{
          backgroundColor: errorMessage
            ? 'rgba(220, 38, 38, 0.14)'
            : statusMessage
            ? 'rgba(22, 163, 74, 0.14)'
            : 'rgba(217, 119, 6, 0.14)',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
        }}>
          <span className="flex items-center gap-2">
            {statusMessage && <Check className="w-3.5 h-3.5 text-emerald-400" />}
            <span style={{ color: errorMessage ? '#fca5a5' : statusMessage ? '#86efac' : '#fde68a' }}>
              {errorMessage || statusMessage || validationIssues[0]?.message}
            </span>
          </span>
          {(statusMessage || errorMessage) && (
            <button
              type="button"
              onClick={() => {
                setStatusMessage('');
                setErrorMessage('');
              }}
              className="underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex min-h-0">
        {/* Desktop Sidebar */}
        <aside
          className="hidden lg:flex w-56 shrink-0 flex-col p-4 gap-1"
          style={{
            backgroundColor: '#0c0c0f',
            borderRight: '1px solid rgba(255, 255, 255, 0.07)',
          }}
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id && !previewOpen;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setPreviewOpen(false);
                  setTab(item.id);
                }}
                className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer text-left"
                style={{
                  backgroundColor: active ? 'rgba(212, 175, 55, 0.14)' : 'transparent',
                  color: active ? '#f0d78c' : '#b8b2a6',
                }}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Body Content or Visual Live Preview */}
        <main className="flex-1 min-w-0 overflow-y-auto pb-24 lg:pb-10">
          {previewOpen ? (
            <div>
              <div
                className="px-4 py-2 text-xs text-center"
                style={{ backgroundColor: 'rgba(212, 175, 55, 0.12)', color: '#f0d78c' }}
              >
                Interactive Preview · Tap any box or section to jump straight to editing it
              </div>
              <PublicWebsite
                siteDoc={draft}
                activePageId={previewPageId}
                onSelectPage={setPreviewPageId}
                onOpenAdmin={() => setPreviewOpen(false)}
                previewMode
                selectedTargetId={selectedTarget?.id || null}
                onSelectPreviewTarget={(target) => {
                  setSelectedTarget(target);
                  setPreviewOpen(false);
                  setTab(target.kind === 'box' ? 'boxes' : 'content');
                }}
              />
            </div>
          ) : (
            <div className="max-w-4xl mx-auto p-4 sm:p-6 lg:p-8">
              {tab === 'overview' && (
                <div className="space-y-6">
                  <div>
                    <h1 className="font-display text-2xl sm:text-3xl font-semibold">
                      Control Center
                    </h1>
                    <p className="text-xs mt-1" style={{ color: '#a19d92' }}>
                      {publishedExists
                        ? `Live Edition v${publishedVersion} · Last published ${formatRelativeTimestamp(draft.publishedAt)}`
                        : 'Ready to publish your initial BIG BOSS edition globally.'}
                      {hasUnsavedChanges ? ' · Unsaved edits' : ''}
                    </p>
                  </div>

                  {/* Quick Summary Metrics */}
                  <div
                    className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-5 rounded-xl"
                    style={{
                      backgroundColor: '#121216',
                      border: '1px solid rgba(212, 175, 55, 0.2)',
                    }}
                  >
                    <div>
                      <p className="text-[11px]" style={{ color: '#a19d92' }}>Main Boxes</p>
                      <p className="font-numeral text-2xl font-semibold mt-1" style={{ color: '#d4af37' }}>
                        {draft.mainBoxes.length}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px]" style={{ color: '#a19d92' }}>Number Slots</p>
                      <p className="font-numeral text-2xl font-semibold mt-1">
                        {draft.mainBoxes.reduce(
                          (sum, b) => sum + b.sections.reduce((s, sec) => s + sec.positions.length, 0),
                          0
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px]" style={{ color: '#a19d92' }}>Content Sections</p>
                      <p className="font-numeral text-2xl font-semibold mt-1">
                        {draft.contentSections.length}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px]" style={{ color: '#a19d92' }}>Published Version</p>
                      <p className="font-numeral text-2xl font-semibold mt-1">
                        v{publishedVersion}
                      </p>
                    </div>
                  </div>

                  {/* Quick Day / Night Switch */}
                  <div
                    className="p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    style={{
                      backgroundColor: '#121216',
                      border: '1px solid rgba(255, 255, 255, 0.08)',
                    }}
                  >
                    <div>
                      <p className="text-sm font-semibold" style={{ color: '#f0d78c' }}>
                        Website Appearance (Night / Day)
                      </p>
                      <p className="text-[11px]" style={{ color: '#a19d92' }}>
                        Switch between black (night) and white (day), then press Publish to update globally.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          applyDraftChange({
                            ...draft,
                            siteSettings: {
                              ...draft.siteSettings,
                              theme: {
                                ...draft.siteSettings.theme,
                                presetId: 'obsidian_gold',
                                ...THEME_PRESETS.obsidian_gold,
                              },
                            },
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                        style={{
                          backgroundColor: '#09090b',
                          color: '#f0d78c',
                          border:
                            draft.siteSettings.theme.presetId !== 'royal_ivory'
                              ? '1.5px solid #d4af37'
                              : '1px solid rgba(255,255,255,0.16)',
                        }}
                      >
                        <Moon className="w-3.5 h-3.5" />
                        Black
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          applyDraftChange({
                            ...draft,
                            siteSettings: {
                              ...draft.siteSettings,
                              theme: {
                                ...draft.siteSettings.theme,
                                presetId: 'royal_ivory',
                                ...THEME_PRESETS.royal_ivory,
                              },
                            },
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                        style={{
                          backgroundColor: '#fdfbf7',
                          color: '#171512',
                          border:
                            draft.siteSettings.theme.presetId === 'royal_ivory'
                              ? '1.5px solid #9c7822'
                              : '1px solid rgba(255,255,255,0.16)',
                        }}
                      >
                        <Sun className="w-3.5 h-3.5" />
                        White
                      </button>
                    </div>
                  </div>

                  {/* Quick Shortcuts */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {(
                      [
                        {
                          id: 'boxes',
                          title: `Edit ${draft.mainBoxes.reduce(
                            (sum, b) => sum + b.sections.reduce((s, sec) => s + sec.positions.length, 0),
                            0
                          )} Number Positions`,
                          desc: 'Rename boxes and choose 1 to 12 numbers freely in SINGLE, DOUBLE, and TRIPLE.',
                        },
                        { id: 'content', title: 'Add Content & Upload Photos', desc: 'Create unlimited headings, paragraphs, galleries, tables, buttons, and replace any photo.' },
                        { id: 'identity', title: 'Edit Every Text, Logo & Menu', desc: 'Update logo, hero photo, services lines inside the 3-line menu, and footer text.' },
                        { id: 'contact', title: 'Manage WhatsApp & Contact', desc: `Current number: ${draft.siteSettings.whatsappNumber}` },
                      ] as Array<{ id: AdminTab; title: string; desc: string }>
                    ).map((shortcut) => (
                      <button
                        key={shortcut.id}
                        type="button"
                        onClick={() => setTab(shortcut.id)}
                        className="p-5 rounded-xl text-left cursor-pointer transition-colors hover:border-amber-400/50"
                        style={{
                          backgroundColor: '#121216',
                          border: '1px solid rgba(255, 255, 255, 0.08)',
                        }}
                      >
                        <p className="font-display text-base font-semibold mb-1.5" style={{ color: '#f0d78c' }}>
                          {shortcut.title}
                        </p>
                        <p className="text-xs leading-relaxed" style={{ color: '#a19d92' }}>
                          {shortcut.desc}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {tab === 'boxes' && (
                <AdminBoxesEditor
                  boxes={draft.mainBoxes}
                  onChange={(mainBoxes) => applyDraftChange({ ...draft, mainBoxes })}
                  focusBoxId={selectedTarget?.kind === 'box' ? selectedTarget.id : null}
                />
              )}

              {tab === 'content' && (
                <AdminContentEditor
                  pages={draft.contentPages}
                  sections={draft.contentSections}
                  mediaLibrary={mediaLibrary}
                  adminSessionToken={adminSessionToken}
                  onChangePages={(contentPages) => applyDraftChange({ ...draft, contentPages })}
                  onChangeSections={(contentSections) => applyDraftChange({ ...draft, contentSections })}
                  onMediaChange={setMediaLibrary}
                  focusSectionId={selectedTarget?.kind === 'section' ? selectedTarget.id : null}
                />
              )}

              {(tab === 'identity' || tab === 'design' || tab === 'contact') && (
                <AdminDesignContactEditor
                  mode={tab}
                  settings={draft.siteSettings}
                  adminSessionToken={adminSessionToken}
                  mediaLibrary={mediaLibrary}
                  onMediaChange={setMediaLibrary}
                  onChange={(siteSettings) => applyDraftChange({ ...draft, siteSettings })}
                />
              )}

              {tab === 'versions' && (
                <AdminVersionsPanel
                  versions={versions}
                  currentVersion={publishedVersion}
                  restoringId={restoringId}
                  onRestore={(rec) => void handleRestoreVersion(rec)}
                />
              )}

              {tab === 'security' && (
                <AdminSecurityPanel
                  adminSessionToken={adminSessionToken}
                  sessions={sessions}
                  events={securityEvents}
                  onRefreshSecurity={() => void loadAllSecurity()}
                  onLogout={() => void handleLogout()}
                />
              )}
            </div>
          )}
        </main>
      </div>

      {/* Mobile Scrollable Bottom Navigation */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 flex items-center overflow-x-auto px-2 py-2 gap-1"
        style={{
          backgroundColor: 'rgba(12, 12, 16, 0.96)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          borderTop: '1px solid rgba(212, 175, 55, 0.22)',
        }}
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id && !previewOpen;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setPreviewOpen(false);
                setTab(item.id);
              }}
              className="flex flex-col items-center justify-center gap-1 px-3 py-1.5 rounded-lg min-w-[60px] shrink-0 cursor-pointer"
              style={{
                backgroundColor: active ? 'rgba(212, 175, 55, 0.14)' : 'transparent',
                color: active ? '#f0d78c' : '#a19d92',
              }}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] font-medium whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Publish Confirmation Modal */}
      {publishModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-5 bg-black/75 backdrop-blur-sm">
          <div
            className="max-w-md w-full rounded-xl p-6 space-y-4"
            style={{
              backgroundColor: '#121216',
              border: '1px solid rgba(212, 175, 55, 0.35)',
            }}
          >
            <h3 className="font-display text-xl font-semibold gold-text">
              Publish Edition v{publishedVersion + 1}
            </h3>
            <p className="text-xs leading-relaxed" style={{ color: '#a19d92' }}>
              All validated changes will immediately go live for every visitor worldwide and save a restore point in Version History.
            </p>
            <input
              type="text"
              value={publishNote}
              onChange={(e) => setPublishNote(e.target.value)}
              placeholder="Release note (e.g., Updated evening numbers)"
              className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
              style={{
                backgroundColor: '#09090b',
                border: '1px solid rgba(212, 175, 55, 0.25)',
                color: '#f5f2ea',
              }}
            />
            {validationIssues.length > 0 && (
              <p className="text-xs text-red-400">{validationIssues[0].message}</p>
            )}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPublishModalOpen(false)}
                className="px-4 py-2 rounded-lg text-xs cursor-pointer"
                style={{ color: '#a19d92' }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={publishing || validationIssues.length > 0}
                onClick={() => void handleConfirmPublish()}
                className="gold-button inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {publishing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Publish Globally
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
