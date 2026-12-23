import { FormEvent, useEffect, useState } from 'react';
import { Eye, EyeOff, ExternalLink, X } from 'lucide-react';
import { PRESET_CATEGORIES, PortfolioVideo, VideoFormData } from '../types/video';
import { getVideoPlatformLabel, isSafeHttpUrl, parseVideoSource } from '../lib/videoUtils';

interface VideoFormModalProps {
  open: boolean;
  editingVideo: PortfolioVideo | null;
  onClose: () => void;
  onSubmit: (data: VideoFormData) => void;
}

const EMPTY_FORM: VideoFormData = {
  title: '',
  videoUrl: '',
  thumbnailUrl: '',
  category: 'Real Estate',
  description: '',
  status: 'visible',
};

export function VideoFormModal({ open, editingVideo, onClose, onSubmit }: VideoFormModalProps) {
  const [form, setForm] = useState<VideoFormData>(EMPTY_FORM);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingVideo) {
      setForm({
        title: editingVideo.title,
        videoUrl: editingVideo.videoUrl,
        thumbnailUrl: editingVideo.thumbnailUrl,
        category: editingVideo.category,
        description: editingVideo.description,
        status: editingVideo.status,
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setError('');
  }, [open, editingVideo]);

  if (!open) return null;

  const parsedPreview = parseVideoSource(form.videoUrl);
  const platformLabel = form.videoUrl.trim() ? getVideoPlatformLabel(form.videoUrl) : '';

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');

    if (!form.title.trim()) {
      setError('Video title is required.');
      return;
    }
    if (!form.videoUrl.trim() || !isSafeHttpUrl(form.videoUrl)) {
      setError('Enter a valid http:// or https:// video URL (Vimeo, YouTube, or direct MP4).');
      return;
    }
    if (form.thumbnailUrl.trim() && !isSafeHttpUrl(form.thumbnailUrl)) {
      setError('Thumbnail URL must start with http:// or https://.');
      return;
    }

    onSubmit({
      title: form.title.trim(),
      videoUrl: form.videoUrl.trim(),
      thumbnailUrl: form.thumbnailUrl.trim(),
      category: form.category.trim() || 'Edit',
      description: form.description.trim(),
      status: form.status,
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="video-modal-title"
    >
      <div className="w-full sm:max-w-[620px] max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-xl bg-[#0D1017] border border-[#1E2636] animate-panel-enter">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-[#1E2636] shrink-0">
          <div>
            <h2
              id="video-modal-title"
              className="text-base font-semibold text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {editingVideo ? 'Edit Video' : 'Add Video'}
            </h2>
            <p className="text-xs text-[#8B95A7] mt-0.5">
              {editingVideo
                ? 'Update details and visibility for this portfolio item.'
                : 'Add a Vimeo, YouTube, or direct video link to your portfolio.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 flex items-center justify-center rounded-lg text-[#8B95A7] hover:text-white hover:bg-[#121722] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="video-title" className="block text-xs font-medium text-[#8B95A7] mb-1.5">
                Video Title *
              </label>
              <input
                id="video-title"
                type="text"
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="e.g. Luxury Villa Tour"
                className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors"
              />
            </div>

            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="video-url" className="text-xs font-medium text-[#8B95A7]">
                  Video URL *
                </label>
                {platformLabel && (
                  <span className="text-xs text-[#2F7BFF] font-medium">{platformLabel}</span>
                )}
              </div>
              <input
                id="video-url"
                type="url"
                value={form.videoUrl}
                onChange={(e) => setForm((prev) => ({ ...prev, videoUrl: e.target.value }))}
                placeholder="https://player.vimeo.com/video/... or https://youtube.com/watch?v=..."
                className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors font-mono text-[13px]"
              />
            </div>

            <div>
              <label htmlFor="video-category" className="block text-xs font-medium text-[#8B95A7] mb-1.5">
                Category
              </label>
              <input
                id="video-category"
                list="editpeak-categories"
                value={form.category}
                onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                placeholder="Real Estate"
                className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors"
              />
              <datalist id="editpeak-categories">
                {PRESET_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
            </div>

            <div>
              <span className="block text-xs font-medium text-[#8B95A7] mb-1.5">
                Display Status
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#06070A] border border-[#1E2636] h-11">
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, status: 'visible' }))}
                  className={`rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    form.status === 'visible'
                      ? 'bg-[#2F7BFF] text-white'
                      : 'text-[#8B95A7] hover:text-white'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  Visible
                </button>
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, status: 'hidden' }))}
                  className={`rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    form.status === 'hidden'
                      ? 'bg-[#1E2636] text-white'
                      : 'text-[#8B95A7] hover:text-white'
                  }`}
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  Hidden
                </button>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="video-thumb" className="block text-xs font-medium text-[#8B95A7] mb-1.5">
                Thumbnail URL (optional)
              </label>
              <input
                id="video-thumb"
                type="url"
                value={form.thumbnailUrl}
                onChange={(e) => setForm((prev) => ({ ...prev, thumbnailUrl: e.target.value }))}
                placeholder="https://example.com/thumbnail.jpg"
                className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors font-mono text-[13px]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="video-desc" className="block text-xs font-medium text-[#8B95A7] mb-1.5">
                Short Description
              </label>
              <textarea
                id="video-desc"
                rows={3}
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Brief summary of the edit style, pacing, or deliverable."
                className="w-full rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 py-2.5 text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors resize-none"
              />
            </div>
          </div>

          {/* Live Embed Preview */}
          {parsedPreview && (
            <div className="pt-2">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-[#8B95A7]">Preview</span>
                {parsedPreview.kind === 'link' && (
                  <a
                    href={parsedPreview.hrefUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-[#2F7BFF] hover:underline"
                  >
                    Open link <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <div className="aspect-video w-full overflow-hidden rounded-lg border border-[#1E2636] bg-[#06070A]">
                {parsedPreview.kind === 'vimeo' || parsedPreview.kind === 'youtube' ? (
                  <iframe
                    src={parsedPreview.embedUrl}
                    title={form.title || 'Video preview'}
                    className="w-full h-full border-0"
                    allow="autoplay; fullscreen; picture-in-picture"
                    allowFullScreen
                  />
                ) : parsedPreview.kind === 'direct' ? (
                  <video
                    src={parsedPreview.srcUrl}
                    controls
                    playsInline
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
                    <p className="text-xs text-[#8B95A7]">
                      External link will display with your thumbnail on the public portfolio.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs text-red-400">
              {error}
            </p>
          )}

          {/* Actions */}
          <div className="pt-3 border-t border-[#1E2636] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-5 rounded-lg border border-[#1E2636] hover:bg-[#121722] text-sm font-medium text-[#D6DCE8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-11 px-5 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {editingVideo ? 'Save Changes' : 'Add Video'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
