import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import {
  DEFAULT_PORTFOLIO_VIDEOS,
  DEFAULT_SERVICES,
  DEFAULT_SITE_CONTENT,
  DOC_ID_PATTERN,
  PortfolioProject,
  PortfolioVideo,
  PublishStatus,
  SiteContentData,
  StudioService,
  URL_PATTERN,
  VALIDATION_LIMITS,
} from './src/types/video.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = __dirname;
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT_DIR, 'data'));
const PORTFOLIO_FILE = path.join(DATA_DIR, 'portfolio.json');
const AUTH_FILE = path.join(DATA_DIR, 'auth.json');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const SESSION_COOKIE_NAME = 'ep_admin_session';
const SESSION_MAX_AGE_MS = 8 * 60 * 60 * 1000; // 8 hours absolute
const SESSION_IDLE_MS = 30 * 60 * 1000; // 30 minutes inactivity
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 200;
const DEFAULT_ADMIN_EMAIL = 'editpeakstudio@gmail.com';
const CSRF_HEADER_NAME = 'x-requested-with';
const CSRF_HEADER_VALUE = 'EditPeakAdmin';
const LOGIN_RATE_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_RATE_MAX_ATTEMPTS = 10;

interface AuthRecord {
  email: string;
  salt: string;
  hash: string;
  updatedAt: string;
}

interface SessionRecord {
  tokenHash: string;
  email: string;
  createdAt: number;
  lastSeenAt: number;
  expiresAt: number;
}

interface PortfolioStore {
  videos: PortfolioVideo[];
  projects: PortfolioProject[];
  services: StudioService[];
  siteContent: SiteContentData | null;
}

interface AuthenticatedRequest extends Request {
  adminSession?: SessionRecord;
  rawSessionToken?: string;
}

// ─── Filesystem Helpers (atomic write-temp-then-rename) ──────────────────────
function ensureDataDir(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath: string, data: unknown, mode = 0o600): void {
  ensureDataDir();
  const tempPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), { encoding: 'utf-8', mode });
  fs.renameSync(tempPath, filePath);
}

// ─── Password Hashing & Verification (scrypt + constant-time equal) ──────────
function hashPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyPasswordAgainstHash(password: string, salt: string, expectedHex: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function safeStringEqual(a: string, b: string): boolean {
  const aHash = crypto.createHash('sha256').update(a).digest();
  const bHash = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(aHash, bHash);
}

function getEnvAdminConfig(): { email: string; password: string | null } {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase() || DEFAULT_ADMIN_EMAIL;
  const rawPassword = process.env.ADMIN_PASSWORD ?? '';
  return { email, password: rawPassword.length > 0 ? rawPassword : null };
}

function loadAuthRecord(): AuthRecord | null {
  const record = readJsonFile<AuthRecord | null>(AUTH_FILE, null);
  if (
    record &&
    typeof record.email === 'string' &&
    typeof record.salt === 'string' &&
    typeof record.hash === 'string' &&
    record.salt.length > 0 &&
    record.hash.length > 0
  ) {
    return record;
  }
  return null;
}

function getEffectiveAuthState(): {
  configured: boolean;
  envLocked: boolean;
  email: string;
} {
  const envCfg = getEnvAdminConfig();
  if (envCfg.password !== null) {
    return { configured: true, envLocked: true, email: envCfg.email };
  }
  const stored = loadAuthRecord();
  if (stored) {
    return { configured: true, envLocked: false, email: stored.email.toLowerCase() };
  }
  return { configured: false, envLocked: false, email: envCfg.email };
}

function verifyAdminCredentials(email: string, password: string): { ok: boolean; email: string | null } {
  const normalizedEmail = email.trim().toLowerCase();
  const envCfg = getEnvAdminConfig();

  if (envCfg.password !== null) {
    const emailMatches = safeStringEqual(normalizedEmail, envCfg.email);
    const passwordMatches = safeStringEqual(password, envCfg.password);
    return { ok: emailMatches && passwordMatches, email: emailMatches && passwordMatches ? envCfg.email : null };
  }

  const stored = loadAuthRecord();
  if (!stored) return { ok: false, email: null };

  const emailMatches = safeStringEqual(normalizedEmail, stored.email.toLowerCase());
  const passwordMatches = verifyPasswordAgainstHash(password, stored.salt, stored.hash);
  return {
    ok: emailMatches && passwordMatches,
    email: emailMatches && passwordMatches ? stored.email.toLowerCase() : null,
  };
}

// ─── Rate Limiting (in-memory per IP) ────────────────────────────────────────
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(req: Request): boolean {
  const ip = getClientIp(req);
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    return true;
  }
  return entry.count < LOGIN_RATE_MAX_ATTEMPTS;
}

