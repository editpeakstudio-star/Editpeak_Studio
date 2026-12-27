import { FormEvent, useState } from 'react';
import { Eye, EyeOff, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  PRESET_CATEGORIES,
  PortfolioProject,
  ProjectFormData,
} from '../types/video';
import { isSafeHttpUrl } from '../lib/videoUtils';

interface ProjectsManagerProps {
  projects: PortfolioProject[];
  onCreate: (data: ProjectFormData) => Promise<void>;
  onUpdate: (id: string, data: ProjectFormData) => Promise<void>;
  onToggleStatus: (project: PortfolioProject) => Promise<void>;
  onDelete: (project: PortfolioProject) => void;
}

const EMPTY_PROJECT: ProjectFormData = {
  title: '',
  client: '',
  category: 'Real Estate',
  description: '',
  videoUrl: '',
  thumbnailUrl: '',
  status: 'visible',
};

export function ProjectsManager({
  projects,
  onCreate,
  onUpdate,
  onToggleStatus,
  onDelete,
}: ProjectsManagerProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PortfolioProject | null>(null);
  const [form, setForm] = useState<ProjectFormData>(EMPTY_PROJECT);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function openNew() {
    setEditing(null);
    setForm(EMPTY_PROJECT);
    setError('');
    setModalOpen(true);
  }

  function openEdit(project: PortfolioProject) {
    setEditing(project);
    setForm({
      title: project.title,
      client: project.client,
      category: project.category,
      description: project.description,
      videoUrl: project.videoUrl,
      thumbnailUrl: project.thumbnailUrl,
      status: project.status,
    });
    setError('');
    setModalOpen(true);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');

    if (!form.title.trim()) {
      setError('Project title is required.');
      return;
    }
    if (form.videoUrl.trim() && !isSafeHttpUrl(form.videoUrl)) {
      setError('Project video URL must start with http:// or https://.');
      return;
    }
    if (form.thumbnailUrl.trim() && !isSafeHttpUrl(form.thumbnailUrl)) {
      setError('Thumbnail URL must start with http:// or https://.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await onUpdate(editing.id, form);
      } else {
        await onCreate(form);
      }
      setModalOpen(false);
      setEditing(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save project.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1
            className="text-2xl font-bold tracking-tight text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Portfolio Projects
          </h1>
          <p className="mt-1 text-sm text-[#8B95A7]">
            Manage structured client case studies stored securely in Cloud Firestore.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="h-10 px-4 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Project
        </button>
      </div>

      <div className="bg-[#0D1017] border border-[#1E2636] rounded-xl overflow-hidden">
        {projects.length === 0 ? (
          <div className="px-5 py-14 text-center space-y-3">
            <p className="text-sm text-[#8B95A7]">No portfolio projects created yet.</p>
            <button
              type="button"
              onClick={openNew}
              className="h-10 px-4 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] text-sm font-semibold text-white cursor-pointer"
            >
              Add First Project
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#1E2636]">
            {projects.map((project, idx) => (
              <div
                key={project.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center gap-4 hover:bg-[#121722]/60 transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <span className="text-xs font-mono tabular-nums text-[#8B95A7] pt-0.5 shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">{project.title}</p>
                    <p className="text-xs text-[#8B95A7] mt-0.5">
                      {project.client ? `${project.client} · ` : ''}
                      {project.category} ·{' '}
                      <span
                        className={
                          project.status === 'visible' ? 'text-emerald-400' : 'text-[#8B95A7]'
                        }
                      >
                        {project.status === 'visible' ? 'Visible' : 'Hidden'}
                      </span>
                    </p>
                    {project.description && (
                      <p className="text-xs text-[#5C6678] mt-1 line-clamp-2 max-w-2xl">
                        {project.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => void onToggleStatus(project)}
                    aria-label={project.status === 'visible' ? 'Hide project' : 'Show project'}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#1E2636] text-[#8B95A7] hover:text-white hover:bg-[#1A2130] transition-colors cursor-pointer"
                  >
                    {project.status === 'visible' ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(project)}
                    aria-label={`Edit ${project.title}`}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#1E2636] text-[#8B95A7] hover:text-white hover:bg-[#1A2130] transition-colors cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(project)}
                    aria-label={`Delete ${project.title}`}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#1E2636] text-[#8B95A7] hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 sm:p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-[560px] max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-xl bg-[#0D1017] border border-[#1E2636] animate-panel-enter">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#1E2636]">
              <h2 className="text-base font-semibold text-white" style={{ fontFamily: 'var(--font-display)' }}>
                {editing ? 'Edit Project' : 'Add Project'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-9 h-9 flex items-center justify-center rounded-lg text-[#8B95A7] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#8B95A7] mb-1.5">
                    Project Title *
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={form.title}
                    onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                    placeholder="e.g. Coastal Villa Launch Film"
                    className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-sm text-white focus:border-[#2F7BFF] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#8B95A7] mb-1.5">Client</label>
                  <input
                    type="text"
                    maxLength={120}
                    value={form.client}
                    onChange={(e) => setForm((prev) => ({ ...prev, client: e.target.value }))}
                    placeholder="Optional brand name"
                    className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-sm text-white focus:border-[#2F7BFF] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#8B95A7] mb-1.5">
                    Category
                  </label>
                  <input
                    list="project-categories"
                    maxLength={60}
                    value={form.category}
                    onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                    className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-sm text-white focus:border-[#2F7BFF] focus:outline-none"
                  />
                  <datalist id="project-categories">
                    {PRESET_CATEGORIES.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#8B95A7] mb-1.5">
                    Description
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1200}
                    value={form.description}
                    onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                    className="w-full rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 py-2.5 text-sm text-white focus:border-[#2F7BFF] focus:outline-none resize-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#8B95A7] mb-1.5">
                    Video URL (optional)
                  </label>
                  <input
                    type="url"
                    maxLength={1000}
                    value={form.videoUrl}
                    onChange={(e) => setForm((prev) => ({ ...prev, videoUrl: e.target.value }))}
                    placeholder="https://..."
                    className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-xs font-mono text-white focus:border-[#2F7BFF] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#8B95A7] mb-1.5">
                    Thumbnail URL (optional)
                  </label>
                  <input
                    type="url"
                    maxLength={1000}
                    value={form.thumbnailUrl}
                    onChange={(e) => setForm((prev) => ({ ...prev, thumbnailUrl: e.target.value }))}
                    placeholder="https://..."
                    className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-xs font-mono text-white focus:border-[#2F7BFF] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <span className="block text-xs font-medium text-[#8B95A7] mb-1.5">
                    Display Status
                  </span>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#06070A] border border-[#1E2636] h-11 max-w-xs">
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, status: 'visible' }))}
                      className={`rounded-md text-xs font-medium cursor-pointer ${
                        form.status === 'visible' ? 'bg-[#2F7BFF] text-white' : 'text-[#8B95A7]'
                      }`}
                    >
                      Visible
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, status: 'hidden' }))}
                      className={`rounded-md text-xs font-medium cursor-pointer ${
                        form.status === 'hidden' ? 'bg-[#1E2636] text-white' : 'text-[#8B95A7]'
                      }`}
                    >
                      Hidden
                    </button>
                  </div>
                </div>
              </div>

              {error && <p role="alert" className="text-xs text-red-400">{error}</p>}

              <div className="pt-3 border-t border-[#1E2636] flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 px-4 rounded-lg border border-[#1E2636] text-sm text-[#D6DCE8] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-10 px-5 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] disabled:opacity-60 text-sm font-semibold text-white cursor-pointer"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
