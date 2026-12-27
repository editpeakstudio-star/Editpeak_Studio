import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  AdminRecord,
  DEFAULT_PORTFOLIO_VIDEOS,
  DEFAULT_SERVICES,
  DEFAULT_SITE_CONTENT,
  DOC_ID_PATTERN,
  PortfolioProject,
  PortfolioVideo,
  ProjectFormData,
  ServiceFormData,
  SiteContentData,
  StudioService,
  VALIDATION_LIMITS,
  VideoFormData,
} from '../types/video';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { isSafeHttpUrl } from './videoUtils';
import type { LegacyLocalVideo } from './legacyLocalStorage';

const VIDEOS_COL = 'videos';
const PROJECTS_COL = 'projects';
const SERVICES_COL = 'services';
const SITE_CONTENT_COL = 'siteContent';
const SITE_CONTENT_DOC = 'main';
const ADMINS_COL = 'admins';

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const id = `${prefix}-${Date.now()}-${rand}`;
  return DOC_ID_PATTERN.test(id) ? id.slice(0, VALIDATION_LIMITS.idMax) : `${prefix}-${Date.now()}`;
}

function clampOrder(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(VALIDATION_LIMITS.orderMin, Math.min(VALIDATION_LIMITS.orderMax, Math.round(val)));
}

function requireVerifiedUid(): string {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Verified administrator sign-in is required.');
  }
  return user.uid;
}

function validateVideoPayload(input: VideoFormData): VideoFormData {
  const title = input.title.trim();
  const videoUrl = input.videoUrl.trim();
  const thumbnailUrl = input.thumbnailUrl.trim();
  const category = input.category.trim() || 'Edit';
  const description = input.description.trim();

  if (!title || title.length > VALIDATION_LIMITS.titleMax) {
    throw new Error(`Title must be between 1 and ${VALIDATION_LIMITS.titleMax} characters.`);
  }
  if (!videoUrl || videoUrl.length > VALIDATION_LIMITS.urlMax || !isSafeHttpUrl(videoUrl)) {
    throw new Error('Video URL must be a valid http:// or https:// address.');
  }
  if (thumbnailUrl && (thumbnailUrl.length > VALIDATION_LIMITS.urlMax || !isSafeHttpUrl(thumbnailUrl))) {
    throw new Error('Thumbnail URL must be a valid http:// or https:// address.');
  }
  if (category.length > VALIDATION_LIMITS.categoryMax) {
    throw new Error(`Category cannot exceed ${VALIDATION_LIMITS.categoryMax} characters.`);
  }
  if (description.length > VALIDATION_LIMITS.descriptionMax) {
    throw new Error(`Description cannot exceed ${VALIDATION_LIMITS.descriptionMax} characters.`);
  }

  return {
    title,
    videoUrl,
    thumbnailUrl,
    category,
    description,
    status: input.status === 'hidden' ? 'hidden' : 'visible',
  };
}

function validateProjectPayload(input: ProjectFormData): ProjectFormData {
  const title = input.title.trim();
  const client = input.client.trim();
  const category = input.category.trim() || 'Edit';
  const description = input.description.trim();
  const videoUrl = input.videoUrl.trim();
  const thumbnailUrl = input.thumbnailUrl.trim();

  if (!title || title.length > VALIDATION_LIMITS.titleMax) {
    throw new Error(`Project title must be between 1 and ${VALIDATION_LIMITS.titleMax} characters.`);
  }
  if (client.length > VALIDATION_LIMITS.clientMax) {
    throw new Error(`Client name cannot exceed ${VALIDATION_LIMITS.clientMax} characters.`);
  }
  if (category.length > VALIDATION_LIMITS.categoryMax) {
    throw new Error(`Category cannot exceed ${VALIDATION_LIMITS.categoryMax} characters.`);
  }
  if (description.length > VALIDATION_LIMITS.projectDescriptionMax) {
    throw new Error(`Description cannot exceed ${VALIDATION_LIMITS.projectDescriptionMax} characters.`);
  }
  if (videoUrl && (videoUrl.length > VALIDATION_LIMITS.urlMax || !isSafeHttpUrl(videoUrl))) {
    throw new Error('Project video URL must start with http:// or https://.');
  }
  if (thumbnailUrl && (thumbnailUrl.length > VALIDATION_LIMITS.urlMax || !isSafeHttpUrl(thumbnailUrl))) {
    throw new Error('Thumbnail URL must start with http:// or https://.');
  }

  return {
    title,
    client,
    category,
    description,
    videoUrl,
    thumbnailUrl,
    status: input.status === 'hidden' ? 'hidden' : 'visible',
  };
}