function recordFailedAttempt(req: Request): void {
  const ip = getClientIp(req);
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + LOGIN_RATE_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearFailedAttempts(req: Request): void {
  loginAttempts.delete(getClientIp(req));
}

// ─── Session Store (opaque random tokens, SHA-256 hashed at rest) ────────────
function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function loadSessions(): SessionRecord[] {
  const now = Date.now();
  const raw = readJsonFile<SessionRecord[]>(SESSIONS_FILE, []);
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (s) =>
      s &&
      typeof s.tokenHash === 'string' &&
      typeof s.email === 'string' &&
      typeof s.expiresAt === 'number' &&
      typeof s.lastSeenAt === 'number' &&
      s.expiresAt > now &&
      now - s.lastSeenAt < SESSION_IDLE_MS
  );
}

function saveSessions(sessions: SessionRecord[]): void {
  writeJsonAtomic(SESSIONS_FILE, sessions, 0o600);
}

function createSession(email: string): string {
  const token = crypto.randomBytes(32).toString('base64url');
  const now = Date.now();
  const sessions = loadSessions();
  sessions.push({
    tokenHash: hashToken(token),
    email,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: now + SESSION_MAX_AGE_MS,
  });
  saveSessions(sessions);
  return token;
}

function destroySession(token: string | undefined): void {
  if (!token) return;
  const targetHash = hashToken(token);
  const sessions = loadSessions().filter((s) => s.tokenHash !== targetHash);
  saveSessions(sessions);
}

function destroyAllSessionsExcept(keepTokenHash?: string): void {
  if (!keepTokenHash) {
    saveSessions([]);
    return;
  }
  const sessions = loadSessions().filter((s) => s.tokenHash === keepTokenHash);
  saveSessions(sessions);
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const pair of cookieHeader.split(';')) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

function setSessionCookie(res: Response, token: string): void {
  const maxAgeSec = Math.floor(SESSION_MAX_AGE_MS / 1000);
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=${maxAgeSec}`
  );
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=0`
  );
}

function resolveActiveSession(req: Request): { session: SessionRecord; rawToken: string } | null {
  const cookies = parseCookies(req.headers.cookie);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken || rawToken.length < 20) return null;

  const targetHash = hashToken(rawToken);
  const sessions = loadSessions();
  const found = sessions.find((s) => s.tokenHash === targetHash);
  if (!found) return null;

  found.lastSeenAt = Date.now();
  saveSessions(sessions);
  return { session: found, rawToken };
}

// ─── CSRF / Origin Guard ─────────────────────────────────────────────────────
function verifySameOrigin(req: Request, res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }

  const origin = req.headers.origin;
  const forwardedHost = req.headers['x-forwarded-host'];
  const expectedHost = (
    typeof forwardedHost === 'string' && forwardedHost.trim()
      ? forwardedHost.split(',')[0].trim()
      : req.headers.host || ''
  ).toLowerCase();

  if (typeof origin === 'string' && origin.trim()) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (expectedHost && originHost === expectedHost) {
        next();
        return;
      }
      res.status(403).json({ error: 'Cross-origin request blocked.' });
      return;
    } catch {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
  }

  if (req.headers[CSRF_HEADER_NAME] === CSRF_HEADER_VALUE) {
    next();
    return;
  }

  res.status(403).json({ error: 'Missing required security header.' });
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const resolved = resolveActiveSession(req);
  if (!resolved) {
    res.status(401).json({ error: 'Authentication required. Please log in.' });
    return;
  }
  req.adminSession = resolved.session;
  req.rawSessionToken = resolved.rawToken;
  next();
}

