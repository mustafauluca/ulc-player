import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import initSqlJs, { Database, SqlValue } from 'sql.js';

export type DbEngineMode = 'sqlite' | 'mysql';

export interface MySqlTargetConfig {
  host: string;
  port: number;
  database: string;
  username: string;
  ssl: boolean;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'ulcplayer.sqlite');

let dbInstance: Database | null = null;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  if (!stored || !stored.startsWith('scrypt:')) return false;
  const parts = stored.split(':');
  if (parts.length !== 3) return false;
  const [, salt, originalHex] = parts;
  if (!salt || !originalHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateToken(bytes = 24): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function computeAgeTier(birthYear: number): '13-17' | '18+' {
  const currentYear = new Date().getFullYear();
  const age = currentYear - birthYear;
  return age >= 18 ? '18+' : '13-17';
}

export async function getDb(): Promise<Database> {
  if (dbInstance) return dbInstance;

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  const SQL = await initSqlJs();
  if (fs.existsSync(DB_FILE)) {
    const fileBuffer = fs.readFileSync(DB_FILE);
    dbInstance = new SQL.Database(fileBuffer);
  } else {
    dbInstance = new SQL.Database();
  }

  initSchema(dbInstance);
  saveDb();
  return dbInstance;
}

export function saveDb(): void {
  if (!dbInstance) return;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const binary = dbInstance.export();
  fs.writeFileSync(DB_FILE, Buffer.from(binary));
}

function initSchema(db: Database): void {
  db.run(`
    CREATE TABLE IF NOT EXISTS app_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      email_verified INTEGER NOT NULL DEFAULT 0,
      verification_token TEXT,
      reset_token_hash TEXT,
      reset_expires_at TEXT,
      birth_year INTEGER NOT NULL,
      age_tier TEXT NOT NULL,
      ump_consent TEXT NOT NULL DEFAULT 'pending',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      is_admin_session INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ads_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      ads_enabled INTEGER NOT NULL DEFAULT 1,
      first_launch_only INTEGER NOT NULL DEFAULT 1,
      interstitial_unit_id TEXT NOT NULL,
      banner_unit_id TEXT NOT NULL,
      eu_ump_enabled INTEGER NOT NULL DEFAULT 1,
      max_ad_content_rating TEXT NOT NULL DEFAULT 'PG',
      underage_rating TEXT NOT NULL DEFAULT 'G',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS youtube_references (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      user_email TEXT,
      video_id TEXT NOT NULL,
      title TEXT NOT NULL,
      channel_name TEXT NOT NULL,
      source_url TEXT NOT NULL,
      blocked INTEGER NOT NULL DEFAULT 0,
      block_reason TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS copyright_blocks (
      video_id TEXT PRIMARY KEY,
      source_url TEXT NOT NULL,
      reason TEXT NOT NULL,
      blocked_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS migration_logs (
      id TEXT PRIMARY KEY,
      direction TEXT NOT NULL,
      row_count INTEGER NOT NULL,
      checksum TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const now = new Date().toISOString();
  const existingAds = queryOne<{ id: number }>(db, 'SELECT id FROM ads_config WHERE id = 1');
  if (!existingAds) {
    // Official Google AdMob test ad unit IDs (safe for development & testing)
    runExec(
      db,
      `INSERT INTO ads_config (
        id, ads_enabled, first_launch_only, interstitial_unit_id, banner_unit_id,
        eu_ump_enabled, max_ad_content_rating, underage_rating, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        1,
        1,
        1,
        'ca-app-pub-3940256099942544/1033173712',
        'ca-app-pub-3940256099942544/6300978111',
        1,
        'PG',
        'G',
        now,
      ]
    );
  }

  const defaults: Array<[string, string]> = [
    ['installed', 'true'],
    ['active_db_engine', 'sqlite'],
    [
      'mysql_target',
      JSON.stringify({
        host: process.env.ULC_MYSQL_HOST || '',
        port: Number(process.env.ULC_MYSQL_PORT || 3306),
        database: process.env.ULC_MYSQL_DATABASE || 'ulc_player',
        username: process.env.ULC_MYSQL_USER || '',
        ssl: true,
      } satisfies MySqlTargetConfig),
    ],
  ];

  for (const [k, v] of defaults) {
    const exists = queryOne<{ key: string }>(db, 'SELECT key FROM app_config WHERE key = ?', [k]);
    if (!exists) {
      runExec(db, 'INSERT INTO app_config (key, value, updated_at) VALUES (?, ?, ?)', [k, v, now]);
    }
  }
}

export function queryAll<T = Record<string, unknown>>(
  db: Database,
  sql: string,
  params: SqlValue[] = []
): T[] {
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    const rows: T[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as unknown as T);
    }
    return rows;
  } finally {
    stmt.free();
  }
}

