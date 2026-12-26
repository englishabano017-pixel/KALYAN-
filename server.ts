import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type Request, type Response, type NextFunction } from 'express';
import { getApp, getApps, initializeApp as initializeAdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_EMAIL = 'mohinkhan59127@gmail.com';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const RATE_LIMIT_WINDOW_MS = 1000 * 60 * 15; // 15 minutes
const RATE_LIMIT_MAX_ATTEMPTS = 5;

const DATA_DIR = path.resolve(__dirname, 'data');
const UPLOAD_DIR = path.resolve(DATA_DIR, 'uploads');
const VAULT_PATH = path.resolve(DATA_DIR, 'admin-vault.json');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Zero-IAM Firebase Admin Auth initialization strictly for verifyIdToken(token)
const adminApp = getApps().length
  ? getApp()
  : initializeAdminApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAdminAuth(adminApp);

// Ephemeral in-memory HMAC key (never persisted to disk or .env.example)
const EPHEMERAL_PEPPER = crypto.randomBytes(32);
const ENV_ADMIN_PASSWORD = (process.env.ADMIN_PASSWORD || '').trim();

interface VaultSession {
  id: string;
  tokenHash: string;
  uid: string;
  email: string;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: number;
  userAgent: string;
  ipMasked: string;
}

interface SecurityEvent {
  id: string;
  type:
    | 'setup_completed'
    | 'login_success'
    | 'login_failed'
    | 'rate_limited'
    | 'password_changed'
    | 'logout'
    | 'session_revoked'
    | 'published'
    | 'restored'
    | 'media_uploaded'
    | 'media_deleted';
  message: string;
  actor: string;
  ipMasked: string;
  timestamp: string;
}

interface AdminVault {
  passwordHash: string | null; // scrypt "salt:hex" only — never plaintext
  passwordUpdatedAt: string | null;
  sessions: VaultSession[];
  securityEvents: SecurityEvent[];
}

function readVault(): AdminVault {
  try {
    if (fs.existsSync(VAULT_PATH)) {
      const raw = fs.readFileSync(VAULT_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<AdminVault>;
      return {
        passwordHash: typeof parsed.passwordHash === 'string' ? parsed.passwordHash : null,
        passwordUpdatedAt: typeof parsed.passwordUpdatedAt === 'string' ? parsed.passwordUpdatedAt : null,
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        securityEvents: Array.isArray(parsed.securityEvents) ? parsed.securityEvents : [],
      };
    }
  } catch (err) {
    console.error('Failed to read admin vault:', err instanceof Error ? err.message : 'unknown');
  }
  return {
    passwordHash: null,
    passwordUpdatedAt: null,
    sessions: [],
    securityEvents: [],
  };
}

function writeVault(vault: AdminVault): void {
  const now = Date.now();
  vault.sessions = vault.sessions.filter((s) => s.expiresAt > now).slice(-25);
  vault.securityEvents = vault.securityEvents.slice(0, 120);
  const tmpPath = `${VAULT_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(vault, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, VAULT_PATH);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function verifyEnvPassword(password: string): boolean {
  if (!ENV_ADMIN_PASSWORD) return false;
  const a = crypto.createHmac('sha256', EPHEMERAL_PEPPER).update(password).digest();
  const b = crypto.createHmac('sha256', EPHEMERAL_PEPPER).update(ENV_ADMIN_PASSWORD).digest();
  return crypto.timingSafeEqual(a, b);
}

function verifyEffectivePassword(password: string, vault: AdminVault): boolean {
  // Configured environment secret always takes precedence over claimed fallback hash
  if (ENV_ADMIN_PASSWORD) {
    return verifyEnvPassword(password);
  }
  if (!vault.passwordHash) return false;
  return verifyPasswordHash(password, vault.passwordHash);
}

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function maskIp(ip: string): string {
  const clean = ip.replace(/^::ffff:/, '').trim();
  if (!clean) return 'unknown';
  if (clean.includes(':')) {
    return `${clean.split(':').slice(0, 3).join(':')}::*`;
  }
  const octets = clean.split('.');
  if (octets.length === 4) {
    return `${octets[0]}.${octets[1]}.${octets[2]}.*`;
  }
  return 'masked';
}

function recordEvent(
  vault: AdminVault,
  type: SecurityEvent['type'],
  message: string,
  actor: string,
  ip: string
): void {
  vault.securityEvents.unshift({
    id: crypto.randomUUID().slice(0, 12),
    type,
    message,
    actor,
    ipMasked: maskIp(ip),
    timestamp: new Date().toISOString(),
  });
}

// Per-IP sliding window rate limiter for login attempts
const loginAttempts = new Map<string, number[]>();

function getRateLimitStatus(ip: string): { limited: boolean; retryAfterSec: number } {
  const now = Date.now();
  const recent = (loginAttempts.get(ip) || []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  loginAttempts.set(ip, recent);
  if (recent.length >= RATE_LIMIT_MAX_ATTEMPTS) {
    const oldest = recent[0];
    const retryAfterSec = Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - oldest)) / 1000));
    return { limited: true, retryAfterSec };
  }
  return { limited: false, retryAfterSec: 0 };
}

function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const recent = (loginAttempts.get(ip) || []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  recent.push(now);
  loginAttempts.set(ip, recent);
}

function clearAttempts(ip: string): void {
  loginAttempts.delete(ip);
}

// SSE live publishing hub (real push notifications, zero polling)
interface LiveState {
  version: number;
  publishedAt: string;
  label: string;
}

let latestLiveState: LiveState = {
  version: 1,
  publishedAt: new Date().toISOString(),
  label: 'Initial Launch Edition',
};

const sseClients = new Set<Response>();

function broadcastLivePublish(state: LiveState): void {
  latestLiveState = state;
  const payload = `event: site_published\ndata: ${JSON.stringify(state)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(payload);
    } catch {
      sseClients.delete(client);
    }
  }
}

interface AuthedRequest extends Request {
  firebaseUid?: string;
  firebaseEmail?: string;
  adminSession?: VaultSession;
}

async function verifyFirebaseAdmin(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  const token = req.header('X-Firebase-Token') || '';
  if (!token) {
    res.status(401).json({ error: 'Verified administrator sign-in is required.' });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email || !decoded.email_verified) {
      res.status(403).json({ error: 'A verified email address is required.' });
      return;
    }
    if (decoded.email.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
      res.status(403).json({ error: 'This account is not authorized to administer BIG BOSS.' });
      return;
    }
    req.firebaseUid = decoded.uid;
    req.firebaseEmail = decoded.email;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

function requireAdminSession(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.header('Authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  if (!match) {
    res.status(401).json({ error: 'Admin password session required.' });
    return;
  }
  const rawToken = match[1].trim();
  const tokenHash = hashSessionToken(rawToken);
  const vault = readVault();
  const now = Date.now();
  const session = vault.sessions.find((s) => s.tokenHash === tokenHash && s.expiresAt > now);
  if (!session) {
    res.status(401).json({ error: 'Admin session expired or revoked. Please sign in again.' });
    return;
  }
  if (req.firebaseUid && session.uid !== req.firebaseUid) {
    res.status(403).json({ error: 'Session does not match signed-in administrator.' });
    return;
  }
  session.lastActiveAt = new Date().toISOString();
  writeVault(vault);
  req.adminSession = session;
  next();
}

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long.')
  .max(128, 'Password cannot exceed 128 characters.');

const notifyPublishSchema = z.object({
  version: z.number().int().positive(),
  label: z.string().trim().min(1).max(120),
  action: z.enum(['published', 'restored']).default('published'),
});

// Strict safe file upload configuration
const ALLOWED_MIME_EXTENSIONS = new Map<string, string>([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['image/gif', 'gif'],
]);

function hasValidImageMagicBytes(buf: Buffer, mime: string): boolean {
  if (buf.length < 12) return false;
  if (mime === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === 'image/png') {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mime === 'image/gif') {
    const header = buf.subarray(0, 6).toString('ascii');
    return header === 'GIF87a' || header === 'GIF89a';
  }
  if (mime === 'image/webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_EXTENSIONS.has(file.mimetype)) {
      cb(new Error('Only JPG, PNG, WebP, and GIF images are permitted.'));
      return;
    }
    cb(null, true);
  },
});

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));

  // Basic security headers (omit X-Frame-Options for AI Studio iframe preview)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Public live version endpoint (always bypasses stale caches)
  app.get('/api/site-version', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json(latestLiveState);
  });

  // Public real-time Server-Sent Events feed for live publish notifications
  app.get('/api/live-stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write(`event: connected\ndata: ${JSON.stringify(latestLiveState)}\n\n`);
    sseClients.add(res);

    const keepAlive = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  // Admin vault status (safe metadata only — never leaks hashes or secrets)
  app.get('/api/admin/status', verifyFirebaseAdmin, (req: AuthedRequest, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const vault = readVault();
    const authHeader = req.header('Authorization') || '';
    const match = /^Bearer\s+(.+)$/i.exec(authHeader);
    let sessionValid = false;
    if (match) {
      const tokenHash = hashSessionToken(match[1].trim());
      sessionValid = vault.sessions.some(
        (s) => s.tokenHash === tokenHash && s.expiresAt > Date.now() && s.uid === req.firebaseUid
      );
    }
    res.json({
      setupRequired: !ENV_ADMIN_PASSWORD && !vault.passwordHash,
      envOverride: Boolean(ENV_ADMIN_PASSWORD),
      passwordUpdatedAt: vault.passwordUpdatedAt,
      sessionValid,
      email: req.firebaseEmail,
    });
  });

  // First-run private password setup (locks itself permanently once claimed or if ADMIN_PASSWORD env is set)
  app.post('/api/admin/setup', verifyFirebaseAdmin, (req: AuthedRequest, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (ENV_ADMIN_PASSWORD) {
      res.status(409).json({
        error: 'An administrator password is already configured via server environment secrets.',
      });
      return;
    }
    const vault = readVault();
    if (vault.passwordHash) {
      res.status(409).json({
        error: 'Administrator password setup has already been completed.',
      });
      return;
    }
    const parsed = z
      .object({
        password: passwordSchema,
        confirmPassword: z.string(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password format.' });
      return;
    }
    if (parsed.data.password !== parsed.data.confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    const ip = req.ip || 'unknown';
    vault.passwordHash = hashPassword(parsed.data.password);
    vault.passwordUpdatedAt = new Date().toISOString();

    const rawToken = crypto.randomBytes(32).toString('base64url');
    const session: VaultSession = {
      id: crypto.randomUUID().slice(0, 12),
      tokenHash: hashSessionToken(rawToken),
      uid: req.firebaseUid!,
      email: req.firebaseEmail!,
      createdAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
      expiresAt: Date.now() + SESSION_TTL_MS,
      userAgent: (req.header('User-Agent') || 'Unknown device').slice(0, 140),
      ipMasked: maskIp(ip),
    };
    vault.sessions.push(session);
    recordEvent(vault, 'setup_completed', 'Initial administrator password claimed.', req.firebaseEmail!, ip);
    writeVault(vault);

    res.status(201).json({
      token: rawToken,
      sessionId: session.id,
      expiresAt: session.expiresAt,
      passwordUpdatedAt: vault.passwordUpdatedAt,
    });
  });

  // Rate-limited private administrator password login
  app.post('/api/admin/login', verifyFirebaseAdmin, (req: AuthedRequest, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const ip = req.ip || 'unknown';
    const rl = getRateLimitStatus(ip);
    if (rl.limited) {
      const vault = readVault();
      recordEvent(vault, 'rate_limited', `Login rate limit triggered (${rl.retryAfterSec}s cooldown).`, req.firebaseEmail!, ip);
      writeVault(vault);
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      res.status(429).json({
        error: `Too many failed attempts. Please wait ${rl.retryAfterSec} seconds and try again.`,
      });
      return;
    }

    const parsed = z.object({ password: z.string().min(1).max(128) }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter your administrator password.' });
      return;
    }

    const vault = readVault();
    if (!ENV_ADMIN_PASSWORD && !vault.passwordHash) {
      res.status(412).json({
        error: 'Initial password setup is required before signing in.',
        setupRequired: true,
      });
      return;
    }

    const ok = verifyEffectivePassword(parsed.data.password, vault);
    if (!ok) {
      recordFailedAttempt(ip);
      recordEvent(vault, 'login_failed', 'Rejected invalid administrator password attempt.', req.firebaseEmail!, ip);
      writeVault(vault);
      res.status(401).json({ error: 'Incorrect password. Access denied.' });
      return;
    }

    clearAttempts(ip);
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const session: VaultSession = {
      id: crypto.randomUUID().slice(0, 12),
      tokenHash: hashSessionToken(rawToken),
      uid: req.firebaseUid!,
      email: req.firebaseEmail!,
      createdAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
      expiresAt: Date.now() + SESSION_TTL_MS,
      userAgent: (req.header('User-Agent') || 'Unknown device').slice(0, 140),
      ipMasked: maskIp(ip),
    };
    vault.sessions.push(session);
    recordEvent(vault, 'login_success', 'Administrator unlocked the private dashboard.', req.firebaseEmail!, ip);
    writeVault(vault);

    res.json({
      token: rawToken,
      sessionId: session.id,
      expiresAt: session.expiresAt,
      envOverride: Boolean(ENV_ADMIN_PASSWORD),
      passwordUpdatedAt: vault.passwordUpdatedAt,
    });
  });

  // Logout current session
  app.post('/api/admin/logout', verifyFirebaseAdmin, requireAdminSession, (req: AuthedRequest, res) => {
    const vault = readVault();
    vault.sessions = vault.sessions.filter((s) => s.id !== req.adminSession!.id);
    recordEvent(vault, 'logout', 'Administrator signed out of the private vault.', req.firebaseEmail!, req.ip || 'unknown');
    writeVault(vault);
    res.json({ ok: true });
  });

  // Change administrator password securely
  app.post('/api/admin/change-password', verifyFirebaseAdmin, requireAdminSession, (req: AuthedRequest, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (ENV_ADMIN_PASSWORD) {
      res.status(409).json({
        error: 'Password is managed by the server environment variable ADMIN_PASSWORD. Update it in Settings -> Secrets.',
      });
      return;
    }
    const parsed = z
      .object({
        currentPassword: z.string().min(1).max(128),
        newPassword: passwordSchema,
        confirmPassword: z.string(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password input.' });
      return;
    }
    if (parsed.data.newPassword !== parsed.data.confirmPassword) {
      res.status(400).json({ error: 'New passwords do not match.' });
      return;
    }

    const vault = readVault();
    if (!verifyEffectivePassword(parsed.data.currentPassword, vault)) {
      recordEvent(vault, 'login_failed', 'Password change denied: incorrect current password.', req.firebaseEmail!, req.ip || 'unknown');
      writeVault(vault);
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    vault.passwordHash = hashPassword(parsed.data.newPassword);
    vault.passwordUpdatedAt = new Date().toISOString();
    // Revoke all other sessions when password changes
    vault.sessions = vault.sessions.filter((s) => s.id === req.adminSession!.id);
    recordEvent(vault, 'password_changed', 'Administrator password updated; other sessions revoked.', req.firebaseEmail!, req.ip || 'unknown');
    writeVault(vault);

    res.json({ ok: true, passwordUpdatedAt: vault.passwordUpdatedAt });
  });

  // List active sessions
  app.get('/api/admin/sessions', verifyFirebaseAdmin, requireAdminSession, (req: AuthedRequest, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const vault = readVault();
    const now = Date.now();
    const sessions = vault.sessions
      .filter((s) => s.expiresAt > now)
      .map((s) => ({
        id: s.id,
        createdAt: s.createdAt,
        lastActiveAt: s.lastActiveAt,
        userAgent: s.userAgent,
        ipMasked: s.ipMasked,
        current: s.id === req.adminSession!.id,
      }));
    res.json({ sessions });
  });

  // Revoke a specific session
  app.delete('/api/admin/sessions/:sessionId', verifyFirebaseAdmin, requireAdminSession, (req: AuthedRequest, res) => {
    const targetId = String(req.params.sessionId || '');
    if (!/^[a-zA-Z0-9_-]{4,32}$/.test(targetId)) {
      res.status(400).json({ error: 'Invalid session ID.' });
      return;
    }
    const vault = readVault();
    vault.sessions = vault.sessions.filter((s) => s.id !== targetId);
    recordEvent(vault, 'session_revoked', `Revoked active session (${targetId}).`, req.firebaseEmail!, req.ip || 'unknown');
    writeVault(vault);
    res.json({ ok: true });
  });

  // Security events audit log
  app.get('/api/admin/security-events', verifyFirebaseAdmin, requireAdminSession, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const vault = readVault();
    res.json({ events: vault.securityEvents });
  });

  // Notify live publish to broadcast over SSE + log security event
  app.post('/api/admin/notify-publish', verifyFirebaseAdmin, requireAdminSession, (req: AuthedRequest, res) => {
    const parsed = notifyPublishSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid publish notification payload.' });
      return;
    }
    const state: LiveState = {
      version: parsed.data.version,
      publishedAt: new Date().toISOString(),
      label: parsed.data.label,
    };
    const vault = readVault();
    recordEvent(
      vault,
      parsed.data.action,
      parsed.data.action === 'restored'
        ? `Restored published version v${state.version} (${state.label}).`
        : `Published version v${state.version} (${state.label}) globally.`,
      req.firebaseEmail!,
      req.ip || 'unknown'
    );
    writeVault(vault);
    broadcastLivePublish(state);
    res.json({ ok: true, state });
  });

  // Protected image upload endpoint (confined to data/uploads)
  app.post(
    '/api/media/upload',
    verifyFirebaseAdmin,
    requireAdminSession,
    (req: AuthedRequest, res: Response, next: NextFunction) => {
      upload.single('file')(req, res, (err: unknown) => {
        if (err) {
          const message = err instanceof Error ? err.message : 'File upload failed.';
          res.status(400).json({ error: message });
          return;
        }
        next();
      });
    },
    (req: AuthedRequest, res: Response) => {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Please select an image file to upload.' });
        return;
      }
      const ext = ALLOWED_MIME_EXTENSIONS.get(file.mimetype);
      if (!ext || !hasValidImageMagicBytes(file.buffer, file.mimetype)) {
        res.status(400).json({ error: 'File contents do not match a valid image format.' });
        return;
      }
      const safeName = `bb_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
      const targetPath = path.resolve(UPLOAD_DIR, safeName);
      if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload destination.' });
        return;
      }
      fs.writeFileSync(targetPath, file.buffer, { mode: 0o644 });

      const vault = readVault();
      recordEvent(vault, 'media_uploaded', `Uploaded image ${safeName} (${Math.round(file.size / 1024)} KB).`, req.firebaseEmail!, req.ip || 'unknown');
      writeVault(vault);

      res.status(201).json({
        id: safeName.replace(/\.[^.]+$/, ''),
        filename: safeName,
        url: `/api/media/${safeName}`,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        alt: String(req.body?.alt || file.originalname || 'Uploaded image').slice(0, 200),
      });
    }
  );

  // Public confined media serving endpoint
  app.get('/api/media/:filename', (req, res) => {
    const filename = String(req.params.filename || '');
    if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif)$/.test(filename)) {
      res.status(400).json({ error: 'Invalid filename.' });
      return;
    }
    const resolved = path.resolve(UPLOAD_DIR, filename);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep)) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    if (!fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Image not found.' });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(resolved);
  });

  // Protected media delete endpoint
  app.delete('/api/media/:filename', verifyFirebaseAdmin, requireAdminSession, (req: AuthedRequest, res) => {
    const filename = String(req.params.filename || '');
    if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif)$/.test(filename)) {
      res.status(400).json({ error: 'Invalid filename.' });
      return;
    }
    const resolved = path.resolve(UPLOAD_DIR, filename);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep)) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    if (fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }
    const vault = readVault();
    recordEvent(vault, 'media_deleted', `Deleted image ${filename}.`, req.firebaseEmail!, req.ip || 'unknown');
    writeVault(vault);
    res.json({ ok: true });
  });

  // Vite middlewares in dev, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BIG BOSS server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BIG BOSS server:', err);
  process.exit(1);
});
