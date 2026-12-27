import { extractVimeoId, extractYouTubeId, isSafeHttpUrl } from './lib/videoUtils';

declare global {
  interface Window {
    epSetupVimeoPlayers?: () => void;
  }
}

interface PublicVideo {
  id: string;
  title: string;
  videoUrl: string;
  thumbnailUrl: string;
  category: string;
  description: string;
  order: number;
}

interface PublicService {
  id: string;
  title: string;
  description: string;
  order: number;
}

interface PublicSiteContent {
  heroEyebrow?: string;
  heroHeading?: string;
  heroAccent?: string;
  heroText?: string;
  workSubtext?: string;
  contactEmail?: string;
}

interface PublicPortfolioPayload {
  videos?: PublicVideo[];
  services?: PublicService[];
  siteContent?: PublicSiteContent | null;
}

async function fetchPublishedPortfolio(): Promise<PublicPortfolioPayload | null> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch('/api/public/portfolio', {
      method: 'GET',
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return (await response.json()) as PublicPortfolioPayload;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeout);
  }
}

function buildMediaElement(video: PublicVideo): HTMLElement {
  const safeUrl = isSafeHttpUrl(video.videoUrl) ? video.videoUrl.trim() : '';
  const safeThumb = isSafeHttpUrl(video.thumbnailUrl) ? video.thumbnailUrl.trim() : '';

  const vimeoId = extractVimeoId(safeUrl);
  if (vimeoId) {
    const iframe = document.createElement('iframe');
    iframe.src = `https://player.vimeo.com/video/${vimeoId}?title=0&byline=0&portrait=0&controls=0`;
    iframe.style.width = '100%';
    iframe.style.height = '100%';
    iframe.style.border = '0';
    iframe.setAttribute('allow', 'autoplay; fullscreen; picture-in-picture');
    iframe.setAttribute('allowfullscreen', '');
    iframe.setAttribute('title', video.title || 'Portfolio video');
    return iframe;
  }

  const ytId = extractYouTubeId(safeUrl);
  if (ytId) {
    const iframe = document.createElement('iframe');
    iframe.src = `https://www.youtube.com/embed/${ytId}?rel=0`;
    iframe.style.width = '100%';
    iframe.style.height = '100%';
    iframe.style.border = '0';
    iframe.setAttribute(
      'allow',
      'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share'
    );
    iframe.setAttribute('allowfullscreen', '');
    iframe.setAttribute('title', video.title || 'Portfolio video');
    return iframe;
  }

  if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(safeUrl)) {
    const player = document.createElement('video');
    player.src = safeUrl;
    player.controls = true;
    player.playsInline = true;
    player.preload = 'metadata';
    if (safeThumb) player.poster = safeThumb;
    player.style.width = '100%';
    player.style.height = '100%';
    player.style.objectFit = 'cover';
    player.style.display = 'block';
    return player;
  }

  const link = document.createElement('a');
  link.href = safeUrl;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.style.display = 'flex';
  link.style.alignItems = 'center';
  link.style.justifyContent = 'center';
  link.style.width = '100%';
  link.style.height = '100%';
  link.style.position = 'relative';
  link.style.textDecoration = 'none';
  link.style.color = '#fff';
  link.style.background = 'linear-gradient(135deg, rgba(20,24,38,1) 0%, rgba(12,14,22,1) 100%)';

  if (safeThumb) {
    const img = document.createElement('img');
    img.src = safeThumb;
    img.alt = video.title || 'Portfolio thumbnail';
    img.referrerPolicy = 'no-referrer';
    img.style.position = 'absolute';
    img.style.inset = '0';
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'cover';
    link.appendChild(img);

    const scrim = document.createElement('span');
    scrim.style.position = 'absolute';
    scrim.style.inset = '0';
    scrim.style.background = 'linear-gradient(to top, rgba(0,0,0,0.65), rgba(0,0,0,0.2))';
    link.appendChild(scrim);
  }

  const label = document.createElement('span');
  label.textContent = 'Watch Video ↗';
  label.style.position = 'relative';
  label.style.zIndex = '2';
  label.style.padding = '10px 18px';
  label.style.borderRadius = '999px';
  label.style.background = 'rgba(15, 18, 28, 0.85)';
  label.style.border = '1px solid rgba(255,255,255,0.2)';
  label.style.fontSize = '13px';
  link.appendChild(label);

  return link;
}