// ─── Portfolio Store & Validators ────────────────────────────────────────────
function createDefaultPortfolio(): PortfolioStore {
  const now = new Date().toISOString();
  return {
    videos: DEFAULT_PORTFOLIO_VIDEOS.map((v) => ({
      ...v,
      ownerId: 'admin',
      createdAt: now,
      updatedAt: now,
    })),
    projects: [],
    services: DEFAULT_SERVICES.map((s) => ({
      ...s,
      ownerId: 'admin',
      createdAt: now,
      updatedAt: now,
    })),
    siteContent: { ...DEFAULT_SITE_CONTENT },
  };
}

function loadPortfolio(): PortfolioStore {
  ensureDataDir();
  if (!fs.existsSync(PORTFOLIO_FILE)) {
    const initial = createDefaultPortfolio();
    writeJsonAtomic(PORTFOLIO_FILE, initial, 0o644);
    return initial;
  }
  const data = readJsonFile<Partial<PortfolioStore>>(PORTFOLIO_FILE, {});
  return {
    videos: Array.isArray(data.videos) ? data.videos : [],
    projects: Array.isArray(data.projects) ? data.projects : [],
    services: Array.isArray(data.services) ? data.services : [],
    siteContent: data.siteContent ?? null,
  };
}

function savePortfolio(store: PortfolioStore): void {
  writeJsonAtomic(PORTFOLIO_FILE, store, 0o644);
}

function makeDocId(prefix: string): string {
  const rand = crypto.randomBytes(3).toString('hex');
  return `${prefix}-${Date.now()}-${rand}`.slice(0, VALIDATION_LIMITS.idMax);
}

function isValidId(id: string): boolean {
  return DOC_ID_PATTERN.test(id) && id.length >= 1 && id.length <= VALIDATION_LIMITS.idMax;
}

function clampOrder(val: unknown): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.max(VALIDATION_LIMITS.orderMin, Math.min(VALIDATION_LIMITS.orderMax, Math.round(n)));
}

function normalizeStatus(val: unknown): PublishStatus {
  return val === 'hidden' ? 'hidden' : 'visible';
}

function asTrimmedString(val: unknown): string {
  return typeof val === 'string' ? val.trim() : '';
}

function assertSafeUrl(url: string, label: string, maxLen: number, required: boolean): string {
  if (!url) {
    if (required) throw new Error(`${label} is required.`);
    return '';
  }
  if (url.length > maxLen) throw new Error(`${label} cannot exceed ${maxLen} characters.`);
  if (!URL_PATTERN.test(url)) throw new Error(`${label} must start with http:// or https://.`);
  return url;
}

function validateVideoInput(body: Record<string, unknown>) {
  const title = asTrimmedString(body.title);
  const videoUrl = assertSafeUrl(asTrimmedString(body.videoUrl), 'Video URL', VALIDATION_LIMITS.urlMax, true);
  const thumbnailUrl = assertSafeUrl(
    asTrimmedString(body.thumbnailUrl),
    'Thumbnail URL',
    VALIDATION_LIMITS.urlMax,
    false
  );
  const category = asTrimmedString(body.category) || 'Edit';
  const description = asTrimmedString(body.description);
  const status = normalizeStatus(body.status);

  if (!title || title.length > VALIDATION_LIMITS.titleMax) {
    throw new Error(`Title must be between 1 and ${VALIDATION_LIMITS.titleMax} characters.`);
  }
  if (category.length > VALIDATION_LIMITS.categoryMax) {
    throw new Error(`Category cannot exceed ${VALIDATION_LIMITS.categoryMax} characters.`);
  }
  if (description.length > VALIDATION_LIMITS.descriptionMax) {
    throw new Error(`Description cannot exceed ${VALIDATION_LIMITS.descriptionMax} characters.`);
  }

  return { title, videoUrl, thumbnailUrl, category, description, status };
}

