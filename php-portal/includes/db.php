<?php
declare(strict_types=1);

function ulc_config(): array
{
    static $cfg = null;
    if ($cfg === null) {
        $cfg = require __DIR__ . '/../config.php';
        date_default_timezone_set((string)($cfg['timezone'] ?? 'Europe/Istanbul'));
    }
    return $cfg;
}

function ulc_db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $cfg = ulc_config();
    $dbPath = (string)$cfg['db_path'];
    $dataDir = dirname($dbPath);
    if (!is_dir($dataDir)) {
        mkdir($dataDir, 0755, true);
    }

    $pdo = new PDO('sqlite:' . $dbPath, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);

    $pdo->exec('PRAGMA foreign_keys = ON;');
    $pdo->exec('PRAGMA journal_mode = WAL;');
    ulc_init_schema($pdo, $cfg);

    return $pdo;
}

function ulc_init_schema(PDO $pdo, array $cfg): void
{
    $pdo->exec(<<<'SQL'
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    phone TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('admin', 'customer')),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS plans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    monthly_price REAL NOT NULL DEFAULT 0,
    annual_discount_percent REAL NOT NULL DEFAULT 20,
    currency TEXT NOT NULL DEFAULT 'TRY',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS subscriptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    plan_id INTEGER NOT NULL,
    license_key TEXT NOT NULL UNIQUE,
    billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('monthly', 'annual')),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pending_payment', 'expired', 'suspended', 'cancelled', 'trial')),
    starts_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    auto_renew INTEGER NOT NULL DEFAULT 0,
    gross_price REAL NOT NULL DEFAULT 0,
    discount_percent REAL NOT NULL DEFAULT 0,
    discount_amount REAL NOT NULL DEFAULT 0,
    net_price REAL NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subscription_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('monthly', 'annual')),
    gross_amount REAL NOT NULL DEFAULT 0,
    discount_amount REAL NOT NULL DEFAULT 0,
    amount REAL NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'TRY',
    payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('paid', 'pending', 'unpaid', 'refunded')),
    payment_method TEXT NOT NULL DEFAULT 'Havale/EFT',
    reference_no TEXT NOT NULL DEFAULT '',
    period_start TEXT NOT NULL,
    period_end TEXT NOT NULL,
    paid_at TEXT,
    due_date TEXT,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (subscription_id) REFERENCES subscriptions(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_subs_user ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subs_expires ON subscriptions(expires_at);
CREATE INDEX IF NOT EXISTS idx_pay_status ON payments(payment_status);
CREATE INDEX IF NOT EXISTS idx_pay_sub ON payments(subscription_id);
SQL
    );

    // Seed default Pro plan once if plans table is empty
    $count = (int)$pdo->query('SELECT COUNT(*) FROM plans')->fetchColumn();
    if ($count === 0) {
        $now = date('Y-m-d H:i:s');
        $stmt = $pdo->prepare(
            'INSERT INTO plans (code, name, description, monthly_price, annual_discount_percent, currency, is_active, created_at, updated_at)
             VALUES (:code, :name, :desc, :monthly, :disc, :curr, 1, :now, :now2)'
        );
        $stmt->execute([
            ':code' => 'pro-standard',
            ':name' => 'ULC Player Pro',
            ':desc' => 'Reklamsız tam sürüm, Android & iOS lisans desteği, öncelikli güncelleme',
            ':monthly' => 79.90,
            ':disc' => (float)($cfg['default_annual_discount_percent'] ?? 20),
            ':curr' => (string)($cfg['currency'] ?? 'TRY'),
            ':now' => $now,
            ':now2' => $now,
        ]);
        $stmt->execute([
            ':code' => 'pro-family',
            ':name' => 'ULC Player Pro (Çoklu Cihaz)',
            ':desc' => '5 cihaza kadar Pro lisans, aile / stüdyo kullanımı',
            ':monthly' => 149.90,
            ':disc' => 25.0,
            ':curr' => (string)($cfg['currency'] ?? 'TRY'),
            ':now' => $now,
            ':now2' => $now,
        ]);
    }
}
