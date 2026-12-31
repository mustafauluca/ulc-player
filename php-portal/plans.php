<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/layout.php';

$admin = ulc_require_admin();
$pdo = ulc_db();
$csrf = ulc_csrf_token();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    ulc_verify_csrf();
    $action = (string)($_POST['action'] ?? '');

    if ($action === 'save_plan') {
        $id = (int)($_POST['id'] ?? 0);
        $code = preg_replace('/[^a-z0-9_-]/', '', strtolower(trim((string)($_POST['code'] ?? ''))));
        $name = trim((string)($_POST['name'] ?? ''));
        $description = trim((string)($_POST['description'] ?? ''));
        $monthlyPrice = max(0.0, (float)str_replace(',', '.', (string)($_POST['monthly_price'] ?? '0')));
        $annualDiscount = max(0.0, min(100.0, (float)str_replace(',', '.', (string)($_POST['annual_discount_percent'] ?? '0'))));
        $isActive = !empty($_POST['is_active']) ? 1 : 0;
        $now = date('Y-m-d H:i:s');

        if ($name === '' || $code === '') {
            ulc_flash_set('error', 'Plan adı ve benzersiz kodu gerekli.');
        } else {
            try {
                if ($id > 0) {
                    $stmt = $pdo->prepare(
                        'UPDATE plans SET name = :name, description = :desc, monthly_price = :monthly, annual_discount_percent = :disc, is_active = :active, updated_at = :now WHERE id = :id'
                    );
                    $stmt->execute([
                        ':name' => $name,
                        ':desc' => $description,
                        ':monthly' => $monthlyPrice,
                        ':disc' => $annualDiscount,
                        ':active' => $isActive,
                        ':now' => $now,
                        ':id' => $id,
                    ]);
                    ulc_flash_set('ok', '"' . $name . '" planı güncellendi.');
                } else {
                    $stmt = $pdo->prepare(
                        'INSERT INTO plans (code, name, description, monthly_price, annual_discount_percent, currency, is_active, created_at, updated_at)
                         VALUES (:code, :name, :desc, :monthly, :disc, :curr, :active, :now, :now2)'
                    );
                    $stmt->execute([
                        ':code' => $code,
                        ':name' => $name,
                        ':desc' => $description,
                        ':monthly' => $monthlyPrice,
                        ':disc' => $annualDiscount,
                        ':curr' => (string)(ulc_config()['currency'] ?? 'TRY'),
                        ':active' => $isActive,
                        ':now' => $now,
                        ':now2' => $now,
                    ]);
                    ulc_flash_set('ok', 'Yeni plan oluşturuldu.');
                }
            } catch (PDOException $ex) {
                ulc_flash_set('error', 'Bu plan kodu zaten kullanılıyor.');
            }
        }
        header('Location: plans.php');
        exit;
    }
}

$plans = $pdo->query('SELECT * FROM plans ORDER BY id ASC')->fetchAll();
ulc_render_header('Plan & Yıllık İndirim', 'plans', $admin);
?>
<h1>Planlar, Aylık Ücret ve Yıllık Ödeme İndirimi</h1>
<p class="subtitle">Yıllık abonelik tutarı, aylık ücret × 12 üzerinden belirlediğiniz indirim yüzdesi ile otomatik hesaplanır.</p>

