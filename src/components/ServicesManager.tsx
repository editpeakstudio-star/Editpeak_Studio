import { FormEvent, useState } from 'react';
import { Eye, EyeOff, Pencil, Plus, Trash2, X } from 'lucide-react';
import { ServiceFormData, StudioService } from '../types/video';

interface ServicesManagerProps {
  services: StudioService[];
  onCreate: (data: ServiceFormData) => Promise<void>;
  onUpdate: (id: string, data: ServiceFormData) => Promise<void>;
  onToggleStatus: (service: StudioService) => Promise<void>;
  onDelete: (service: StudioService) => void;
}

const EMPTY_SERVICE: ServiceFormData = {
  title: '',
  description: '',
  status: 'visible',
};

export function ServicesManager({
  services,
  onCreate,
  onUpdate,
  onToggleStatus,
  onDelete,
}: ServicesManagerProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StudioService | null>(null);
  const [form, setForm] = useState<ServiceFormData>(EMPTY_SERVICE);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function openNew() {
    setEditing(null);
    setForm(EMPTY_SERVICE);
    setError('');
    setModalOpen(true);
  }

  function openEdit(service: StudioService) {
    setEditing(service);
    setForm({
      title: service.title,
      description: service.description,
      status: service.status,
    });
    setError('');
    setModalOpen(true);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (!form.title.trim()) {
      setError('Service title is required.');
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
      setError(err instanceof Error ? err.message : 'Failed to save service.');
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
            Services
          </h1>
          <p className="mt-1 text-sm text-[#8B95A7]">
            Manage the offerings shown in the public &ldquo;What We Do&rdquo; section.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="h-10 px-4 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Service
        </button>
      </div>

      <div className="bg-[#0D1017] border border-[#1E2636] rounded-xl overflow-hidden">
        {services.length === 0 ? (
          <div className="px-5 py-14 text-center space-y-3">
            <p className="text-sm text-[#8B95A7]">
              No services stored in Firestore yet. Add one or seed the 4 default offerings from Data
              &amp; Security.
            </p>
            <button
              type="button"
              onClick={openNew}
              className="h-10 px-4 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] text-sm font-semibold text-white cursor-pointer"
            >
              Add Service
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#1E2636]">
            {services.map((svc, idx) => (
              <div
                key={svc.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center gap-4 hover:bg-[#121722]/60 transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <span className="text-xs font-mono tabular-nums text-[#8B95A7] pt-0.5 shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">{svc.title}</p>
                    <p className="text-xs text-[#8B95A7] mt-0.5">
                      {svc.description || 'No description'} ·{' '}
                      <span
                        className={
                          svc.status === 'visible' ? 'text-emerald-400' : 'text-[#8B95A7]'
                        }
                      >
                        {svc.status === 'visible' ? 'Visible' : 'Hidden'}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => void onToggleStatus(svc)}
                    aria-label={svc.status === 'visible' ? 'Hide service' : 'Show service'}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#1E2636] text-[#8B95A7] hover:text-white hover:bg-[#1A2130] transition-colors cursor-pointer"
                  >
                    {svc.status === 'visible' ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(svc)}
                    aria-label={`Edit ${svc.title}`}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#1E2636] text-[#8B95A7] hover:text-white hover:bg-[#1A2130] transition-colors cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(svc)}
                    aria-label={`Delete ${svc.title}`}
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
          <div className="w-full sm:max-w-[480px] rounded-t-2xl sm:rounded-xl bg-[#0D1017] border border-[#1E2636] animate-panel-enter">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#1E2636]">
              <h2 className="text-base font-semibold text-white" style={{ fontFamily: 'var(--font-display)' }}>
                {editing ? 'Edit Service' : 'Add Service'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-9 h-9 flex items-center justify-center rounded-lg text-[#8B95A7] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="px-5 py-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#8B95A7] mb-1.5">
                  Service Title *
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={form.title}
                  onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g. Short Form"
                  className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-sm text-white focus:border-[#2F7BFF] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#8B95A7] mb-1.5">
                  Short Description
                </label>
                <textarea
                  rows={3}
                  maxLength={400}
                  value={form.description}
                  onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Optional concise description of this service."
                  className="w-full rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 py-2.5 text-sm text-white focus:border-[#2F7BFF] focus:outline-none resize-none"
                />
              </div>

              <div>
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
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Service'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
