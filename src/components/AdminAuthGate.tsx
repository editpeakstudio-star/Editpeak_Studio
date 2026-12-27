import { FormEvent, useState } from 'react';
import {
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { Eye, EyeOff, KeyRound, Lock, LogOut, Mail, RefreshCw, ShieldAlert } from 'lucide-react';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, googleProvider } from '../lib/firebase';

type AuthGateMode = 'signin' | 'reset';

interface AdminAuthGateProps {
  currentUser: User | null;
  authStatus: 'loading' | 'signed-out' | 'unverified' | 'unauthorized' | 'authorized';
  onRefreshUser: () => Promise<void>;
}

function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password.';
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes before trying again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled yet in Firebase Console (Authentication → Sign-in method → Email/Password). Use Google Sign-In or enable Email/Password.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing authentication.';
    case 'auth/popup-blocked':
      return 'Browser blocked the sign-in popup. Allow popups for this site and try again.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized yet in Firebase Console (Authentication → Settings → Authorized domains).';
    default:
      return error instanceof Error ? error.message : 'Authentication failed. Please try again.';
  }
}

export function AdminAuthGate({ currentUser, authStatus, onRefreshUser }: AdminAuthGateProps) {
  const [mode, setMode] = useState<AuthGateMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleEmailSignIn(event: FormEvent) {
    event.preventDefault();
    setError('');
    setNotice('');

    if (!email.trim() || !password) {
      setError('Enter both your authorized email and password.');
      return;
    }

    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setPassword('');
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogleSignIn() {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handlePasswordReset(event: FormEvent) {
    event.preventDefault();
    setError('');
    setNotice('');

    const targetEmail = email.trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }

    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, targetEmail);
      // Use a generic message so account existence is never leaked.
      setNotice(
        'If that email matches a registered Firebase account, a password reset link has been sent to its inbox. Resetting requires verified inbox access.'
      );
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/user-not-found') {
        setNotice(
          'If that email matches a registered Firebase account, a password reset link has been sent to its inbox.'
        );
      } else {
        setError(mapFirebaseAuthError(err));
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleResendVerification() {
    if (!currentUser) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await sendEmailVerification(currentUser);
      setNotice(`Verification link sent to ${currentUser.email}. Verify your email, then click Refresh Status.`);
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setError('');
    setNotice('');
    await signOut(auth);
  }

  if (authStatus === 'loading') {
    return (
      <div className="min-h-screen bg-[#06070A] text-[#F4F6FA] flex items-center justify-center px-4">
        <div className="text-sm text-[#8B95A7] flex items-center gap-2.5">
          <RefreshCw className="w-4 h-4 animate-spin text-[#2F7BFF]" />
          Verifying authentication session...
        </div>
      </div>
    );
  }

  // Signed in, but email not verified — strictly block admin access!
  if (authStatus === 'unverified' && currentUser) {
    return (
      <div className="min-h-screen bg-[#06070A] text-[#F4F6FA] flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-[440px] bg-[#0D1017] border border-[#1E2636] rounded-xl p-6 space-y-5 animate-panel-enter">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#121722] border border-[#1E2636] flex items-center justify-center text-[#2F7BFF] shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
                Email Verification Required
              </h1>
              <p className="text-xs text-[#8B95A7] mt-1 leading-relaxed">
                Signed in as <span className="text-white font-medium">{currentUser.email}</span>.
                Firestore Security Rules block admin access until your email address is verified.
              </p>
            </div>
          </div>

          {notice && <p className="text-xs text-emerald-400 leading-relaxed">{notice}</p>}
          {error && <p role="alert" className="text-xs text-red-400 leading-relaxed">{error}</p>}

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={handleResendVerification}
              className="w-full h-11 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] disabled:opacity-60 text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              Send Verification Email
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onRefreshUser();
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full h-11 rounded-lg border border-[#1E2636] hover:bg-[#121722] text-sm font-medium text-[#D6DCE8] transition-colors cursor-pointer"
            >
              Refresh Status
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full h-10 text-xs font-medium text-[#8B95A7] hover:text-white transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Signed in & verified, but NOT an authorized administrator!
  if (authStatus === 'unauthorized' && currentUser) {
    return (
      <div className="min-h-screen bg-[#06070A] text-[#F4F6FA] flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-[440px] bg-[#0D1017] border border-[#1E2636] rounded-xl p-6 space-y-5 animate-panel-enter">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400 shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
                Unauthorized Account
              </h1>
              <p className="text-xs text-[#8B95A7] mt-1 leading-relaxed">
                <span className="text-white font-medium">{currentUser.email}</span> is not
                authorized to access the EditPeak Studio Admin Panel. Only the verified owner
                account or a UID listed in <span className="font-mono text-[#D6DCE8]">/admins</span>{' '}
                is permitted.
              </p>
            </div>
          </div>

          <div className="rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 py-2.5 text-xs text-[#8B95A7]">
            Signed-in UID:{' '}
            <span className="font-mono text-[#D6DCE8] break-all">{currentUser.uid}</span>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full h-11 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] text-sm font-semibold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out & Switch Account
            </button>
            <a
              href="/"
              className="w-full h-10 text-xs font-medium text-[#8B95A7] hover:text-white flex items-center justify-center transition-colors"
            >
              Back to public portfolio
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#06070A] text-[#F4F6FA] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-[440px] animate-panel-enter">
        {/* Brand header */}
        <div className="mb-8 text-center">
          <div className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-[#0D1017] border border-[#1E2636] text-[#2F7BFF] mb-4">
            <Lock className="w-5 h-5" />
          </div>
          <h1
            className="text-2xl font-bold tracking-tight text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            EditPeak Studio Admin
          </h1>
          <p className="mt-2 text-sm text-[#8B95A7]">
            {mode === 'signin'
              ? 'Sign in with your authorized Firebase account.'
              : 'Request a Firebase password reset link via email.'}
          </p>
        </div>

        {/* Auth Card */}
        <div className="bg-[#0D1017] border border-[#1E2636] rounded-xl p-6 space-y-5">
          {mode === 'signin' ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleSignIn}
                className="w-full h-11 rounded-lg bg-white hover:bg-[#E8ECF2] disabled:opacity-60 text-[#06070A] text-sm font-semibold transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                Continue with Google
              </button>

              <div className="flex items-center gap-3 text-[11px] text-[#5C6678]">
                <span className="h-px flex-1 bg-[#1E2636]" />
                <span>or email &amp; password</span>
                <span className="h-px flex-1 bg-[#1E2636]" />
              </div>

              <form onSubmit={handleEmailSignIn} className="space-y-4">
                <div>
                  <label htmlFor="admin-email" className="block text-xs font-medium text-[#8B95A7] mb-1.5">
                    Authorized email
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="you@domain.com"
                    className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="admin-password" className="text-xs font-medium text-[#8B95A7]">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('reset');
                        setError('');
                        setNotice('');
                      }}
                      className="text-xs text-[#2F7BFF] hover:text-[#4A8FFF] transition-colors cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder="Enter password"
                      className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 pr-11 text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-md text-[#8B95A7] hover:text-white transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <p role="alert" className="text-xs text-red-400 leading-relaxed">
                    {error}
                  </p>
                )}
                {notice && (
                  <p className="text-xs text-emerald-400 leading-relaxed">{notice}</p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full h-11 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] disabled:opacity-60 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  {busy ? 'Signing in...' : 'Sign In'}
                </button>
              </form>
            </>
          ) : (
            <form onSubmit={handlePasswordReset} className="space-y-4">
              <div>
                <label htmlFor="reset-email" className="block text-xs font-medium text-[#8B95A7] mb-1.5">
                  Admin email address
                </label>
                <input
                  id="reset-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder={BOOTSTRAPPED_ADMIN_EMAIL}
                  className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors"
                />
              </div>

              <p className="text-xs text-[#8B95A7] leading-relaxed">
                Password resets are handled exclusively by Firebase Authentication and require
                verified access to the registered email inbox.
              </p>

              {error && (
                <p role="alert" className="text-xs text-red-400 leading-relaxed">
                  {error}
                </p>
              )}
              {notice && (
                <p role="status" className="text-xs text-emerald-400 leading-relaxed">
                  {notice}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full h-11 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] disabled:opacity-60 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Mail className="w-4 h-4" />
                {busy ? 'Sending...' : 'Send Reset Link'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError('');
                  setNotice('');
                }}
                className="w-full h-9 text-xs font-medium text-[#8B95A7] hover:text-white transition-colors cursor-pointer"
              >
                Back to sign in
              </button>
            </form>
          )}
        </div>

        <div className="mt-6 text-center">
          <a
            href="/"
            className="text-xs text-[#8B95A7] hover:text-white transition-colors underline-offset-4 hover:underline"
          >
            Back to public portfolio
          </a>
        </div>
      </div>
    </div>
  );
}
