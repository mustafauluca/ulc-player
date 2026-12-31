import 'dotenv/config';
import { createRequire } from 'module';
import crypto from 'crypto';
import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import { ANDROID_BINARY_FILES, ANDROID_PROJECT_FILES } from './server/androidTemplate.ts';
import { IOS_BINARY_FILES, IOS_PROJECT_FILES } from './server/iosTemplate.ts';
import { PHP_PROJECT_FILES } from './server/phpTemplate.ts';
import {
  buildMySqlDump,
  buildSnapshot,
  buildSqliteSqlDump,
  computeAgeTier,
  exportSqliteBinary,
  generateToken,
  getConfig,
  getDb,
  hashPassword,
  hashToken,
  queryAll,
  queryOne,
  runExec,
  saveDb,
  setConfig,
  verifyPassword,
} from './server/db.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const SESSION_SECRET = process.env.ULC_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
void SESSION_SECRET;

interface AuthContext {
  userId: string;
  email: string;
  displayName: string;
  role: 'user' | 'admin';
  isAdminSession: boolean;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (!['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'music.youtube.com'].includes(host)) {
      return null;
    }
    if (host === 'youtu.be') {
      const id = parsed.pathname.slice(1).split('/')[0];
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }
    const v = parsed.searchParams.get('v');
    if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
    const match = parsed.pathname.match(/\/(?:embed|shorts)\/([A-Za-z0-9_-]{11})/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

async function resolveAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) return next();
    const db = await getDb();
    const tokenHash = hashToken(token);
    const session = queryOne<{
      user_id: string;
      is_admin_session: number;
      expires_at: string;
    }>(db, 'SELECT user_id, is_admin_session, expires_at FROM sessions WHERE token_hash = ?', [tokenHash]);

    if (!session) return next();
    if (new Date(session.expires_at).getTime() < Date.now()) {
      runExec(db, 'DELETE FROM sessions WHERE token_hash = ?', [tokenHash]);
      saveDb();
      return next();
    }

    if (session.user_id === '__admin__') {
      req.auth = {
        userId: '__admin__',
        email: 'admin@ulcbilisim.com.tr',
        displayName: 'Yönetici',
        role: 'admin',
        isAdminSession: true,
      };
      return next();
    }

    const user = queryOne<{
      id: string;
      email: string;
      display_name: string;
      role: string;
      status: string;
    }>(db, 'SELECT id, email, display_name, role, status FROM users WHERE id = ?', [session.user_id]);

    if (user && user.status === 'active') {
      req.auth = {
        userId: user.id,
        email: user.email,
        displayName: user.display_name,
        role: user.role === 'admin' ? 'admin' : 'user',
        isAdminSession: Boolean(session.is_admin_session) || user.role === 'admin',
      };
    }
    next();
  } catch (err) {
    next(err);
  }
}

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.auth) {
    res.status(401).json({ error: 'Bu işlem için oturum açmalısınız.' });
    return;
  }
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.auth || !req.auth.isAdminSession) {
    res.status(403).json({ error: 'Yönetici yetkisi gerekiyor.' });
    return;
  }
  next();
}

function sanitizeUserRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    email: String(row.email),
    displayName: String(row.display_name),
    role: String(row.role),
    emailVerified: Boolean(row.email_verified),
    birthYear: Number(row.birth_year),
    ageTier: String(row.age_tier),
    umpConsent: String(row.ump_consent),
    status: String(row.status),
    createdAt: String(row.created_at),
  };
}

function createSessionToken(db: Awaited<ReturnType<typeof getDb>>, userId: string, isAdminSession: boolean): string {
  const token = generateToken(24);
  const now = new Date();
  const expires = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 7);
  runExec(
    db,
    'INSERT INTO sessions (token_hash, user_id, is_admin_session, created_at, expires_at) VALUES (?, ?, ?, ?, ?)',
    [hashToken(token), userId, isAdminSession ? 1 : 0, now.toISOString(), expires.toISOString()]
  );
  saveDb();
  return token;
}

