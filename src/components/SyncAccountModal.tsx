import React, { useState } from 'react';
import {
  Cloud,
  CloudOff,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import {
  sendEmailOtp,
  signInWithPassword,
  signOutAccount,
  signUpWithPassword,
  verifyEmailOtp,
} from '../services/supabase';

interface SyncAccountModalProps {
  open: boolean;
  user: User | null;
  syncing: boolean;
  lastSyncedAt: number | null;
  onSyncNow: () => Promise<void>;
  onSignedIn: (user: User) => Promise<void>;
  onSignedOut: () => void;
  onClose: () => void;
}

export const SyncAccountModal: React.FC<SyncAccountModalProps> = ({
  open,
  user,
  syncing,
  lastSyncedAt,
  onSyncNow,
  onSignedIn,
  onSignedOut,
  onClose,
}) => {
  const [authMode, setAuthMode] = useState<'password' | 'magic'>('password');
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setLoading(true);
    setError(null);
    setMessage(null);

    if (isSignUp) {
      const res = await signUpWithPassword(email, password);
      setLoading(false);
      if (res.error) {
        setError(res.error);
      } else if (res.needsEmailConfirm) {
        setMessage(
          'Account created! Click the confirmation link sent to your email (make sure Site URL in Supabase Auth is set to https://readdeck.netlify.app), then Sign In.'
        );
        setIsSignUp(false);
      } else if (res.user) {
        await onSignedIn(res.user);
      }
    } else {
      const res = await signInWithPassword(email, password);
      setLoading(false);
      if (res.error) {
        setError(res.error);
      } else if (res.user) {
        await onSignedIn(res.user);
      }
    }
  };

  const handleSendMagic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError(null);
    setMessage(null);
    const res = await sendEmailOtp(email);
    setLoading(false);
    if (res.error) {
      setError(res.error);
    } else {
      setOtpSent(true);
      setMessage(
        'Email sent! Click the Magic Link in your email (or enter the 6-digit code if your template includes one).'
      );
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp.trim()) return;
    setLoading(true);
    setError(null);
    const res = await verifyEmailOtp(email, otp);
    setLoading(false);
    if (res.error) {
      setError(res.error);
    } else if (res.user) {
      await onSignedIn(res.user);
      setOtpSent(false);
      setOtp('');
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    await signOutAccount();
    setLoading(false);
    onSignedOut();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div
        className="animate-folio w-full max-w-md border p-6 shadow-2xl"
        style={{
          backgroundColor: 'var(--reader-elevated)',
          borderColor: 'var(--reader-border-strong)',
          color: 'var(--reader-text)',
        }}
      >
        <div
          className="mb-4 flex items-center justify-between border-b pb-3"
          style={{ borderColor: 'var(--reader-border)' }}
        >
          <div className="flex items-center gap-2">
            {user ? (
              <Cloud className="h-4 w-4" style={{ color: 'var(--reader-accent)' }} />
            ) : (
              <CloudOff className="h-4 w-4" style={{ color: 'var(--reader-muted)' }} />
            )}
            <h2 className="font-display text-2xl font-semibold">
              {user ? 'Cloud Sync Active' : 'Optional Cloud Sync'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-icon p-1.5 opacity-65 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {user ? (
          <div className="space-y-4">
            <div
              className="border p-3.5"
              style={{
                backgroundColor: 'var(--reader-surface)',
                borderColor: 'var(--reader-border)',
              }}
            >
              <p className="font-mono-meta text-[10px] uppercase tracking-wider" style={{ color: 'var(--reader-muted)' }}>
                Signed in as
              </p>
              <p className="mt-0.5 truncate text-sm font-semibold">{user.email}</p>
              {lastSyncedAt && (
                <p className="font-mono-meta mt-1 text-[10px]" style={{ color: 'var(--reader-accent)' }}>
                  Last synced: {new Date(lastSyncedAt).toLocaleTimeString()}
                </p>
              )}
            </div>

            <p className="text-xs leading-relaxed" style={{ color: 'var(--reader-muted)' }}>
              Your Margin Notes, Lexicon flashcards, Reading Progress, and Speed Profiles sync automatically across your Laptop, Tablet, and Phone.
            </p>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={syncing}
                onClick={() => void onSyncNow()}
                className="btn-primary flex-1 py-2.5 text-xs uppercase tracking-wider disabled:opacity-60"
              >
                {syncing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                <span>{syncing ? 'Syncing...' : 'Sync Now'}</span>
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleSignOut()}
                className="btn-surface px-4 py-2.5 text-xs text-rose-500"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div
              className="flex items-start gap-2.5 border p-3 text-xs leading-relaxed"
              style={{
                backgroundColor: 'var(--reader-surface)',
                borderColor: 'var(--reader-border)',
                color: 'var(--reader-muted)',
              }}
            >
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--reader-accent)' }} />
              <span>
                Guest mode is 100% free &amp; offline. Sign in only if you want to sync Notes, Lexicon &amp; Progress across devices.
              </span>
            </div>

            {/* Auth Mode Switch */}
            <div className="segmented-group w-full">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('password');
                  setError(null);
                  setMessage(null);
                }}
                className={`segmented-item flex-1 justify-center ${
                  authMode === 'password' ? 'segmented-item-active' : ''
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>Email &amp; Password</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('magic');
                  setError(null);
                  setMessage(null);
                }}
                className={`segmented-item flex-1 justify-center ${
                  authMode === 'magic' ? 'segmented-item-active' : ''
                }`}
              >
                <Mail className="h-3.5 w-3.5" />
                <span>Email Link / OTP</span>
              </button>
            </div>

            {authMode === 'password' ? (
              <form onSubmit={handlePasswordSubmit} className="space-y-3">
                <div>
                  <label className="font-mono-meta mb-1 block text-[10px] uppercase tracking-wider" style={{ color: 'var(--reader-muted)' }}>
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full border bg-transparent px-3 py-2 text-sm outline-none"
                    style={{ borderColor: 'var(--reader-border)' }}
                  />
                </div>
                <div>
                  <label className="font-mono-meta mb-1 block text-[10px] uppercase tracking-wider" style={{ color: 'var(--reader-muted)' }}>
                    Password (min 6 characters)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full border bg-transparent px-3 py-2 text-sm outline-none"
                    style={{ borderColor: 'var(--reader-border)' }}
                  />
                </div>
                {message && (
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--reader-accent)' }}>
                    {message}
                  </p>
                )}
                {error && <p className="text-xs text-rose-500">{error}</p>}
                <button
                  type="submit"
                  disabled={loading}
                  className="btn-primary w-full py-2.5 text-xs uppercase tracking-wider disabled:opacity-50"
                >
                  {loading
                    ? 'Please wait...'
                    : isSignUp
                      ? 'Create Account & Sync'
                      : 'Sign In & Sync'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsSignUp((s) => !s);
                    setError(null);
                    setMessage(null);
                  }}
                  className="w-full text-center text-xs underline-offset-4 hover:underline cursor-pointer"
                  style={{ color: 'var(--reader-muted)' }}
                >
                  {isSignUp
                    ? 'Already have an account? Sign In'
                    : "Don't have an account? Create one"}
                </button>
              </form>
            ) : !otpSent ? (
              <form onSubmit={handleSendMagic} className="space-y-3">
                <div>
                  <label className="font-mono-meta mb-1 block text-[10px] uppercase tracking-wider" style={{ color: 'var(--reader-muted)' }}>
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full border bg-transparent px-3 py-2 text-sm outline-none"
                    style={{ borderColor: 'var(--reader-border)' }}
                  />
                </div>
                {error && <p className="text-xs text-rose-500">{error}</p>}
                <button
                  type="submit"
                  disabled={loading}
                  className="btn-primary w-full py-2.5 text-xs uppercase tracking-wider disabled:opacity-50"
                >
                  {loading ? 'Sending...' : 'Send Magic Link / Code'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyCode} className="space-y-3">
                {message && (
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--reader-accent)' }}>
                    {message}
                  </p>
                )}
                <div>
                  <label className="font-mono-meta mb-1 block text-[10px] uppercase tracking-wider" style={{ color: 'var(--reader-muted)' }}>
                    6-Digit Code (if shown in email)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="123456"
                    className="font-mono-meta w-full border bg-transparent px-3 py-2.5 text-center text-base tracking-[0.3em] outline-none"
                    style={{ borderColor: 'var(--reader-border)' }}
                  />
                </div>
                {error && <p className="text-xs text-rose-500">{error}</p>}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setOtpSent(false)}
                    className="btn-surface px-4 py-2.5 text-xs"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-primary flex-1 py-2.5 text-xs uppercase tracking-wider disabled:opacity-50"
                  >
                    {loading ? 'Verifying...' : 'Verify Code'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
