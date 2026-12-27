import type {
  PortfolioProject,
  PortfolioVideo,
  ProjectFormData,
  PublishStatus,
  ServiceFormData,
  SiteContentData,
  StudioService,
  VideoFormData,
} from '../types/video';
import type { LegacyLocalVideo } from './legacyLocalStorage';

const CSRF_HEADERS: Record<string, string> = {
  'X-Requested-With': 'EditPeakAdmin',
};

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };

  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (method !== 'GET' && method !== 'HEAD') {
    Object.assign(headers, CSRF_HEADERS);
  }

  const response = await fetch(url, {
    ...options,
    method,
    headers,
    credentials: 'include',
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    const message =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error?: unknown }).error === 'string'
        ? String((data as { error: string }).error)
        : `Request failed (${response.status}).`;
    throw new ApiError(message, response.status);
  }

  if (data === null || typeof data !== 'object') {
    throw new ApiError(
      'Unexpected server response. Ensure the EditPeak Studio Express backend is running.',
      response.status
    );
  }

  return data as T;
}

export interface AuthStatusResponse {
  configured: boolean;
  envPasswordLocked: boolean;
  authenticated: boolean;
  email: string | null;
  suggestedEmail: string | null;
}

export interface BootstrapResponse {
  videos: PortfolioVideo[];
  projects: PortfolioProject[];
  services: StudioService[];
  siteContent: SiteContentData | null;
  adminEmail: string;
  envPasswordLocked: boolean;
}

// ─── Authentication ──────────────────────────────────────────────────────────
export function getAuthStatus(): Promise<AuthStatusResponse> {
  return requestJson<AuthStatusResponse>('/api/auth/status');
}

export function setupInitialAdmin(email: string, password: string): Promise<{ authenticated: boolean; email: string }> {
  return requestJson('/api/auth/setup', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function loginAdmin(
  email: string,
  password: string
): Promise<{ authenticated: boolean; email: string; envPasswordLocked: boolean }> {
  return requestJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function logoutAdmin(): Promise<{ ok: boolean }> {
  return requestJson('/api/auth/logout', { method: 'POST' });
}

export function changeAdminPassword(
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean; message: string }> {
  return requestJson('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

// ─── Portfolio Admin Data ────────────────────────────────────────────────────
export function fetchAdminBootstrap(): Promise<BootstrapResponse> {
  return requestJson<BootstrapResponse>('/api/admin/bootstrap');
}

// Videos
export async function listAdminVideos(): Promise<PortfolioVideo[]> {
  const res = await requestJson<{ videos: PortfolioVideo[] }>('/api/admin/videos');
  return res.videos;
}

export async function createVideo(data: VideoFormData): Promise<PortfolioVideo> {
  const res = await requestJson<{ video: PortfolioVideo }>('/api/admin/videos', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  return res.video;
}

export async function updateVideo(id: string, data: VideoFormData): Promise<PortfolioVideo> {
  const res = await requestJson<{ video: PortfolioVideo }>(`/api/admin/videos/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
  return res.video;
}

export async function toggleVideoStatus(id: string, currentStatus: PublishStatus): Promise<PortfolioVideo> {
  const nextStatus: PublishStatus = currentStatus === 'visible' ? 'hidden' : 'visible';
  const res = await requestJson<{ video: PortfolioVideo }>(`/api/admin/videos/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status: nextStatus }),
  });
  return res.video;
}

export function deleteVideo(id: string): Promise<{ ok: boolean }> {
  return requestJson(`/api/admin/videos/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function reorderVideos(orderedIds: string[]): Promise<PortfolioVideo[]> {
  const res = await requestJson<{ videos: PortfolioVideo[] }>('/api/admin/videos/reorder', {
    method: 'POST',
    body: JSON.stringify({ orderedIds }),
  });
  return res.videos;
}

export function importVideos(items: VideoFormData[]): Promise<{ imported: number; videos: PortfolioVideo[] }> {
  return requestJson('/api/admin/videos/import', {
    method: 'POST',
    body: JSON.stringify({ items }),
  });
}

export function migrateLegacyVideos(
  items: LegacyLocalVideo[]
): Promise<{ migrated: number; videos: PortfolioVideo[] }> {
  return requestJson('/api/admin/migrate-legacy', {
    method: 'POST',
    body: JSON.stringify({ items }),
  });
}

// Projects
export async function listAdminProjects(): Promise<PortfolioProject[]> {
  const res = await requestJson<{ projects: PortfolioProject[] }>('/api/admin/projects');
  return res.projects;
}

export async function createProject(data: ProjectFormData): Promise<PortfolioProject> {
  const res = await requestJson<{ project: PortfolioProject }>('/api/admin/projects', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  return res.project;
}

export async function updateProject(id: string, data: ProjectFormData): Promise<PortfolioProject> {
  const res = await requestJson<{ project: PortfolioProject }>(`/api/admin/projects/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
  return res.project;
}

export async function toggleProjectStatus(id: string, currentStatus: PublishStatus): Promise<PortfolioProject> {
  const nextStatus: PublishStatus = currentStatus === 'visible' ? 'hidden' : 'visible';
  const res = await requestJson<{ project: PortfolioProject }>(`/api/admin/projects/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status: nextStatus }),
  });
  return res.project;
}

export function deleteProject(id: string): Promise<{ ok: boolean }> {
  return requestJson(`/api/admin/projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

// Services
export async function listAdminServices(): Promise<StudioService[]> {
  const res = await requestJson<{ services: StudioService[] }>('/api/admin/services');
  return res.services;
}

export async function createService(data: ServiceFormData): Promise<StudioService> {
  const res = await requestJson<{ service: StudioService }>('/api/admin/services', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  return res.service;
}

export async function updateService(id: string, data: ServiceFormData): Promise<StudioService> {
  const res = await requestJson<{ service: StudioService }>(`/api/admin/services/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
  return res.service;
}

export async function toggleServiceStatus(id: string, currentStatus: PublishStatus): Promise<StudioService> {
  const nextStatus: PublishStatus = currentStatus === 'visible' ? 'hidden' : 'visible';
  const res = await requestJson<{ service: StudioService }>(`/api/admin/services/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status: nextStatus }),
  });
  return res.service;
}

export function deleteService(id: string): Promise<{ ok: boolean }> {
  return requestJson(`/api/admin/services/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

// Site Content
export async function saveSiteContent(data: SiteContentData): Promise<SiteContentData> {
  const res = await requestJson<{ siteContent: SiteContentData }>('/api/admin/site-content', {
    method: 'PUT',
    body: JSON.stringify(data),
  });
  return res.siteContent;
}

export function seedDefaults(): Promise<{
  videosSeeded: number;
  servicesSeeded: number;
  siteContentSeeded: boolean;
}> {
  return requestJson('/api/admin/seed-defaults', { method: 'POST' });
}

export function getReadableErrorMessage(error: unknown, fallback = 'Operation failed.'): string {
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
