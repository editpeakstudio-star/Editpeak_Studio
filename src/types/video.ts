export type PublishStatus = 'visible' | 'hidden';
export type VideoVisibility = PublishStatus;

export const VALIDATION_LIMITS = {
  idMax: 128,
  titleMax: 120,
  serviceTitleMax: 80,
  categoryMax: 60,
  clientMax: 120,
  descriptionMax: 600,
  projectDescriptionMax: 1200,
  serviceDescriptionMax: 400,
  urlMax: 1000,
  socialUrlMax: 500,
  eyebrowMax: 80,
  headingMax: 120,
  copyMax: 400,
  emailMax: 254,
  phoneMax: 40,
  orderMin: 0,
  orderMax: 10000,
} as const;

export const URL_PATTERN = /^https?:\/\/.+/;
export const DOC_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export interface PortfolioVideo {
  id: string;
  title: string;
  videoUrl: string;
  thumbnailUrl: string;
  category: string;
  description: string;
  status: PublishStatus;
  order: number;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface VideoFormData {
  title: string;
  videoUrl: string;
  thumbnailUrl: string;
  category: string;
  description: string;
  status: PublishStatus;
}

export interface PortfolioProject {
  id: string;
  title: string;
  client: string;
  category: string;
  description: string;
  videoUrl: string;
  thumbnailUrl: string;
  status: PublishStatus;
  order: number;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectFormData {
  title: string;
  client: string;
  category: string;
  description: string;
  videoUrl: string;
  thumbnailUrl: string;
  status: PublishStatus;
}

export interface StudioService {
  id: string;
  title: string;
  description: string;
  status: PublishStatus;
  order: number;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceFormData {
  title: string;
  description: string;
  status: PublishStatus;
}

export interface SiteContentData {
  heroEyebrow: string;
  heroHeading: string;
  heroAccent: string;
  heroText: string;
  workHeading: string;
  workSubtext: string;
  contactHeading: string;
  contactSubtext: string;
  contactEmail: string;
  contactPhone: string;
  instagramUrl: string;
  youtubeUrl: string;
  status: PublishStatus;
}

export interface AdminRecord {
  uid: string;
  role: 'admin';
  email: string;
  createdAt: string;
  updatedAt: string;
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

export const DEFAULT_PORTFOLIO_VIDEOS: Omit<PortfolioVideo, 'ownerId' | 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'ep-default-01',
    title: 'Real Estate',
    videoUrl: 'https://player.vimeo.com/video/1228593763?title=0&byline=0&portrait=0&controls=0',
    thumbnailUrl: '',
    category: 'Real Estate',
    description: 'Property walkthrough cut with smooth pacing and clean transitions.',
    status: 'visible',
    order: 0,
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
  },
];

export const DEFAULT_SERVICES: Omit<StudioService, 'ownerId' | 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'service-01',
    title: 'Short Form',
    description: 'High-retention Reels, Shorts, and TikTok edits engineered for reach.',
    status: 'visible',
    order: 0,
  },
  {
    id: 'service-02',
    title: 'Motion Design',
    description: 'Custom kinetic typography, title treatments, and seamless transitions.',
    status: 'visible',
    order: 1,
  },
  {
    id: 'service-03',
    title: 'Long Form',
    description: 'Story-driven YouTube episodes, documentaries, and property showcases.',
    status: 'visible',
    order: 2,
  },
  {
    id: 'service-04',
    title: 'Brand Content',
    description: 'Polished commercial cuts designed for product launches and campaigns.',
    status: 'visible',
    order: 3,
  },
];

export const DEFAULT_SITE_CONTENT: SiteContentData = {
  heroEyebrow: 'VIDEO EDITING STUDIO',
  heroHeading: 'We turn raw footage',
  heroAccent: 'into attention.',
  heroText:
    'Premium edits, cinematic motion and sharp storytelling designed to make your content impossible to ignore.',
  workHeading: 'Work that',
  workSubtext: 'A selection of edits crafted for brands, creators and businesses.',
  contactHeading: 'Have footage?',
  contactSubtext: "Tell us about your project and let's create something worth watching.",
  contactEmail: 'editpeakstudio@gmail.com',
  contactPhone: '+917602608533',
  instagramUrl: 'https://www.instagram.com/editpeakstudio?stkn=MWd3cjBiZmV5ODFicg==',
  youtubeUrl: 'https://www.youtube.com/@editpeakstudio',
  status: 'visible',
};
