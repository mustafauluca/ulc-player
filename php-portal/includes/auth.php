<?php
declare(strict_types=1);

require_once __DIR__ . '/db.php';

function ulc_is_https(): bool
{
    if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') {
        return true;
    }
    return (string)($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
}

function ulc_start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    $cfg = ulc_config();
    session_name((string)$cfg['session_name']);
    session_set_cookie_params([
        'lifetime' => (int)$cfg['session_lifetime'],
        'path' => '/',
        'secure' => ulc_is_https(),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();

    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: strict-origin-when-cross-origin');
}

function ulc_csrf_token(): string
{
    ulc_start_session();
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return (string)$_SESSION['csrf_token'];
}

function ulc_verify_csrf(): void
{
    ulc_start_session();
    $submitted = (string)($_POST['csrf_token'] ?? '');
    $expected = (string)($_SESSION['csrf_token'] ?? '');
    if ($expected === '' || !hash_equals($expected, $submitted)) {
        http_response_code(403);
        exit('Güvenlik doğrulaması (CSRF) başarısız oldu. Lütfen sayfayı yenileyip tekrar deneyin.');
    }
}

function ulc_hash_password(string $password): string
{
    $algo = defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_BCRYPT;
    return password_hash($password, $algo);
}

function ulc_has_admin(PDO $pdo): bool
{
    $cnt = (int)$pdo->query("SELECT COUNT(*) FROM users WHERE role = 'admin'")->fetchColumn();
    return $cnt > 0;
}

function ulc_current_user(): ?array
{
    ulc_start_session();
    $userId = (int)($_SESSION['user_id'] ?? 0);
    if ($userId <= 0) {
        return null;
    }
    $stmt = ulc_db()->prepare('SELECT id, full_name, email, phone, role, status, created_at FROM users WHERE id = :id LIMIT 1');
    $stmt->execute([':id' => $userId]);
    $user = $stmt->fetch();
    if (!$user || $user['status'] !== 'active') {
        $_SESSION = [];
        return null;
    }
    return $user;
}

function ulc_require_login(): array
{
    $user = ulc_current_user();
    if (!$user) {
        header('Location: index.php');
        exit;
    }
    return $user;
}

function ulc_require_admin(): array
{
    $user = ulc_require_login();
    if ($user['role'] !== 'admin') {
        header('Location: account.php');
        exit;
    }
    return $user;
}

function ulc_login_user(array $user): void
{
    ulc_start_session();
    session_regenerate_id(true);
    $_SESSION['user_id'] = (int)$user['id'];
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
}

function ulc_logout_user(): void
{
    ulc_start_session();
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(
            session_name(),
            '',
            time() - 42000,
            $params['path'],
            $params['domain'],
            (bool)$params['secure'],
            (bool)$params['httponly']
        );
    }
    session_destroy();
}
