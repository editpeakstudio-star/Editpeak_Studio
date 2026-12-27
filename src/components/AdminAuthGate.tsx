import { FormEvent, useEffect, useState } from 'react';
import {
  applyActionCode,
  confirmPasswordReset,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  User,
  verifyPasswordResetCode,
} from 'firebase/auth';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import {
  auth,
  AUTH_ACTION_CODE_SETTINGS,
  BOOTSTRAPPED_ADMIN_EMAIL,
  PRODUCTION_ADMIN_URL,
} from '../lib/firebase';

type AuthGateMode = 'signin' | 'reset' | 'confirm-reset' | 'verify-action';

interface AdminAuthGateProps {
  currentUser: User | null;
  authStatus: 'loading' | 'signed-out' | 'unverified' | 'unauthorized' | 'authorized';
  authBlockReason: 'unauthorized-email' | 'password-required' | null;
  sessionExpired: boolean;
  onClearSessionExpired: () => void;
  onRefreshUser: () => Promise<void>;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

function getAuthErrorCode(error: unknown): string {
  return typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code?: unknown }).code)
    : '';
}

function mapFirebaseAuthError(error: unknown, context: 'signin' | 'reset' | 'action' = 'signin'): string {
  const code = getAuthErrorCode(error);

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
      return 'Incorrect email address or password. Please try again.';
    case 'auth/user-not-found':
      return context === 'reset'
        ? 'No Email/Password account exists for that email address in Firebase Authentication.'
        : 'Incorrect email address or password. Please try again.';
    case 'auth/user-disabled':
      return 'This account has been disabled in Firebase Authentication.';
    case 'auth/invalid-email':
    case 'auth/missing-email':
      return 'Enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes before trying again.';
    case 'auth/network-request-failed':
      return 'Network request failed. Check your internet connection and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password authentication is disabled in Firebase Console (Authentication → Sign-in method → Email/Password).';
    case 'auth/unauthorized-domain':
      return 'This domain is not in Firebase Authorized Domains (Authentication → Settings → Authorized domains).';
    case 'auth/unauthorized-continue-uri':
    case 'auth/invalid-continue-uri':
    case 'auth/missing-continue-uri':
      return `The password reset redirect URL (${PRODUCTION_ADMIN_URL}) is not authorized in Firebase Console.`;
    case 'auth/expired-action-code':
      return 'This link has expired. Request a new password reset or verification email.';
    case 'auth/invalid-action-code':
      return 'This link is invalid or has already been used. Request a new email.';
    case 'auth/weak-password':
      return `Choose a stronger password (at least ${MIN_PASSWORD_LENGTH} characters).`;
    case 'auth/quota-exceeded':
      return 'Email sending quota was temporarily exceeded. Please try again later.';
    default:
      return error instanceof Error
        ? error.message
        : 'Authentication request failed. Please try again.';
  }
}