function validateProjectInput(body: Record<string, unknown>) {
  const title = asTrimmedString(body.title);
  const client = asTrimmedString(body.client);
  const category = asTrimmedString(body.category) || 'Commercial';
  const description = asTrimmedString(body.description);
  const videoUrl = assertSafeUrl(asTrimmedString(body.videoUrl), 'Video URL', VALIDATION_LIMITS.urlMax, false);
  const thumbnailUrl = assertSafeUrl(
    asTrimmedString(body.thumbnailUrl),
    'Thumbnail URL',
    VALIDATION_LIMITS.urlMax,
    false
  );
  const status = normalizeStatus(body.status);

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

  return { title, client, category, description, videoUrl, thumbnailUrl, status };
}

function validateServiceInput(body: Record<string, unknown>) {
  const title = asTrimmedString(body.title);
  const description = asTrimmedString(body.description);
  const status = normalizeStatus(body.status);

  if (!title || title.length > VALIDATION_LIMITS.serviceTitleMax) {
    throw new Error(`Service title must be between 1 and ${VALIDATION_LIMITS.serviceTitleMax} characters.`);
  }
  if (description.length > VALIDATION_LIMITS.serviceDescriptionMax) {
    throw new Error(`Service description cannot exceed ${VALIDATION_LIMITS.serviceDescriptionMax} characters.`);
  }

  return { title, description, status };
}

function validateSiteContentInput(body: Record<string, unknown>): SiteContentData {
  const heroEyebrow = asTrimmedString(body.heroEyebrow).slice(0, VALIDATION_LIMITS.eyebrowMax);
  const heroHeading = asTrimmedString(body.heroHeading).slice(0, VALIDATION_LIMITS.headingMax);
  const heroAccent = asTrimmedString(body.heroAccent).slice(0, VALIDATION_LIMITS.headingMax);
  const heroText = asTrimmedString(body.heroText).slice(0, VALIDATION_LIMITS.copyMax);
  const workHeading = asTrimmedString(body.workHeading).slice(0, VALIDATION_LIMITS.headingMax);
  const workSubtext = asTrimmedString(body.workSubtext).slice(0, VALIDATION_LIMITS.copyMax);
  const contactHeading = asTrimmedString(body.contactHeading).slice(0, VALIDATION_LIMITS.headingMax);
  const contactSubtext = asTrimmedString(body.contactSubtext).slice(0, VALIDATION_LIMITS.copyMax);
  const contactEmail = asTrimmedString(body.contactEmail).slice(0, VALIDATION_LIMITS.emailMax);
  const contactPhone = asTrimmedString(body.contactPhone).slice(0, VALIDATION_LIMITS.phoneMax);
  const instagramUrl = assertSafeUrl(
    asTrimmedString(body.instagramUrl),
    'Instagram URL',
    VALIDATION_LIMITS.socialUrlMax,
    false
  );
  const youtubeUrl = assertSafeUrl(
    asTrimmedString(body.youtubeUrl),
    'YouTube URL',
    VALIDATION_LIMITS.socialUrlMax,
    false
  );
  const status = normalizeStatus(body.status);

  if (!heroHeading) {
    throw new Error('Hero heading is required.');
  }

  return {
    heroEyebrow,
    heroHeading,
    heroAccent,
    heroText,
    workHeading,
    workSubtext,
    contactHeading,
    contactSubtext,
    contactEmail,
    contactPhone,
    instagramUrl,
    youtubeUrl,
    status,
  };
}

