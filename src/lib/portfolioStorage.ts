import {
  DEFAULT_PORTFOLIO_VIDEOS,
  PORTFOLIO_STORAGE_KEY,
  PortfolioVideo,
  VideoFormData,
} from '../types/video';
import { isSafeHttpUrl, normalizeSafeUrl } from './videoUtils';

function normalizeOrder(list: PortfolioVideo[]): PortfolioVideo[] {
  return [...list]
    .sort((a, b) => a.order - b.order)
    .map((video, idx) => ({ ...video, order: idx }));
}

function sanitizeVideoRecord(raw: unknown, fallbackOrder: number): PortfolioVideo | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const title = typeof obj.title === 'string' ? obj.title.trim() : '';
  const videoUrl = typeof obj.videoUrl === 'string' ? normalizeSafeUrl(obj.videoUrl) : '';
  if (!title || !videoUrl) return null;

  const thumbnailUrl =
    typeof obj.thumbnailUrl === 'string' ? normalizeSafeUrl(obj.thumbnailUrl) : '';
  const category =
    typeof obj.category === 'string' && obj.category.trim() ? obj.category.trim() : 'Edit';
  const description = typeof obj.description === 'string' ? obj.description.trim() : '';
  const status = obj.status === 'hidden' ? 'hidden' : 'visible';
  const order = typeof obj.order === 'number' && Number.isFinite(obj.order) ? obj.order : fallbackOrder;
  const now = new Date().toISOString();

  return {
    id:
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim()
        : `ep-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title,
    videoUrl,
    thumbnailUrl,
    category,
    description,
    status,
    order,
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : now,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : now,
  };
}

export function loadVideos(): PortfolioVideo[] {
  try {
    const raw = window.localStorage.getItem(PORTFOLIO_STORAGE_KEY);
    if (!raw) {
      saveVideos(DEFAULT_PORTFOLIO_VIDEOS);
      return normalizeOrder(DEFAULT_PORTFOLIO_VIDEOS);
    }

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      saveVideos(DEFAULT_PORTFOLIO_VIDEOS);
      return normalizeOrder(DEFAULT_PORTFOLIO_VIDEOS);
    }

    const sanitized = parsed
      .map((item, idx) => sanitizeVideoRecord(item, idx))
      .filter((item): item is PortfolioVideo => item !== null);

    return normalizeOrder(sanitized);
  } catch {
    return normalizeOrder(DEFAULT_PORTFOLIO_VIDEOS);
  }
}

export function saveVideos(videos: PortfolioVideo[]): PortfolioVideo[] {
  const normalized = normalizeOrder(videos);
  try {
    window.localStorage.setItem(PORTFOLIO_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
  return normalized;
}

export function createVideo(videos: PortfolioVideo[], input: VideoFormData): PortfolioVideo[] {
  const now = new Date().toISOString();
  const safeVideoUrl = input.videoUrl.trim();
  if (!isSafeHttpUrl(safeVideoUrl)) {
    throw new Error('Please enter a valid http:// or https:// video URL.');
  }

  const safeThumb = input.thumbnailUrl.trim();
  if (safeThumb && !isSafeHttpUrl(safeThumb)) {
    throw new Error('Thumbnail URL must start with http:// or https://.');
  }

  const newVideo: PortfolioVideo = {
    id: `ep-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: input.title.trim(),
    videoUrl: safeVideoUrl,
    thumbnailUrl: safeThumb,
    category: input.category.trim() || 'Edit',
    description: input.description.trim(),
    status: input.status,
    order: videos.length,
    createdAt: now,
    updatedAt: now,
  };

  return saveVideos([...videos, newVideo]);
}

export function updateVideo(
  videos: PortfolioVideo[],
  id: string,
  input: VideoFormData
): PortfolioVideo[] {
  const safeVideoUrl = input.videoUrl.trim();
  if (!isSafeHttpUrl(safeVideoUrl)) {
    throw new Error('Please enter a valid http:// or https:// video URL.');
  }

  const safeThumb = input.thumbnailUrl.trim();
  if (safeThumb && !isSafeHttpUrl(safeThumb)) {
    throw new Error('Thumbnail URL must start with http:// or https://.');
  }

  const now = new Date().toISOString();
  const next = videos.map((video) =>
    video.id === id
      ? {
          ...video,
          title: input.title.trim(),
          videoUrl: safeVideoUrl,
          thumbnailUrl: safeThumb,
          category: input.category.trim() || 'Edit',
          description: input.description.trim(),
          status: input.status,
          updatedAt: now,
        }
      : video
  );

  return saveVideos(next);
}

export function deleteVideo(videos: PortfolioVideo[], id: string): PortfolioVideo[] {
  return saveVideos(videos.filter((video) => video.id !== id));
}

export function toggleVideoStatus(videos: PortfolioVideo[], id: string): PortfolioVideo[] {
  const now = new Date().toISOString();
  return saveVideos(
    videos.map((video) =>
      video.id === id
        ? {
            ...video,
            status: video.status === 'visible' ? 'hidden' : 'visible',
            updatedAt: now,
          }
        : video
    )
  );
}

export function moveVideo(
  videos: PortfolioVideo[],
  id: string,
  direction: 'up' | 'down'
): PortfolioVideo[] {
  const ordered = normalizeOrder(videos);
  const index = ordered.findIndex((video) => video.id === id);
  if (index === -1) return ordered;

  const target = direction === 'up' ? index - 1 : index + 1;
  if (target < 0 || target >= ordered.length) return ordered;

  const copy = [...ordered];
  const [item] = copy.splice(index, 1);
  copy.splice(target, 0, item);

  return saveVideos(copy.map((video, idx) => ({ ...video, order: idx })));
}

export function reorderVideosById(
  videos: PortfolioVideo[],
  sourceId: string,
  targetId: string
): PortfolioVideo[] {
  if (sourceId === targetId) return videos;
  const ordered = normalizeOrder(videos);
  const fromIdx = ordered.findIndex((v) => v.id === sourceId);
  const toIdx = ordered.findIndex((v) => v.id === targetId);
  if (fromIdx === -1 || toIdx === -1) return ordered;

  const copy = [...ordered];
  const [moved] = copy.splice(fromIdx, 1);
  copy.splice(toIdx, 0, moved);

  return saveVideos(copy.map((video, idx) => ({ ...video, order: idx })));
}

export function resetDefaultVideos(): PortfolioVideo[] {
  return saveVideos(DEFAULT_PORTFOLIO_VIDEOS);
}

export function exportVideosAsJson(videos: PortfolioVideo[]): void {
  const blob = new Blob([JSON.stringify(videos, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `editpeak-portfolio-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function parseImportedVideosJson(rawJson: string): PortfolioVideo[] {
  const parsed: unknown = JSON.parse(rawJson);
  if (!Array.isArray(parsed)) {
    throw new Error('Backup file must contain a JSON array of videos.');
  }
  const sanitized = parsed
    .map((item, idx) => sanitizeVideoRecord(item, idx))
    .filter((item): item is PortfolioVideo => item !== null);

  if (sanitized.length === 0 && parsed.length > 0) {
    throw new Error('No valid video entries were found in the JSON file.');
  }
  return normalizeOrder(sanitized);
}
