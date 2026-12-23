export type VideoVisibility = 'visible' | 'hidden';

export interface PortfolioVideo {
  id: string;
  title: string;
  videoUrl: string;
  thumbnailUrl: string;
  category: string;
  description: string;
  status: VideoVisibility;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface VideoFormData {
  title: string;
  videoUrl: string;
  thumbnailUrl: string;
  category: string;
  description: string;
  status: VideoVisibility;
}

export const PORTFOLIO_STORAGE_KEY = 'editpeak_portfolio_videos_v1';

export const PRESET_CATEGORIES: string[] = [
  'Real Estate',
  'Cinematic',
  'Social Media',
  'Personal Brand',
  'Edit',
  'Short Form',
  'Motion Design',
  'Long Form',
  'Brand Content',
];

const SEED_TIMESTAMP = '2026-01-15T10:00:00.000Z';

export const DEFAULT_PORTFOLIO_VIDEOS: PortfolioVideo[] = [
  {
    id: 'ep-default-01',
    title: 'Real Estate',
    videoUrl: 'https://player.vimeo.com/video/1228593763?title=0&byline=0&portrait=0&controls=0',
    thumbnailUrl: '',
    category: 'Real Estate',
    description: 'Property walkthrough cut with smooth pacing and clean transitions.',
    status: 'visible',
    order: 0,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'ep-default-02',
    title: 'Real Estate',
    videoUrl: 'https://player.vimeo.com/video/1228687001?title=0&byline=0&portrait=0&controls=0',
    thumbnailUrl: '',
    category: 'Real Estate',
    description: 'Architectural showcase tailored for luxury listings.',
    status: 'visible',
    order: 1,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'ep-default-03',
    title: 'Real Estate',
    videoUrl: 'https://player.vimeo.com/video/1228488289?title=0&byline=0&portrait=0&controls=0',
    thumbnailUrl: '',
    category: 'Real Estate',
    description: 'Interior highlight edit graded for clarity and warmth.',
    status: 'visible',
    order: 2,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'ep-default-04',
    title: 'Cinematic',
    videoUrl: 'https://player.vimeo.com/video/1228488419?title=0&byline=0&portrait=0&controls=0',
    thumbnailUrl: '',
    category: 'Cinematic',
    description: 'Atmospheric story cut combining sound design and color grading.',
    status: 'visible',
    order: 3,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'ep-default-05',
    title: 'Real Estate',
    videoUrl: 'https://player.vimeo.com/video/1229167320?title=0&byline=0&portrait=0&controls=0',
    thumbnailUrl: '',
    category: 'Real Estate',
    description: 'Dynamic tour edit built for high viewer retention.',
    status: 'visible',
    order: 4,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'ep-default-06',
    title: 'Social Media',
    videoUrl: 'https://player.vimeo.com/video/1228518455?title=0&byline=0&portrait=0&controls=0',
    thumbnailUrl: '',
    category: 'Social Media',
    description: 'Fast-paced short-form edit optimized for mobile feeds.',
    status: 'visible',
    order: 5,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'ep-default-07',
    title: 'Personal Brand',
    videoUrl: 'https://player.vimeo.com/video/1228504773?title=0&byline=0&portrait=0&controls=0',
    thumbnailUrl: '',
    category: 'Personal Brand',
    description: 'Creator-focused edit highlighting message and visual polish.',
    status: 'visible',
    order: 6,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'ep-default-08',
    title: 'Edit',
    videoUrl: 'https://player.vimeo.com/video/1228595683?title=0&byline=0&portrait=0&controls=0',
    thumbnailUrl: '',
    category: 'Edit',
    description: 'Creative rhythm edit featuring motion accents and sharp cuts.',
    status: 'visible',
    order: 7,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
];