function renderVideos(videos: PublicVideo[]) {
  const grid = document.querySelector('.portfolio-grid');
  if (!grid) return;

  grid.textContent = '';

  videos.forEach((video, index) => {
    const card = document.createElement('article');
    card.className = 'work-card visible';

    const frame = document.createElement('div');
    frame.className = 'video-frame';
    frame.appendChild(buildMediaElement(video));

    const label = document.createElement('div');
    label.className = 'video-label';

    const numSpan = document.createElement('span');
    numSpan.textContent = String(index + 1).padStart(2, '0');

    const catSpan = document.createElement('span');
    catSpan.textContent = (video.category || video.title || 'EDIT').toUpperCase();

    label.appendChild(numSpan);
    label.appendChild(catSpan);
    frame.appendChild(label);

    const info = document.createElement('div');
    info.className = 'work-info';

    const textWrap = document.createElement('div');
    const titleEl = document.createElement('h3');
    titleEl.textContent = video.title || 'Untitled Video';
    textWrap.appendChild(titleEl);

    if (video.description.trim()) {
      const descEl = document.createElement('p');
      descEl.textContent = video.description.trim();
      descEl.style.marginTop = '6px';
      descEl.style.fontSize = '14px';
      descEl.style.lineHeight = '1.5';
      descEl.style.color = 'rgba(255,255,255,0.62)';
      textWrap.appendChild(descEl);
    }

    const arrow = document.createElement('span');
    arrow.className = 'arrow';
    arrow.textContent = '↗';

    info.appendChild(textWrap);
    info.appendChild(arrow);

    card.appendChild(frame);
    card.appendChild(info);
    grid.appendChild(card);
  });

  if (typeof window.epSetupVimeoPlayers === 'function') {
    window.epSetupVimeoPlayers();
  }
}

function renderServices(services: PublicService[]) {
  const container = document.querySelector('.services');
  if (!container) return;

  container.textContent = '';

  services.forEach((svc, idx) => {
    const row = document.createElement('div');
    row.className = 'service visible';

    const num = document.createElement('span');
    num.textContent = String(idx + 1).padStart(2, '0');

    const textWrap = document.createElement('div');
    const title = document.createElement('h3');
    title.textContent = svc.title;
    textWrap.appendChild(title);

    if (svc.description.trim()) {
      const desc = document.createElement('p');
      desc.textContent = svc.description.trim();
      desc.style.marginTop = '4px';
      desc.style.fontSize = '14px';
      desc.style.color = 'rgba(255,255,255,0.62)';
      textWrap.appendChild(desc);
    }

    const arrow = document.createElement('b');
    arrow.textContent = '↗';

    row.appendChild(num);
    row.appendChild(textWrap);
    row.appendChild(arrow);
    container.appendChild(row);
  });
}

function applySiteContent(content: PublicSiteContent | null | undefined) {
  if (!content) return;

  const eyebrowText = (content.heroEyebrow || '').trim();
  const eyebrow = document.querySelector('.hero-copy .eyebrow');
  if (eyebrow && eyebrowText) {
    const dot = eyebrow.querySelector('.status-dot');
    eyebrow.textContent = '';
    if (dot) eyebrow.appendChild(dot);
    eyebrow.appendChild(document.createTextNode(` ${eyebrowText}`));
  }

  const heading = (content.heroHeading || '').trim();
  const accent = (content.heroAccent || '').trim();
  const h1 = document.querySelector('.hero-copy h1');
  if (h1 && heading) {
    h1.textContent = `${heading} `;
    if (accent) {
      const em = document.createElement('em');
      em.textContent = accent;
      h1.appendChild(em);
    }
  }

  const heroCopy = (content.heroText || '').trim();
  const heroText = document.querySelector('.hero-copy .hero-text');
  if (heroText && heroCopy) {
    heroText.textContent = heroCopy;
  }

  const workCopy = (content.workSubtext || '').trim();
  const workSub = document.querySelector('#work .section-heading > p');
  if (workSub && workCopy) {
    workSub.textContent = workCopy;
  }

  const email = (content.contactEmail || '').trim();
  const emailLink = document.querySelector('#contact .contact-email') as HTMLAnchorElement | null;
  if (emailLink && email) {
    emailLink.href = `mailto:${email}`;
    emailLink.textContent = `${email} `;
    const span = document.createElement('span');
    span.textContent = '↗';
    emailLink.appendChild(span);
  }
}

async function syncPublishedPortfolio() {
  const payload = await fetchPublishedPortfolio();
  if (!payload) return;

  if (Array.isArray(payload.videos) && payload.videos.length > 0) {
    const videos = payload.videos
      .filter((v) => v && typeof v.videoUrl === 'string' && isSafeHttpUrl(v.videoUrl))
      .sort((a, b) => a.order - b.order);
    if (videos.length > 0) {
      renderVideos(videos);
    }
  }

  if (Array.isArray(payload.services) && payload.services.length > 0) {
    const services = payload.services
      .filter((s) => s && typeof s.title === 'string' && s.title.trim().length > 0)
      .sort((a, b) => a.order - b.order);
    if (services.length > 0) {
      renderServices(services);
    }
  }

  if (payload.siteContent) {
    applySiteContent(payload.siteContent);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    void syncPublishedPortfolio();
  });
} else {
  void syncPublishedPortfolio();
}