export function AdminAuthGate({
  currentUser,
  authStatus,
  authBlockReason,
  sessionExpired,
  onClearSessionExpired,
  onRefreshUser,
}: AdminAuthGateProps) {
  const [mode, setMode] = useState<AuthGateMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [actionCode, setActionCode] = useState<string | null>(null);
  const [actionEmail, setActionEmail] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionValid, setActionValid] = useState(false);
  const [actionSuccess, setActionSuccess] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  // Handle Firebase email action links directly on /admin (?mode=resetPassword|verifyEmail&oobCode=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const linkMode = params.get('mode');
    const oobCode = params.get('oobCode');

    if (!linkMode || !oobCode) return;

    // Immediately strip sensitive action codes from the browser address bar/history.
    window.history.replaceState({}, document.title, window.location.pathname);

    if (linkMode === 'resetPassword') {
      setMode('confirm-reset');
      setActionCode(oobCode);
      setActionLoading(true);
      setActionValid(false);
      setError('');
      setNotice('');
      setActionSuccess('');

      verifyPasswordResetCode(auth, oobCode)
        .then((resolvedEmail) => {
          setActionEmail(resolvedEmail);
          setEmail(resolvedEmail);
          setActionValid(true);
        })
        .catch((err) => {
          setActionValid(false);
          setError(mapFirebaseAuthError(err, 'action'));
        })
        .finally(() => {
          setActionLoading(false);
        });
      return;
    }

    if (linkMode === 'verifyEmail') {
      setMode('verify-action');
      setActionLoading(true);
      setActionValid(false);
      setError('');
      setNotice('');
      setActionSuccess('');

      applyActionCode(auth, oobCode)
        .then(async () => {
          setActionValid(true);
          setActionSuccess('Your email address has been verified. You can now sign in with your email and password.');
          if (auth.currentUser) {
            await onRefreshUser();
          }
        })
        .catch((err) => {
          setActionValid(false);
          setError(mapFirebaseAuthError(err, 'action'));
        })
        .finally(() => {
          setActionLoading(false);
        });
    }
  }, [onRefreshUser]);

  async function handleEmailSignIn(event: FormEvent) {
    event.preventDefault();
    setError('');
    setNotice('');
    onClearSessionExpired();

    const targetEmail = email.trim();
    if (!targetEmail || !EMAIL_PATTERN.test(targetEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }

    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, targetEmail, password);
      setPassword('');
    } catch (err) {
      setError(mapFirebaseAuthError(err, 'signin'));
    } finally {
      setBusy(false);
    }
  }

  async function handlePasswordReset(event: FormEvent) {
    event.preventDefault();
    setError('');
    setNotice('');
    onClearSessionExpired();

    const targetEmail = email.trim();
    if (!targetEmail || !EMAIL_PATTERN.test(targetEmail)) {
      setError('Enter a valid email address.');
      return;
    }

    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, targetEmail, AUTH_ACTION_CODE_SETTINGS);
      setNotice(
        `Firebase accepted the password reset request for ${targetEmail}. Check your Inbox and Spam/Junk folder within a few minutes. Note: if no email arrives, verify that this account exists with Email/Password sign-in enabled in Firebase Console (Authentication → Users).`
      );
    } catch (err) {
      // Never pretend an email was sent when Firebase reports an error.
      setError(mapFirebaseAuthError(err, 'reset'));
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmPasswordReset(event: FormEvent) {
    event.preventDefault();
    setError('');
    setNotice('');

    if (!actionCode || !actionValid) {
      setError('This reset link is invalid or expired. Request a new password reset email.');
      return;
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      await confirmPasswordReset(auth, actionCode, newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setActionCode(null);
      setActionValid(false);
      setActionSuccess(
        'Your password has been updated. Sign in with your email address and new password.'
      );
    } catch (err) {
      setError(mapFirebaseAuthError(err, 'action'));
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
      await sendEmailVerification(currentUser, AUTH_ACTION_CODE_SETTINGS);
      setNotice(
        `Verification link sent to ${currentUser.email}. Open the link in your inbox (check Spam/Junk too), then click Refresh Status.`
      );
    } catch (err) {
      setError(mapFirebaseAuthError(err, 'action'));
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setError('');
    setNotice('');
    setPassword('');
    await signOut(auth);
  }

  function switchMode(nextMode: AuthGateMode) {
    setMode(nextMode);
    setError('');
    setNotice('');
    setActionSuccess('');
    onClearSessionExpired();
  }

  if (authStatus === 'loading' && mode !== 'confirm-reset' && mode !== 'verify-action') {
    return (
      <div className="min-h-screen bg-[#06070A] text-[#F4F6FA] flex items-center justify-center px-4">
        <div className="text-sm text-[#8B95A7] flex items-center gap-2.5">
          <RefreshCw className="w-4 h-4 animate-spin text-[#2F7BFF]" />
          Verifying authentication session...
        </div>
      </div>
    );
  }

  // Signed in with Email/Password, but email not verified — strictly block admin access!
  if (authStatus === 'unverified' && currentUser && mode !== 'verify-action') {
    return (
      <div className="min-h-screen bg-[#06070A] text-[#F4F6FA] flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-[440px] bg-[#0D1017] border border-[#1E2636] rounded-xl p-6 space-y-5 animate-panel-enter">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#121722] border border-[#1E2636] flex items-center justify-center text-[#2F7BFF] shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h1
                className="text-lg font-bold text-white"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Email Verification Required
              </h1>
              <p className="text-xs text-[#8B95A7] mt-1 leading-relaxed">
                Signed in as <span className="text-white font-medium">{currentUser.email}</span>.
                Both the Admin Panel and Firestore Security Rules block access until your email
                address is verified.
              </p>
            </div>
          </div>

          {notice && (
            <p role="status" className="text-xs text-emerald-400 leading-relaxed">
              {notice}
            </p>
          )}
          {error && (
            <p role="alert" className="text-xs text-red-400 leading-relaxed">
              {error}
            </p>
          )}

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={handleResendVerification}
              className="w-full h-11 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] disabled:opacity-60 text-sm font-semibold text-white transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {busy ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
              {busy ? 'Sending...' : 'Send Verification Email'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setError('');
                setBusy(true);
                try {
                  await onRefreshUser();
                } catch (err) {
                  setError(mapFirebaseAuthError(err, 'action'));
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full h-11 rounded-lg border border-[#1E2636] hover:bg-[#121722] disabled:opacity-60 text-sm font-medium text-[#D6DCE8] transition-colors cursor-pointer"
            >
              Refresh Verification Status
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

  // Signed in, but either using a non-password provider (e.g. cached Google session) or not an authorized admin.
  if (
    authStatus === 'unauthorized' &&
    currentUser &&
    mode !== 'confirm-reset' &&
    mode !== 'verify-action'
  ) {
    const isPasswordRequired = authBlockReason === 'password-required';
    return (
      <div className="min-h-screen bg-[#06070A] text-[#F4F6FA] flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-[440px] bg-[#0D1017] border border-[#1E2636] rounded-xl p-6 space-y-5 animate-panel-enter">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400 shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h1
                className="text-lg font-bold text-white"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {isPasswordRequired ? 'Email & Password Sign-In Required' : 'Unauthorized Account'}
              </h1>
              <p className="text-xs text-[#8B95A7] mt-1 leading-relaxed">
                {isPasswordRequired ? (
                  <>
                    This Admin Panel only accepts Email and Password authentication. You are
                    currently signed in as{' '}
                    <span className="text-white font-medium">{currentUser.email}</span> using a
                    different sign-in method. Sign out and log in with your authorized email and
                    password.
                  </>
                ) : (
                  <>
                    <span className="text-white font-medium">{currentUser.email}</span> is not
                    authorized to access the EditPeak Studio Admin Panel. Only the verified owner
                    account or a UID listed in{' '}
                    <span className="font-mono text-[#D6DCE8]">/admins</span> is permitted.
                  </>
                )}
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
              {isPasswordRequired ? 'Sign Out & Use Email Login' : 'Sign Out & Switch Account'}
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

  const headerSubtitle =
    mode === 'signin'
      ? 'Sign in with your authorized email and password.'
      : mode === 'reset'
        ? 'Request a Firebase password reset link via email.'
        : mode === 'confirm-reset'
          ? 'Set a new password for your admin account.'
          : 'Verifying your email address.';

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
          <p className="mt-2 text-sm text-[#8B95A7]">{headerSubtitle}</p>
        </div>

        {/* Auth Card */}
        <div className="bg-[#0D1017] border border-[#1E2636] rounded-xl p-6 space-y-5">
          {sessionExpired && mode === 'signin' && (
            <div
              role="status"
              className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-300 leading-relaxed"
            >
              Your admin session expired after 30 minutes of inactivity. Sign in again to continue.
            </div>
          )}

          {mode === 'signin' && (
            <form onSubmit={handleEmailSignIn} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="admin-email"
                  className="block text-xs font-medium text-[#8B95A7] mb-1.5"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#5C6678] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder={BOOTSTRAPPED_ADMIN_EMAIL}
                    className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] pl-10 pr-3.5 text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="admin-password" className="text-xs font-medium text-[#8B95A7]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => switchMode('reset')}
                    className="text-xs text-[#2F7BFF] hover:text-[#4A8FFF] transition-colors cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#5C6678] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="Enter password"
                    className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] pl-10 pr-11 text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors"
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
                <p
                  role="alert"
                  className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300 leading-relaxed"
                >
                  {error}
                </p>
              )}
              {notice && (
                <p
                  role="status"
                  className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300 leading-relaxed"
                >
                  {notice}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full h-11 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] disabled:opacity-60 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {busy ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <KeyRound className="w-4 h-4" />
                )}
                {busy ? 'Signing in...' : 'Login'}
              </button>
            </form>
          )}

          {mode === 'reset' && (
            <form onSubmit={handlePasswordReset} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="reset-email"
                  className="block text-xs font-medium text-[#8B95A7] mb-1.5"
                >
                  Authorized Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#5C6678] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reset-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError('');
                      if (notice) setNotice('');
                    }}
                    placeholder={BOOTSTRAPPED_ADMIN_EMAIL}
                    className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] pl-10 pr-3.5 text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <p className="text-xs text-[#8B95A7] leading-relaxed">
                Password reset links are sent exclusively by Firebase Authentication and return to{' '}
                <span className="font-mono text-[#D6DCE8] break-all">{PRODUCTION_ADMIN_URL}</span>.
              </p>

              {error && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300 leading-relaxed"
                >
                  {error}
                </p>
              )}
              {notice && (
                <p
                  role="status"
                  className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300 leading-relaxed"
                >
                  {notice}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full h-11 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] disabled:opacity-60 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {busy ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Mail className="w-4 h-4" />
                )}
                {busy ? 'Sending Reset Link...' : 'Send Password Reset Email'}
              </button>

              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="w-full h-9 text-xs font-medium text-[#8B95A7] hover:text-white transition-colors cursor-pointer"
              >
                Back to login
              </button>
            </form>
          )}

          {mode === 'confirm-reset' && (
            <div className="space-y-4">
              {actionLoading ? (
                <div className="py-6 text-center text-sm text-[#8B95A7] flex items-center justify-center gap-2.5">
                  <RefreshCw className="w-4 h-4 animate-spin text-[#2F7BFF]" />
                  Validating password reset link...
                </div>
              ) : actionSuccess ? (
                <div className="space-y-4">
                  <div className="flex items-start gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-emerald-300 leading-relaxed">{actionSuccess}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="w-full h-11 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Return to Login
                  </button>
                </div>
              ) : !actionValid ? (
                <div className="space-y-4">
                  <div className="flex items-start gap-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3.5">
                    <ShieldAlert className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                    <p role="alert" className="text-xs text-red-300 leading-relaxed">
                      {error || 'This password reset link is invalid or has expired.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchMode('reset')}
                    className="w-full h-11 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Request New Reset Link
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="w-full h-9 text-xs font-medium text-[#8B95A7] hover:text-white transition-colors cursor-pointer"
                  >
                    Back to login
                  </button>
                </div>
              ) : (
                <form onSubmit={handleConfirmPasswordReset} className="space-y-4" noValidate>
                  {actionEmail && (
                    <p className="text-xs text-[#8B95A7]">
                      Resetting password for{' '}
                      <span className="text-white font-medium">{actionEmail}</span>
                    </p>
                  )}

                  <div>
                    <label
                      htmlFor="new-password"
                      className="block text-xs font-medium text-[#8B95A7] mb-1.5"
                    >
                      New Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#5C6678] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="new-password"
                        type={showNewPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        minLength={MIN_PASSWORD_LENGTH}
                        value={newPassword}
                        onChange={(e) => {
                          setNewPassword(e.target.value);
                          if (error) setError('');
                        }}
                        placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
                        className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] pl-10 pr-11 text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-md text-[#8B95A7] hover:text-white transition-colors cursor-pointer"
                      >
                        {showNewPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="confirm-password"
                      className="block text-xs font-medium text-[#8B95A7] mb-1.5"
                    >
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#5C6678] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="confirm-password"
                        type={showNewPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (error) setError('');
                        }}
                        placeholder="Re-enter new password"
                        className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] pl-10 pr-3.5 text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors"
                      />
                    </div>
                  </div>

                  {error && (
                    <p
                      role="alert"
                      className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300 leading-relaxed"
                    >
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full h-11 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] disabled:opacity-60 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {busy ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <KeyRound className="w-4 h-4" />
                    )}
                    {busy ? 'Updating Password...' : 'Save New Password'}
                  </button>
                </form>
              )}
            </div>
          )}

          {mode === 'verify-action' && (
            <div className="space-y-4">
              {actionLoading ? (
                <div className="py-6 text-center text-sm text-[#8B95A7] flex items-center justify-center gap-2.5">
                  <RefreshCw className="w-4 h-4 animate-spin text-[#2F7BFF]" />
                  Verifying email link...
                </div>
              ) : actionValid ? (
                <div className="space-y-4">
                  <div className="flex items-start gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-emerald-300 leading-relaxed">{actionSuccess}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="w-full h-11 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Continue to Login
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-start gap-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3.5">
                    <ShieldAlert className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                    <p role="alert" className="text-xs text-red-300 leading-relaxed">
                      {error || 'This email verification link is invalid or has expired.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="w-full h-11 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Back to Login
                  </button>
                </div>
              )}
            </div>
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
