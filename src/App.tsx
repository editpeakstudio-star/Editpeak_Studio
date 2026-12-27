import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  KeyRound,
  LayoutDashboard,
  Lock,
  Menu,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  createVideo,
  deleteVideo,
  exportVideosAsJson,
  loadVideos,
  moveVideo,
  parseImportedVideosJson,
  reorderVideosById,
  resetDefaultVideos,
  saveVideos,
  toggleVideoStatus,
  updateVideo,
} from './lib/portfolioStorage';
import { clearLocalLock, setLocalLock, verifyLocalLock } from './lib/localLock';
import { formatShortDate, getVideoPlatformLabel } from './lib/videoUtils';
import { PORTFOLIO_STORAGE_KEY, PortfolioVideo, VideoFormData } from './types/video';
import { AdminAccessGate } from './components/AdminAccessGate';
import { ConfirmDialog } from './components/ConfirmDialog';
import { VideoFormModal } from './components/VideoFormModal';
import { VideoOrderList } from './components/VideoOrderList';
import { VideoThumbnail } from './components/VideoThumbnail';

type AdminSection = 'overview' | 'videos' | 'order' | 'data' | 'settings';
type StatusFilter = 'all' | 'visible' | 'hidden';

const NAV_ITEMS: { id: AdminSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'videos', label: 'Videos', icon: Film },
  { id: 'order', label: 'Order & Preview', icon: ArrowUpDown },
  { id: 'data', label: 'Data & Backup', icon: Database },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function App() {
  // Unlocked state lives strictly in memory — never stored in LocalStorage or sessionStorage.
  const [unlocked, setUnlocked] = useState(false);
  const [section, setSection] = useState<AdminSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [videos, setVideos] = useState<PortfolioVideo[]>(() => loadVideos());
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingVideo, setEditingVideo] = useState<PortfolioVideo | null>(null);
  const [videoToDelete, setVideoToDelete] = useState<PortfolioVideo | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmClearLockOpen, setConfirmClearLockOpen] = useState(false);

  const [currentPasscode, setCurrentPasscode] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [confirmNewPasscode, setConfirmNewPasscode] = useState('');
  const [showPasscodes, setShowPasscodes] = useState(false);
  const [passcodeError, setPasscodeError] = useState('');
  const [passcodeSuccess, setPasscodeSuccess] = useState('');
  const [passcodeBusy, setPasscodeBusy] = useState(false);

  const [toast, setToast] = useState<{ message: string; tone: 'info' | 'error' } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function showToast(message: string, tone: 'info' | 'error' = 'info') {
    setToast({ message, tone });
  }

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Keep admin tabs synchronized if LocalStorage changes in another tab.
  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key === PORTFOLIO_STORAGE_KEY) {
        setVideos(loadVideos());
      }
    }
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const totalCount = videos.length;
  const activeCount = useMemo(
    () => videos.filter((v) => v.status === 'visible').length,
    [videos]
  );
  const hiddenCount = totalCount - activeCount;

  const availableCategories = useMemo(() => {
    const unique = new Set<string>();
    videos.forEach((v) => {
      if (v.category.trim()) unique.add(v.category.trim());
    });
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [videos]);

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return videos.filter((video) => {
      if (statusFilter !== 'all' && video.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && video.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        video.title.toLowerCase().includes(q) ||
        video.category.toLowerCase().includes(q) ||
        video.description.toLowerCase().includes(q) ||
        video.videoUrl.toLowerCase().includes(q)
      );
    });
  }, [videos, searchQuery, statusFilter, categoryFilter]);

  function openAddModal() {
    setEditingVideo(null);
    setModalOpen(true);
    setMobileMenuOpen(false);
  }

  function openEditModal(video: PortfolioVideo) {
    setEditingVideo(video);
    setModalOpen(true);
  }

  function handleSaveVideo(data: VideoFormData) {
    try {
      if (editingVideo) {
        const next = updateVideo(videos, editingVideo.id, data);
        setVideos(next);
        showToast(`Updated "${data.title}".`);
      } else {
        const next = createVideo(videos, data);
        setVideos(next);
        showToast(`Added "${data.title}" to portfolio.`);
      }
      setModalOpen(false);
      setEditingVideo(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save video.', 'error');
    }
  }

  function handleConfirmDelete() {
    if (!videoToDelete) return;
    const next = deleteVideo(videos, videoToDelete.id);
    setVideos(next);
    showToast(`Deleted "${videoToDelete.title}".`);
    setVideoToDelete(null);
  }

  function handleToggleStatus(id: string) {
    const target = videos.find((v) => v.id === id);
    const next = toggleVideoStatus(videos, id);
    setVideos(next);
    if (target) {
      showToast(
        target.status === 'visible'
          ? `"${target.title}" is now hidden from the public portfolio.`
          : `"${target.title}" is now visible on the public portfolio.`
      );
    }
  }

  function handleMove(id: string, direction: 'up' | 'down') {
    setVideos((prev) => moveVideo(prev, id, direction));
  }

  function handleReorderById(sourceId: string, targetId: string) {
    setVideos((prev) => reorderVideosById(prev, sourceId, targetId));
    showToast('Updated portfolio display order.');
  }

  function handleResetDefaults() {
    setVideos(resetDefaultVideos());
    setConfirmResetOpen(false);
    showToast('Restored the 8 default EditPeak Studio videos.');
  }

  function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const content = typeof reader.result === 'string' ? reader.result : '';
        const imported = parseImportedVideosJson(content);
        setVideos(saveVideos(imported));
        showToast(`Imported ${imported.length} portfolio videos.`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Invalid JSON backup file.', 'error');
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  }

  async function handleChangePasscode(event: FormEvent) {
    event.preventDefault();
    setPasscodeError('');
    setPasscodeSuccess('');

    if (!currentPasscode) {
      setPasscodeError('Enter your current passcode.');
      return;
    }
    if (newPasscode.length < 4) {
      setPasscodeError('New passcode must be at least 4 characters.');
      return;
    }
    if (newPasscode !== confirmNewPasscode) {
      setPasscodeError('New passcodes do not match.');
      return;
    }
    if (newPasscode === currentPasscode) {
      setPasscodeError('New passcode must be different from your current passcode.');
      return;
    }

    setPasscodeBusy(true);
    try {
      const valid = await verifyLocalLock(currentPasscode);
      if (!valid) {
        setPasscodeError('Current passcode is incorrect.');
        return;
      }

      await setLocalLock(newPasscode);
      setCurrentPasscode('');
      setNewPasscode('');
      setConfirmNewPasscode('');
      setShowPasscodes(false);
      setPasscodeSuccess('Passcode updated successfully.');
      showToast('Admin passcode updated.');
    } catch {
      setPasscodeError('Browser cryptography is unavailable in this context.');
    } finally {
      setPasscodeBusy(false);
    }
  }

  function handleClearLock() {
    clearLocalLock();
    setConfirmClearLockOpen(false);
    setUnlocked(false);
  }

  function navigate(target: AdminSection) {
    setSection(target);
    setMobileMenuOpen(false);
    if (target !== 'settings') {
      setPasscodeError('');
      setPasscodeSuccess('');
    }
  }

  if (!unlocked) {
    return <AdminAccessGate onUnlock={() => setUnlocked(true)} />;
  }

  const sectionTitleMap: Record<AdminSection, string> = {
    overview: 'Overview',
    videos: 'Manage Videos',
    order: 'Order & Preview',
    data: 'Data & Backup',
    settings: 'Settings',
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Brand */}
      <div className="h-[60px] px-5 flex items-center justify-between border-b border-[#1E2636] shrink-0">
        <a
          href="/admin"
          onClick={(e) => {
            e.preventDefault();
            navigate('overview');
          }}
          className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          EDIT<span className="text-[#2F7BFF]">PEAK</span>
        </a>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden w-9 h-9 flex items-center justify-center rounded-lg text-[#8B95A7] hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Admin navigation">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = section === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => navigate(id)}
              className={`w-full h-11 px-3 rounded-lg text-sm font-medium flex items-center gap-3 transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#2F7BFF]/14 text-white'
                  : 'text-[#8B95A7] hover:text-white hover:bg-[#121722]'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#2F7BFF]' : 'text-[#5C6678]'}`} />
              <span>{label}</span>
              {id === 'videos' && (
                <span className="ml-auto text-xs font-mono tabular-nums text-[#8B95A7]">
                  {totalCount}
                </span>
              )}
            </button>
          );
        })}

        <div className="pt-3 mt-3 border-t border-[#1E2636]">
          <button
            type="button"
            onClick={openAddModal}
            className="w-full h-11 px-3 rounded-lg text-sm font-medium flex items-center gap-3 text-[#2F7BFF] hover:bg-[#2F7BFF]/10 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Add Video</span>
          </button>
        </div>
      </nav>

      {/* Bottom utilities */}
      <div className="px-3 py-4 border-t border-[#1E2636] space-y-1 shrink-0">
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="w-full h-10 px-3 rounded-lg text-xs font-medium text-[#8B95A7] hover:text-white hover:bg-[#121722] flex items-center gap-2.5 transition-colors whitespace-nowrap"
        >
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          <span>View Public Portfolio</span>
        </a>
        <button
          type="button"
          onClick={() => setUnlocked(false)}
          className="w-full h-10 px-3 rounded-lg text-xs font-medium text-[#8B95A7] hover:text-white hover:bg-[#121722] flex items-center gap-2.5 transition-colors whitespace-nowrap cursor-pointer"
        >
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>Lock Panel</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#06070A] text-[#F4F6FA] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[250px] shrink-0 bg-[#0D1017] border-r border-[#1E2636] sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex animate-fade-in">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[264px] max-w-[82vw] bg-[#0D1017] border-r border-[#1E2636] h-full">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-[60px] bg-[#06070A]/90 backdrop-blur border-b border-[#1E2636] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden w-10 h-10 -ml-1.5 flex items-center justify-center rounded-lg text-[#8B95A7] hover:text-white hover:bg-[#121722] transition-colors shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#8B95A7] hidden sm:inline">Admin</span>
              <span className="text-[#5C6678] hidden sm:inline">/</span>
              <span
                className="font-semibold text-white truncate"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {sectionTitleMap[section]}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className="h-10 px-4 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] text-white text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Video</span>
          </button>
        </header>

        {/* Workspace Canvas */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1280px] w-full mx-auto space-y-6 animate-panel-enter">
          {/* OVERVIEW */}
          {section === 'overview' && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h1
                    className="text-2xl font-bold tracking-tight text-white"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Portfolio Overview
                  </h1>
                  <p className="mt-1 text-sm text-[#8B95A7]">
                    Manage which edits appear on EditPeak Studio. Stored locally in this browser.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('videos')}
                  className="self-start sm:self-auto text-sm font-medium text-[#2F7BFF] hover:text-[#4A8FFF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Manage all videos →
                </button>
              </div>

              {/* Metrics Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-[#0D1017] border border-[#1E2636] rounded-xl p-5">
                  <p className="text-xs font-medium text-[#8B95A7]">Total Portfolio Videos</p>
                  <p className="mt-3 text-3xl font-semibold text-white font-mono tabular-nums">
                    {totalCount}
                  </p>
                  <p className="mt-1 text-xs text-[#5C6678]">Saved in browser LocalStorage</p>
                </div>

                <div className="bg-[#0D1017] border border-[#1E2636] rounded-xl p-5">
                  <p className="text-xs font-medium text-[#8B95A7]">Active Videos</p>
                  <p className="mt-3 text-3xl font-semibold text-white font-mono tabular-nums">
                    {activeCount}
                  </p>
                  <p className="mt-1 text-xs text-emerald-400">Visible on public portfolio</p>
                </div>

                <div className="bg-[#0D1017] border border-[#1E2636] rounded-xl p-5">
                  <p className="text-xs font-medium text-[#8B95A7]">Hidden Videos</p>
                  <p className="mt-3 text-3xl font-semibold text-white font-mono tabular-nums">
                    {hiddenCount}
                  </p>
                  <p className="mt-1 text-xs text-[#8B95A7]">Excluded from public view</p>
                </div>
              </div>

              {/* Recent / Ordered Quick Management Table */}
              <div className="bg-[#0D1017] border border-[#1E2636] rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#1E2636] flex items-center justify-between gap-4">
                  <h2
                    className="text-sm font-semibold text-white"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Portfolio Videos
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigate('order')}
                    className="text-xs font-medium text-[#8B95A7] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Change order
                  </button>
                </div>

                {videos.length === 0 ? (
                  <div className="px-5 py-14 text-center">
                    <p className="text-sm text-[#8B95A7]">No portfolio videos found.</p>
                    <button
                      type="button"
                      onClick={openAddModal}
                      className="mt-4 h-10 px-4 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] text-sm font-semibold text-white transition-colors cursor-pointer"
                    >
                      Add First Video
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Desktop table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-[#1E2636] text-xs text-[#8B95A7] font-medium">
                            <th className="py-3 pl-5 pr-3 w-12">#</th>
                            <th className="py-3 px-3">Video</th>
                            <th className="py-3 px-3">Category</th>
                            <th className="py-3 px-3">Status</th>
                            <th className="py-3 px-3">Updated</th>
                            <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1E2636] text-sm">
                          {videos.slice(0, 8).map((video, index) => (
                            <tr key={video.id} className="hover:bg-[#121722]/60 transition-colors">
                              <td className="py-3 pl-5 pr-3 font-mono tabular-nums text-xs text-[#8B95A7]">
                                {String(index + 1).padStart(2, '0')}
                              </td>
                              <td className="py-3 px-3">
                                <div className="flex items-center gap-3 min-w-0">
                                  <VideoThumbnail
                                    title={video.title}
                                    videoUrl={video.videoUrl}
                                    thumbnailUrl={video.thumbnailUrl}
                                    className="w-16 h-10"
                                  />
                                  <div className="min-w-0">
                                    <p className="font-medium text-white truncate max-w-[240px]">
                                      {video.title}
                                    </p>
                                    <p className="text-xs text-[#8B95A7] truncate max-w-[240px]">
                                      {video.description || getVideoPlatformLabel(video.videoUrl)}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-3 text-xs text-[#D6DCE8] whitespace-nowrap">
                                {video.category}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                                    video.status === 'visible'
                                      ? 'text-emerald-400'
                                      : 'text-[#8B95A7]'
                                  }`}
                                >
                                  {video.status === 'visible' ? (
                                    <>
                                      <Eye className="w-3.5 h-3.5" />
                                      Visible
                                    </>
                                  ) : (
                                    <>
                                      <EyeOff className="w-3.5 h-3.5" />
                                      Hidden
                                    </>
                                  )}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-xs font-mono tabular-nums text-[#8B95A7] whitespace-nowrap">
                                {formatShortDate(video.updatedAt)}
                              </td>
                              <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleStatus(video.id)}
                                    title={
                                      video.status === 'visible'
                                        ? 'Hide from portfolio'
                                        : 'Show in portfolio'
                                    }
                                    aria-label={
                                      video.status === 'visible'
                                        ? `Hide ${video.title}`
                                        : `Show ${video.title}`
                                    }
                                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#8B95A7] hover:text-white hover:bg-[#1A2130] transition-colors cursor-pointer"
                                  >
                                    {video.status === 'visible' ? (
                                      <EyeOff className="w-4 h-4" />
                                    ) : (
                                      <Eye className="w-4 h-4" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(video)}
                                    title="Edit video"
                                    aria-label={`Edit ${video.title}`}
                                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#8B95A7] hover:text-white hover:bg-[#1A2130] transition-colors cursor-pointer"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setVideoToDelete(video)}
                                    title="Delete video"
                                    aria-label={`Delete ${video.title}`}
                                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#8B95A7] hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile cards */}
                    <div className="md:hidden divide-y divide-[#1E2636]">
                      {videos.slice(0, 6).map((video) => (
                        <div key={video.id} className="p-4 flex items-center gap-3">
                          <VideoThumbnail
                            title={video.title}
                            videoUrl={video.videoUrl}
                            thumbnailUrl={video.thumbnailUrl}
                            className="w-16 h-11"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-white truncate">{video.title}</p>
                            <p className="text-xs text-[#8B95A7] mt-0.5 truncate">
                              {video.category} ·{' '}
                              {video.status === 'visible' ? 'Visible' : 'Hidden'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => openEditModal(video)}
                            aria-label={`Edit ${video.title}`}
                            className="w-10 h-10 flex items-center justify-center rounded-lg border border-[#1E2636] text-[#8B95A7] hover:text-white cursor-pointer shrink-0"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </>
          )}

          {/* MANAGE VIDEOS */}
          {section === 'videos' && (
            <>
              <div>
                <h1
                  className="text-2xl font-bold tracking-tight text-white"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Manage Videos
                </h1>
                <p className="mt-1 text-sm text-[#8B95A7]">
                  Add, edit, hide, show, reorder, or delete videos displayed on your portfolio.
                </p>
              </div>

              {/* Filters Toolbar */}
              <div className="flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#5C6678] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search title, category, description, or URL..."
                    className="w-full h-11 pl-10 pr-4 rounded-lg bg-[#0D1017] border border-[#1E2636] text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors"
                  />
                </div>

                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <div className="flex items-center p-1 rounded-lg bg-[#0D1017] border border-[#1E2636] h-11">
                    {(['all', 'visible', 'hidden'] as StatusFilter[]).map((key) => {
                      const active = statusFilter === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setStatusFilter(key)}
                          className={`px-3 h-full rounded-md text-xs font-medium capitalize transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'bg-[#2F7BFF] text-white'
                              : 'text-[#8B95A7] hover:text-white'
                          }`}
                        >
                          {key}
                        </button>
                      );
                    })}
                  </div>

                  <select
                    aria-label="Filter by category"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="h-11 px-3 rounded-lg bg-[#0D1017] border border-[#1E2636] text-xs font-medium text-[#D6DCE8] focus:border-[#2F7BFF] focus:outline-none cursor-pointer"
                  >
                    <option value="all">All Categories</option>
                    {availableCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Videos List */}
              <div className="bg-[#0D1017] border border-[#1E2636] rounded-xl overflow-hidden">
                {filteredVideos.length === 0 ? (
                  <div className="px-5 py-14 text-center space-y-3">
                    <p className="text-sm text-[#8B95A7]">
                      {videos.length === 0
                        ? 'Your portfolio list is empty.'
                        : 'No videos match your current search or filter.'}
                    </p>
                    {videos.length === 0 ? (
                      <button
                        type="button"
                        onClick={openAddModal}
                        className="h-10 px-4 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] text-sm font-semibold text-white cursor-pointer"
                      >
                        Add Video
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setStatusFilter('all');
                          setCategoryFilter('all');
                        }}
                        className="text-xs font-medium text-[#2F7BFF] hover:underline cursor-pointer"
                      >
                        Clear filters
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-[#1E2636] text-xs text-[#8B95A7] font-medium">
                            <th className="py-3 pl-5 pr-3 w-14">Order</th>
                            <th className="py-3 px-3">Video</th>
                            <th className="py-3 px-3">Category</th>
                            <th className="py-3 px-3">Source</th>
                            <th className="py-3 px-3">Status</th>
                            <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1E2636] text-sm">
                          {filteredVideos.map((video) => {
                            const globalIdx = videos.findIndex((v) => v.id === video.id);
                            return (
                              <tr key={video.id} className="hover:bg-[#121722]/60 transition-colors">
                                <td className="py-3 pl-5 pr-3 font-mono tabular-nums text-xs text-[#8B95A7] whitespace-nowrap">
                                  {String(globalIdx + 1).padStart(2, '0')}
                                </td>
                                <td className="py-3 px-3">
                                  <div className="flex items-center gap-3 min-w-0">
                                    <VideoThumbnail
                                      title={video.title}
                                      videoUrl={video.videoUrl}
                                      thumbnailUrl={video.thumbnailUrl}
                                      className="w-20 h-12"
                                    />
                                    <div className="min-w-0">
                                      <p className="font-medium text-white truncate max-w-[260px]">
                                        {video.title}
                                      </p>
                                      <p className="text-xs text-[#8B95A7] truncate max-w-[260px] mt-0.5">
                                        {video.description || 'No description'}
                                      </p>
                                    </div>
                                  </div>
                                </td>
                                <td className="py-3 px-3 text-xs text-[#D6DCE8] whitespace-nowrap">
                                  {video.category}
                                </td>
                                <td className="py-3 px-3 text-xs text-[#8B95A7] whitespace-nowrap">
                                  <a
                                    href={video.videoUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 hover:text-[#2F7BFF] transition-colors"
                                  >
                                    {getVideoPlatformLabel(video.videoUrl)}
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                </td>
                                <td className="py-3 px-3 whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleStatus(video.id)}
                                    className={`inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer transition-colors ${
                                      video.status === 'visible'
                                        ? 'text-emerald-400 hover:text-emerald-300'
                                        : 'text-[#8B95A7] hover:text-white'
                                    }`}
                                  >
                                    {video.status === 'visible' ? (
                                      <>
                                        <Eye className="w-3.5 h-3.5" />
                                        Visible
                                      </>
                                    ) : (
                                      <>
                                        <EyeOff className="w-3.5 h-3.5" />
                                        Hidden
                                      </>
                                    )}
                                  </button>
                                </td>
                                <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={globalIdx === 0}
                                      onClick={() => handleMove(video.id, 'up')}
                                      aria-label={`Move ${video.title} up`}
                                      className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#8B95A7] hover:text-white hover:bg-[#1A2130] disabled:opacity-25 disabled:cursor-not-allowed transition-colors cursor-pointer"
                                    >
                                      <ArrowUp className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={globalIdx === videos.length - 1}
                                      onClick={() => handleMove(video.id, 'down')}
                                      aria-label={`Move ${video.title} down`}
                                      className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#8B95A7] hover:text-white hover:bg-[#1A2130] disabled:opacity-25 disabled:cursor-not-allowed transition-colors cursor-pointer"
                                    >
                                      <ArrowDown className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openEditModal(video)}
                                      aria-label={`Edit ${video.title}`}
                                      className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#8B95A7] hover:text-white hover:bg-[#1A2130] transition-colors cursor-pointer"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setVideoToDelete(video)}
                                      aria-label={`Delete ${video.title}`}
                                      className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#8B95A7] hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile Stacked Cards (Android-friendly touch targets >= 40-44px) */}
                    <div className="md:hidden divide-y divide-[#1E2636]">
                      {filteredVideos.map((video) => {
                        const globalIdx = videos.findIndex((v) => v.id === video.id);
                        return (
                          <div key={video.id} className="p-4 space-y-3">
                            <div className="flex items-start gap-3">
                              <VideoThumbnail
                                title={video.title}
                                videoUrl={video.videoUrl}
                                thumbnailUrl={video.thumbnailUrl}
                                className="w-20 h-14"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium text-white truncate">
                                  {video.title}
                                </p>
                                <p className="text-xs text-[#8B95A7] mt-0.5">
                                  {String(globalIdx + 1).padStart(2, '0')} · {video.category} ·{' '}
                                  <span
                                    className={
                                      video.status === 'visible'
                                        ? 'text-emerald-400'
                                        : 'text-[#8B95A7]'
                                    }
                                  >
                                    {video.status === 'visible' ? 'Visible' : 'Hidden'}
                                  </span>
                                </p>
                                {video.description && (
                                  <p className="text-xs text-[#5C6678] mt-1 line-clamp-2">
                                    {video.description}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="grid grid-cols-5 gap-2">
                              <button
                                type="button"
                                onClick={() => handleToggleStatus(video.id)}
                                className="col-span-2 h-10 rounded-lg border border-[#1E2636] text-xs font-medium text-[#D6DCE8] hover:bg-[#121722] flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                {video.status === 'visible' ? (
                                  <>
                                    <EyeOff className="w-3.5 h-3.5" />
                                    Hide
                                  </>
                                ) : (
                                  <>
                                    <Eye className="w-3.5 h-3.5" />
                                    Show
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMove(video.id, 'up')}
                                disabled={globalIdx === 0}
                                aria-label={`Move ${video.title} up`}
                                className="h-10 rounded-lg border border-[#1E2636] text-[#8B95A7] disabled:opacity-30 flex items-center justify-center cursor-pointer"
                              >
                                <ArrowUp className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditModal(video)}
                                aria-label={`Edit ${video.title}`}
                                className="h-10 rounded-lg border border-[#1E2636] text-[#8B95A7] hover:text-white flex items-center justify-center cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setVideoToDelete(video)}
                                aria-label={`Delete ${video.title}`}
                                className="h-10 rounded-lg border border-[#1E2636] text-[#8B95A7] hover:text-red-400 flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </>
          )}

          {/* ORDER & PREVIEW */}
          {section === 'order' && (
            <>
              <div>
                <h1
                  className="text-2xl font-bold tracking-tight text-white"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Order & Preview
                </h1>
                <p className="mt-1 text-sm text-[#8B95A7]">
                  Arrange the exact sequence of videos on the public EditPeak Studio portfolio.
                </p>
              </div>
              <VideoOrderList
                videos={videos}
                onMove={handleMove}
                onReorderById={handleReorderById}
                onToggleStatus={handleToggleStatus}
              />
            </>
          )}

          {/* DATA & BACKUP */}
          {section === 'data' && (
            <>
              <div>
                <h1
                  className="text-2xl font-bold tracking-tight text-white"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Data & Backup
                </h1>
                <p className="mt-1 text-sm text-[#8B95A7]">
                  Export or restore your LocalStorage portfolio catalog and manage the browser lock.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-[#0D1017] border border-[#1E2636] rounded-xl p-5 flex flex-col justify-between gap-5">
                  <div>
                    <h2
                      className="text-sm font-semibold text-white"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      Backup & Restore (JSON)
                    </h2>
                    <p className="mt-1.5 text-xs text-[#8B95A7] leading-relaxed">
                      Because data is stored in this browser&apos;s LocalStorage (not Firebase or a
                      server), export a JSON backup before switching devices or clearing browser
                      data.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        exportVideosAsJson(videos);
                        showToast('Downloaded JSON backup file.');
                      }}
                      className="h-10 px-4 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] text-xs font-semibold text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export JSON
                    </button>

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="h-10 px-4 rounded-lg border border-[#1E2636] hover:bg-[#121722] text-xs font-medium text-[#D6DCE8] inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Import JSON
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/json,.json"
                      onChange={handleImportFile}
                      className="hidden"
                    />
                  </div>
                </div>

                <div className="bg-[#0D1017] border border-[#1E2636] rounded-xl p-5 flex flex-col justify-between gap-5">
                  <div>
                    <h2
                      className="text-sm font-semibold text-white"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      Default Catalog & Local Lock
                    </h2>
                    <p className="mt-1.5 text-xs text-[#8B95A7] leading-relaxed">
                      Restore the original 8 EditPeak Studio portfolio videos or reset the local
                      browser passcode lock.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setConfirmResetOpen(true)}
                      className="h-10 px-4 rounded-lg border border-[#1E2636] hover:bg-[#121722] text-xs font-medium text-[#D6DCE8] inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reset Defaults
                    </button>

                    <button
                      type="button"
                      onClick={() => setConfirmClearLockOpen(true)}
                      className="h-10 px-4 rounded-lg border border-[#1E2636] hover:bg-red-500/10 hover:text-red-400 text-xs font-medium text-[#8B95A7] inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      Reset Local Lock
                    </button>
                  </div>
                </div>
              </div>

              <div className="bg-[#0D1017] border border-[#1E2636] rounded-xl p-5 space-y-2">
                <h2
                  className="text-sm font-semibold text-white"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Client-Side Storage & Access Limitations
                </h2>
                <ul className="text-xs text-[#8B95A7] leading-relaxed space-y-1.5 list-disc pl-4">
                  <li>
                    All edits live in browser LocalStorage under{' '}
                    <span className="font-mono text-[#D6DCE8]">{PORTFOLIO_STORAGE_KEY}</span>.
                    Changes only apply to this browser and device until exported or backed by a
                    server database.
                  </li>
                  <li>
                    No Firebase Authentication, Firestore, Realtime Database, or hardcoded admin
                    password is used anywhere in this project.
                  </li>
                  <li>
                    The local browser lock is convenience-only and cannot stop someone with direct
                    access to the device or browser developer tools. Add server-side auth before
                    exposing private admin workflows publicly.
                  </li>
                </ul>
              </div>
            </>
          )}

          {/* SETTINGS */}
          {section === 'settings' && (
            <>
              <div>
                <h1
                  className="text-2xl font-bold tracking-tight text-white"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Settings
                </h1>
                <p className="mt-1 text-sm text-[#8B95A7]">
                  Update your local admin passcode and manage access for this browser.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                <div className="bg-[#0D1017] border border-[#1E2636] rounded-xl p-5 space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2
                        className="text-sm font-semibold text-white flex items-center gap-2"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        <KeyRound className="w-4 h-4 text-[#2F7BFF]" />
                        Change Passcode
                      </h2>
                      <p className="mt-1.5 text-xs text-[#8B95A7] leading-relaxed">
                        Verify your current passcode before setting a new local passcode for this
                        browser.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowPasscodes((prev) => !prev)}
                      aria-label={showPasscodes ? 'Hide passcodes' : 'Show passcodes'}
                      className="w-8 h-8 shrink-0 flex items-center justify-center rounded-md border border-[#1E2636] text-[#8B95A7] hover:text-white hover:bg-[#121722] transition-colors cursor-pointer"
                    >
                      {showPasscodes ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  <form onSubmit={handleChangePasscode} className="space-y-4">
                    <div>
                      <label
                        htmlFor="current-passcode"
                        className="block text-xs font-medium text-[#8B95A7] mb-2"
                      >
                        Current passcode
                      </label>
                      <input
                        id="current-passcode"
                        type={showPasscodes ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={currentPasscode}
                        onChange={(e) => {
                          setCurrentPasscode(e.target.value);
                          if (passcodeError) setPasscodeError('');
                          if (passcodeSuccess) setPasscodeSuccess('');
                        }}
                        placeholder="Enter current passcode"
                        className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="new-passcode"
                        className="block text-xs font-medium text-[#8B95A7] mb-2"
                      >
                        New passcode
                      </label>
                      <input
                        id="new-passcode"
                        type={showPasscodes ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={newPasscode}
                        onChange={(e) => {
                          setNewPasscode(e.target.value);
                          if (passcodeError) setPasscodeError('');
                          if (passcodeSuccess) setPasscodeSuccess('');
                        }}
                        placeholder="At least 4 characters"
                        className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="confirm-new-passcode"
                        className="block text-xs font-medium text-[#8B95A7] mb-2"
                      >
                        Confirm new passcode
                      </label>
                      <input
                        id="confirm-new-passcode"
                        type={showPasscodes ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmNewPasscode}
                        onChange={(e) => {
                          setConfirmNewPasscode(e.target.value);
                          if (passcodeError) setPasscodeError('');
                          if (passcodeSuccess) setPasscodeSuccess('');
                        }}
                        placeholder="Re-enter new passcode"
                        className="w-full h-11 rounded-lg bg-[#06070A] border border-[#1E2636] px-3.5 text-sm text-white placeholder:text-[#5C6678] focus:border-[#2F7BFF] focus:outline-none transition-colors"
                      />
                    </div>

                    {passcodeError && (
                      <p role="alert" className="text-xs text-red-400 leading-relaxed">
                        {passcodeError}
                      </p>
                    )}

                    {passcodeSuccess && (
                      <p
                        role="status"
                        className="text-xs text-emerald-400 leading-relaxed flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        {passcodeSuccess}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={passcodeBusy}
                      className="h-10 px-4 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] disabled:opacity-60 text-xs font-semibold text-white inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      {passcodeBusy ? 'Updating...' : 'Update Passcode'}
                    </button>
                  </form>
                </div>

                <div className="bg-[#0D1017] border border-[#1E2636] rounded-xl p-5 flex flex-col justify-between gap-5">
                  <div>
                    <h2
                      className="text-sm font-semibold text-white flex items-center gap-2"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      <Lock className="w-4 h-4 text-[#2F7BFF]" />
                      Session Access
                    </h2>
                    <p className="mt-1.5 text-xs text-[#8B95A7] leading-relaxed">
                      Lock this workspace now to return to the passcode prompt. Your saved portfolio
                      videos remain untouched in LocalStorage.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentPasscode('');
                        setNewPasscode('');
                        setConfirmNewPasscode('');
                        setPasscodeError('');
                        setPasscodeSuccess('');
                        setShowPasscodes(false);
                        setUnlocked(false);
                      }}
                      className="h-10 px-4 rounded-lg border border-[#1E2636] hover:bg-[#121722] text-xs font-medium text-[#D6DCE8] inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      Lock Admin Panel
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </main>
      </div>

      {/* Add / Edit Modal */}
      <VideoFormModal
        open={modalOpen}
        editingVideo={editingVideo}
        onClose={() => {
          setModalOpen(false);
          setEditingVideo(null);
        }}
        onSubmit={handleSaveVideo}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(videoToDelete)}
        title="Delete Video"
        description={
          videoToDelete
            ? `Remove "${videoToDelete.title}" from your portfolio? It will immediately disappear from the public website on this browser.`
            : ''
        }
        confirmLabel="Delete Video"
        destructive
        onConfirm={handleConfirmDelete}
        onCancel={() => setVideoToDelete(null)}
      />

      {/* Reset Defaults Confirmation */}
      <ConfirmDialog
        open={confirmResetOpen}
        title="Restore Default Portfolio Videos"
        description="Replace your current LocalStorage video list with the 8 original EditPeak Studio videos?"
        confirmLabel="Restore Defaults"
        onConfirm={handleResetDefaults}
        onCancel={() => setConfirmResetOpen(false)}
      />

      {/* Clear Lock Confirmation */}
      <ConfirmDialog
        open={confirmClearLockOpen}
        title="Reset Local Browser Lock"
        description="This removes your saved passcode hash from this browser and returns you to the first-run setup screen. Your video list stays untouched."
        confirmLabel="Reset Lock"
        destructive
        onConfirm={handleClearLock}
        onCancel={() => setConfirmClearLockOpen(false)}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 max-w-[340px] rounded-lg px-4 py-3 text-xs font-medium border animate-panel-enter ${
            toast.tone === 'error'
              ? 'bg-[#1D1014] border-red-500/40 text-red-200'
              : 'bg-[#0D1017] border-[#2F7BFF]/40 text-white'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
