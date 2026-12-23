import { FormEvent, useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, RotateCcw, ShieldAlert } from 'lucide-react';
import { clearLocalLock, hasLocalLock, setLocalLock, verifyLocalLock } from '../lib/localLock';

interface AdminAccessGateProps {
  onUnlock: () => void;
}

export function AdminAccessGate({ onUnlock }: AdminAccessGateProps) {
  const [lockExists, setLockExists] = useState<boolean>(() => hasLocalLock());
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showResetPrompt, setShowResetPrompt] = useState(false);

  async function handleUnlockSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (!password) {
      setError('Enter your local passcode to open the workspace.');
      return;
    }

    setBusy(true);
    try {
      const ok = await verifyLocalLock(password);
      if (!ok) {
        setError('Passcode does not match the lock saved in this browser.');
        return;
      }
      setPassword('');
      onUnlock();
    } catch {
      setError('Browser cryptography is unavailable in this context.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSetupSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (password.length < 4) {
      setError('Choose a local passcode of at least 4 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passcodes do not match.');
      return;
    }

    setBusy(true);
    try {
      await setLocalLock(password);
      setPassword('');
      setConfirmPassword('');
      setLockExists(true);
      onUnlock();
    } catch {
      setError('Could not save the local browser lock.');
    } finally {
      setBusy(false);
    }
  }

  function handleResetLock() {
    clearLocalLock();
    setLockExists(false);
    setPassword('');
    setConfirmPassword('');
    setError('');
    setShowResetPrompt(false);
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
            {lockExists
              ? 'Enter your local browser passcode to manage portfolio videos.'
              : 'Create a local browser passcode to lock this workspace on this device.'}
          </p>
        </div>

        {/* Access Card */}
        <div className="bg-[#0D1017] border border-[#1E2636] rounded-xl p-6">
          {lockExists ? (
            <form onSubmit={handleUnlockSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-passcode"
                  className="block text-xs font-medium text-[#8B95A7] mb-2"
                >
                  Admin passcode
                </label>
                <div className="relative">
                  <input
                    id="admin-passcode"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="Enter passcode"
                    className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 pr-11 text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide passcode' : 'Show passcode'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-md text-[#8B95A7] hover:text-white transition-colors"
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

              <button
                type="submit"
                disabled={busy}
                className="w-full h-11 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] disabled:opacity-60 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                {busy ? 'Checking...' : 'Open Admin Panel'}
              </button>

              {!showResetPrompt ? (
                <button
                  type="button"
                  onClick={() => setShowResetPrompt(true)}
                  className="w-full pt-1 text-xs text-[#8B95A7] hover:text-white transition-colors cursor-pointer"
                >
                  Forgot local passcode? Reset browser lock
                </button>
              ) : (
                <div className="pt-3 border-t border-[#1E2636] space-y-2.5">
                  <p className="text-xs text-[#8B95A7] leading-relaxed">
                    Clearing the local lock removes the saved passcode hash from this browser. Your
                    portfolio video list remains saved in LocalStorage.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleResetLock}
                      className="flex-1 h-9 rounded-lg bg-[#121722] hover:bg-[#1A2130] border border-[#2A354B] text-xs font-medium text-white flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Clear lock
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowResetPrompt(false)}
                      className="flex-1 h-9 rounded-lg text-xs font-medium text-[#8B95A7] hover:text-white transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </form>
          ) : (
            <form onSubmit={handleSetupSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="setup-passcode"
                  className="block text-xs font-medium text-[#8B95A7] mb-2"
                >
                  Create local passcode
                </label>
                <div className="relative">
                  <input
                    id="setup-passcode"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="At least 4 characters"
                    className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 pr-11 text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide passcode' : 'Show passcode'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-md text-[#8B95A7] hover:text-white transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="confirm-passcode"
                  className="block text-xs font-medium text-[#8B95A7] mb-2"
                >
                  Confirm passcode
                </label>
                <input
                  id="confirm-passcode"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Re-enter passcode"
                  className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors"
                />
              </div>

              {error && (
                <p role="alert" className="text-xs text-red-400 leading-relaxed">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full h-11 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] disabled:opacity-60 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                {busy ? 'Saving...' : 'Set Local Lock & Enter'}
              </button>
            </form>
          )}
        </div>

        {/* Honest client-side limitation notice */}
        <div className="mt-4 rounded-xl border border-[#1E2636] bg-[#0D1017]/60 p-4 flex items-start gap-3">
          <ShieldAlert className="w-4 h-4 text-[#2F7BFF] shrink-0 mt-0.5" />
          <div className="text-xs text-[#8B95A7] leading-relaxed space-y-1">
            <p className="font-medium text-[#D6DCE8]">Client-side access notice</p>
            <p>
              This workspace stores data in browser LocalStorage with no Firebase or backend
              server. No admin password is hardcoded in the app, and this local lock is for
              convenience only — it does not provide real security against anyone with access to
              this browser or its dev tools. For production protection, connect server-side
              authentication.
            </p>
          </div>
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
