import { FormEvent, useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { DEFAULT_SITE_CONTENT, SiteContentData } from '../types/video';

interface SiteContentEditorProps {
  initialContent: SiteContentData | null;
  onSave: (data: SiteContentData) => Promise<void>;
}

export function SiteContentEditor({ initialContent, onSave }: SiteContentEditorProps) {
  const [form, setForm] = useState<SiteContentData>(initialContent ?? DEFAULT_SITE_CONTENT);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setForm(initialContent ?? DEFAULT_SITE_CONTENT);
  }, [initialContent]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (!form.heroHeading.trim()) {
      setError('Hero heading is required.');
      return;
    }

    setSaving(true);
    try {
      await onSave(form);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update site content.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1
          className="text-2xl font-bold tracking-tight text-white"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Site Content
        </h1>
        <p className="mt-1 text-sm text-[#8B95A7]">
          Update hero copy, section descriptions, and contact details published on the main website.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-[#0D1017] border border-[#1E2636] rounded-xl p-5 sm:p-6 space-y-5"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#8B95A7] mb-1.5">Hero Eyebrow</label>
            <input
              type="text"
              maxLength={80}
              value={form.heroEyebrow}
              onChange={(e) => setForm((p) => ({ ...p, heroEyebrow: e.target.value }))}
              className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-sm text-white focus:border-[#2F7BFF] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#8B95A7] mb-1.5">
              Visibility Status
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#06070A] border border-[#1E2636] h-11">
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, status: 'visible' }))}
                className={`rounded-md text-xs font-medium cursor-pointer ${
                  form.status === 'visible' ? 'bg-[#2F7BFF] text-white' : 'text-[#8B95A7]'
                }`}
              >
                Published
              </button>
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, status: 'hidden' }))}
                className={`rounded-md text-xs font-medium cursor-pointer ${
                  form.status === 'hidden' ? 'bg-[#1E2636] text-white' : 'text-[#8B95A7]'
                }`}
              >
                Hidden
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#8B95A7] mb-1.5">
              Hero Heading *
            </label>
            <input
              type="text"
              maxLength={120}
              value={form.heroHeading}
              onChange={(e) => setForm((p) => ({ ...p, heroHeading: e.target.value }))}
              className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-sm text-white focus:border-[#2F7BFF] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#8B95A7] mb-1.5">
              Hero Italic Accent
            </label>
            <input
              type="text"
              maxLength={120}
              value={form.heroAccent}
              onChange={(e) => setForm((p) => ({ ...p, heroAccent: e.target.value }))}
              className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-sm text-white focus:border-[#2F7BFF] focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[#8B95A7] mb-1.5">Hero Subtext</label>
            <textarea
              rows={2}
              maxLength={400}
              value={form.heroText}
              onChange={(e) => setForm((p) => ({ ...p, heroText: e.target.value }))}
              className="w-full rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 py-2.5 text-sm text-white focus:border-[#2F7BFF] focus:outline-none resize-none"
            />
          </div>

          <div className="md:col-span-2 border-t border-[#1E2636] pt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#8B95A7] mb-1.5">
                Work Section Heading
              </label>
              <input
                type="text"
                maxLength={120}
                value={form.workHeading}
                onChange={(e) => setForm((p) => ({ ...p, workHeading: e.target.value }))}
                className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-sm text-white focus:border-[#2F7BFF] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#8B95A7] mb-1.5">
                Work Section Description
              </label>
              <input
                type="text"
                maxLength={400}
                value={form.workSubtext}
                onChange={(e) => setForm((p) => ({ ...p, workSubtext: e.target.value }))}
                className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-sm text-white focus:border-[#2F7BFF] focus:outline-none"
              />
            </div>
          </div>

          <div className="md:col-span-2 border-t border-[#1E2636] pt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#8B95A7] mb-1.5">
                Contact Email
              </label>
              <input
                type="email"
                maxLength={254}
                value={form.contactEmail}
                onChange={(e) => setForm((p) => ({ ...p, contactEmail: e.target.value }))}
                className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-sm text-white focus:border-[#2F7BFF] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#8B95A7] mb-1.5">
                Contact Phone / WhatsApp
              </label>
              <input
                type="text"
                maxLength={40}
                value={form.contactPhone}
                onChange={(e) => setForm((p) => ({ ...p, contactPhone: e.target.value }))}
                className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-sm text-white focus:border-[#2F7BFF] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#8B95A7] mb-1.5">
                Instagram URL
              </label>
              <input
                type="url"
                maxLength={500}
                value={form.instagramUrl}
                onChange={(e) => setForm((p) => ({ ...p, instagramUrl: e.target.value }))}
                className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-xs font-mono text-white focus:border-[#2F7BFF] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#8B95A7] mb-1.5">
                YouTube URL
              </label>
              <input
                type="url"
                maxLength={500}
                value={form.youtubeUrl}
                onChange={(e) => setForm((p) => ({ ...p, youtubeUrl: e.target.value }))}
                className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-xs font-mono text-white focus:border-[#2F7BFF] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {error && <p role="alert" className="text-xs text-red-400">{error}</p>}

        <div className="pt-4 border-t border-[#1E2636] flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="h-10 px-5 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] disabled:opacity-60 text-sm font-semibold text-white inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Publish Content Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