async function startServer() {
  await getDb();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));
  app.use(resolveAuth);

  // ---------- Bootstrap ----------
  app.get('/api/bootstrap', async (_req, res) => {
    const db = await getDb();
    const envAdminSet = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    const claimedHash = getConfig(db, 'admin_password_hash');
    const mysqlTargetRaw = getConfig(db, 'mysql_target') || '{}';
    let mysqlTarget = { host: '', port: 3306, database: 'ulc_player', username: '', ssl: true };
    try {
      mysqlTarget = JSON.parse(mysqlTargetRaw);
    } catch {
      // default
    }

    const userCount = queryOne<{ cnt: number }>(db, 'SELECT COUNT(*) as cnt FROM users')?.cnt ?? 0;
    const refCount = queryOne<{ cnt: number }>(db, 'SELECT COUNT(*) as cnt FROM youtube_references')?.cnt ?? 0;
    const blockCount = queryOne<{ cnt: number }>(db, 'SELECT COUNT(*) as cnt FROM copyright_blocks')?.cnt ?? 0;

    res.json({
      installed: getConfig(db, 'installed') === 'true',
      activeDbEngine: getConfig(db, 'active_db_engine') === 'mysql' ? 'mysql' : 'sqlite',
      mysqlTarget,
      adminConfigured: envAdminSet || Boolean(claimedHash),
      adminViaEnv: envAdminSet,
      youtubeApiConfigured: Boolean(process.env.YOUTUBE_DATA_API_KEY && process.env.YOUTUBE_DATA_API_KEY.trim().length > 0),
      counts: { users: userCount, references: refCount, blocked: blockCount },
    });
  });

  // ---------- Install Wizard & DB Engine ----------
  app.post('/api/install/complete', requireAdmin, async (req, res) => {
    const schema = z.object({
      engine: z.enum(['sqlite', 'mysql']),
      mysqlTarget: z
        .object({
          host: z.string().max(255).optional().default(''),
          port: z.number().int().min(1).max(65535).optional().default(3306),
          database: z.string().max(128).optional().default('ulc_player'),
          username: z.string().max(128).optional().default(''),
          ssl: z.boolean().optional().default(true),
        })
        .optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Geçersiz kurulum parametreleri.' });
      return;
    }

    const db = await getDb();
    setConfig(db, 'active_db_engine', parsed.data.engine);
    setConfig(db, 'installed', 'true');
    if (parsed.data.mysqlTarget) {
      setConfig(db, 'mysql_target', JSON.stringify(parsed.data.mysqlTarget));
    }

    const snap = buildSnapshot(db);
    runExec(
      db,
      'INSERT INTO migration_logs (id, direction, row_count, checksum, created_at) VALUES (?, ?, ?, ?, ?)',
      [generateToken(8), `engine:${parsed.data.engine}`, snap.rowCount, snap.checksum, new Date().toISOString()]
    );
    saveDb();

    res.json({
      ok: true,
      activeDbEngine: parsed.data.engine,
      checksum: snap.checksum,
      rowCount: snap.rowCount,
    });
  });

  // ---------- Auth (User Accounts) ----------
  app.post('/api/auth/register', async (req, res) => {
    const schema = z.object({
      email: z.string().email().max(255),
      password: z.string().min(8).max(128),
      displayName: z.string().trim().min(2).max(120),
      birthYear: z.number().int().min(1920).max(new Date().getFullYear() - 13),
      umpConsent: z.enum(['pending', 'accepted', 'rejected', 'not_required']).optional().default('pending'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Geçerli e-posta, ad (en az 2 karakter), şifre (en az 8 karakter) ve en az 13 yaş doğum yılı girin.' });
      return;
    }

    const db = await getDb();
    const emailNorm = parsed.data.email.trim().toLowerCase();
    const existing = queryOne<{ id: string }>(db, 'SELECT id FROM users WHERE email = ?', [emailNorm]);
    if (existing) {
      res.status(409).json({ error: 'Bu e-posta adresi zaten kayıtlı.' });
      return;
    }

    const userId = `usr_${generateToken(8)}`;
    const verificationToken = generateToken(12);
    const ageTier = computeAgeTier(parsed.data.birthYear);
    const now = new Date().toISOString();

    runExec(
      db,
      `INSERT INTO users (
        id, email, display_name, password_hash, role, email_verified, verification_token,
        birth_year, age_tier, ump_consent, status, created_at
      ) VALUES (?, ?, ?, ?, 'user', 0, ?, ?, ?, ?, 'active', ?)`,
      [
        userId,
        emailNorm,
        parsed.data.displayName,
        hashPassword(parsed.data.password),
        verificationToken,
        parsed.data.birthYear,
        ageTier,
        parsed.data.umpConsent,
        now,
      ]
    );
    saveDb();

    const token = createSessionToken(db, userId, false);
    const created = queryOne<Record<string, unknown>>(db, 'SELECT * FROM users WHERE id = ?', [userId]);

    res.status(201).json({
      token,
      user: created ? sanitizeUserRow(created) : null,
      // Returned strictly so verification flow works in preview without SMTP configured
      previewVerificationToken: verificationToken,
    });
  });

  app.post('/api/auth/verify-email', async (req, res) => {
    const schema = z.object({ token: z.string().min(6).max(128) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Geçersiz doğrulama kodu.' });
      return;
    }

    const db = await getDb();
    const user = queryOne<{ id: string }>(
      db,
      'SELECT id FROM users WHERE verification_token = ?',
      [parsed.data.token.trim()]
    );
    if (!user) {
      res.status(404).json({ error: 'Doğrulama kodu bulunamadı veya zaten kullanıldı.' });
      return;
    }

    runExec(db, 'UPDATE users SET email_verified = 1, verification_token = NULL WHERE id = ?', [user.id]);
    saveDb();
    const updated = queryOne<Record<string, unknown>>(db, 'SELECT * FROM users WHERE id = ?', [user.id]);
    res.json({ ok: true, user: updated ? sanitizeUserRow(updated) : null });
  });

  app.post('/api/auth/login', async (req, res) => {
    const schema = z.object({
      email: z.string().email().max(255),
      password: z.string().min(1).max(128),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'E-posta ve şifre gerekli.' });
      return;
    }

    const db = await getDb();
    const emailNorm = parsed.data.email.trim().toLowerCase();
    const user = queryOne<Record<string, unknown>>(db, 'SELECT * FROM users WHERE email = ?', [emailNorm]);
    if (!user || !verifyPassword(parsed.data.password, String(user.password_hash))) {
      res.status(401).json({ error: 'E-posta veya şifre hatalı.' });
      return;
    }
    if (String(user.status) !== 'active') {
      res.status(403).json({ error: 'Hesabınız askıya alınmış.' });
      return;
    }

    const isAdmin = String(user.role) === 'admin';
    const token = createSessionToken(db, String(user.id), isAdmin);
    res.json({ token, user: sanitizeUserRow(user) });
  });

  app.post('/api/auth/logout', async (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      const db = await getDb();
      runExec(db, 'DELETE FROM sessions WHERE token_hash = ?', [hashToken(token)]);
      saveDb();
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, async (req, res) => {
    if (req.auth!.userId === '__admin__') {
      res.json({
        user: {
          id: '__admin__',
          email: req.auth!.email,
          displayName: req.auth!.displayName,
          role: 'admin',
          emailVerified: true,
          birthYear: 1990,
          ageTier: '18+',
          umpConsent: 'accepted',
          status: 'active',
          createdAt: new Date().toISOString(),
        },
      });
      return;
    }
    const db = await getDb();
    const user = queryOne<Record<string, unknown>>(db, 'SELECT * FROM users WHERE id = ?', [req.auth!.userId]);
    if (!user) {
      res.status(404).json({ error: 'Kullanıcı bulunamadı.' });
      return;
    }
    res.json({ user: sanitizeUserRow(user) });
  });

  app.patch('/api/auth/privacy', requireAuth, async (req, res) => {
    if (req.auth!.userId === '__admin__') {
      res.json({ ok: true });
      return;
    }
    const schema = z.object({
      birthYear: z.number().int().min(1920).max(new Date().getFullYear() - 13).optional(),
      umpConsent: z.enum(['pending', 'accepted', 'rejected', 'not_required']).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Geçersiz gizlilik ayarı.' });
      return;
    }
    const db = await getDb();
    if (parsed.data.birthYear !== undefined) {
      const tier = computeAgeTier(parsed.data.birthYear);
      runExec(db, 'UPDATE users SET birth_year = ?, age_tier = ? WHERE id = ?', [
        parsed.data.birthYear,
        tier,
        req.auth!.userId,
      ]);
    }
    if (parsed.data.umpConsent !== undefined) {
      runExec(db, 'UPDATE users SET ump_consent = ? WHERE id = ?', [
        parsed.data.umpConsent,
        req.auth!.userId,
      ]);
    }
    saveDb();
    const updated = queryOne<Record<string, unknown>>(db, 'SELECT * FROM users WHERE id = ?', [req.auth!.userId]);
    res.json({ ok: true, user: updated ? sanitizeUserRow(updated) : null });
  });

  app.post('/api/auth/request-reset', async (req, res) => {
    const schema = z.object({ email: z.string().email().max(255) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Geçerli bir e-posta girin.' });
      return;
    }
    const db = await getDb();
    const emailNorm = parsed.data.email.trim().toLowerCase();
    const user = queryOne<{ id: string }>(db, 'SELECT id FROM users WHERE email = ?', [emailNorm]);
    if (!user) {
      // Do not leak account existence
      res.json({ ok: true, message: 'Kayıtlı ise parola sıfırlama kodu oluşturuldu.' });
      return;
    }
    const resetToken = generateToken(10);
    const expires = new Date(Date.now() + 1000 * 60 * 30).toISOString();
    runExec(
      db,
      'UPDATE users SET reset_token_hash = ?, reset_expires_at = ? WHERE id = ?',
      [hashToken(resetToken), expires, user.id]
    );
    saveDb();
    res.json({
      ok: true,
      message: 'Parola sıfırlama kodu oluşturuldu (30 dk geçerli).',
      previewResetToken: resetToken,
    });
  });

  app.post('/api/auth/reset-password', async (req, res) => {
    const schema = z.object({
      token: z.string().min(6).max(128),
      newPassword: z.string().min(8).max(128),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Kod ve en az 8 karakterli yeni şifre gerekli.' });
      return;
    }
    const db = await getDb();
    const user = queryOne<{ id: string; reset_expires_at: string | null }>(
      db,
      'SELECT id, reset_expires_at FROM users WHERE reset_token_hash = ?',
      [hashToken(parsed.data.token.trim())]
    );
    if (!user || !user.reset_expires_at || new Date(user.reset_expires_at).getTime() < Date.now()) {
      res.status(400).json({ error: 'Kod geçersiz veya süresi dolmuş.' });
      return;
    }
    runExec(
      db,
      'UPDATE users SET password_hash = ?, reset_token_hash = NULL, reset_expires_at = NULL WHERE id = ?',
      [hashPassword(parsed.data.newPassword), user.id]
    );
    runExec(db, 'DELETE FROM sessions WHERE user_id = ?', [user.id]);
    saveDb();
    res.json({ ok: true });
  });

  // ---------- Admin Setup / Claim & Login ----------
  app.post('/api/admin/claim', async (req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode.length > 0) {
      res.status(409).json({ error: 'Yönetici şifresi ortam değişkeninden zaten yapılandırılmış.' });
      return;
    }
    const db = await getDb();
    const existing = getConfig(db, 'admin_password_hash');
    if (existing) {
      res.status(409).json({ error: 'Yönetici hesabı zaten kuruldu.' });
      return;
    }
    const schema = z.object({ password: z.string().min(8).max(128) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Yönetici şifresi en az 8 karakter olmalıdır.' });
      return;
    }

    setConfig(db, 'admin_password_hash', hashPassword(parsed.data.password));
    const token = createSessionToken(db, '__admin__', true);
    res.status(201).json({ token, role: 'admin' });
  });

  app.post('/api/admin/login', async (req, res) => {
    const schema = z.object({ password: z.string().min(1).max(128) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Yönetici şifresi gerekli.' });
      return;
    }

    const db = await getDb();
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    let valid = false;

    if (envPasscode.length > 0) {
      const a = Buffer.from(parsed.data.password);
      const b = Buffer.from(envPasscode);
      valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    } else {
      const stored = getConfig(db, 'admin_password_hash');
      if (stored) {
        valid = verifyPassword(parsed.data.password, stored);
      }
    }

    if (!valid) {
      res.status(401).json({ error: 'Yönetici şifresi hatalı.' });
      return;
    }

    const token = createSessionToken(db, '__admin__', true);
    res.json({ token, role: 'admin' });
  });

  // ---------- Admin Users Management ----------
  app.get('/api/admin/users', requireAdmin, async (_req, res) => {
    const db = await getDb();
    const rows = queryAll<Record<string, unknown>>(db, 'SELECT * FROM users ORDER BY created_at DESC');
    res.json({ users: rows.map(sanitizeUserRow) });
  });

  app.patch('/api/admin/users/:id', requireAdmin, async (req, res) => {
    const schema = z.object({
      status: z.enum(['active', 'suspended']).optional(),
      role: z.enum(['user', 'admin']).optional(),
      emailVerified: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Geçersiz güncelleme.' });
      return;
    }
    const db = await getDb();
    const userId = String(req.params.id);
    if (parsed.data.status !== undefined) {
      runExec(db, 'UPDATE users SET status = ? WHERE id = ?', [parsed.data.status, userId]);
      if (parsed.data.status === 'suspended') {
        runExec(db, 'DELETE FROM sessions WHERE user_id = ?', [userId]);
      }
    }
    if (parsed.data.role !== undefined) {
      runExec(db, 'UPDATE users SET role = ? WHERE id = ?', [parsed.data.role, userId]);
    }
    if (parsed.data.emailVerified !== undefined) {
      runExec(db, 'UPDATE users SET email_verified = ? WHERE id = ?', [parsed.data.emailVerified ? 1 : 0, userId]);
    }
    saveDb();
    const updated = queryOne<Record<string, unknown>>(db, 'SELECT * FROM users WHERE id = ?', [userId]);
    if (!updated) {
      res.status(404).json({ error: 'Kullanıcı bulunamadı.' });
      return;
    }
    res.json({ user: sanitizeUserRow(updated) });
  });

  app.delete('/api/admin/users/:id', requireAdmin, async (req, res) => {
    const db = await getDb();
    const userId = String(req.params.id);
    runExec(db, 'DELETE FROM sessions WHERE user_id = ?', [userId]);
    runExec(db, 'DELETE FROM users WHERE id = ?', [userId]);
    saveDb();
    res.json({ ok: true });
  });

  // ---------- Ads Management (mirrors ulcbilisim.com.tr/ads/) ----------
  app.get('/api/ads/config', async (req, res) => {
    const flavor = req.query.flavor === 'pro' ? 'pro' : 'free';
    const ageTier = req.query.ageTier === '13-17' ? '13-17' : '18+';
    const eea = req.query.eea === 'true';

    if (flavor === 'pro') {
      res.json({
        source: 'ulcbilisim.com.tr/ads/',
        flavor: 'pro',
        adsEnabled: false,
        sdkIncluded: false,
        interstitialUnitId: null,
        bannerUnitId: null,
        euUmpRequired: false,
        maxAdContentRating: null,
      });
      return;
    }

    const db = await getDb();
    const row = queryOne<Record<string, unknown>>(db, 'SELECT * FROM ads_config WHERE id = 1');
    const adsEnabled = Boolean(row?.ads_enabled);
    const euUmpEnabled = Boolean(row?.eu_ump_enabled);

    res.json({
      source: 'ulcbilisim.com.tr/ads/',
      flavor: 'free',
      adsEnabled,
      sdkIncluded: true,
      firstLaunchOnly: Boolean(row?.first_launch_only),
      interstitialUnitId: String(row?.interstitial_unit_id || 'ca-app-pub-3940256099942544/1033173712'),
      bannerUnitId: String(row?.banner_unit_id || 'ca-app-pub-3940256099942544/6300978111'),
      euUmpEnabled,
      euUmpRequired: euUmpEnabled && eea,
      ageTier,
      maxAdContentRating:
        ageTier === '13-17'
          ? String(row?.underage_rating || 'G')
          : String(row?.max_ad_content_rating || 'PG'),
      tagForUnderAgeOfConsent: ageTier === '13-17',
      updatedAt: String(row?.updated_at || new Date().toISOString()),
    });
  });

  app.put('/api/admin/ads/config', requireAdmin, async (req, res) => {
    const schema = z.object({
      adsEnabled: z.boolean(),
      firstLaunchOnly: z.boolean(),
      interstitialUnitId: z.string().trim().min(5).max(160),
      bannerUnitId: z.string().trim().min(5).max(160),
      euUmpEnabled: z.boolean(),
      maxAdContentRating: z.enum(['G', 'PG', 'T', 'MA']),
      underageRating: z.enum(['G', 'PG']),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Geçersiz reklam yapılandırması.' });
      return;
    }

    const db = await getDb();
    const now = new Date().toISOString();
    runExec(
      db,
      `UPDATE ads_config SET
        ads_enabled = ?, first_launch_only = ?, interstitial_unit_id = ?, banner_unit_id = ?,
        eu_ump_enabled = ?, max_ad_content_rating = ?, underage_rating = ?, updated_at = ?
       WHERE id = 1`,
      [
        parsed.data.adsEnabled ? 1 : 0,
        parsed.data.firstLaunchOnly ? 1 : 0,
        parsed.data.interstitialUnitId,
        parsed.data.bannerUnitId,
        parsed.data.euUmpEnabled ? 1 : 0,
        parsed.data.maxAdContentRating,
        parsed.data.underageRating,
        now,
      ]
    );
    saveDb();
    res.json({ ok: true, updatedAt: now });
  });

  // ---------- YouTube Official Search Proxy (NO downloading/converting) ----------
  app.get('/api/youtube/search', async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 120);
    if (!q) {
      res.json({ configured: Boolean(process.env.YOUTUBE_DATA_API_KEY), items: [] });
      return;
    }

    const apiKey = (process.env.YOUTUBE_DATA_API_KEY || '').trim();
    const db = await getDb();
    const blockedRows = queryAll<{ video_id: string }>(db, 'SELECT video_id FROM copyright_blocks');
    const blockedSet = new Set(blockedRows.map((b) => b.video_id));

    if (!apiKey) {
      res.json({
        configured: false,
        message: 'YOUTUBE_DATA_API_KEY ortam değişkeni tanımlı değil. YouTube video kimliği veya bağlantısını doğrudan yapıştırarak resmi IFrame oynatıcıda açabilirsiniz.',
        items: [],
      });
      return;
    }

    try {
      const url = new URL('https://www.googleapis.com/youtube/v3/search');
      url.searchParams.set('part', 'snippet');
      url.searchParams.set('type', 'video');
      url.searchParams.set('videoEmbeddable', 'true');
      url.searchParams.set('maxResults', '10');
      url.searchParams.set('q', q);
      url.searchParams.set('key', apiKey);

      const apiRes = await fetch(url.toString());
      if (!apiRes.ok) {
        res.status(502).json({
          configured: true,
          error: 'YouTube Data API v3 isteği başarısız oldu.',
          items: [],
        });
        return;
      }

      const data = (await apiRes.json()) as {
        items?: Array<{
          id?: { videoId?: string };
          snippet?: { title?: string; channelTitle?: string; thumbnails?: { medium?: { url?: string } } };
        }>;
      };

      const items = (data.items || [])
        .map((item) => {
          const videoId = item.id?.videoId || '';
          return {
            videoId,
            title: item.snippet?.title || '',
            channelName: item.snippet?.channelTitle || '',
            thumbnail: item.snippet?.thumbnails?.medium?.url || '',
            sourceUrl: `https://www.youtube.com/watch?v=${videoId}`,
            blocked: blockedSet.has(videoId),
          };
        })
        .filter((item) => Boolean(item.videoId));

      res.json({ configured: true, items });
    } catch {
      res.status(502).json({ configured: true, error: 'YouTube servisine ulaşılamadı.', items: [] });
    }
  });

  // ---------- Compliant YouTube Metadata Reference Library & Copyright Blocklist ----------
  app.get('/api/youtube/references', requireAuth, async (req, res) => {
    const db = await getDb();
    const blockedRows = queryAll<{ video_id: string; reason: string }>(
      db,
      'SELECT video_id, reason FROM copyright_blocks'
    );
    const blockedMap = new Map(blockedRows.map((b) => [b.video_id, b.reason]));

    const rows = req.auth!.isAdminSession
      ? queryAll<Record<string, unknown>>(db, 'SELECT * FROM youtube_references ORDER BY created_at DESC')
      : queryAll<Record<string, unknown>>(
          db,
          'SELECT * FROM youtube_references WHERE user_id = ? ORDER BY created_at DESC',
          [req.auth!.userId]
        );

    res.json({
      items: rows.map((r) => {
        const videoId = String(r.video_id);
        return {
          id: String(r.id),
          userId: String(r.user_id || ''),
          userEmail: String(r.user_email || ''),
          videoId,
          title: String(r.title),
          channelName: String(r.channel_name),
          sourceUrl: String(r.source_url),
          blocked: blockedMap.has(videoId) || Boolean(r.blocked),
          blockReason: blockedMap.get(videoId) || String(r.block_reason || ''),
          createdAt: String(r.created_at),
        };
      }),
    });
  });

  app.post('/api/youtube/references', requireAuth, async (req, res) => {
    const schema = z.object({
      sourceUrl: z.string().trim().min(5).max(512),
      title: z.string().trim().min(1).max(200),
      channelName: z.string().trim().min(1).max(160),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Geçerli YouTube bağlantısı, başlık ve kanal adı girin.' });
      return;
    }

    const videoId = extractYouTubeVideoId(parsed.data.sourceUrl);
    if (!videoId) {
      res.status(400).json({ error: 'Yalnızca resmi youtube.com / youtu.be video bağlantıları kabul edilir.' });
      return;
    }

    const db = await getDb();
    const block = queryOne<{ reason: string }>(
      db,
      'SELECT reason FROM copyright_blocks WHERE video_id = ?',
      [videoId]
    );
    if (block) {
      res.status(403).json({
        error: `Bu kaynak telif politikası nedeniyle engellenmiş: ${block.reason || 'İzin verilmiyor.'}`,
      });
      return;
    }

    const id = `yt_${generateToken(8)}`;
    const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
    const now = new Date().toISOString();
    runExec(
      db,
      `INSERT INTO youtube_references (
        id, user_id, user_email, video_id, title, channel_name, source_url, blocked, block_reason, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, '', ?)`,
      [id, req.auth!.userId, req.auth!.email, videoId, parsed.data.title, parsed.data.channelName, canonicalUrl, now]
    );
    saveDb();

    res.status(201).json({
      item: {
        id,
        userId: req.auth!.userId,
        userEmail: req.auth!.email,
        videoId,
        title: parsed.data.title,
        channelName: parsed.data.channelName,
        sourceUrl: canonicalUrl,
        blocked: false,
        blockReason: '',
        createdAt: now,
      },
    });
  });

  app.delete('/api/youtube/references/:id', requireAuth, async (req, res) => {
    const db = await getDb();
    const id = String(req.params.id);
    if (req.auth!.isAdminSession) {
      runExec(db, 'DELETE FROM youtube_references WHERE id = ?', [id]);
    } else {
      runExec(db, 'DELETE FROM youtube_references WHERE id = ? AND user_id = ?', [id, req.auth!.userId]);
    }
    saveDb();
    res.json({ ok: true });
  });

  app.get('/api/admin/copyright', requireAdmin, async (_req, res) => {
    const db = await getDb();
    const blocks = queryAll<Record<string, unknown>>(db, 'SELECT * FROM copyright_blocks ORDER BY blocked_at DESC');
    const references = queryAll<Record<string, unknown>>(db, 'SELECT * FROM youtube_references ORDER BY created_at DESC');
    res.json({
      blocks: blocks.map((b) => ({
        videoId: String(b.video_id),
        sourceUrl: String(b.source_url),
        reason: String(b.reason),
        blockedAt: String(b.blocked_at),
      })),
      references: references.map((r) => ({
        id: String(r.id),
        userEmail: String(r.user_email || ''),
        videoId: String(r.video_id),
        title: String(r.title),
        channelName: String(r.channel_name),
        sourceUrl: String(r.source_url),
        blocked: Boolean(r.blocked),
        blockReason: String(r.block_reason || ''),
        createdAt: String(r.created_at),
      })),
    });
  });

  app.post('/api/admin/copyright/block', requireAdmin, async (req, res) => {
    const schema = z.object({
      sourceUrlOrId: z.string().trim().min(5).max(512),
      reason: z.string().trim().min(2).max(240).default('Telif hakkı talebi'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Geçerli bir YouTube bağlantısı veya video kimliği girin.' });
      return;
    }

    const videoId = extractYouTubeVideoId(parsed.data.sourceUrlOrId);
    if (!videoId) {
      res.status(400).json({ error: 'YouTube video kimliği çözümlenemedi.' });
      return;
    }

    const db = await getDb();
    const now = new Date().toISOString();
    const canonical = `https://www.youtube.com/watch?v=${videoId}`;
    runExec(
      db,
      `INSERT INTO copyright_blocks (video_id, source_url, reason, blocked_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(video_id) DO UPDATE SET reason = excluded.reason, blocked_at = excluded.blocked_at`,
      [videoId, canonical, parsed.data.reason, now]
    );
    runExec(
      db,
      'UPDATE youtube_references SET blocked = 1, block_reason = ? WHERE video_id = ?',
      [parsed.data.reason, videoId]
    );
    saveDb();
    res.json({ ok: true, videoId, sourceUrl: canonical, reason: parsed.data.reason });
  });

  app.delete('/api/admin/copyright/block/:videoId', requireAdmin, async (req, res) => {
    const db = await getDb();
    const videoId = String(req.params.videoId).replace(/[^A-Za-z0-9_-]/g, '');
    runExec(db, 'DELETE FROM copyright_blocks WHERE video_id = ?', [videoId]);
    runExec(db, "UPDATE youtube_references SET blocked = 0, block_reason = '' WHERE video_id = ?", [videoId]);
    saveDb();
    res.json({ ok: true });
  });

  // Public block check so YouTube player tab respects global copyright blocks immediately
  app.get('/api/youtube/block-status/:videoId', async (req, res) => {
    const videoId = String(req.params.videoId).replace(/[^A-Za-z0-9_-]/g, '');
    const db = await getDb();
    const row = queryOne<{ reason: string }>(db, 'SELECT reason FROM copyright_blocks WHERE video_id = ?', [videoId]);
    res.json({ blocked: Boolean(row), reason: row?.reason || '' });
  });

  // ---------- Database Export / Import (SQLite ↔ MySQL Migration) ----------
  app.get('/api/admin/db/logs', requireAdmin, async (_req, res) => {
    const db = await getDb();
    const logs = queryAll<Record<string, unknown>>(db, 'SELECT * FROM migration_logs ORDER BY created_at DESC LIMIT 20');
    res.json({ logs });
  });

  app.get('/api/admin/db/export', requireAdmin, async (req, res) => {
    const db = await getDb();
    const format = String(req.query.format || 'json');
    if (format === 'mysql') {
      const sql = buildMySqlDump(db);
      res.setHeader('Content-Type', 'application/sql; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="ulcplayer-mysql-migration.sql"');
      res.send(sql);
      return;
    }
    if (format === 'sqlite-sql') {
      const sql = buildSqliteSqlDump(db);
      res.setHeader('Content-Type', 'application/sql; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="ulcplayer-sqlite-dump.sql"');
      res.send(sql);
      return;
    }
    if (format === 'sqlite-bin') {
      const buf = exportSqliteBinary();
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', 'attachment; filename="ulcplayer.sqlite"');
      res.send(buf);
      return;
    }
    const snap = buildSnapshot(db);
    res.json(snap);
  });

  app.post('/api/admin/db/import', requireAdmin, async (req, res) => {
    const schema = z.object({
      sourceEngine: z.enum(['sqlite', 'mysql']).optional().default('mysql'),
      tables: z.object({
        app_config: z.array(z.record(z.string(), z.unknown())).optional().default([]),
        ads_config: z.array(z.record(z.string(), z.unknown())).optional().default([]),
        youtube_references: z.array(z.record(z.string(), z.unknown())).optional().default([]),
        copyright_blocks: z.array(z.record(z.string(), z.unknown())).optional().default([]),
      }),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Geçersiz veri taşıma paketi formatı.' });
      return;
    }

    const db = await getDb();
    let importedCount = 0;
    db.run('BEGIN TRANSACTION');
    try {
      for (const row of parsed.data.tables.copyright_blocks) {
        const videoId = String(row.video_id || '').replace(/[^A-Za-z0-9_-]/g, '');
        if (!videoId) continue;
        runExec(
          db,
          `INSERT INTO copyright_blocks (video_id, source_url, reason, blocked_at) VALUES (?, ?, ?, ?)
           ON CONFLICT(video_id) DO UPDATE SET reason = excluded.reason, blocked_at = excluded.blocked_at`,
          [videoId, String(row.source_url || ''), String(row.reason || ''), String(row.blocked_at || new Date().toISOString())]
        );
        importedCount++;
      }
      for (const row of parsed.data.tables.youtube_references) {
        const id = String(row.id || '');
        const videoId = String(row.video_id || '').replace(/[^A-Za-z0-9_-]/g, '');
        if (!id || !videoId) continue;
        runExec(
          db,
          `INSERT INTO youtube_references (
            id, user_id, user_email, video_id, title, channel_name, source_url, blocked, block_reason, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET title = excluded.title, blocked = excluded.blocked, block_reason = excluded.block_reason`,
          [
            id,
            String(row.user_id || ''),
            String(row.user_email || ''),
            videoId,
            String(row.title || ''),
            String(row.channel_name || ''),
            String(row.source_url || `https://www.youtube.com/watch?v=${videoId}`),
            Number(row.blocked ? 1 : 0),
            String(row.block_reason || ''),
            String(row.created_at || new Date().toISOString()),
          ]
        );
        importedCount++;
      }
      db.run('COMMIT');
    } catch (err) {
      db.run('ROLLBACK');
      throw err;
    }

    const snap = buildSnapshot(db);
    runExec(
      db,
      'INSERT INTO migration_logs (id, direction, row_count, checksum, created_at) VALUES (?, ?, ?, ?, ?)',
      [
        generateToken(8),
        `import:${parsed.data.sourceEngine}->sqlite`,
        importedCount,
        snap.checksum,
        new Date().toISOString(),
      ]
    );
    saveDb();
    res.json({ ok: true, importedCount, checksum: snap.checksum });
  });

  // ---------- Android Kotlin Project Export ----------
  app.get('/api/android/files', (_req, res) => {
    res.json({ files: ANDROID_PROJECT_FILES });
  });

  app.get('/api/android/download', (_req, res) => {
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="ULCPlayer-Android-Kotlin.zip"');
    const require = createRequire(import.meta.url);
    const archiverMod = require('archiver') as {
      ZipArchive?: new (opts: { zlib: { level: number } }) => {
        on: (event: string, cb: (err?: unknown) => void) => void;
        pipe: (dest: Response) => void;
        append: (content: string, opts: { name: string }) => void;
        file: (absPath: string, opts: { name: string }) => void;
        finalize: () => Promise<void>;
      };
    };
    if (typeof archiverMod.ZipArchive !== 'function') {
      res.status(500).json({ error: 'ZIP arşivi oluşturulamadı.' });
      return;
    }
    const archive = new archiverMod.ZipArchive({ zlib: { level: 9 } });
    archive.on('error', () => {
      if (!res.headersSent) res.status(500).end();
    });
    archive.pipe(res);
    for (const file of ANDROID_PROJECT_FILES) {
      archive.append(file.content, { name: `ULCPlayer/${file.path}` });
    }
    for (const bin of ANDROID_BINARY_FILES) {
      archive.file(bin.absPath, { name: `ULCPlayer/${bin.path}` });
    }
    void archive.finalize();
  });

  // ---------- iOS Swift / SwiftUI Project Export ----------
  app.get('/api/ios/files', (_req, res) => {
    res.json({ files: IOS_PROJECT_FILES });
  });

  app.get('/api/ios/download', (_req, res) => {
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="ULCPlayer-iOS-SwiftUI.zip"');
    const require = createRequire(import.meta.url);
    const archiverMod = require('archiver') as {
      ZipArchive?: new (opts: { zlib: { level: number } }) => {
        on: (event: string, cb: (err?: unknown) => void) => void;
        pipe: (dest: Response) => void;
        append: (content: string, opts: { name: string }) => void;
        file: (absPath: string, opts: { name: string }) => void;
        finalize: () => Promise<void>;
      };
    };
    if (typeof archiverMod.ZipArchive !== 'function') {
      res.status(500).json({ error: 'ZIP arşivi oluşturulamadı.' });
      return;
    }
    const archive = new archiverMod.ZipArchive({ zlib: { level: 9 } });
    archive.on('error', () => {
      if (!res.headersSent) res.status(500).end();
    });
    archive.pipe(res);
    for (const file of IOS_PROJECT_FILES) {
      archive.append(file.content, { name: `ULCPlayer-iOS/${file.path}` });
    }
    for (const bin of IOS_BINARY_FILES) {
      archive.file(bin.absPath, { name: `ULCPlayer-iOS/${bin.path}` });
    }
    void archive.finalize();
  });

  // ---------- PHP + SQLite Pro License Portal Export ----------
  app.get('/api/php/files', (_req, res) => {
    res.json({ files: PHP_PROJECT_FILES });
  });

  app.get('/api/php/download', (_req, res) => {
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="ULCPlayer-PHP-SQLite-Lisans.zip"');
    const require = createRequire(import.meta.url);
    const archiverMod = require('archiver') as {
      ZipArchive?: new (opts: { zlib: { level: number } }) => {
        on: (event: string, cb: (err?: unknown) => void) => void;
        pipe: (dest: Response) => void;
        append: (content: string, opts: { name: string }) => void;
        finalize: () => Promise<void>;
      };
    };
    if (typeof archiverMod.ZipArchive !== 'function') {
      res.status(500).json({ error: 'ZIP arşivi oluşturulamadı.' });
      return;
    }
    const archive = new archiverMod.ZipArchive({ zlib: { level: 9 } });
    archive.on('error', () => {
      if (!res.headersSent) res.status(500).end();
    });
    archive.pipe(res);
    for (const file of PHP_PROJECT_FILES) {
      archive.append(file.content, { name: `ulc-lisans-php/${file.path}` });
    }
    void archive.finalize();
  });

  // ---------- Frontend Serving ----------
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ULC Player running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
