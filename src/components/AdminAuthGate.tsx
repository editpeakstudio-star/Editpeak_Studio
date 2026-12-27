import { FormEvent, useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, Mail, RefreshCw } from 'lucide-react';
import { loginAdmin, setupInitialAdmin } from '../lib/adminApi';

interface AdminAuthGateProps {
  configured: boolean;
  loading: boolean;
  suggestedEmail: string | null;
  sessionExpired: boolean;
  initialError?: string;
  onAuthenticated: (email: string, envPasswordLocked: boolean) => void;
  onClearSessionExpired: () => void;
}

const MIN_PASSWORD_LENGTH = 8;

export function AdminAuthGate({
  configured,
  loading,
  suggestedEmail,
  sessionExpired,
  initialError = '',
  onAuthenticated,
  onClearSessionExpired,
}: AdminAuthGateProps) {
  const [email, setEmail] = useState(suggestedEmail || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (initialError) {
      setError(initialError);
    }
  }, [initialError]);

  useEffect(() => {
    if (!configured && suggestedEmail && !email) {
      setEmail(suggestedEmail);
    }
  }, [configured, suggestedEmail, email]);

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    setError('');
    onClearSessionExpired();

    const targetEmail = email.trim();
    if (!targetEmail || !password) {
      setError('Enter both your email and password.');
      return;
    }

    setBusy(true);
    try {
      const res = await loginAdmin(targetEmail, password);
      if (!res || typeof res.email !== 'string') {
        throw new Error('Unexpected login response from server.');
      }
      setPassword('');
      onAuthenticated(res.email, Boolean(res.envPasswordLocked));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid email or password.');
    } finally {
      setBusy(false);
    }
  }

  async function handleInitialSetup(event: FormEvent) {
    event.preventDefault();
    setError('');
    onClearSessionExpired();

    const targetEmail = (email.trim() || suggestedEmail || '').toLowerCase();
    if (!targetEmail || !targetEmail.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const res = await setupInitialAdmin(targetEmail, password);
      if (!res || typeof res.email !== 'string') {
        throw new Error('Unexpected setup response from server.');
      }
      setPassword('');
      setConfirmPassword('');
      onAuthenticated(res.email, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Setup failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#06070A] text-[#F4F6FA] flex items-center justify-center px-4">
        <div className="text-sm text-[#8B95A7] flex items-center gap-2.5">
          <RefreshCw className="w-4 h-4 animate-spin text-[#2F7BFF]" />
          Loading...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#06070A] text-[#F4F6FA] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-[400px] animate-panel-enter">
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
            {configured
              ? 'Sign in to manage your portfolio.'
              : 'One-time setup: choose your admin password.'}
          </p>
        </div>

        <div className="bg-[#0D1017] border border-[#1E2636] rounded-xl p-6">
          {sessionExpired && configured && (
            <div
              role="status"
              className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-300 leading-relaxed"
            >
              Session expired due to inactivity. Please log in again.
            </div>
          )}

          {configured ? (
            <form onSubmit={handleLogin} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="admin-email"
                  className="block text-xs font-medium text-[#8B95A7] mb-1.5"
                >
                  Email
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
                    placeholder="you@domain.com"
                    className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] pl-10 pr-3.5 text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-medium text-[#8B95A7] mb-1.5"
                >
                  Password
                </label>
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
                {busy ? 'Logging in...' : 'Login'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleInitialSetup} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="setup-email"
                  className="block text-xs font-medium text-[#8B95A7] mb-1.5"
                >
                  Admin Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#5C6678] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="setup-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder={suggestedEmail || 'editpeakstudio@gmail.com'}
                    className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] pl-10 pr-3.5 text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="setup-password"
                  className="block text-xs font-medium text-[#8B95A7] mb-1.5"
                >
                  Create Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#5C6678] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="setup-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={MIN_PASSWORD_LENGTH}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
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

              <div>
                <label
                  htmlFor="setup-confirm"
                  className="block text-xs font-medium text-[#8B95A7] mb-1.5"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#5C6678] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="setup-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="Re-enter password"
                    className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] pl-10 pr-3.5 text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <p className="text-xs text-[#8B95A7] leading-relaxed">
                This setup locks immediately after saving. Your password is stored as a salted
                scrypt hash on the server only.
              </p>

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
                {busy ? 'Setting up...' : 'Save Admin Password'}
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
