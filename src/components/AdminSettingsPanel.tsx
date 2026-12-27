import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import {
  Database,
  Download,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import { AdminRecord, PortfolioVideo } from '../types/video';
import { BOOTSTRAPPED_ADMIN_EMAIL, FIREBASE_PROJECT_ID, FIRESTORE_DATABASE_ID } from '../lib/firebase';
import { exportVideosAsJson, LegacyLocalVideo } from '../lib/legacyLocalStorage';

interface AdminSettingsPanelProps {
  userEmail: string | null;
  isPrimaryAdmin: boolean;
  videos: PortfolioVideo[];
  admins: AdminRecord[];
  legacyVideos: LegacyLocalVideo[];
  onMigrateLegacy: () => Promise<void>;
  onClearLegacy: () => void;
  onSeedDefaults: () => Promise<void>;
  onImportJson: (fileContent: string) => Promise<void>;
  onAddAdmin: (uid: string, email: string) => Promise<void>;
  onRemoveAdmin: (uid: string) => Promise<void>;
}

export function AdminSettingsPanel({
  userEmail,
  isPrimaryAdmin,
  videos,
  admins,
  legacyVideos,
  onMigrateLegacy,
  onClearLegacy,
  onSeedDefaults,
  onImportJson,
  onAddAdmin,
  onRemoveAdmin,
}: AdminSettingsPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [newUid, setNewUid] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [adminError, setAdminError] = useState('');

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

  async function handleAddAdminSubmit(event: FormEvent) {
    event.preventDefault();
    setAdminError('');
    setBusy(true);
    try {
      await onAddAdmin(newUid, newEmail);
      setNewUid('');
      setNewEmail('');
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Failed to add admin.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1
          className="text-2xl font-bold tracking-tight text-white"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Data &amp; Security
        </h1>
        <p className="mt-1 text-sm text-[#8B95A7]">
          Connected to Firebase project{' '}
          <span className="font-mono text-[#D6DCE8]">{FIREBASE_PROJECT_ID}</span>.
        </p>
      </div>

      {/* Legacy Migration + Initial Seed */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#0D1017] border border-[#1E2636] rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-white">
              <Database className="w-4 h-4 text-[#2F7BFF]" />
              <h2 className="text-sm font-semibold" style={{ fontFamily: 'var(--font-display)' }}>
                LocalStorage → Firestore Migration
              </h2>
            </div>
            <p className="text-xs text-[#8B95A7] leading-relaxed">
              {legacyVideos.length > 0
                ? `Found ${legacyVideos.length} legacy video(s) in this browser's LocalStorage. Migrate them safely into Cloud Firestore without overwriting existing cloud entries.`
                : 'No legacy LocalStorage videos detected on this browser.'}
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
              Migrate to Firestore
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
              Export your Firestore videos as JSON, import a backup into Firestore, or initialize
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

      {/* Authorized Administrators */}
      <div className="bg-[#0D1017] border border-[#1E2636] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1E2636] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#2F7BFF]" />
            <h2 className="text-sm font-semibold text-white" style={{ fontFamily: 'var(--font-display)' }}>
              Authorized Administrators
            </h2>
          </div>
          <span className="text-xs font-mono text-[#8B95A7] truncate">
            {FIRESTORE_DATABASE_ID.slice(0, 22)}...
          </span>
        </div>

        <div className="divide-y divide-[#1E2636]">
          <div className="px-5 py-3.5 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-white">{BOOTSTRAPPED_ADMIN_EMAIL}</p>
              <p className="text-xs text-[#8B95A7]">Primary bootstrapped owner (verified email required)</p>
            </div>
            <span className="text-xs text-emerald-400 font-medium whitespace-nowrap">Owner</span>
          </div>

          {admins.map((admin) => (
            <div key={admin.uid} className="px-5 py-3.5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-medium text-white truncate">{admin.email}</p>
                <p className="text-xs font-mono text-[#8B95A7] truncate">UID: {admin.uid}</p>
              </div>
              {isPrimaryAdmin && (
                <button
                  type="button"
                  onClick={() => void onRemoveAdmin(admin.uid)}
                  aria-label={`Remove ${admin.email}`}
                  className="w-8 h-8 flex items-center justify-center rounded-lg text-[#8B95A7] hover:text-red-400 hover:bg-red-500/10 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>

        {isPrimaryAdmin ? (
          <form
            onSubmit={handleAddAdminSubmit}
            className="p-5 border-t border-[#1E2636] bg-[#06070A]/40 space-y-3"
          >
            <p className="text-xs text-[#8B95A7]">
              Add another verified administrator by Firebase Auth UID and email. Only{' '}
              <span className="text-white">{userEmail}</span> can modify{' '}
              <span className="font-mono">/admins</span>.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                placeholder="Firebase Auth UID"
                value={newUid}
                onChange={(e) => setNewUid(e.target.value)}
                className="h-10 rounded-lg bg-[#06070A] border border-[#1E2636] px-3 text-xs font-mono text-white focus:border-[#2F7BFF] focus:outline-none"
              />
              <input
                type="email"
                placeholder="admin@domain.com"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="h-10 rounded-lg bg-[#06070A] border border-[#1E2636] px-3 text-xs text-white focus:border-[#2F7BFF] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="h-10 px-4 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] disabled:opacity-60 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Grant Admin
              </button>
            </div>
            {adminError && <p role="alert" className="text-xs text-red-400">{adminError}</p>}
          </form>
        ) : (
          <div className="px-5 py-3 border-t border-[#1E2636] text-xs text-[#8B95A7]">
            Only the primary bootstrapped owner can add or remove admin UIDs.
          </div>
        )}
      </div>
    </div>
  );
}