// ─── Express App ─────────────────────────────────────────────────────────────
async function startServer() {
  ensureDataDir();
  loadPortfolio();

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  // Basic security headers (no X-Frame-Options so AI Studio preview iframe works).
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // ── Public Portfolio API (strictly visible-only) ───────────────────────────
  app.get('/api/public/portfolio', (_req, res) => {
    const store = loadPortfolio();
    const videos = store.videos
      .filter((v) => v.status === 'visible')
      .sort((a, b) => a.order - b.order)
      .map(({ id, title, videoUrl, thumbnailUrl, category, description, order }) => ({
        id,
        title,
        videoUrl,
        thumbnailUrl,
        category,
        description,
        order,
      }));
    const services = store.services
      .filter((s) => s.status === 'visible')
      .sort((a, b) => a.order - b.order)
      .map(({ id, title, description, order }) => ({ id, title, description, order }));
    const siteContent = store.siteContent && store.siteContent.status === 'visible' ? store.siteContent : null;

    res.setHeader('Cache-Control', 'no-store');
    res.json({ videos, services, siteContent });
  });

  // ── Auth API ───────────────────────────────────────────────────────────────
  app.get('/api/auth/status', (req, res) => {
    const authState = getEffectiveAuthState();
    const active = resolveActiveSession(req);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      configured: authState.configured,
      envPasswordLocked: authState.envLocked,
      authenticated: Boolean(active),
      email: active ? active.session.email : null,
      suggestedEmail: authState.configured ? null : authState.email,
    });
  });

  // One-time initial admin password setup (permanently locked once configured via env or auth.json)
  app.post('/api/auth/setup', verifySameOrigin, (req, res) => {
    if (!checkRateLimit(req)) {
      res.status(429).json({ error: 'Too many attempts. Please wait before trying again.' });
      return;
    }

    const authState = getEffectiveAuthState();
    if (authState.configured) {
      res.status(403).json({ error: 'Admin account is already configured.' });
      return;
    }

    const email = asTrimmedString(req.body?.email).toLowerCase() || DEFAULT_ADMIN_EMAIL;
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Enter a valid admin email address.' });
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
      res.status(400).json({ error: `Password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.` });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const record: AuthRecord = {
      email,
      salt,
      hash,
      updatedAt: new Date().toISOString(),
    };
    writeJsonAtomic(AUTH_FILE, record, 0o600);
    clearFailedAttempts(req);

    const token = createSession(email);
    setSessionCookie(res, token);
    res.status(201).json({ authenticated: true, email });
  });

  app.post('/api/auth/login', verifySameOrigin, (req, res) => {
    if (!checkRateLimit(req)) {
      res.status(429).json({ error: 'Too many failed login attempts. Please wait 15 minutes.' });
      return;
    }

    const authState = getEffectiveAuthState();
    if (!authState.configured) {
      res.status(409).json({ error: 'Admin password has not been initialized yet.' });
      return;
    }

    const email = asTrimmedString(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Enter both your email address and password.' });
      return;
    }

    const result = verifyAdminCredentials(email, password);
    if (!result.ok || !result.email) {
      recordFailedAttempt(req);
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    clearFailedAttempts(req);
    const token = createSession(result.email);
    setSessionCookie(res, token);
    res.json({ authenticated: true, email: result.email, envPasswordLocked: authState.envLocked });
  });

  app.post('/api/auth/logout', verifySameOrigin, (req, res) => {
    const cookies = parseCookies(req.headers.cookie);
    destroySession(cookies[SESSION_COOKIE_NAME]);
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  app.post('/api/auth/change-password', verifySameOrigin, requireAdmin, (req: AuthenticatedRequest, res) => {
    const authState = getEffectiveAuthState();
    if (authState.envLocked) {
      res.status(409).json({
        error:
          'Password is currently managed by the ADMIN_PASSWORD server environment variable. Update it in your hosting secrets to change it.',
      });
      return;
    }

    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!currentPassword || !newPassword) {
      res.status(400).json({ error: 'Enter both your current password and a new password.' });
      return;
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH || newPassword.length > MAX_PASSWORD_LENGTH) {
      res.status(400).json({
        error: `New password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`,
      });
      return;
    }

    const stored = loadAuthRecord();
    if (!stored || !verifyPasswordAgainstHash(currentPassword, stored.salt, stored.hash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    const { salt, hash } = hashPassword(newPassword);
    writeJsonAtomic(
      AUTH_FILE,
      { email: stored.email, salt, hash, updatedAt: new Date().toISOString() } satisfies AuthRecord,
      0o600
    );

    // Revoke all existing sessions and rotate caller's token.
    destroyAllSessionsExcept();
    const freshToken = createSession(stored.email);
    setSessionCookie(res, freshToken);
    res.json({ ok: true, message: 'Password updated successfully.' });
  });

  // ── Protected Admin API ────────────────────────────────────────────────────
  const adminRouter = express.Router();
  adminRouter.use(verifySameOrigin);
  adminRouter.use(requireAdmin);

  adminRouter.get('/bootstrap', (req: AuthenticatedRequest, res) => {
    const store = loadPortfolio();
    const authState = getEffectiveAuthState();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      videos: [...store.videos].sort((a, b) => a.order - b.order),
      projects: [...store.projects].sort((a, b) => a.order - b.order),
      services: [...store.services].sort((a, b) => a.order - b.order),
      siteContent: store.siteContent,
      adminEmail: req.adminSession?.email ?? authState.email,
      envPasswordLocked: authState.envLocked,
    });
  });

  // Videos
  adminRouter.get('/videos', (_req, res) => {
    const store = loadPortfolio();
    res.json({ videos: [...store.videos].sort((a, b) => a.order - b.order) });
  });

  adminRouter.post('/videos', (req, res) => {
    try {
      const valid = validateVideoInput((req.body ?? {}) as Record<string, unknown>);
      const store = loadPortfolio();
      const now = new Date().toISOString();
      const video: PortfolioVideo = {
        id: makeDocId('vid'),
        ...valid,
        order: clampOrder(store.videos.length),
        ownerId: 'admin',
        createdAt: now,
        updatedAt: now,
      };
      store.videos.push(video);
      savePortfolio(store);
      res.status(201).json({ video });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid video data.' });
    }
  });

  adminRouter.patch('/videos/:id', (req, res) => {
    const id = String(req.params.id ?? '');
    if (!isValidId(id)) {
      res.status(400).json({ error: 'Invalid video ID.' });
      return;
    }

    const store = loadPortfolio();
    const idx = store.videos.findIndex((v) => v.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Video not found.' });
      return;
    }

    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const existing = store.videos[idx];
      if (Object.keys(body).length === 1 && 'status' in body) {
        store.videos[idx] = {
          ...existing,
          status: normalizeStatus(body.status),
          updatedAt: new Date().toISOString(),
        };
      } else {
        const valid = validateVideoInput({ ...existing, ...body });
        store.videos[idx] = {
          ...existing,
          ...valid,
          updatedAt: new Date().toISOString(),
        };
      }
      savePortfolio(store);
      res.json({ video: store.videos[idx] });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid video data.' });
    }
  });

  adminRouter.delete('/videos/:id', (req, res) => {
    const id = String(req.params.id ?? '');
    if (!isValidId(id)) {
      res.status(400).json({ error: 'Invalid video ID.' });
      return;
    }
    const store = loadPortfolio();
    const before = store.videos.length;
    store.videos = store.videos.filter((v) => v.id !== id).map((v, i) => ({ ...v, order: i }));
    if (store.videos.length === before) {
      res.status(404).json({ error: 'Video not found.' });
      return;
    }
    savePortfolio(store);
    res.json({ ok: true });
  });

  adminRouter.post('/videos/reorder', (req, res) => {
    const orderedIds = Array.isArray(req.body?.orderedIds) ? (req.body.orderedIds as unknown[]) : null;
    if (!orderedIds || orderedIds.length === 0) {
      res.status(400).json({ error: 'orderedIds array is required.' });
      return;
    }
    const store = loadPortfolio();
    const orderMap = new Map<string, number>();
    orderedIds.forEach((rawId, index) => {
      if (typeof rawId === 'string' && isValidId(rawId)) {
        orderMap.set(rawId, clampOrder(index));
      }
    });
    const now = new Date().toISOString();
    store.videos = store.videos
      .map((v) => (orderMap.has(v.id) ? { ...v, order: orderMap.get(v.id)!, updatedAt: now } : v))
      .sort((a, b) => a.order - b.order);
    savePortfolio(store);
    res.json({ videos: store.videos });
  });

  adminRouter.post('/videos/import', (req, res) => {
    const items = Array.isArray(req.body?.items) ? (req.body.items as unknown[]) : null;
    if (!items || items.length === 0) {
      res.status(400).json({ error: 'No videos provided for import.' });
      return;
    }
    try {
      const store = loadPortfolio();
      const now = new Date().toISOString();
      let imported = 0;
      const start = store.videos.length;
      for (const raw of items.slice(0, 50)) {
        if (!raw || typeof raw !== 'object') continue;
        const valid = validateVideoInput(raw as Record<string, unknown>);
        store.videos.push({
          id: makeDocId(`imp-${imported + 1}`),
          ...valid,
          order: clampOrder(start + imported),
          ownerId: 'admin',
          createdAt: now,
          updatedAt: now,
        });
        imported += 1;
      }
      savePortfolio(store);
      res.status(201).json({ imported, videos: store.videos });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid import payload.' });
    }
  });

  adminRouter.post('/migrate-legacy', (req, res) => {
    const items = Array.isArray(req.body?.items) ? (req.body.items as unknown[]) : null;
    if (!items || items.length === 0) {
      res.json({ migrated: 0, videos: loadPortfolio().videos });
      return;
    }
    try {
      const store = loadPortfolio();
      const existingIds = new Set(store.videos.map((v) => v.id));
      const now = new Date().toISOString();
      let migrated = 0;
      for (const raw of items.slice(0, 50)) {
        if (!raw || typeof raw !== 'object') continue;
        const obj = raw as Record<string, unknown>;
        const rawId = asTrimmedString(obj.id);
        if (rawId && existingIds.has(rawId)) continue;
        const valid = validateVideoInput(obj);
        const safeId = rawId && isValidId(rawId) ? rawId : makeDocId('mig');
        store.videos.push({
          id: safeId,
          ...valid,
          order: clampOrder(store.videos.length),
          ownerId: 'admin',
          createdAt: now,
          updatedAt: now,
        });
        existingIds.add(safeId);
        migrated += 1;
      }
      if (migrated > 0) savePortfolio(store);
      res.json({ migrated, videos: store.videos });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid legacy data.' });
    }
  });

  // Projects
  adminRouter.get('/projects', (_req, res) => {
    const store = loadPortfolio();
    res.json({ projects: [...store.projects].sort((a, b) => a.order - b.order) });
  });

  adminRouter.post('/projects', (req, res) => {
    try {
      const valid = validateProjectInput((req.body ?? {}) as Record<string, unknown>);
      const store = loadPortfolio();
      const now = new Date().toISOString();
      const project: PortfolioProject = {
        id: makeDocId('proj'),
        ...valid,
        order: clampOrder(store.projects.length),
        ownerId: 'admin',
        createdAt: now,
        updatedAt: now,
      };
      store.projects.push(project);
      savePortfolio(store);
      res.status(201).json({ project });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid project data.' });
    }
  });

  adminRouter.patch('/projects/:id', (req, res) => {
    const id = String(req.params.id ?? '');
    if (!isValidId(id)) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    const store = loadPortfolio();
    const idx = store.projects.findIndex((p) => p.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const existing = store.projects[idx];
      if (Object.keys(body).length === 1 && 'status' in body) {
        store.projects[idx] = {
          ...existing,
          status: normalizeStatus(body.status),
          updatedAt: new Date().toISOString(),
        };
      } else {
        const valid = validateProjectInput({ ...existing, ...body });
        store.projects[idx] = {
          ...existing,
          ...valid,
          updatedAt: new Date().toISOString(),
        };
      }
      savePortfolio(store);
      res.json({ project: store.projects[idx] });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid project data.' });
    }
  });

  adminRouter.delete('/projects/:id', (req, res) => {
    const id = String(req.params.id ?? '');
    if (!isValidId(id)) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    const store = loadPortfolio();
    const before = store.projects.length;
    store.projects = store.projects.filter((p) => p.id !== id).map((p, i) => ({ ...p, order: i }));
    if (store.projects.length === before) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    savePortfolio(store);
    res.json({ ok: true });
  });

  // Services
  adminRouter.get('/services', (_req, res) => {
    const store = loadPortfolio();
    res.json({ services: [...store.services].sort((a, b) => a.order - b.order) });
  });

  adminRouter.post('/services', (req, res) => {
    try {
      const valid = validateServiceInput((req.body ?? {}) as Record<string, unknown>);
      const store = loadPortfolio();
      const now = new Date().toISOString();
      const service: StudioService = {
        id: makeDocId('svc'),
        ...valid,
        order: clampOrder(store.services.length),
        ownerId: 'admin',
        createdAt: now,
        updatedAt: now,
      };
      store.services.push(service);
      savePortfolio(store);
      res.status(201).json({ service });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid service data.' });
    }
  });

  adminRouter.patch('/services/:id', (req, res) => {
    const id = String(req.params.id ?? '');
    if (!isValidId(id)) {
      res.status(400).json({ error: 'Invalid service ID.' });
      return;
    }
    const store = loadPortfolio();
    const idx = store.services.findIndex((s) => s.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Service not found.' });
      return;
    }
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const existing = store.services[idx];
      if (Object.keys(body).length === 1 && 'status' in body) {
        store.services[idx] = {
          ...existing,
          status: normalizeStatus(body.status),
          updatedAt: new Date().toISOString(),
        };
      } else {
        const valid = validateServiceInput({ ...existing, ...body });
        store.services[idx] = {
          ...existing,
          ...valid,
          updatedAt: new Date().toISOString(),
        };
      }
      savePortfolio(store);
      res.json({ service: store.services[idx] });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid service data.' });
    }
  });

  adminRouter.delete('/services/:id', (req, res) => {
    const id = String(req.params.id ?? '');
    if (!isValidId(id)) {
      res.status(400).json({ error: 'Invalid service ID.' });
      return;
    }
    const store = loadPortfolio();
    const before = store.services.length;
    store.services = store.services.filter((s) => s.id !== id).map((s, i) => ({ ...s, order: i }));
    if (store.services.length === before) {
      res.status(404).json({ error: 'Service not found.' });
      return;
    }
    savePortfolio(store);
    res.json({ ok: true });
  });

  // Site Content
  adminRouter.get('/site-content', (_req, res) => {
    const store = loadPortfolio();
    res.json({ siteContent: store.siteContent });
  });

  adminRouter.put('/site-content', (req, res) => {
    try {
      const valid = validateSiteContentInput((req.body ?? {}) as Record<string, unknown>);
      const store = loadPortfolio();
      store.siteContent = valid;
      savePortfolio(store);
      res.json({ siteContent: valid });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid site content.' });
    }
  });

  adminRouter.post('/seed-defaults', (_req, res) => {
    const store = loadPortfolio();
    const now = new Date().toISOString();
    let videosSeeded = 0;
    let servicesSeeded = 0;
    let siteContentSeeded = false;

    if (store.videos.length === 0) {
      store.videos = DEFAULT_PORTFOLIO_VIDEOS.map((v) => ({
        ...v,
        ownerId: 'admin',
        createdAt: now,
        updatedAt: now,
      }));
      videosSeeded = store.videos.length;
    }
    if (store.services.length === 0) {
      store.services = DEFAULT_SERVICES.map((s) => ({
        ...s,
        ownerId: 'admin',
        createdAt: now,
        updatedAt: now,
      }));
      servicesSeeded = store.services.length;
    }
    if (!store.siteContent) {
      store.siteContent = { ...DEFAULT_SITE_CONTENT };
      siteContentSeeded = true;
    }
    if (videosSeeded > 0 || servicesSeeded > 0 || siteContentSeeded) {
      savePortfolio(store);
    }
    res.json({ videosSeeded, servicesSeeded, siteContentSeeded });
  });

  app.use('/api/admin', adminRouter);

  // Reject unknown API endpoints cleanly
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // ── Frontend Hosting (Vite middleware in dev, dist/ in production) ─────────
  const isProduction = process.env.NODE_ENV === 'production';

  if (isProduction && fs.existsSync(DIST_DIR)) {
    app.use(express.static(DIST_DIR, { index: false }));

    app.get(['/admin', '/admin/', '/admin/*'], (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'admin', 'index.html'));
    });

    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'mpa',
    });

    app.use((req, _res, next) => {
      const rawUrl = req.url ?? '';
      const qIndex = rawUrl.indexOf('?');
      const pathname = qIndex >= 0 ? rawUrl.slice(0, qIndex) : rawUrl;
      const search = qIndex >= 0 ? rawUrl.slice(qIndex) : '';
      if (pathname === '/admin' || pathname === '/admin/') {
        req.url = `/admin/index.html${search}`;
      }
      next();
    });

    app.use(vite.middlewares);
  }

  const port =
    process.env.NODE_ENV === 'production'
      ? Number(process.env.PORT) || 3000
      : Number(process.env.APP_PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`EditPeak Studio server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start EditPeak Studio server:', err);
  process.exit(1);
});
