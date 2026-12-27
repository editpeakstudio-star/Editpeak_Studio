import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Briefcase,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Film,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  addAdminRecord,
  checkUserIsAdmin,
  commitVideoOrder,
  createProjectDoc,
  createServiceDoc,
  createVideoDoc,
  deleteProjectDoc,
  deleteServiceDoc,
  deleteVideoDoc,
  getMainSiteContent,
  importVideosToFirestore,
  listAdminProjects,
  listAdmins,
  listAdminServices,
  listAdminVideos,
  migrateLegacyVideosToFirestore,
  removeAdminRecord,
  saveMainSiteContent,
  seedDefaultPortfolioContent,
  toggleProjectVisibilityDoc,
  toggleServiceVisibilityDoc,
  toggleVideoVisibilityDoc,
  updateProjectDoc,
  updateServiceDoc,
  updateVideoDoc,
} from './lib/firestoreRepo';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  getReadableErrorMessage,
  testConnection,
} from './lib/firebase';
import {
  clearLegacyLocalVideos,
  LegacyLocalVideo,
  parseImportedVideosJson,
  readLegacyLocalVideos,
} from './lib/legacyLocalStorage';
import { formatShortDate, getVideoPlatformLabel } from './lib/videoUtils';
import {
  AdminRecord,
  PortfolioProject,
  PortfolioVideo,
  ProjectFormData,
  ServiceFormData,
  SiteContentData,
  StudioService,
  VideoFormData,
} from './types/video';
import { AdminAuthGate } from './components/AdminAuthGate';
import { AdminSettingsPanel } from './components/AdminSettingsPanel';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ProjectsManager } from './components/ProjectsManager';
import { ServicesManager } from './components/ServicesManager';
import { SiteContentEditor } from './components/SiteContentEditor';
import { VideoFormModal } from './components/VideoFormModal';
import { VideoOrderList } from './components/VideoOrderList';
import { VideoThumbnail } from './components/VideoThumbnail';

type AdminSection = 'overview' | 'videos' | 'projects' | 'services' | 'content' | 'order' | 'data';
type StatusFilter = 'all' | 'visible' | 'hidden';
type AuthStatus = 'loading' | 'signed-out' | 'unverified' | 'unauthorized' | 'authorized';

const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes inactivity sign-out

const NAV_ITEMS: { id: AdminSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'videos', label: 'Videos', icon: Film },
  { id: 'projects', label: 'Projects', icon: Briefcase },
  { id: 'services', label: 'Services', icon: Layers },
  { id: 'content', label: 'Site Content', icon: FileText },
  { id: 'order', label: 'Order & Preview', icon: ArrowUpDown },
  { id: 'data', label: 'Data & Security', icon: Database },
];

