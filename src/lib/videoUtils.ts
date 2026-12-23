export type ParsedVideoSource =
  | { kind: 'vimeo'; embedUrl: string; videoId: string }
  | { kind: 'youtube'; embedUrl: string; videoId: string; thumbnailFallback: string }
  | { kind: 'direct'; srcUrl: string }
  | { kind: 'link'; hrefUrl: string };

/**
 * Only permit http/https URLs to prevent javascript:, data:, or vbscript: injection.
 */
export function isSafeHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeSafeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return isSafeHttpUrl(trimmed) ? trimmed : '';
}

export function extractVimeoId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'player.vimeo.com') {
      const match = parsed.pathname.match(/^\/video\/(\d+)/);
      return match ? match[1] : null;
    }
    if (host === 'vimeo.com') {
      const match = parsed.pathname.match(/^\/(?:channels\/[^/]+\/|groups\/[^/]+\/videos\/|video\/)?(\d+)/);
      return match ? match[1] : null;
    }
  } catch {
    return null;
  }
  return null;
}

export function extractYouTubeId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.replace(/^www\./, '').replace(/^m\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.slice(1).split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (parsed.pathname === '/watch') {
        const v = parsed.searchParams.get('v') ?? '';
        return /^[a-zA-Z0-9_-]{11}$/.test(v) ? v : null;
      }
      const match = parsed.pathname.match(/^\/(?:embed|shorts|v)\/([a-zA-Z0-9_-]{11})/);
      return match ? match[1] : null;
    }
  } catch {
    return null;
  }
  return null;
}

export function parseVideoSource(rawUrl: string): ParsedVideoSource | null {
  const safe = normalizeSafeUrl(rawUrl);
  if (!safe) return null;

  const vimeoId = extractVimeoId(safe);
  if (vimeoId) {
    return {
      kind: 'vimeo',
      videoId: vimeoId,
      embedUrl: `https://player.vimeo.com/video/${vimeoId}?title=0&byline=0&portrait=0&controls=0`,
    };
  }

  const ytId = extractYouTubeId(safe);
  if (ytId) {
    return {
      kind: 'youtube',
      videoId: ytId,
      embedUrl: `https://www.youtube.com/embed/${ytId}?rel=0`,
      thumbnailFallback: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
    };
  }

  if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(safe)) {
    return { kind: 'direct', srcUrl: safe };
  }

  return { kind: 'link', hrefUrl: safe };
}

export function getVideoPlatformLabel(rawUrl: string): string {
  const parsed = parseVideoSource(rawUrl);
  if (!parsed) return 'Invalid URL';
  if (parsed.kind === 'vimeo') return 'Vimeo';
  if (parsed.kind === 'youtube') return 'YouTube';
  if (parsed.kind === 'direct') return 'Direct Video';
  return 'External Link';
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}
