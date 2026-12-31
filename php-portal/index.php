<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/layout.php';

$pdo = ulc_db();
ulc_sync_expired_subscriptions($pdo);

$existingUser = ulc_current_user();
if ($existingUser) {
    header('Location: ' . ($existingUser['role'] === 'admin' ? 'dashboard.php' : 'account.php'));
    exit;
}

$hasAdmin = ulc_has_admin($pdo);
$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    ulc_verify_csrf();
    $action = (string)($_POST['action'] ?? 'login');

    if ($action === 'setup_admin' && !$hasAdmin) {
        $fullName = trim((string)($_POST['full_name'] ?? ''));
        $email = strtolower(trim((string)($_POST['email'] ?? '')));
        $password = (string)($_POST['password'] ?? '');
        $confirm = (string)($_POST['password_confirm'] ?? '');

        if (mb_strlen($fullName) < 2) {
            $error = 'Lütfen ad soyad girin.';
        } elseif (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $error = 'Geçerli bir e-posta adresi girin.';
        } elseif (strlen($password) < 8) {
            $error = 'Yönetici şifresi en az 8 karakter olmalıdır.';
        } elseif (!hash_equals($password, $confirm)) {
            $error = 'Şifre tekrarı eşleşmiyor.';
        } else {
            try {
                $stmt = $pdo->prepare(
                    "INSERT INTO users (full_name, email, phone, password_hash, role, status, notes, created_at)
                     VALUES (:name, :email, '', :hash, 'admin', 'active', 'İlk kurulum yöneticisi', :now)"
                );
                $stmt->execute([
                    ':name' => $fullName,
                    ':email' => $email,
                    ':hash' => ulc_hash_password($password),
                    ':now' => date('Y-m-d H:i:s'),
                ]);
                $adminId = (int)$pdo->lastInsertId();
                ulc_login_user(['id' => $adminId]);
                ulc_flash_set('ok', 'Yönetici hesabı ve SQLite veritabanı başarıyla kuruldu.');
                header('Location: dashboard.php');
                exit;
            } catch (PDOException $ex) {
                $error = 'Bu e-posta zaten kayıtlı veya kurulum tamamlandı.';
            }
        }
    } elseif ($action === 'login') {
        $email = strtolower(trim((string)($_POST['email'] ?? '')));
        $password = (string)($_POST['password'] ?? '');

        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || $password === '') {
            $error = 'E-posta ve şifre gerekli.';
        } else {
            $stmt = $pdo->prepare('SELECT * FROM users WHERE email = :email LIMIT 1');
            $stmt->execute([':email' => $email]);
            $user = $stmt->fetch();

            if (!$user || !password_verify($password, (string)$user['password_hash'])) {
                $error = 'E-posta veya şifre hatalı.';
            } elseif ($user['status'] !== 'active') {
                $error = 'Hesabınız askıya alınmış. Yönetici ile iletişime geçin.';
            } else {
                ulc_login_user($user);
                header('Location: ' . ($user['role'] === 'admin' ? 'dashboard.php' : 'account.php'));
                exit;
            }
        }
    }
}

$csrf = ulc_csrf_token();
ulc_render_header($hasAdmin ? 'Giriş' : 'İlk Kurulum');
?>
<div style="max-width:440px;margin:48px auto 0;">
  <div class="card" style="padding:26px;">
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
      <strong style="font-size:21px;">ULC Player</strong>
      <span class="badge badge-green">PRO LİSANS</span>
    </div>

    <?php if (!$hasAdmin): ?>
      <h1 style="font-size:19px;margin:4px 0 6px;">İlk Kurulum — Yönetici Hesabı</h1>
      <p class="subtitle" style="margin-bottom:16px;">
        SQLite veritabanı hazır. İlk yönetici e-posta ve şifrenizi oluşturarak paneli kilitleyin.
      </p>
    <?php else: ?>
      <h1 style="font-size:19px;margin:4px 0 6px;">Lisans &amp; Ödeme Takip Girişi</h1>
      <p class="subtitle" style="margin-bottom:16px;">
        Yönetici veya müşteri hesabınızla giriş yapın.
      </p>
    <?php endif; ?>

    <?php if ($error !== ''): ?>
      <div class="alert alert-err"><?= e($error) ?></div>
    <?php endif; ?>

    <?php if (!$hasAdmin): ?>
      <form method="post" style="display:grid;gap:12px;">
        <input type="hidden" name="csrf_token" value="<?= e($csrf) ?>">
        <input type="hidden" name="action" value="setup_admin">
        <div>
          <label for="full_name">Ad Soyad</label>
          <input id="full_name" name="full_name" type="text" required minlength="2" value="<?= e((string)($_POST['full_name'] ?? '')) ?>" placeholder="Mustafa ULUCA">
        </div>
        <div>
          <label for="email">Yönetici E-posta</label>
          <input id="email" name="email" type="email" required value="<?= e((string)($_POST['email'] ?? '')) ?>" placeholder="admin@ulcbilisim.com.tr">
        </div>
        <div>
          <label for="password">Şifre (en az 8 karakter)</label>
          <input id="password" name="password" type="password" required minlength="8" autocomplete="new-password">
        </div>
        <div>
          <label for="password_confirm">Şifre Tekrar</label>
          <input id="password_confirm" name="password_confirm" type="password" required minlength="8" autocomplete="new-password">
        </div>
        <button type="submit" class="btn btn-amber" style="width:100%;margin-top:4px;">Yönetici Hesabını Oluştur ve Başla</button>
      </form>
    <?php else: ?>
      <form method="post" style="display:grid;gap:12px;">
        <input type="hidden" name="csrf_token" value="<?= e($csrf) ?>">
        <input type="hidden" name="action" value="login">
        <div>
          <label for="email">E-posta Adresi</label>
          <input id="email" name="email" type="email" required value="<?= e((string)($_POST['email'] ?? '')) ?>" placeholder="ornek@ulcbilisim.com.tr">
        </div>
        <div>
          <label for="password">Şifre</label>
          <input id="password" name="password" type="password" required autocomplete="current-password">
        </div>
        <button type="submit" class="btn btn-amber" style="width:100%;margin-top:4px;">Giriş Yap</button>
      </form>
    <?php endif; ?>
  </div>
</div>
<?php ulc_render_footer(); ?>
