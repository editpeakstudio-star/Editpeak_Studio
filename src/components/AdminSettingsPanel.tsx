import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { PortfolioVideo } from '../types/video';
import { changeAdminPassword } from '../lib/adminApi';
import { exportVideosAsJson, LegacyLocalVideo } from '../lib/legacyLocalStorage';

interface AdminSettingsPanelProps {
  userEmail: string | null;
  envPasswordLocked: boolean;
  videos: PortfolioVideo[];
  legacyVideos: LegacyLocalVideo[];
  onMigrateLegacy: () => Promise<void>;
  onClearLegacy: () => void;
  onSeedDefaults: () => Promise<void>;
  onImportJson: (fileContent: string) => Promise<void>;
}

const MIN_PASSWORD_LENGTH = 8;

export function AdminSettingsPanel({
  userEmail,
  envPasswordLocked,
  videos,
  legacyVideos,
  onMigrateLegacy,
  onClearLegacy,
  onSeedDefaults,
  onImportJson,
}: AdminSettingsPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');

  async function handleFileSelect(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const text = typeof reader.result === 'string' ? reader.result : '';
        await onImportJson(text);
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  }

  async function handleChangePassword(event: FormEvent) {
    event.preventDefault();
    setPwError('');
    setPwSuccess('');

    if (!currentPassword || !newPassword) {
      setPwError('Enter your current password and a new password.');
      return;
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setPwError(`New password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('New password and confirmation do not match.');
      return;
    }

    setPwBusy(true);
    try {
      const res = await changeAdminPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwSuccess(res.message || 'Password updated successfully.');
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Could not update password.');
    } finally {
      setPwBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1
          className="text-2xl font-bold tracking-tight text-white"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Settings &amp; Data
        </h1>
        <p className="mt-1 text-sm text-[#8B95A7]">
          Manage your admin password, backups, and portfolio data.
        </p>
      </div>

      {/* Change Password Card */}
      <div className="bg-[#0D1017] border border-[#1E2636] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1E2636] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#2F7BFF]" />
            <h2 className="text-sm font-semibold text-white" style={{ fontFamily: 'var(--font-display)' }}>
              Change Password
            </h2>
          </div>
          {userEmail && <span className="text-xs text-[#8B95A7] truncate">{userEmail}</span>}
        </div>

        <div className="p-5">
          {envPasswordLocked ? (
            <p className="text-xs text-[#8B95A7] leading-relaxed">
              The admin password is currently controlled by the{' '}
              <span className="font-mono text-[#D6DCE8]">ADMIN_PASSWORD</span> environment variable on
              your server. Update it in your hosting secrets panel to change your login password.
            </p>
          ) : (
            <form onSubmit={handleChangePassword} className="space-y-4 max-w-lg" noValidate>
              <div>
                <label
                  htmlFor="current-password"
                  className="block text-xs font-medium text-[#8B95A7] mb-1.5"
                >
                  Current Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#5C6678] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="current-password"
                    type={showPasswords ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => {
                      setCurrentPassword(e.target.value);
                      if (pwError) setPwError('');
                      if (pwSuccess) setPwSuccess('');
                    }}
                    placeholder="Enter current password"
                    className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] pl-10 pr-11 text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasswords((prev) => !prev)}
                    aria-label={showPasswords ? 'Hide passwords' : 'Show passwords'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-md text-[#8B95A7] hover:text-white transition-colors cursor-pointer"
                  >
                    {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="new-admin-password"
                    className="block text-xs font-medium text-[#8B95A7] mb-1.5"
                  >
                    New Password
                  </label>
                  <input
                    id="new-admin-password"
                    type={showPasswords ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (pwError) setPwError('');
                      if (pwSuccess) setPwSuccess('');
                    }}
                    placeholder={`Min ${MIN_PASSWORD_LENGTH} characters`}
                    className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors"
                  />
                </div>
                <div>
                  <label
                    htmlFor="confirm-admin-password"
                    className="block text-xs font-medium text-[#8B95A7] mb-1.5"
                  >
                    Confirm New Password
                  </label>
                  <input
                    id="confirm-admin-password"
                    type={showPasswords ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (pwError) setPwError('');
                      if (pwSuccess) setPwSuccess('');
                    }}
                    placeholder="Re-enter new password"
                    className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors"
                  />
                </div>
              </div>

              {pwError && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300 leading-relaxed"
                >
                  {pwError}
                </p>
              )}
              {pwSuccess && (
                <p
                  role="status"
                  className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300 flex items-center gap-2 leading-relaxed"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {pwSuccess}
                </p>
              )}

              <button
                type="submit"
                disabled={pwBusy}
                className="h-10 px-5 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] disabled:opacity-60 text-xs font-semibold text-white inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                {pwBusy ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <KeyRound className="w-3.5 h-3.5" />
                )}
                {pwBusy ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Legacy Migration + Backup */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#0D1017] border border-[#1E2636] rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-white">
              <Database className="w-4 h-4 text-[#2F7BFF]" />
              <h2 className="text-sm font-semibold" style={{ fontFamily: 'var(--font-display)' }}>
                LocalStorage Import
              </h2>
            </div>
            <p className="text-xs text-[#8B95A7] leading-relaxed">
              {legacyVideos.length > 0
                ? `Found ${legacyVideos.length} legacy video(s) saved in this browser. Import them safely into the server store without overwriting existing videos.`
                : 'No legacy browser LocalStorage videos detected.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={legacyVideos.length === 0 || busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onMigrateLegacy();
                } finally {
                  setBusy(false);
                }
              }}
              className="h-10 px-4 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] disabled:opacity-40 text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Import Legacy Videos
            </button>
            {legacyVideos.length > 0 && (
              <button
                type="button"
                onClick={onClearLegacy}
                className="h-10 px-4 rounded-lg border border-[#1E2636] hover:bg-[#121722] text-xs font-medium text-[#8B95A7] hover:text-white cursor-pointer"
              >
                Clear Local Copy
              </button>
            )}
          </div>
        </div>

        <div className="bg-[#0D1017] border border-[#1E2636] rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="text-sm font-semibold text-white" style={{ fontFamily: 'var(--font-display)' }}>
              Backup &amp; Starter Catalog
            </h2>
            <p className="text-xs text-[#8B95A7] leading-relaxed">
              Export your videos as JSON, import a backup into the backend store, or initialize
              empty collections with the original 8 videos, 4 services, and site copy.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => exportVideosAsJson(videos)}
              className="h-10 px-4 rounded-lg border border-[#1E2636] hover:bg-[#121722] text-xs font-medium text-[#D6DCE8] inline-flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="h-10 px-4 rounded-lg border border-[#1E2636] hover:bg-[#121722] text-xs font-medium text-[#D6DCE8] inline-flex items-center gap-2 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Import JSON
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onSeedDefaults();
                } finally {
                  setBusy(false);
                }
              }}
              className="h-10 px-4 rounded-lg border border-[#1E2636] hover:bg-[#121722] text-xs font-medium text-[#D6DCE8] inline-flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Seed Defaults
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileSelect}
              className="hidden"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
