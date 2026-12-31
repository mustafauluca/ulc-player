<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/layout.php';

$admin = ulc_require_admin();
$pdo = ulc_db();
ulc_sync_expired_subscriptions($pdo);

$paidTotal = (float)$pdo->query("SELECT COALESCE(SUM(amount), 0) FROM payments WHERE payment_status = 'paid'")->fetchColumn();
$paidCount = (int)$pdo->query("SELECT COUNT(*) FROM payments WHERE payment_status = 'paid'")->fetchColumn();
$pendingTotal = (float)$pdo->query("SELECT COALESCE(SUM(amount), 0) FROM payments WHERE payment_status IN ('pending', 'unpaid')")->fetchColumn();
$pendingCount = (int)$pdo->query("SELECT COUNT(*) FROM payments WHERE payment_status IN ('pending', 'unpaid')")->fetchColumn();
$discountGiven = (float)$pdo->query("SELECT COALESCE(SUM(discount_amount), 0) FROM payments WHERE payment_status = 'paid'")->fetchColumn();
$activeSubs = (int)$pdo->query("SELECT COUNT(*) FROM subscriptions WHERE status = 'active'")->fetchColumn();
$annualSubs = (int)$pdo->query("SELECT COUNT(*) FROM subscriptions WHERE status = 'active' AND billing_cycle = 'annual'")->fetchColumn();
$monthlySubs = (int)$pdo->query("SELECT COUNT(*) FROM subscriptions WHERE status = 'active' AND billing_cycle = 'monthly'")->fetchColumn();
$customerCount = (int)$pdo->query("SELECT COUNT(*) FROM users WHERE role = 'customer'")->fetchColumn();

$expiringStmt = $pdo->prepare(
    "SELECT s.*, u.full_name, u.email, p.name AS plan_name
     FROM subscriptions s
     JOIN users u ON u.id = s.user_id
     JOIN plans p ON p.id = s.plan_id
     WHERE s.status IN ('active', 'pending_payment', 'trial')
       AND date(s.expires_at) <= date(:limit)
     ORDER BY date(s.expires_at) ASC
     LIMIT 12"
);
$expiringStmt->execute([':limit' => date('Y-m-d', strtotime('+30 days'))]);
$expiring = $expiringStmt->fetchAll();

$recentPayments = $pdo->query(
    "SELECT py.*, u.full_name, u.email, s.license_key
     FROM payments py
     JOIN users u ON u.id = py.user_id
     JOIN subscriptions s ON s.id = py.subscription_id
     ORDER BY py.id DESC
     LIMIT 8"
)->fetchAll();

ulc_render_header('Özet Panel', 'dashboard', $admin);
?>
<h1>Özet Panel</h1>
<p class="subtitle">Pro lisanslar, tahsil edilen ödemeler, bekleyen ücretler ve yıllık indirim özeti.</p>

<div class="grid-kpi">
  <div class="card" style="margin:0;">
    <div class="kpi-label">Tahsil Edilen Toplam</div>
    <div class="kpi-value text-green"><?= e(ulc_money($paidTotal)) ?></div>
    <div class="kpi-sub"><?= $paidCount ?> onaylı ödeme · İndirim: <?= e(ulc_money($discountGiven)) ?></div>
  </div>
  <div class="card" style="margin:0;">
    <div class="kpi-label">Bekleyen / Ödenmemiş</div>
    <div class="kpi-value text-amber"><?= e(ulc_money($pendingTotal)) ?></div>
    <div class="kpi-sub"><?= $pendingCount ?> açık tahsilat kaydı</div>
  </div>
  <div class="card" style="margin:0;">
    <div class="kpi-label">Aktif Pro Lisans</div>
    <div class="kpi-value"><?= $activeSubs ?></div>
    <div class="kpi-sub"><?= $annualSubs ?> yıllık · <?= $monthlySubs ?> aylık abonelik</div>
  </div>
  <div class="card" style="margin:0;">
    <div class="kpi-label">Kayıtlı Müşteri</div>
    <div class="kpi-value"><?= $customerCount ?></div>
    <div class="kpi-sub"><a href="customers.php">Müşterileri yönet →</a></div>
  </div>
</div>

<div class="grid-2">
  <div class="card">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
      <h2 style="margin:0;">Süresi Yaklaşan Lisanslar (30 gün)</h2>
      <a href="subscriptions.php" class="text-muted">Tümü →</a>
    </div>
    <?php if (!$expiring): ?>
      <p class="text-muted">30 gün içinde süresi dolacak aktif lisans yok.</p>
    <?php else: ?>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Müşteri</th>
              <th>Dönem</th>
              <th>Bitiş</th>
              <th>Kalan</th>
            </tr>
          </thead>
          <tbody>
          <?php foreach ($expiring as $row):
              $days = ulc_days_left((string)$row['expires_at']);
          ?>
            <tr>
              <td>
                <strong><?= e($row['full_name']) ?></strong><br>
                <span class="mono text-muted"><?= e($row['license_key']) ?></span>
              </td>
              <td><?= $row['billing_cycle'] === 'annual' ? 'Yıllık' : 'Aylık' ?></td>
              <td><?= e(ulc_date((string)$row['expires_at'])) ?></td>
              <td>
                <?php if ($days < 0): ?>
                  <span class="badge badge-red">Doldu</span>
                <?php elseif ($days <= 7): ?>
                  <span class="badge badge-amber"><?= $days ?> gün</span>
                <?php else: ?>
                  <span class="badge badge-cyan"><?= $days ?> gün</span>
                <?php endif; ?>
              </td>
            </tr>
          <?php endforeach; ?>
          </tbody>
        </table>
      </div>
    <?php endif; ?>
  </div>

  <div class="card">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
      <h2 style="margin:0;">Son Ödeme Hareketleri</h2>
      <a href="payments.php" class="text-muted">Tümü →</a>
    </div>
    <?php if (!$recentPayments): ?>
      <p class="text-muted">Henüz ödeme kaydı oluşturulmadı.</p>
    <?php else: ?>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Müşteri</th>
              <th>Tutar</th>
              <th>Durum</th>
            </tr>
          </thead>
          <tbody>
          <?php foreach ($recentPayments as $py):
              [$label, $cls] = ulc_payment_status_badge((string)$py['payment_status']);
          ?>
            <tr>
              <td>
                <strong><?= e($py['full_name']) ?></strong><br>
                <span class="text-muted"><?= $py['billing_cycle'] === 'annual' ? 'Yıllık' : 'Aylık' ?> · <?= e(ulc_date((string)$py['period_start'])) ?></span>
              </td>
              <td>
                <strong><?= e(ulc_money((float)$py['amount'])) ?></strong>
                <?php if ((float)$py['discount_amount'] > 0): ?>
                  <br><span class="text-green" style="font-size:11px;">-<?= e(ulc_money((float)$py['discount_amount'])) ?> indirim</span>
                <?php endif; ?>
              </td>
              <td><span class="badge <?= $cls ?>"><?= e($label) ?></span></td>
            </tr>
          <?php endforeach; ?>
          </tbody>
        </table>
      </div>
    <?php endif; ?>
  </div>
</div>
<?php ulc_render_footer(); ?>