<div class="card">
  <h2>Mevcut Lisans Planları</h2>
  <div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th>Plan</th>
          <th>Aylık Ücret</th>
          <th>12 Ay Liste Tutarı</th>
          <th>Yıllık İndirim</th>
          <th>İndirimli Yıllık</th>
          <th>Durum</th>
          <th>Güncelle</th>
        </tr>
      </thead>
      <tbody>
      <?php foreach ($plans as $plan):
          $annual = ulc_calculate_pricing((float)$plan['monthly_price'], (float)$plan['annual_discount_percent'], 'annual');
      ?>
        <tr>
          <td>
            <strong><?= e($plan['name']) ?></strong><br>
            <span class="mono text-muted"><?= e($plan['code']) ?></span>
            <?php if ($plan['description'] !== ''): ?>
              <br><span class="text-muted"><?= e($plan['description']) ?></span>
            <?php endif; ?>
          </td>
          <td><strong><?= e(ulc_money((float)$plan['monthly_price'])) ?></strong> / ay</td>
          <td class="text-muted" style="text-decoration:line-through;"><?= e(ulc_money($annual['gross'])) ?></td>
          <td><span class="badge badge-green">%<?= e(number_format((float)$plan['annual_discount_percent'], 1, ',', '.')) ?> (-<?= e(ulc_money($annual['discount_amount'])) ?>)</span></td>
          <td><strong class="text-green"><?= e(ulc_money($annual['net'])) ?></strong> / yıl</td>
          <td>
            <span class="badge <?= (int)$plan['is_active'] === 1 ? 'badge-cyan' : 'badge-muted' ?>">
              <?= (int)$plan['is_active'] === 1 ? 'Aktif' : 'Pasif' ?>
            </span>
          </td>
          <td>
            <form method="post" style="display:grid;gap:6px;min-width:210px;">
              <input type="hidden" name="csrf_token" value="<?= e($csrf) ?>">
              <input type="hidden" name="action" value="save_plan">
              <input type="hidden" name="id" value="<?= (int)$plan['id'] ?>">
              <input type="hidden" name="code" value="<?= e($plan['code']) ?>">
              <input type="hidden" name="description" value="<?= e($plan['description']) ?>">
              <input type="text" name="name" value="<?= e($plan['name']) ?>" required placeholder="Plan adı">
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
                <input type="number" step="0.01" min="0" name="monthly_price" value="<?= e((string)$plan['monthly_price']) ?>" required title="Aylık Ücret">
                <input type="number" step="0.5" min="0" max="100" name="annual_discount_percent" value="<?= e((string)$plan['annual_discount_percent']) ?>" required title="Yıllık İndirim %">
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                <label style="margin:0;display:flex;align-items:center;gap:5px;width:auto;">
                  <input type="checkbox" name="is_active" value="1" <?= (int)$plan['is_active'] === 1 ? 'checked' : '' ?> style="width:auto;"> Aktif
                </label>
                <button type="submit" class="btn btn-amber btn-sm">Kaydet</button>
              </div>
            </form>
          </td>
        </tr>
      <?php endforeach; ?>
      </tbody>
    </table>
  </div>
</div>

<div class="card">
  <h2>Yeni Lisans Planı Ekle</h2>
  <form method="post" class="form-grid">
    <input type="hidden" name="csrf_token" value="<?= e($csrf) ?>">
    <input type="hidden" name="action" value="save_plan">
    <div>
      <label>Plan Kodu (küçük harf)</label>
      <input name="code" required placeholder="pro-studio">
    </div>
    <div>
      <label>Plan Adı</label>
      <input name="name" required placeholder="ULC Player Pro Stüdyo">
    </div>
    <div>
      <label>Aylık Ücret (₺)</label>
      <input name="monthly_price" type="number" step="0.01" min="0" required value="99.90">
    </div>
    <div>
      <label>Yıllık Ödeme İndirimi (%)</label>
      <input name="annual_discount_percent" type="number" step="0.5" min="0" max="100" required value="20">
    </div>
    <div style="grid-column: 1 / -1;">
      <label>Açıklama</label>
      <input name="description" placeholder="Kapsam ve cihaz sayısı">
    </div>
    <div style="display:flex;align-items:center;gap:14px;">
      <label style="margin:0;display:flex;align-items:center;gap:6px;width:auto;">
        <input type="checkbox" name="is_active" value="1" checked style="width:auto;"> Aktif olarak yayınla
      </label>
      <button type="submit" class="btn btn-green">Plan Ekle</button>
    </div>
  </form>
</div>
<?php ulc_render_footer(); ?>