export function queryOne<T = Record<string, unknown>>(
  db: Database,
  sql: string,
  params: SqlValue[] = []
): T | null {
  const rows = queryAll<T>(db, sql, params);
  return rows.length > 0 ? rows[0] : null;
}

export function runExec(db: Database, sql: string, params: SqlValue[] = []): void {
  const stmt = db.prepare(sql);
  try {
    stmt.run(params);
  } finally {
    stmt.free();
  }
}

export function getConfig(db: Database, key: string): string | null {
  const row = queryOne<{ value: string }>(db, 'SELECT value FROM app_config WHERE key = ?', [key]);
  return row ? row.value : null;
}

export function setConfig(db: Database, key: string, value: string): void {
  const now = new Date().toISOString();
  runExec(
    db,
    `INSERT INTO app_config (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [key, value, now]
  );
  saveDb();
}

export interface DatabaseSnapshot {
  version: string;
  exportedAt: string;
  sourceEngine: DbEngineMode;
  checksum: string;
  rowCount: number;
  tables: {
    app_config: Array<Record<string, unknown>>;
    users: Array<Record<string, unknown>>;
    ads_config: Array<Record<string, unknown>>;
    youtube_references: Array<Record<string, unknown>>;
    copyright_blocks: Array<Record<string, unknown>>;
  };
}

export function buildSnapshot(db: Database): DatabaseSnapshot {
  const activeEngine = (getConfig(db, 'active_db_engine') === 'mysql' ? 'mysql' : 'sqlite') as DbEngineMode;
  // Exclude sensitive admin hash and session tokens from portable export snapshots
  const appConfigRows = queryAll<Record<string, unknown>>(
    db,
    `SELECT key, value, updated_at FROM app_config WHERE key NOT IN ('admin_password_hash')`
  );
  const userRows = queryAll<Record<string, unknown>>(
    db,
    `SELECT id, email, display_name, role, email_verified, birth_year, age_tier, ump_consent, status, created_at FROM users`
  );
  const adsRows = queryAll<Record<string, unknown>>(db, 'SELECT * FROM ads_config');
  const ytRows = queryAll<Record<string, unknown>>(db, 'SELECT * FROM youtube_references');
  const blockRows = queryAll<Record<string, unknown>>(db, 'SELECT * FROM copyright_blocks');

  const tables = {
    app_config: appConfigRows,
    users: userRows,
    ads_config: adsRows,
    youtube_references: ytRows,
    copyright_blocks: blockRows,
  };

  const payload = JSON.stringify(tables);
  const checksum = crypto.createHash('sha256').update(payload).digest('hex');
  const rowCount =
    appConfigRows.length + userRows.length + adsRows.length + ytRows.length + blockRows.length;

  return {
    version: '1.0',
    exportedAt: new Date().toISOString(),
    sourceEngine: activeEngine,
    checksum,
    rowCount,
    tables,
  };
}

function sqlLiteral(val: unknown): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NULL';
  if (typeof val === 'boolean') return val ? '1' : '0';
  const escaped = String(val).replace(/\\/g, '\\\\').replace(/'/g, "''");
  return `'${escaped}'`;
}

export function buildMySqlDump(db: Database): string {
  const snap = buildSnapshot(db);
  const lines: string[] = [
    `-- ULC Player MySQL 8+ Migration Dump`,
    `-- Exported: ${snap.exportedAt}`,
    `-- Checksum (SHA-256): ${snap.checksum}`,
    `SET NAMES utf8mb4;`,
    `SET FOREIGN_KEY_CHECKS = 0;`,
    ``,
    `CREATE TABLE IF NOT EXISTS app_config (`,
    `  \`key\` VARCHAR(128) PRIMARY KEY,`,
    `  \`value\` TEXT NOT NULL,`,
    `  \`updated_at\` VARCHAR(40) NOT NULL`,
    `) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,
    ``,
    `CREATE TABLE IF NOT EXISTS users (`,
    `  \`id\` VARCHAR(64) PRIMARY KEY,`,
    `  \`email\` VARCHAR(255) UNIQUE NOT NULL,`,
    `  \`display_name\` VARCHAR(160) NOT NULL,`,
    `  \`password_hash\` VARCHAR(255) NOT NULL DEFAULT '',`,
    `  \`role\` VARCHAR(20) NOT NULL DEFAULT 'user',`,
    `  \`email_verified\` TINYINT(1) NOT NULL DEFAULT 0,`,
    `  \`birth_year\` INT NOT NULL,`,
    `  \`age_tier\` VARCHAR(16) NOT NULL,`,
    `  \`ump_consent\` VARCHAR(24) NOT NULL DEFAULT 'pending',`,
    `  \`status\` VARCHAR(20) NOT NULL DEFAULT 'active',`,
    `  \`created_at\` VARCHAR(40) NOT NULL`,
    `) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,
    ``,
    `CREATE TABLE IF NOT EXISTS ads_config (`,
    `  \`id\` INT PRIMARY KEY,`,
    `  \`ads_enabled\` TINYINT(1) NOT NULL DEFAULT 1,`,
    `  \`first_launch_only\` TINYINT(1) NOT NULL DEFAULT 1,`,
    `  \`interstitial_unit_id\` VARCHAR(160) NOT NULL,`,
    `  \`banner_unit_id\` VARCHAR(160) NOT NULL,`,
    `  \`eu_ump_enabled\` TINYINT(1) NOT NULL DEFAULT 1,`,
    `  \`max_ad_content_rating\` VARCHAR(8) NOT NULL DEFAULT 'PG',`,
    `  \`underage_rating\` VARCHAR(8) NOT NULL DEFAULT 'G',`,
    `  \`updated_at\` VARCHAR(40) NOT NULL`,
    `) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,
    ``,
    `CREATE TABLE IF NOT EXISTS youtube_references (`,
    `  \`id\` VARCHAR(64) PRIMARY KEY,`,
    `  \`user_id\` VARCHAR(64),`,
    `  \`user_email\` VARCHAR(255),`,
    `  \`video_id\` VARCHAR(32) NOT NULL,`,
    `  \`title\` VARCHAR(255) NOT NULL,`,
    `  \`channel_name\` VARCHAR(255) NOT NULL,`,
    `  \`source_url\` VARCHAR(512) NOT NULL,`,
    `  \`blocked\` TINYINT(1) NOT NULL DEFAULT 0,`,
    `  \`block_reason\` TEXT NOT NULL,`,
    `  \`created_at\` VARCHAR(40) NOT NULL`,
    `) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,
    ``,
    `CREATE TABLE IF NOT EXISTS copyright_blocks (`,
    `  \`video_id\` VARCHAR(32) PRIMARY KEY,`,
    `  \`source_url\` VARCHAR(512) NOT NULL,`,
    `  \`reason\` TEXT NOT NULL,`,
    `  \`blocked_at\` VARCHAR(40) NOT NULL`,
    `) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,
    ``,
  ];

  const emitInserts = (table: string, rows: Array<Record<string, unknown>>) => {
    for (const row of rows) {
      const cols = Object.keys(row);
      const colList = cols.map((c) => `\`${c}\``).join(', ');
      const valList = cols.map((c) => sqlLiteral(row[c])).join(', ');
      const updateList = cols.map((c) => `\`${c}\` = VALUES(\`${c}\`)`).join(', ');
      lines.push(
        `INSERT INTO \`${table}\` (${colList}) VALUES (${valList}) ON DUPLICATE KEY UPDATE ${updateList};`
      );
    }
  };

  emitInserts('app_config', snap.tables.app_config);
  emitInserts('users', snap.tables.users);
  emitInserts('ads_config', snap.tables.ads_config);
  emitInserts('youtube_references', snap.tables.youtube_references);
  emitInserts('copyright_blocks', snap.tables.copyright_blocks);
  lines.push(``, `SET FOREIGN_KEY_CHECKS = 1;`);
  return lines.join('\n');
}

export function buildSqliteSqlDump(db: Database): string {
  const snap = buildSnapshot(db);
  const lines: string[] = [
    `-- ULC Player SQLite Migration Dump`,
    `-- Exported: ${snap.exportedAt}`,
    `-- Checksum (SHA-256): ${snap.checksum}`,
    `BEGIN TRANSACTION;`,
    ``,
  ];

  const emitInserts = (table: string, rows: Array<Record<string, unknown>>) => {
    for (const row of rows) {
      const cols = Object.keys(row);
      const colList = cols.map((c) => `"${c}"`).join(', ');
      const valList = cols.map((c) => sqlLiteral(row[c])).join(', ');
      lines.push(`INSERT OR REPLACE INTO "${table}" (${colList}) VALUES (${valList});`);
    }
  };

  emitInserts('app_config', snap.tables.app_config);
  emitInserts('ads_config', snap.tables.ads_config);
  emitInserts('youtube_references', snap.tables.youtube_references);
  emitInserts('copyright_blocks', snap.tables.copyright_blocks);
  lines.push(``, `COMMIT;`);
  return lines.join('\n');
}

export function exportSqliteBinary(): Buffer {
  if (!dbInstance) {
    throw new Error('Veritabanı başlatılmadı');
  }
  return Buffer.from(dbInstance.export());
}
