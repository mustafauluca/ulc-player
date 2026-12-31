<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/layout.php';

$admin = ulc_require_admin();
$pdo = ulc_db();
$csrf = ulc_csrf_token();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    ulc_verify_csrf();
    $action = (string)($_POST['action'] ?? '');

    if ($action === 'create_customer') {
        $fullName = trim((string)($_POST['full_name'] ?? ''));
        $email = strtolower(trim((string)($_POST['email'] ?? '')));
        $phone = trim((string)($_POST['phone'] ?? ''));
        $password = (string)($_POST['password'] ?? '');
        $notes = trim((string)($_POST['notes'] ?? ''));

        if (mb_strlen($fullName) < 2 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            ulc_flash_set('error', 'Geçerli ad soyad ve e-posta adresi girin.');
        } elseif (strlen($password) < 6) {
            ulc_flash_set('error', 'Müşteri giriş şifresi en az 6 karakter olmalıdır.');
        } else {
            try {
                $stmt = $pdo->prepare(
                    "INSERT INTO users (full_name, email, phone, password_hash, role, status, notes, created_at)
                     VALUES (:name, :email, :phone, :hash, 'customer', 'active', :notes, :now)"
                );
                $stmt->execute([
                    ':name' => $fullName,
                    ':email' => $email,
                    ':phone' => $phone,
                    ':hash' => ulc_hash_password($password),
                    ':notes' => $notes,
                    ':now' => date('Y-m-d H:i:s'),
                ]);
                ulc_flash_set('ok', '"' . $fullName . '" müşterisi eklendi.');
            } catch (PDOException $ex) {
                ulc_flash_set('error', 'Bu e-posta adresi zaten kayıtlı.');
            }
        }
        header('Location: customers.php');
        exit;
    }

    if ($action === 'toggle_status') {
        $userId = (int)($_POST['user_id'] ?? 0);
        $nextStatus = ((string)($_POST['status'] ?? 'active') === 'suspended') ? 'suspended' : 'active';
        $stmt = $pdo->prepare("UPDATE users SET status = :status WHERE id = :id AND role = 'customer'");
        $stmt->execute([':status' => $nextStatus, ':id' => $userId]);
        ulc_flash_set('ok', 'Müşteri durumu güncellendi.');
        header('Location: customers.php');
        exit;
    }

    if ($action === 'reset_password') {
        $userId = (int)($_POST['user_id'] ?? 0);
        $newPw = (string)($_POST['new_password'] ?? '');
        if (strlen($newPw) < 6) {
            ulc_flash_set('error', 'Yeni şifre en az 6 karakter olmalıdır.');
        } else {
            $stmt = $pdo->prepare("UPDATE users SET password_hash = :hash WHERE id = :id AND role = 'customer'");
            $stmt->execute([':hash' => ulc_hash_password($newPw), ':id' => $userId]);
            ulc_flash_set('ok', 'Müşteri şifresi güncellendi.');
        }
        header('Location: customers.php');
        exit;
    }
}

$search = trim((string)($_GET['q'] ?? ''));
if ($search !== '') {
    $stmt = $pdo->prepare(
        "SELECT u.*,
                (SELECT COUNT(*) FROM subscriptions s WHERE s.user_id = u.id AND s.status = 'active') AS active_licenses,
                (SELECT COALESCE(SUM(p.amount), 0) FROM payments p WHERE p.user_id = u.id AND p.payment_status = 'paid') AS total_paid
         FROM users u
         WHERE u.role = 'customer' AND (u.full_name LIKE :q OR u.email LIKE :q OR u.phone LIKE :q)
         ORDER BY u.id DESC"
    );
    $stmt->execute([':q' => '%' . $search . '%']);
    $customers = $stmt->fetchAll();
} else {
    $customers = $pdo->query(
        "SELECT u.*,
                (SELECT COUNT(*) FROM subscriptions s WHERE s.user_id = u.id AND s.status = 'active') AS active_licenses,
                (SELECT COALESCE(SUM(p.amount), 0) FROM payments p WHERE p.user_id = u.id AND p.payment_status = 'paid') AS total_paid
         FROM users u
         WHERE u.role = 'customer'
         ORDER BY u.id DESC"
    )->fetchAll();
}