export default function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatus>('loading');
  const [authBlockReason, setAuthBlockReason] = useState<'unauthorized-email' | 'password-required' | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [section, setSection] = useState<AdminSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [loadingData, setLoadingData] = useState(false);
  const [videos, setVideos] = useState<PortfolioVideo[]>([]);
  const [projects, setProjects] = useState<PortfolioProject[]>([]);
  const [services, setServices] = useState<StudioService[]>([]);
  const [siteContent, setSiteContent] = useState<SiteContentData | null>(null);
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [legacyVideos, setLegacyVideos] = useState<LegacyLocalVideo[]>(() => readLegacyLocalVideos());

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingVideo, setEditingVideo] = useState<PortfolioVideo | null>(null);
  const [videoToDelete, setVideoToDelete] = useState<PortfolioVideo | null>(null);
  const [projectToDelete, setProjectToDelete] = useState<PortfolioProject | null>(null);
  const [serviceToDelete, setServiceToDelete] = useState<StudioService | null>(null);
  const [confirmClearLegacy, setConfirmClearLegacy] = useState(false);

  const [toast, setToast] = useState<{ message: string; tone: 'info' | 'error' } | null>(null);

  const showToast = useCallback((message: string, tone: 'info' | 'error' = 'info') => {
    setToast({ message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Verify Firestore reachability once an authorized admin session opens.
  useEffect(() => {
    if (authStatus === 'authorized') {
      void testConnection();
    }
  }, [authStatus]);

  // Auth Readiness & Server-Verified Role Gate
  const evaluateUser = useCallback(async (user: User | null) => {
    setCurrentUser(user);
    if (!user) {
      setAuthStatus('signed-out');
      setAuthBlockReason(null);
      setVideos([]);
      setProjects([]);
      setServices([]);
      setSiteContent(null);
      setAdmins([]);
      return;
    }

    setSessionExpired(false);

    // Admin Panel strictly accepts Email/Password sessions only.
    const usesPasswordProvider = user.providerData.some((p) => p.providerId === 'password');
    if (!usesPasswordProvider) {
      setAuthBlockReason('password-required');
      setAuthStatus('unauthorized');
      return;
    }

    if (!user.emailVerified) {
      setAuthBlockReason(null);
      setAuthStatus('unverified');
      return;
    }

    const authorized = await checkUserIsAdmin(user.uid, user.email, user.emailVerified);
    setAuthBlockReason(authorized ? null : 'unauthorized-email');
    setAuthStatus(authorized ? 'authorized' : 'unauthorized');
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      void evaluateUser(user);
    });
    return unsubscribe;
  }, [evaluateUser]);

  const handleRefreshUser = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    await evaluateUser(auth.currentUser);
  }, [evaluateUser]);

  // Auto sign-out after 30 minutes of inactivity while authenticated.
  useEffect(() => {
    if (authStatus !== 'authorized') return;
    let timer = window.setTimeout(() => {
      setSessionExpired(true);
      void signOut(auth);
    }, IDLE_TIMEOUT_MS);

    const resetTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setSessionExpired(true);
        void signOut(auth);
      }, IDLE_TIMEOUT_MS);
    };

    const events = ['pointerdown', 'keydown', 'scroll'];
    events.forEach((evt) => window.addEventListener(evt, resetTimer, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
    };
  }, [authStatus]);

  // Fetch all admin-managed collections once authorized.
  const refreshAllData = useCallback(async () => {
    if (authStatus !== 'authorized') return;
    setLoadingData(true);
    try {
      const [vidList, projList, svcList, contentDoc, adminList] = await Promise.all([
        listAdminVideos(),
        listAdminProjects(),
        listAdminServices(),
        getMainSiteContent(),
        listAdmins(),
      ]);
      setVideos(vidList);
      setProjects(projList);
      setServices(svcList);
      setSiteContent(contentDoc);
      setAdmins(adminList);
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Failed to load Firestore data.'), 'error');
    } finally {
      setLoadingData(false);
    }
  }, [authStatus, showToast]);

  useEffect(() => {
    if (authStatus === 'authorized') {
      void refreshAllData();
    }
  }, [authStatus, refreshAllData]);

  const isPrimaryAdmin =
    Boolean(currentUser?.emailVerified) &&
    currentUser?.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

  const totalCount = videos.length;
  const activeCount = useMemo(() => videos.filter((v) => v.status === 'visible').length, [videos]);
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

  async function handleSaveVideo(data: VideoFormData) {
    try {
      if (editingVideo) {
        await updateVideoDoc(editingVideo.id, data);
        showToast(`Updated "${data.title}".`);
      } else {
        await createVideoDoc(data, videos.length);
        showToast(`Added "${data.title}" to Firestore.`);
      }
      setModalOpen(false);
      setEditingVideo(null);
      setVideos(await listAdminVideos());
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Could not save video.'), 'error');
    }
  }

  async function handleConfirmDeleteVideo() {
    if (!videoToDelete) return;
    try {
      await deleteVideoDoc(videoToDelete.id);
      showToast(`Deleted "${videoToDelete.title}".`);
      setVideoToDelete(null);
      setVideos(await listAdminVideos());
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Could not delete video.'), 'error');
    }
  }

  async function handleToggleVideoStatus(id: string) {
    const target = videos.find((v) => v.id === id);
    if (!target) return;
    try {
      await toggleVideoVisibilityDoc(id, target.status);
      setVideos(await listAdminVideos());
      showToast(
        target.status === 'visible'
          ? `"${target.title}" is now hidden from public visitors.`
          : `"${target.title}" is now published publicly.`
      );
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Could not update visibility.'), 'error');
    }
  }

  async function handleMoveVideo(id: string, direction: 'up' | 'down') {
    const idx = videos.findIndex((v) => v.id === id);
    if (idx === -1) return;
    const target = direction === 'up' ? idx - 1 : idx + 1;
    if (target < 0 || target >= videos.length) return;

    const copy = [...videos];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setVideos(copy.map((v, i) => ({ ...v, order: i })));

    try {
      await commitVideoOrder(copy);
      setVideos(await listAdminVideos());
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Could not reorder videos.'), 'error');
      setVideos(await listAdminVideos());
    }
  }

  async function handleReorderById(sourceId: string, targetId: string) {
    const fromIdx = videos.findIndex((v) => v.id === sourceId);
    const toIdx = videos.findIndex((v) => v.id === targetId);
    if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return;

    const copy = [...videos];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    setVideos(copy.map((v, i) => ({ ...v, order: i })));

    try {
      await commitVideoOrder(copy);
      setVideos(await listAdminVideos());
      showToast('Updated display order in Firestore.');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Could not save order.'), 'error');
      setVideos(await listAdminVideos());
    }
  }

  // Projects handlers
  async function handleCreateProject(data: ProjectFormData) {
    await createProjectDoc(data, projects.length);
    setProjects(await listAdminProjects());
    showToast(`Added project "${data.title}".`);
  }

  async function handleUpdateProject(id: string, data: ProjectFormData) {
    await updateProjectDoc(id, data);
    setProjects(await listAdminProjects());
    showToast(`Updated project "${data.title}".`);
  }

  async function handleToggleProjectStatus(project: PortfolioProject) {
    try {
      await toggleProjectVisibilityDoc(project.id, project.status);
      setProjects(await listAdminProjects());
      showToast(
        project.status === 'visible' ? 'Project hidden.' : 'Project published.'
      );
    } catch (err) {
      showToast(getReadableErrorMessage(err), 'error');
    }
  }

  async function handleConfirmDeleteProject() {
    if (!projectToDelete) return;
    try {
      await deleteProjectDoc(projectToDelete.id);
      setProjects(await listAdminProjects());
      showToast(`Deleted project "${projectToDelete.title}".`);
      setProjectToDelete(null);
    } catch (err) {
      showToast(getReadableErrorMessage(err), 'error');
    }
  }

  // Services handlers
  async function handleCreateService(data: ServiceFormData) {
    await createServiceDoc(data, services.length);
    setServices(await listAdminServices());
    showToast(`Added service "${data.title}".`);
  }

  async function handleUpdateService(id: string, data: ServiceFormData) {
    await updateServiceDoc(id, data);
    setServices(await listAdminServices());
    showToast(`Updated service "${data.title}".`);
  }

  async function handleToggleServiceStatus(service: StudioService) {
    try {
      await toggleServiceVisibilityDoc(service.id, service.status);
      setServices(await listAdminServices());
      showToast(service.status === 'visible' ? 'Service hidden.' : 'Service published.');
    } catch (err) {
      showToast(getReadableErrorMessage(err), 'error');
    }
  }

  async function handleConfirmDeleteService() {
    if (!serviceToDelete) return;
    try {
      await deleteServiceDoc(serviceToDelete.id);
      setServices(await listAdminServices());
      showToast(`Deleted service "${serviceToDelete.title}".`);
      setServiceToDelete(null);
    } catch (err) {
      showToast(getReadableErrorMessage(err), 'error');
    }
  }

  // Site Content handler
  async function handleSaveSiteContent(data: SiteContentData) {
    await saveMainSiteContent(data);
    setSiteContent(await getMainSiteContent());
    showToast('Published site content updates to Firestore.');
  }

  // Migration, seed, import, admins
  async function handleMigrateLegacy() {
    try {
      const migrated = await migrateLegacyVideosToFirestore(legacyVideos, videos);
      setVideos(await listAdminVideos());
      showToast(
        migrated > 0
          ? `Migrated ${migrated} video(s) safely into Firestore.`
          : 'All LocalStorage videos already exist in Firestore.'
      );
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Migration failed.'), 'error');
    }
  }

  async function handleSeedDefaults() {
    try {
      const res = await seedDefaultPortfolioContent();
      await refreshAllData();
      if (res.videosSeeded === 0 && res.servicesSeeded === 0 && !res.siteContentSeeded) {
        showToast('Collections already contain data — nothing overwritten.');
      } else {
        showToast(
          `Seeded ${res.videosSeeded} videos, ${res.servicesSeeded} services${res.siteContentSeeded ? ', and site content' : ''}.`
        );
      }
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Failed to seed defaults.'), 'error');
    }
  }

  async function handleImportJson(rawContent: string) {
    try {
      const parsed = parseImportedVideosJson(rawContent);
      const count = await importVideosToFirestore(parsed, videos.length);
      setVideos(await listAdminVideos());
      showToast(`Imported ${count} video(s) into Firestore.`);
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Invalid JSON backup file.'), 'error');
    }
  }

  async function handleAddAdmin(uid: string, email: string) {
    await addAdminRecord(uid, email);
    setAdmins(await listAdmins());
    showToast(`Granted admin access to ${email}.`);
  }

  async function handleRemoveAdmin(uid: string) {
    try {
      await removeAdminRecord(uid);
      setAdmins(await listAdmins());
      showToast('Removed admin access.');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Could not remove admin.'), 'error');
    }
  }

  async function handleSignOut() {
    await signOut(auth);
  }

  function navigate(target: AdminSection) {
    setSection(target);
    setMobileMenuOpen(false);
  }

  if (authStatus !== 'authorized') {
    return (
      <AdminAuthGate
        currentUser={currentUser}
        authStatus={authStatus}
        authBlockReason={authBlockReason}
        sessionExpired={sessionExpired}
        onClearSessionExpired={() => setSessionExpired(false)}
        onRefreshUser={handleRefreshUser}
      />
    );
  }

  const sectionTitleMap: Record<AdminSection, string> = {
    overview: 'Overview',
    videos: 'Manage Videos',
    projects: 'Projects',
    services: 'Services',
    content: 'Site Content',
    order: 'Order & Preview',
    data: 'Data & Security',
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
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

      <div className="px-3 py-4 border-t border-[#1E2636] space-y-2 shrink-0">
        {currentUser?.email && (
          <div className="px-3 pb-1">
            <p className="text-xs font-medium text-[#D6DCE8] truncate">{currentUser.email}</p>
            <p className="text-[11px] text-[#5C6678]">Verified admin session</p>
          </div>
        )}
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
          onClick={() => void handleSignOut()}
          className="w-full h-10 px-3 rounded-lg text-xs font-medium text-[#8B95A7] hover:text-red-300 hover:bg-red-500/10 flex items-center gap-2.5 transition-colors whitespace-nowrap cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          <span>Sign Out</span>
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

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void refreshAllData()}
              disabled={loadingData}
              aria-label="Refresh Firestore data"
              className="w-10 h-10 rounded-lg border border-[#1E2636] hover:bg-[#121722] text-[#8B95A7] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="h-10 px-4 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] text-white text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Video</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1280px] w-full mx-auto space-y-6 animate-panel-enter">
          {/* Non-intrusive migration banner when legacy LocalStorage videos exist */}
          {legacyVideos.length > 0 && section !== 'data' && (
            <div className="rounded-xl border border-[#2F7BFF]/40 bg-[#0D1017] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-[#D6DCE8] leading-relaxed">
                Detected <span className="font-semibold text-white">{legacyVideos.length}</span>{' '}
                legacy video(s) saved in browser LocalStorage. Migrate them safely into Cloud
                Firestore so they sync across devices.
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleMigrateLegacy()}
                  className="h-9 px-3.5 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                >
                  Migrate Now
                </button>
                <button
                  type="button"
                  onClick={() => navigate('data')}
                  className="h-9 px-3 rounded-lg border border-[#1E2636] text-xs text-[#8B95A7] hover:text-white whitespace-nowrap cursor-pointer"
                >
                  Manage
                </button>
              </div>
            </div>
          )}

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
                    Authenticated via Firebase Auth · Synced with Cloud Firestore.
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-[#0D1017] border border-[#1E2636] rounded-xl p-5">
                  <p className="text-xs font-medium text-[#8B95A7]">Total Portfolio Videos</p>
                  <p className="mt-3 text-3xl font-semibold text-white font-mono tabular-nums">
                    {totalCount}
                  </p>
                  <p className="mt-1 text-xs text-[#5C6678]">Cloud Firestore records</p>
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
                  <p className="mt-1 text-xs text-[#8B95A7]">Blocked from public reads</p>
                </div>
              </div>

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

                {loadingData && videos.length === 0 ? (
                  <div className="px-5 py-12 text-center text-sm text-[#8B95A7]">
                    Loading videos from Cloud Firestore...
                  </div>
                ) : videos.length === 0 ? (
                  <div className="px-5 py-14 text-center space-y-3">
                    <p className="text-sm text-[#8B95A7]">
                      Firestore has no portfolio videos yet. Add a video or load the 8 original
                      EditPeak Studio videos.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={openAddModal}
                        className="h-10 px-4 rounded-lg bg-[#2F7BFF] hover:bg-[#4A8FFF] text-sm font-semibold text-white cursor-pointer"
                      >
                        Add First Video
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSeedDefaults()}
                        className="h-10 px-4 rounded-lg border border-[#1E2636] hover:bg-[#121722] text-sm font-medium text-[#D6DCE8] cursor-pointer"
                      >
                        Seed 8 Default Videos
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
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
                                    video.status === 'visible' ? 'text-emerald-400' : 'text-[#8B95A7]'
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
                                    onClick={() => void handleToggleVideoStatus(video.id)}
                                    aria-label={video.status === 'visible' ? `Hide ${video.title}` : `Show ${video.title}`}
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
                                    aria-label={`Edit ${video.title}`}
                                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#8B95A7] hover:text-white hover:bg-[#1A2130] transition-colors cursor-pointer"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setVideoToDelete(video)}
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
                              {video.category} · {video.status === 'visible' ? 'Visible' : 'Hidden'}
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
                  Add, edit, hide, show, reorder, or delete videos in Cloud Firestore.
                </p>
              </div>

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
                    {(['all', 'visible', 'hidden'] as StatusFilter[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setStatusFilter(key)}
                        className={`px-3 h-full rounded-md text-xs font-medium capitalize transition-colors whitespace-nowrap cursor-pointer ${
                          statusFilter === key
                            ? 'bg-[#2F7BFF] text-white'
                            : 'text-[#8B95A7] hover:text-white'
                        }`}
                      >
                        {key}
                      </button>
                    ))}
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

              <div className="bg-[#0D1017] border border-[#1E2636] rounded-xl overflow-hidden">
                {filteredVideos.length === 0 ? (
                  <div className="px-5 py-14 text-center space-y-3">
                    <p className="text-sm text-[#8B95A7]">
                      {videos.length === 0
                        ? 'Your Firestore portfolio list is empty.'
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
                                <td className="py-3 pl-5 pr-3 font-mono tabular-nums text-xs text-[#8B95A7]">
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
                                    onClick={() => void handleToggleVideoStatus(video.id)}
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
                                      onClick={() => void handleMoveVideo(video.id, 'up')}
                                      aria-label={`Move ${video.title} up`}
                                      className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#8B95A7] hover:text-white hover:bg-[#1A2130] disabled:opacity-25 cursor-pointer"
                                    >
                                      <ArrowUp className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={globalIdx === videos.length - 1}
                                      onClick={() => void handleMoveVideo(video.id, 'down')}
                                      aria-label={`Move ${video.title} down`}
                                      className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#8B95A7] hover:text-white hover:bg-[#1A2130] disabled:opacity-25 cursor-pointer"
                                    >
                                      <ArrowDown className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openEditModal(video)}
                                      aria-label={`Edit ${video.title}`}
                                      className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#8B95A7] hover:text-white hover:bg-[#1A2130] cursor-pointer"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setVideoToDelete(video)}
                                      aria-label={`Delete ${video.title}`}
                                      className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#8B95A7] hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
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
                                      video.status === 'visible' ? 'text-emerald-400' : 'text-[#8B95A7]'
                                    }
                                  >
                                    {video.status === 'visible' ? 'Visible' : 'Hidden'}
                                  </span>
                                </p>
                              </div>
                            </div>

                            <div className="grid grid-cols-5 gap-2">
                              <button
                                type="button"
                                onClick={() => void handleToggleVideoStatus(video.id)}
                                className="col-span-2 h-10 rounded-lg border border-[#1E2636] text-xs font-medium text-[#D6DCE8] flex items-center justify-center gap-1.5 cursor-pointer"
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
                                onClick={() => void handleMoveVideo(video.id, 'up')}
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

          {/* PROJECTS */}
          {section === 'projects' && (
            <ProjectsManager
              projects={projects}
              onCreate={handleCreateProject}
              onUpdate={handleUpdateProject}
              onToggleStatus={handleToggleProjectStatus}
              onDelete={setProjectToDelete}
            />
          )}

          {/* SERVICES */}
          {section === 'services' && (
            <ServicesManager
              services={services}
              onCreate={handleCreateService}
              onUpdate={handleUpdateService}
              onToggleStatus={handleToggleServiceStatus}
              onDelete={setServiceToDelete}
            />
          )}

          {/* SITE CONTENT */}
          {section === 'content' && (
            <SiteContentEditor initialContent={siteContent} onSave={handleSaveSiteContent} />
          )}

          {/* ORDER & PREVIEW */}
          {section === 'order' && (
            <>
              <div>
                <h1
                  className="text-2xl font-bold tracking-tight text-white"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Order &amp; Preview
                </h1>
                <p className="mt-1 text-sm text-[#8B95A7]">
                  Arrange the display order persisted in Cloud Firestore.
                </p>
              </div>
              <VideoOrderList
                videos={videos}
                onMove={(id, dir) => void handleMoveVideo(id, dir)}
                onReorderById={(src, dst) => void handleReorderById(src, dst)}
                onToggleStatus={(id) => void handleToggleVideoStatus(id)}
              />
            </>
          )}

          {/* DATA & SECURITY */}
          {section === 'data' && (
            <AdminSettingsPanel
              userEmail={currentUser?.email ?? null}
              isPrimaryAdmin={isPrimaryAdmin}
              videos={videos}
              admins={admins}
              legacyVideos={legacyVideos}
              onMigrateLegacy={handleMigrateLegacy}
              onClearLegacy={() => setConfirmClearLegacy(true)}
              onSeedDefaults={handleSeedDefaults}
              onImportJson={handleImportJson}
              onAddAdmin={handleAddAdmin}
              onRemoveAdmin={handleRemoveAdmin}
            />
          )}
        </main>
      </div>

      {/* Add / Edit Video Modal */}
      <VideoFormModal
        open={modalOpen}
        editingVideo={editingVideo}
        onClose={() => {
          setModalOpen(false);
          setEditingVideo(null);
        }}
        onSubmit={(data) => void handleSaveVideo(data)}
      />

      <ConfirmDialog
        open={Boolean(videoToDelete)}
        title="Delete Video"
        description={
          videoToDelete
            ? `Permanently remove "${videoToDelete.title}" from Cloud Firestore?`
            : ''
        }
        confirmLabel="Delete Video"
        destructive
        onConfirm={() => void handleConfirmDeleteVideo()}
        onCancel={() => setVideoToDelete(null)}
      />

      <ConfirmDialog
        open={Boolean(projectToDelete)}
        title="Delete Project"
        description={
          projectToDelete
            ? `Permanently remove "${projectToDelete.title}" from Cloud Firestore?`
            : ''
        }
        confirmLabel="Delete Project"
        destructive
        onConfirm={() => void handleConfirmDeleteProject()}
        onCancel={() => setProjectToDelete(null)}
      />

      <ConfirmDialog
        open={Boolean(serviceToDelete)}
        title="Delete Service"
        description={
          serviceToDelete
            ? `Permanently remove "${serviceToDelete.title}" from Cloud Firestore?`
            : ''
        }
        confirmLabel="Delete Service"
        destructive
        onConfirm={() => void handleConfirmDeleteService()}
        onCancel={() => setServiceToDelete(null)}
      />

      <ConfirmDialog
        open={confirmClearLegacy}
        title="Clear Legacy LocalStorage Copy"
        description="Only clear the local copy after confirming all videos have migrated to Cloud Firestore."
        confirmLabel="Clear Local Copy"
        destructive
        onConfirm={() => {
          clearLegacyLocalVideos();
          setLegacyVideos([]);
          setConfirmClearLegacy(false);
          showToast('Cleared legacy LocalStorage copy.');
        }}
        onCancel={() => setConfirmClearLegacy(false)}
      />

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 max-w-[360px] rounded-lg px-4 py-3 text-xs font-medium border animate-panel-enter ${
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
