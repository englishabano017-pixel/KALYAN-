import { useEffect, useState } from 'react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, LogOut, ShieldCheck } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase.ts';
import {
  fetchAdminVaultStatus,
  loginAdminPassword,
  setupInitialAdminPassword,
} from '../lib/siteService.ts';
import { INITIAL_ADMIN_EMAIL } from '../types/site.ts';

interface Props {
  user: User | null;
  logoUrl: string;
  siteTitle: string;
  onAuthenticated: (sessionToken: string) => void;
  onBackToSite: () => void;
}

export function AdminLogin({
  user,
  logoUrl,
  siteTitle,
  onAuthenticated,
  onBackToSite,
}: Props) {
  const [checkingVault, setCheckingVault] = useState(false);
  const [setupRequired, setSetupRequired] = useState(false);
  const [envOverride, setEnvOverride] = useState(false);
  const [authError, setAuthError] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [signingInGoogle, setSigningInGoogle] = useState(false);

  const isAuthorizedGoogleUser =
    Boolean(user?.email && user.emailVerified) &&
    user!.email!.toLowerCase() === INITIAL_ADMIN_EMAIL.toLowerCase();

  useEffect(() => {
    let active = true;
    async function check() {
      if (!user) return;
      if (!isAuthorizedGoogleUser) {
        setAuthError('This Google account is not authorized to access BIG BOSS administration.');
        return;
      }
      setCheckingVault(true);
      setAuthError('');
      try {
        const status = await fetchAdminVaultStatus();
        if (!active) return;
        setSetupRequired(status.setupRequired);
        setEnvOverride(status.envOverride);
      } catch (err) {
        if (!active) return;
        setAuthError(err instanceof Error ? err.message : 'Unable to reach security vault.');
      } finally {
        if (active) setCheckingVault(false);
      }
    }
    void check();
    return () => {
      active = false;
    };
  }, [user, isAuthorizedGoogleUser]);

  async function handleGoogleSignIn() {
    setSigningInGoogle(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in could not be completed.');
    } finally {
      setSigningInGoogle(false);
    }
  }

  async function handleGoogleSignOut() {
    await signOut(auth);
    setPassword('');
    setConfirmPassword('');
    setAuthError('');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    if (setupRequired) {
      if (password.length < 8) {
        setAuthError('Choose a strong password with at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setAuthError('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await setupInitialAdminPassword(password, confirmPassword);
        setPassword('');
        setConfirmPassword('');
        onAuthenticated(res.token);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Setup failed.');
      } finally {
        setSubmitting(false);
      }
    } else {
      if (!password) {
        setAuthError('Please enter your administrator password.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await loginAdminPassword(password);
        setPassword('');
        onAuthenticated(res.token);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Incorrect password.');
      } finally {
        setSubmitting(false);
      }
    }
  }

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center p-5 sm:p-8"
      style={{
        background:
          'radial-gradient(circle at 50% 0%, rgba(212, 175, 55, 0.14), transparent 55%), #09090b',
        color: '#f5f2ea',
      }}
    >
      <div className="w-full max-w-md">
        <button
          type="button"
          onClick={onBackToSite}
          className="inline-flex items-center gap-2 text-xs mb-6 opacity-75 hover:opacity-100 transition-opacity cursor-pointer"
          style={{ color: '#d4af37' }}
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Website
        </button>

        <div
          className="rounded-xl p-7 sm:p-9"
          style={{
            backgroundColor: 'rgba(18, 18, 22, 0.9)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            border: '1px solid rgba(212, 175, 55, 0.24)',
          }}
        >
          <div className="flex flex-col items-center text-center mb-7">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={siteTitle}
                className="w-14 h-14 object-cover rounded-lg mb-4"
                style={{ border: '1px solid rgba(212, 175, 55, 0.35)' }}
                referrerPolicy="no-referrer"
              />
            ) : (
              <div
                className="w-14 h-14 rounded-lg flex items-center justify-center mb-4"
                style={{ border: '1px solid rgba(212, 175, 55, 0.35)' }}
              >
                <Lock className="w-6 h-6" style={{ color: '#d4af37' }} />
              </div>
            )}
            <h1 className="font-display text-2xl font-semibold tracking-widest gold-text">
              {siteTitle || 'BIG BOSS'}
            </h1>
            <p className="text-xs mt-1.5 tracking-wide" style={{ color: '#a19d92' }}>
              {setupRequired
                ? 'One-Time Private Password Setup'
                : 'Private Administrator Console'}
            </p>
          </div>

          {!user ? (
            <div className="space-y-5">
              <p className="text-xs text-center leading-relaxed" style={{ color: '#a19d92' }}>
                Verify your owner account first to unlock the private password vault. Public registration is disabled.
              </p>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={signingInGoogle}
                className="gold-button w-full py-3.5 px-5 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
              >
                {signingInGoogle ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Verifying Owner Account...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    Verify Owner Identity
                  </>
                )}
              </button>
            </div>
          ) : !isAuthorizedGoogleUser ? (
            <div className="space-y-4 text-center">
              <p
                className="text-xs leading-relaxed p-3.5 rounded-lg"
                style={{
                  backgroundColor: 'rgba(220, 38, 38, 0.1)',
                  border: '1px solid rgba(220, 38, 38, 0.3)',
                  color: '#fca5a5',
                }}
              >
                Signed in as {user.email}. Only the authorized BIG BOSS owner account can access this dashboard.
              </p>
              <button
                type="button"
                onClick={handleGoogleSignOut}
                className="w-full py-3 rounded-lg text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
                style={{
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  color: '#f5f2ea',
                }}
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          ) : checkingVault ? (
            <div className="py-8 flex flex-col items-center gap-3">
              <Loader2 className="w-6 h-6 animate-spin" style={{ color: '#d4af37' }} />
              <p className="text-xs" style={{ color: '#a19d92' }}>
                Preparing private vault...
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div
                className="flex items-center justify-between gap-2 pb-3 text-xs"
                style={{
                  borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                  color: '#a19d92',
                }}
              >
                <span className="truncate">Owner · {user.email}</span>
                <button
                  type="button"
                  onClick={handleGoogleSignOut}
                  className="hover:underline shrink-0 cursor-pointer"
                  style={{ color: '#d4af37' }}
                >
                  Switch
                </button>
              </div>

              {setupRequired && (
                <p className="text-xs leading-relaxed" style={{ color: '#d8d2c3' }}>
                  No administrator password has been claimed yet. Create your private password now. It is securely hashed on the server and this setup step locks immediately after completion.
                </p>
              )}

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-medium mb-2"
                  style={{ color: '#d8d2c3' }}
                >
                  {setupRequired ? 'Create Administrator Password' : 'Administrator Password'}
                </label>
                <div className="relative">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={setupRequired ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={setupRequired ? 'Minimum 8 characters' : 'Enter private password'}
                    className="w-full px-4 py-3 pr-11 rounded-lg text-sm outline-none transition-colors"
                    style={{
                      backgroundColor: '#09090b',
                      border: '1px solid rgba(212, 175, 55, 0.28)',
                      color: '#f5f2ea',
                    }}
                    disabled={submitting}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 opacity-70 hover:opacity-100 cursor-pointer"
                    style={{ color: '#d4af37' }}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {setupRequired && (
                <div>
                  <label
                    htmlFor="admin-confirm-password"
                    className="block text-xs font-medium mb-2"
                    style={{ color: '#d8d2c3' }}
                  >
                    Confirm Password
                  </label>
                  <input
                    id="admin-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="w-full px-4 py-3 rounded-lg text-sm outline-none"
                    style={{
                      backgroundColor: '#09090b',
                      border: '1px solid rgba(212, 175, 55, 0.28)',
                      color: '#f5f2ea',
                    }}
                    disabled={submitting}
                  />
                </div>
              )}

              {authError && (
                <p
                  role="alert"
                  className="text-xs leading-relaxed p-3 rounded-lg"
                  style={{
                    backgroundColor: 'rgba(220, 38, 38, 0.12)',
                    border: '1px solid rgba(220, 38, 38, 0.35)',
                    color: '#fca5a5',
                  }}
                >
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="gold-button w-full py-3.5 px-5 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {setupRequired ? 'Securing Vault...' : 'Verifying...'}
                  </>
                ) : setupRequired ? (
                  'Set Password & Enter Dashboard'
                ) : (
                  'Unlock Dashboard'
                )}
              </button>

              {envOverride && (
                <p className="text-[11px] text-center" style={{ color: '#a19d92' }}>
                  Managed via server environment secret.
                </p>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
