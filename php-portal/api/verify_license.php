<?php
declare(strict_types=1);

require_once __DIR__ . '/../includes/db.php';
require_once __DIR__ . '/../includes/helpers.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['valid' => false, 'error' => 'Yalnızca POST desteklenir.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$raw = file_get_contents('php://input');
$body = is_string($raw) ? json_decode($raw, true) : null;
if (!is_array($body)) {
    http_response_code(400);
    echo json_encode(['valid' => false, 'error' => 'Geçersiz JSON isteği.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$licenseKey = strtoupper(trim((string)($body['license_key'] ?? '')));
$email = strtolower(trim((string)($body['email'] ?? '')));

if ($licenseKey === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo json_encode(['valid' => false, 'error' => 'license_key ve geçerli email gerekli.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$pdo = ulc_db();
ulc_sync_expired_subscriptions($pdo);

$stmt = $pdo->prepare(
    'SELECT s.status, s.billing_cycle, s.starts_at, s.expires_at, p.code AS plan_code, p.name AS plan_name, u.status AS user_status
     FROM subscriptions s
     JOIN users u ON u.id = s.user_id
     JOIN plans p ON p.id = s.plan_id
     WHERE s.license_key = :key AND LOWER(u.email) = :email
     LIMIT 1'
);
$stmt->execute([':key' => $licenseKey, ':email' => $email]);
$row = $stmt->fetch();

if (!$row) {
    http_response_code(404);
    echo json_encode(['valid' => false, 'reason' => 'Lisans bulunamadı.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$daysLeft = ulc_days_left((string)$row['expires_at']);
$isValid = ($row['user_status'] === 'active') && in_array($row['status'], ['active', 'trial'], true) && $daysLeft >= 0;

echo json_encode([
    'valid' => $isValid,
    'plan' => (string)$row['plan_code'],
    'plan_name' => (string)$row['plan_name'],
    'billing_cycle' => (string)$row['billing_cycle'],
    'status' => (string)$row['status'],
    'starts_at' => (string)$row['starts_at'],
    'expires_at' => (string)$row['expires_at'],
    'days_left' => max(0, $daysLeft),
], JSON_UNESCAPED_UNICODE);
