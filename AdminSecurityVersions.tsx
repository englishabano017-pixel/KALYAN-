import { useState } from 'react';
import { History, Loader2, LogOut, RotateCcw, Shield, Trash2 } from 'lucide-react';
import type {
  AdminSessionRecord,
  PublishedVersionRecord,
  SecurityEventRecord,
} from '../../types/site.ts';
import { formatRelativeTimestamp } from '../../lib/validation.ts';
import {
  changeAdminPassword,
  revokeAdminSession,
} from '../../lib/siteService.ts';

interface SecurityProps {
  adminSessionToken: string;
  sessions: AdminSessionRecord[];
  events: SecurityEventRecord[];
  onRefreshSecurity: () => void;
  onLogout: () => void;
}

export function AdminSecurityPanel({
  adminSessionToken,
  sessions,
  events,
  onRefreshSecurity,
  onLogout,
}: SecurityProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handlePasswordUpdate(e: React.FormEvent) {
    e.preventDefault();
    setMessage('');
    setError('');
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      await changeAdminPassword(
        currentPassword,
        newPassword,
        confirmPassword,
        adminSessionToken
      );
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setMessage('Password updated securely. Other active sessions were revoked.');
      onRefreshSecurity();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password change failed.');
    } finally {
      setSaving(false);
    }
  }

  async function handleRevoke(sessionId: string) {
    try {
      await revokeAdminSession(sessionId, adminSessionToken);
      onRefreshSecurity();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not revoke session.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold">Security Settings</h2>
          <p className="text-xs mt-1" style={{ color: 'var(--bb-text-muted)' }}>
            Manage your private administrator password, active sessions, and recent security events.
          </p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer text-red-300"
          style={{ border: '1px solid rgba(239, 68, 68, 0.35)' }}
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>

      {/* Password Update Form */}
      <form
        onSubmit={handlePasswordUpdate}
        className="rounded-xl p-5 space-y-4"
        style={{
          backgroundColor: 'var(--bb-surface)',
          border: '1px solid var(--bb-border-subtle)',
        }}
      >
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4" style={{ color: 'var(--bb-gold)' }} />
          <h3 className="text-sm font-semibold">Change Administrator Password</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current password"
            className="px-3 py-2.5 rounded-lg text-xs outline-none"
            style={{ backgroundColor: 'var(--bb-bg)', color: 'var(--bb-text)', border: '1px solid var(--bb-border-subtle)' }}
          />
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 8 chars)"
            className="px-3 py-2.5 rounded-lg text-xs outline-none"
            style={{ backgroundColor: 'var(--bb-bg)', color: 'var(--bb-text)', border: '1px solid var(--bb-border-subtle)' }}
          />
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm new password"
            className="px-3 py-2.5 rounded-lg text-xs outline-none"
            style={{ backgroundColor: 'var(--bb-bg)', color: 'var(--bb-text)', border: '1px solid var(--bb-border-subtle)' }}
          />
        </div>
        {error && <p className="text-xs text-red-400">{error}</p>}
        {message && <p className="text-xs text-emerald-400">{message}</p>}
        <button
          type="submit"
          disabled={saving}
          className="gold-button inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60"
        >
          {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          Update Password
        </button>
      </form>

      {/* Active Sessions */}
      <div
        className="rounded-xl p-5 space-y-3"
        style={{
          backgroundColor: 'var(--bb-surface)',
          border: '1px solid var(--bb-border-subtle)',
        }}
      >
        <h3 className="text-sm font-semibold">Active Sessions ({sessions.length})</h3>
        {sessions.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--bb-text-muted)' }}>No active sessions loaded.</p>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--bb-border-subtle)' }}>
            {sessions.map((session) => (
              <div key={session.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium truncate">
                    {session.current ? 'This device · ' : ''}
                    {session.userAgent}
                  </p>
                  <p className="text-[11px] font-numeral mt-0.5" style={{ color: 'var(--bb-text-muted)' }}>
                    {session.ipMasked} · Last active {formatRelativeTimestamp(session.lastActiveAt)}
                  </p>
                </div>
                {!session.current && (
                  <button
                    type="button"
                    onClick={() => void handleRevoke(session.id)}
                    className="p-2 text-red-400 hover:bg-red-500/10 rounded-lg cursor-pointer shrink-0"
                    title="Revoke session"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Security Event Log */}
      <div
        className="rounded-xl p-5 space-y-3"
        style={{
          backgroundColor: 'var(--bb-surface)',
          border: '1px solid var(--bb-border-subtle)',
        }}
      >
        <h3 className="text-sm font-semibold">Recent Security Events</h3>
        {events.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--bb-text-muted)' }}>No security events recorded yet.</p>
        ) : (
          <div className="divide-y max-h-72 overflow-y-auto" style={{ borderColor: 'var(--bb-border-subtle)' }}>
            {events.map((ev) => (
              <div key={ev.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                <span style={{ color: 'var(--bb-text)' }}>{ev.message}</span>
                <span className="text-[11px] font-numeral shrink-0" style={{ color: 'var(--bb-text-muted)' }}>
                  {ev.ipMasked} · {formatRelativeTimestamp(ev.timestamp)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface VersionsProps {
  versions: PublishedVersionRecord[];
  currentVersion: number;
  restoringId: string | null;
  onRestore: (record: PublishedVersionRecord) => void;
}

export function AdminVersionsPanel({
  versions,
  currentVersion,
  restoringId,
  onRestore,
}: VersionsProps) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl sm:text-2xl font-semibold">Published Version History</h2>
        <p className="text-xs mt-1" style={{ color: 'var(--bb-text-muted)' }}>
          Every published edition is preserved so you can restore any previous website state globally.
        </p>
      </div>

      <div
        className="rounded-xl divide-y"
        style={{
          backgroundColor: 'var(--bb-surface)',
          border: '1px solid var(--bb-border-subtle)',
        }}
      >
        {versions.length === 0 ? (
          <div className="p-8 text-center text-xs" style={{ color: 'var(--bb-text-muted)' }}>
            <History className="w-6 h-6 mx-auto mb-2 opacity-60" style={{ color: 'var(--bb-gold)' }} />
            Publish your first edition to start building version history.
          </div>
        ) : (
          versions.map((ver) => (
            <div
              key={ver.id}
              className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{ borderColor: 'var(--bb-border-subtle)' }}
            >
              <div>
                <p className="text-sm font-semibold">
                  <span className="font-numeral" style={{ color: 'var(--bb-gold)' }}>
                    v{ver.version}
                  </span>
                  {' · '}
                  {ver.note}
                  {ver.version === currentVersion ? ' (Current)' : ''}
                </p>
                <p className="text-[11px] font-numeral mt-1" style={{ color: 'var(--bb-text-muted)' }}>
                  {formatRelativeTimestamp(ver.publishedAt)} · {ver.snapshot.mainBoxes.length} boxes · {ver.snapshot.contentSections.length} sections
                </p>
              </div>
              <button
                type="button"
                disabled={restoringId !== null}
                onClick={() => onRestore(ver)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
                style={{
                  border: '1px solid var(--bb-border)',
                  color: 'var(--bb-gold)',
                }}
              >
                {restoringId === ver.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5" />
                )}
                Restore Live
              </button>
            </div>
          ))
        )}
      </div>

      {/* Deployment Summary */}
      <div
        className="rounded-xl p-5 space-y-2.5 text-xs"
        style={{
          backgroundColor: 'var(--bb-surface)',
          border: '1px solid var(--bb-border-subtle)',
          color: 'var(--bb-text-muted)',
        }}
      >
        <h3 className="text-sm font-semibold" style={{ color: 'var(--bb-text)' }}>
          Publishing & Environment Notes
        </h3>
        <p>
          Changes published here sync immediately to all connected devices and visitors through the central cloud database and live broadcast stream.
        </p>
        <p>
          When deploying externally, configure the server environment variable <span className="font-numeral text-amber-300">ADMIN_PASSWORD</span> in your host secrets panel and connect your custom domain over HTTPS.
        </p>
      </div>
    </div>
  );
}
