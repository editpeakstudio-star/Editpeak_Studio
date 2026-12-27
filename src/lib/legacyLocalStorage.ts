import { PORTFOLIO_STORAGE_KEY, PortfolioVideo, VideoFormData } from '../types/video';
import { normalizeSafeUrl } from './videoUtils';

export interface LegacyLocalVideo extends VideoFormData {
  id: string;
  order: number;
}

/**
 * Reads any legacy videos stored in browser LocalStorage from before the Firestore upgrade.
 * Never writes or authenticates using LocalStorage.
 */
export function readLegacyLocalVideos(): LegacyLocalVideo[] {
  try {
    const raw = window.localStorage.getItem(PORTFOLIO_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const valid: LegacyLocalVideo[] = [];
    parsed.forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const obj = item as Record<string, unknown>;
      const title = typeof obj.title === 'string' ? obj.title.trim() : '';
      const videoUrl = typeof obj.videoUrl === 'string' ? normalizeSafeUrl(obj.videoUrl) : '';
      if (!title || !videoUrl) return;

      const rawId = typeof obj.id === 'string' ? obj.id.trim() : '';
      const safeId = /^[a-zA-Z0-9_-]{1,128}$/.test(rawId)
        ? rawId
        : `migrated-${idx + 1}`;

      valid.push({
        id: safeId,
        title: title.slice(0, 120),
        videoUrl: videoUrl.slice(0, 1000),
        thumbnailUrl:
          typeof obj.thumbnailUrl === 'string'
            ? normalizeSafeUrl(obj.thumbnailUrl).slice(0, 1000)
            : '',
        category:
          typeof obj.category === 'string' && obj.category.trim()
            ? obj.category.trim().slice(0, 60)
            : 'Edit',
        description:
          typeof obj.description === 'string' ? obj.description.trim().slice(0, 600) : '',
        status: obj.status === 'hidden' ? 'hidden' : 'visible',
        order:
          typeof obj.order === 'number' && Number.isFinite(obj.order) && obj.order >= 0
            ? Math.min(10000, Math.round(obj.order))
            : idx,
      });
    });

    return valid.sort((a, b) => a.order - b.order);
  } catch {
    return [];
  }
}

export function clearLegacyLocalVideos(): void {
  try {
    window.localStorage.removeItem(PORTFOLIO_STORAGE_KEY);
    // Also clean up any deprecated local browser lock key from earlier versions.
    window.localStorage.removeItem('editpeak_admin_local_lock_v1');
  } catch {
    // Ignore storage errors
  }
}

export function exportVideosAsJson(videos: PortfolioVideo[]): void {
  const blob = new Blob([JSON.stringify(videos, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `editpeak-firestore-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function parseImportedVideosJson(rawJson: string): VideoFormData[] {
  const parsed: unknown = JSON.parse(rawJson);
  if (!Array.isArray(parsed)) {
    throw new Error('Backup file must contain a JSON array of videos.');
  }

  const sanitized: VideoFormData[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const title = typeof obj.title === 'string' ? obj.title.trim() : '';
    const videoUrl = typeof obj.videoUrl === 'string' ? normalizeSafeUrl(obj.videoUrl) : '';
    if (!title || !videoUrl) continue;

    sanitized.push({
      title: title.slice(0, 120),
      videoUrl: videoUrl.slice(0, 1000),
      thumbnailUrl:
        typeof obj.thumbnailUrl === 'string'
          ? normalizeSafeUrl(obj.thumbnailUrl).slice(0, 1000)
          : '',
      category:
        typeof obj.category === 'string' && obj.category.trim()
          ? obj.category.trim().slice(0, 60)
          : 'Edit',
      description:
        typeof obj.description === 'string' ? obj.description.trim().slice(0, 600) : '',
      status: obj.status === 'hidden' ? 'hidden' : 'visible',
    });
  }

  if (sanitized.length === 0) {
    throw new Error('No valid video entries were found in the JSON file.');
  }
  return sanitized;
}