ulc_render_header('Müşteriler', 'customers', $admin);
?>
<h1>Müşteriler &amp; Üyeler</h1>
<p class="subtitle">Lisans tanımlanabilecek müşteri hesaplarını oluşturun, arayın ve durumlarını yönetin.</p>

<div class="card">
  <h2>Yeni Müşteri Ekle</h2>
  <form method="post" class="form-grid">
    <input type="hidden" name="csrf_token" value="<?= e($csrf) ?>">
    <input type="hidden" name="action" value="create_customer">
    <div>
      <label>Ad Soyad</label>
      <input name="full_name" required placeholder="Ad Soyad">
    </div>
    <div>
      <label>E-posta</label>
      <input name="email" type="email" required placeholder="musteri@ornek.com">
    </div>
    <div>
      <label>Telefon</label>
      <input name="phone" placeholder="05xx xxx xx xx">
    </div>
    <div>
      <label>Giriş Şifresi (en az 6 karakter)</label>
      <input name="password" type="password" required minlength="6" autocomplete="new-password">
    </div>
    <div style="grid-column: 1 / -1;">
      <label>Not</label>
      <input name="notes" placeholder="Opsiyonel müşteri notu">
    </div>
    <div>
      <button type="submit" class="btn btn-amber">Müşteriyi Kaydet</button>
    </div>
  </form>
</div>

<div class="card">
  <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px;">
    <h2 style="margin:0;">Kayıtlı Müşteriler (<?= count($customers) ?>)</h2>
    <form method="get" style="display:flex;gap:8px;max-width:340px;width:100%;">
      <input type="text" name="q" value="<?= e($search) ?>" placeholder="Ad, e-posta veya telefon ara...">
      <button type="submit" class="btn btn-dark">Ara</button>
    </form>
  </div>

  <?php if (!$customers): ?>
    <p class="text-muted">Müşteri bulunamadı.</p>
  <?php else: ?>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Müşteri</th>
            <th>Telefon</th>
            <th>Aktif Lisans</th>
            <th>Toplam Ödenen</th>
            <th>Durum</th>
            <th>İşlemler</th>
          </tr>
        </thead>
        <tbody>
        <?php foreach ($customers as $c): ?>
          <tr>
            <td>
              <strong><?= e($c['full_name']) ?></strong><br>
              <span class="text-muted"><?= e($c['email']) ?></span>
            </td>
            <td><?= e($c['phone'] !== '' ? $c['phone'] : '—') ?></td>
            <td><?= (int)$c['active_licenses'] ?></td>
            <td><strong class="text-green"><?= e(ulc_money((float)$c['total_paid'])) ?></strong></td>
            <td>
              <span class="badge <?= $c['status'] === 'active' ? 'badge-green' : 'badge-red' ?>">
                <?= $c['status'] === 'active' ? 'Aktif' : 'Askıda' ?>
              </span>
            </td>
            <td>
              <div class="actions-row">
                <a class="btn btn-cyan btn-sm" href="subscriptions.php?user_id=<?= (int)$c['id'] ?>">Lisans Ver</a>
                <form method="post" style="margin:0;">
                  <input type="hidden" name="csrf_token" value="<?= e($csrf) ?>">
                  <input type="hidden" name="action" value="toggle_status">
                  <input type="hidden" name="user_id" value="<?= (int)$c['id'] ?>">
                  <input type="hidden" name="status" value="<?= $c['status'] === 'active' ? 'suspended' : 'active' ?>">
                  <button type="submit" class="btn btn-dark btn-sm">
                    <?= $c['status'] === 'active' ? 'Askıya Al' : 'Aktifleştir' ?>
                  </button>
                </form>
                <form method="post" style="margin:0;display:flex;gap:4px;">
                  <input type="hidden" name="csrf_token" value="<?= e($csrf) ?>">
                  <input type="hidden" name="action" value="reset_password">
                  <input type="hidden" name="user_id" value="<?= (int)$c['id'] ?>">
                  <input type="password" name="new_password" minlength="6" required placeholder="Yeni şifre" style="width:110px;padding:5px 8px;font-size:12px;">
                  <button type="submit" class="btn btn-dark btn-sm">Güncelle</button>
                </form>
              </div>
            </td>
          </tr>
        <?php endforeach; ?>
        </tbody>
      </table>
    </div>
  <?php endif; ?>
</div>
<?php ulc_render_footer(); ?>