function validateServicePayload(input: ServiceFormData): ServiceFormData {
  const title = input.title.trim();
  const description = input.description.trim();

  if (!title || title.length > VALIDATION_LIMITS.serviceTitleMax) {
    throw new Error(`Service title must be between 1 and ${VALIDATION_LIMITS.serviceTitleMax} characters.`);
  }
  if (description.length > VALIDATION_LIMITS.serviceDescriptionMax) {
    throw new Error(`Service description cannot exceed ${VALIDATION_LIMITS.serviceDescriptionMax} characters.`);
  }

  return {
    title,
    description,
    status: input.status === 'hidden' ? 'hidden' : 'visible',
  };
}

// ─── Admin Authorization Check ──────────────────────────────────────────────
export async function checkUserIsAdmin(uid: string, email: string | null, emailVerified: boolean): Promise<boolean> {
  if (!emailVerified) return false;
  if (email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
    return true;
  }

  const path = `${ADMINS_COL}/${uid}`;
  try {
    const snap = await getDoc(doc(db, ADMINS_COL, uid));
    return snap.exists() && snap.data()?.role === 'admin';
  } catch (error) {
    console.warn('Admin doc check returned:', error);
    return false;
  }
}

export async function listAdmins(): Promise<AdminRecord[]> {
  try {
    const q = query(collection(db, ADMINS_COL), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        role: 'admin',
        email: String(data.email ?? ''),
        createdAt: timestampToIso(data.createdAt),
        updatedAt: timestampToIso(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ADMINS_COL);
  }
}

export async function addAdminRecord(uid: string, email: string): Promise<void> {
  const cleanUid = uid.trim();
  const cleanEmail = email.trim();
  if (!DOC_ID_PATTERN.test(cleanUid) || cleanUid.length > VALIDATION_LIMITS.idMax) {
    throw new Error('Admin UID must contain only letters, numbers, dashes, or underscores.');
  }
  if (!cleanEmail || !cleanEmail.includes('@') || cleanEmail.length > VALIDATION_LIMITS.emailMax) {
    throw new Error('Enter a valid email address.');
  }

  const path = `${ADMINS_COL}/${cleanUid}`;
  try {
    await setDoc(doc(db, ADMINS_COL, cleanUid), {
      role: 'admin',
      email: cleanEmail,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeAdminRecord(uid: string): Promise<void> {
  const path = `${ADMINS_COL}/${uid}`;
  try {
    await deleteDoc(doc(db, ADMINS_COL, uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ─── Videos CRUD ────────────────────────────────────────────────────────────
export async function listAdminVideos(): Promise<PortfolioVideo[]> {
  try {
    const q = query(collection(db, VIDEOS_COL), orderBy('order', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title ?? ''),
        videoUrl: String(data.videoUrl ?? ''),
        thumbnailUrl: String(data.thumbnailUrl ?? ''),
        category: String(data.category ?? 'Edit'),
        description: String(data.description ?? ''),
        status: data.status === 'hidden' ? 'hidden' : 'visible',
        order: typeof data.order === 'number' ? data.order : 0,
        ownerId: String(data.ownerId ?? ''),
        createdAt: timestampToIso(data.createdAt),
        updatedAt: timestampToIso(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, VIDEOS_COL);
  }
}

export async function createVideoDoc(input: VideoFormData, nextOrder: number): Promise<string> {
  const uid = requireVerifiedUid();
  const valid = validateVideoPayload(input);
  const id = makeDocId('vid');
  const path = `${VIDEOS_COL}/${id}`;

  try {
    await setDoc(doc(db, VIDEOS_COL, id), {
      ...valid,
      order: clampOrder(nextOrder),
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateVideoDoc(id: string, input: VideoFormData): Promise<void> {
  requireVerifiedUid();
  const valid = validateVideoPayload(input);
  const path = `${VIDEOS_COL}/${id}`;

  try {
    await updateDoc(doc(db, VIDEOS_COL, id), {
      ...valid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleVideoVisibilityDoc(id: string, currentStatus: 'visible' | 'hidden'): Promise<void> {
  requireVerifiedUid();
  const path = `${VIDEOS_COL}/${id}`;
  const nextStatus = currentStatus === 'visible' ? 'hidden' : 'visible';

  try {
    await updateDoc(doc(db, VIDEOS_COL, id), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteVideoDoc(id: string): Promise<void> {
  requireVerifiedUid();
  const path = `${VIDEOS_COL}/${id}`;

  try {
    await deleteDoc(doc(db, VIDEOS_COL, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function commitVideoOrder(orderedVideos: PortfolioVideo[]): Promise<void> {
  requireVerifiedUid();
  const batch = writeBatch(db);
  orderedVideos.forEach((video, idx) => {
    const newOrder = clampOrder(idx);
    if (video.order !== newOrder) {
      batch.update(doc(db, VIDEOS_COL, video.id), {
        order: newOrder,
        updatedAt: serverTimestamp(),
      });
    }
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, VIDEOS_COL);
  }
}

// ─── Projects CRUD ──────────────────────────────────────────────────────────
export async function listAdminProjects(): Promise<PortfolioProject[]> {
  try {
    const q = query(collection(db, PROJECTS_COL), orderBy('order', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title ?? ''),
        client: String(data.client ?? ''),
        category: String(data.category ?? 'Edit'),
        description: String(data.description ?? ''),
        videoUrl: String(data.videoUrl ?? ''),
        thumbnailUrl: String(data.thumbnailUrl ?? ''),
        status: data.status === 'hidden' ? 'hidden' : 'visible',
        order: typeof data.order === 'number' ? data.order : 0,
        ownerId: String(data.ownerId ?? ''),
        createdAt: timestampToIso(data.createdAt),
        updatedAt: timestampToIso(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, PROJECTS_COL);
  }
}

export async function createProjectDoc(input: ProjectFormData, nextOrder: number): Promise<string> {
  const uid = requireVerifiedUid();
  const valid = validateProjectPayload(input);
  const id = makeDocId('proj');
  const path = `${PROJECTS_COL}/${id}`;

  try {
    await setDoc(doc(db, PROJECTS_COL, id), {
      ...valid,
      order: clampOrder(nextOrder),
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProjectDoc(id: string, input: ProjectFormData): Promise<void> {
  requireVerifiedUid();
  const valid = validateProjectPayload(input);
  const path = `${PROJECTS_COL}/${id}`;

  try {
    await updateDoc(doc(db, PROJECTS_COL, id), {
      ...valid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleProjectVisibilityDoc(id: string, currentStatus: 'visible' | 'hidden'): Promise<void> {
  requireVerifiedUid();
  const path = `${PROJECTS_COL}/${id}`;

  try {
    await updateDoc(doc(db, PROJECTS_COL, id), {
      status: currentStatus === 'visible' ? 'hidden' : 'visible',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProjectDoc(id: string): Promise<void> {
  requireVerifiedUid();
  const path = `${PROJECTS_COL}/${id}`;

  try {
    await deleteDoc(doc(db, PROJECTS_COL, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ─── Services CRUD ──────────────────────────────────────────────────────────
export async function listAdminServices(): Promise<StudioService[]> {
  try {
    const q = query(collection(db, SERVICES_COL), orderBy('order', 'asc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title ?? ''),
        description: String(data.description ?? ''),
        status: data.status === 'hidden' ? 'hidden' : 'visible',
        order: typeof data.order === 'number' ? data.order : 0,
        ownerId: String(data.ownerId ?? ''),
        createdAt: timestampToIso(data.createdAt),
        updatedAt: timestampToIso(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, SERVICES_COL);
  }
}

export async function createServiceDoc(input: ServiceFormData, nextOrder: number): Promise<string> {
  const uid = requireVerifiedUid();
  const valid = validateServicePayload(input);
  const id = makeDocId('svc');
  const path = `${SERVICES_COL}/${id}`;

  try {
    await setDoc(doc(db, SERVICES_COL, id), {
      ...valid,
      order: clampOrder(nextOrder),
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateServiceDoc(id: string, input: ServiceFormData): Promise<void> {
  requireVerifiedUid();
  const valid = validateServicePayload(input);
  const path = `${SERVICES_COL}/${id}`;

  try {
    await updateDoc(doc(db, SERVICES_COL, id), {
      ...valid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleServiceVisibilityDoc(id: string, currentStatus: 'visible' | 'hidden'): Promise<void> {
  requireVerifiedUid();
  const path = `${SERVICES_COL}/${id}`;

  try {
    await updateDoc(doc(db, SERVICES_COL, id), {
      status: currentStatus === 'visible' ? 'hidden' : 'visible',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteServiceDoc(id: string): Promise<void> {
  requireVerifiedUid();
  const path = `${SERVICES_COL}/${id}`;

  try {
    await deleteDoc(doc(db, SERVICES_COL, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ─── Site Content ───────────────────────────────────────────────────────────
export async function getMainSiteContent(): Promise<SiteContentData | null> {
  const path = `${SITE_CONTENT_COL}/${SITE_CONTENT_DOC}`;
  try {
    const snap = await getDoc(doc(db, SITE_CONTENT_COL, SITE_CONTENT_DOC));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      heroEyebrow: String(data.heroEyebrow ?? ''),
      heroHeading: String(data.heroHeading ?? ''),
      heroAccent: String(data.heroAccent ?? ''),
      heroText: String(data.heroText ?? ''),
      workHeading: String(data.workHeading ?? ''),
      workSubtext: String(data.workSubtext ?? ''),
      contactHeading: String(data.contactHeading ?? ''),
      contactSubtext: String(data.contactSubtext ?? ''),
      contactEmail: String(data.contactEmail ?? ''),
      contactPhone: String(data.contactPhone ?? ''),
      instagramUrl: String(data.instagramUrl ?? ''),
      youtubeUrl: String(data.youtubeUrl ?? ''),
      status: data.status === 'hidden' ? 'hidden' : 'visible',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveMainSiteContent(input: SiteContentData): Promise<void> {
  const uid = requireVerifiedUid();
  const path = `${SITE_CONTENT_COL}/${SITE_CONTENT_DOC}`;

  const igUrl = input.instagramUrl.trim();
  const ytUrl = input.youtubeUrl.trim();
  if (igUrl && !isSafeHttpUrl(igUrl)) {
    throw new Error('Instagram URL must start with http:// or https://.');
  }
  if (ytUrl && !isSafeHttpUrl(ytUrl)) {
    throw new Error('YouTube URL must start with http:// or https://.');
  }

  const sanitized: SiteContentData = {
    heroEyebrow: input.heroEyebrow.trim().slice(0, VALIDATION_LIMITS.eyebrowMax),
    heroHeading: input.heroHeading.trim().slice(0, VALIDATION_LIMITS.headingMax),
    heroAccent: input.heroAccent.trim().slice(0, VALIDATION_LIMITS.headingMax),
    heroText: input.heroText.trim().slice(0, VALIDATION_LIMITS.copyMax),
    workHeading: input.workHeading.trim().slice(0, VALIDATION_LIMITS.headingMax),
    workSubtext: input.workSubtext.trim().slice(0, VALIDATION_LIMITS.copyMax),
    contactHeading: input.contactHeading.trim().slice(0, VALIDATION_LIMITS.headingMax),
    contactSubtext: input.contactSubtext.trim().slice(0, VALIDATION_LIMITS.copyMax),
    contactEmail: input.contactEmail.trim().slice(0, VALIDATION_LIMITS.emailMax),
    contactPhone: input.contactPhone.trim().slice(0, VALIDATION_LIMITS.phoneMax),
    instagramUrl: igUrl.slice(0, VALIDATION_LIMITS.socialUrlMax),
    youtubeUrl: ytUrl.slice(0, VALIDATION_LIMITS.socialUrlMax),
    status: input.status === 'hidden' ? 'hidden' : 'visible',
  };

  if (!sanitized.heroHeading) {
    throw new Error('Hero heading is required.');
  }

  try {
    const existingSnap = await getDoc(doc(db, SITE_CONTENT_COL, SITE_CONTENT_DOC));
    if (existingSnap.exists()) {
      await updateDoc(doc(db, SITE_CONTENT_COL, SITE_CONTENT_DOC), {
        ...sanitized,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, SITE_CONTENT_COL, SITE_CONTENT_DOC), {
        ...sanitized,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ─── Safe Migration & Explicit One-Time Seeding ────────────────────────────
export async function migrateLegacyVideosToFirestore(
  legacyVideos: LegacyLocalVideo[],
  existingVideos: PortfolioVideo[]
): Promise<number> {
  const uid = requireVerifiedUid();
  if (legacyVideos.length === 0) return 0;

  const existingIds = new Set(existingVideos.map((v) => v.id));
  const batch = writeBatch(db);
  let migratedCount = 0;

  legacyVideos.forEach((video, idx) => {
    if (existingIds.has(video.id)) return;
    const ref = doc(db, VIDEOS_COL, video.id);
    batch.set(ref, {
      title: video.title,
      videoUrl: video.videoUrl,
      thumbnailUrl: video.thumbnailUrl,
      category: video.category,
      description: video.description,
      status: video.status,
      order: clampOrder(existingVideos.length + idx),
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    migratedCount += 1;
  });

  if (migratedCount === 0) return 0;

  try {
    await batch.commit();
    return migratedCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, VIDEOS_COL);
  }
}

export async function importVideosToFirestore(
  items: VideoFormData[],
  startOrder: number
): Promise<number> {
  const uid = requireVerifiedUid();
  const batch = writeBatch(db);

  items.slice(0, 50).forEach((item, idx) => {
    const valid = validateVideoPayload(item);
    const id = makeDocId(`imp-${idx + 1}`);
    batch.set(doc(db, VIDEOS_COL, id), {
      ...valid,
      order: clampOrder(startOrder + idx),
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  try {
    await batch.commit();
    return Math.min(items.length, 50);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, VIDEOS_COL);
  }
}

export async function seedDefaultPortfolioContent(): Promise<{
  videosSeeded: number;
  servicesSeeded: number;
  siteContentSeeded: boolean;
}> {
  const uid = requireVerifiedUid();
  const [existingVideos, existingServices, existingContent] = await Promise.all([
    listAdminVideos(),
    listAdminServices(),
    getMainSiteContent(),
  ]);

  const batch = writeBatch(db);
  let videosSeeded = 0;
  let servicesSeeded = 0;
  let siteContentSeeded = false;

  if (existingVideos.length === 0) {
    DEFAULT_PORTFOLIO_VIDEOS.forEach((video) => {
      batch.set(doc(db, VIDEOS_COL, video.id), {
        title: video.title,
        videoUrl: video.videoUrl,
        thumbnailUrl: video.thumbnailUrl,
        category: video.category,
        description: video.description,
        status: video.status,
        order: video.order,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      videosSeeded += 1;
    });
  }

  if (existingServices.length === 0) {
    DEFAULT_SERVICES.forEach((svc) => {
      batch.set(doc(db, SERVICES_COL, svc.id), {
        title: svc.title,
        description: svc.description,
        status: svc.status,
        order: svc.order,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      servicesSeeded += 1;
    });
  }

  if (!existingContent) {
    batch.set(doc(db, SITE_CONTENT_COL, SITE_CONTENT_DOC), {
      ...DEFAULT_SITE_CONTENT,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    siteContentSeeded = true;
  }

  if (videosSeeded === 0 && servicesSeeded === 0 && !siteContentSeeded) {
    return { videosSeeded: 0, servicesSeeded: 0, siteContentSeeded: false };
  }

  try {
    await batch.commit();
    return { videosSeeded, servicesSeeded, siteContentSeeded };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch-seed');
  }
}
