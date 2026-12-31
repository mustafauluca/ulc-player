<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/layout.php';

$user = ulc_require_login();
$pdo = ulc_db();
ulc_sync_expired_subscriptions($pdo);

$subStmt = $pdo->prepare(
    'SELECT s.*, p.name AS plan_name, p.monthly_price, p.annual_discount_percent
     FROM subscriptions s
     JOIN plans p ON p.id = s.plan_id
     WHERE s.user_id = :uid
     ORDER BY s.id DESC'
);
$subStmt->execute([':uid' => (int)$user['id']]);
$subs = $subStmt->fetchAll();

$payStmt = $pdo->prepare(
    'SELECT py.*, s.license_key
     FROM payments py
     JOIN subscriptions s ON s.id = py.subscription_id
     WHERE py.user_id = :uid
     ORDER BY py.id DESC'
);
$payStmt->execute([':uid' => (int)$user['id']]);
$payments = $payStmt->fetchAll();

$plans = $pdo->query('SELECT * FROM plans WHERE is_active = 1 ORDER BY id ASC')->fetchAll();

ulc_render_header('Lisansım & Ödemeler', 'account', $user);
?>
<h1>Merhaba, <?= e($user['full_name']) ?></h1>
<p class="subtitle">Aktif Pro lisans anahtarlarınızı, kalan abonelik sürenizi, ödeme geçmişinizi ve yıllık ödeme indirimlerini görüntüleyebilirsiniz.</p>

<div class="card">
  <h2>Pro Lisanslarım</h2>
  <?php if (!$subs): ?>
    <p class="text-muted">Hesabınıza tanımlı bir Pro lisans bulunmuyor.</p>
  <?php else: ?>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Lisans Anahtarı</th>
            <th>Plan / Dönem</th>
            <th>Geçerlilik</th>
            <th>Kalan</th>
            <th>Durum</th>
          </tr>
        </thead>
        <tbody>
        <?php foreach ($subs as $s):
            [$label, $cls] = ulc_sub_status_badge((string)$s['status'], (string)$s['expires_at']);
            $days = ulc_days_left((string)$s['expires_at']);
        ?>
          <tr>
            <td class="mono" style="color:var(--cyan);font-weight:700;"><?= e($s['license_key']) ?></td>
            <td><?= e($s['plan_name']) ?> · <?= $s['billing_cycle'] === 'annual' ? 'Yıllık' : 'Aylık' ?></td>
            <td><?= e(ulc_date((string)$s['starts_at'])) ?> → <?= e(ulc_date((string)$s['expires_at'])) ?></td>
            <td><?= $days < 0 ? 'Doldu' : $days . ' gün' ?></td>
            <td><span class="badge <?= $cls ?>"><?= e($label) ?></span></td>
          </tr>
        <?php endforeach; ?>
        </tbody>
      </table>
    </div>
  <?php endif; ?>
</div>

<div class="card">
  <h2>Aylık ve Yıllık İndirimli Paketler</h2>
  <div class="grid-kpi" style="margin-bottom:0;">
    <?php foreach ($plans as $pl):
        $ann = ulc_calculate_pricing((float)$pl['monthly_price'], (float)$pl['annual_discount_percent'], 'annual');
    ?>
      <div style="background:var(--bg);border:1px solid var(--border);border-radius:12px;padding:16px;">
        <strong><?= e($pl['name']) ?></strong>
        <p class="text-muted" style="margin:4px 0 12px;"><?= e($pl['description']) ?></p>
        <div style="font-size:14px;">Aylık: <strong><?= e(ulc_money((float)$pl['monthly_price'])) ?></strong> / ay</div>
        <div style="font-size:14px;margin-top:6px;">
          Yıllık: <strong class="text-green"><?= e(ulc_money($ann['net'])) ?></strong> / yıl
          <span class="badge badge-green" style="margin-left:4px;">%<?= e(number_format((float)$pl['annual_discount_percent'], 0)) ?> İndirim</span>
        </div>
        <div class="text-muted" style="margin-top:4px;">
          Tasarruf: <?= e(ulc_money($ann['discount_amount'])) ?> (12 ay normal: <?= e(ulc_money($ann['gross'])) ?>)
        </div>
      </div>
    <?php endforeach; ?>
  </div>
</div>

<div class="card">
  <h2>Ödeme Geçmişim</h2>
  <?php if (!$payments): ?>
    <p class="text-muted">Henüz ödeme kaydınız bulunmuyor.</p>
  <?php else: ?>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Dönem</th>
            <th>Tutar</th>
            <th>Yöntem</th>
            <th>Durum</th>
            <th>Tarih</th>
          </tr>
        </thead>
        <tbody>
        <?php foreach ($payments as $py):
            [$label, $cls] = ulc_payment_status_badge((string)$py['payment_status']);
        ?>
          <tr>
            <td><?= $py['billing_cycle'] === 'annual' ? 'Yıllık' : 'Aylık' ?> · <?= e(ulc_date((string)$py['period_start'])) ?> → <?= e(ulc_date((string)$py['period_end'])) ?></td>
            <td>
              <strong><?= e(ulc_money((float)$py['amount'])) ?></strong>
              <?php if ((float)$py['discount_amount'] > 0): ?>
                <span class="text-green" style="font-size:11px;"> (-<?= e(ulc_money((float)$py['discount_amount'])) ?>)</span>
              <?php endif; ?>
            </td>
            <td><?= e($py['payment_method']) ?></td>
            <td><span class="badge <?= $cls ?>"><?= e($label) ?></span></td>
            <td><?= $py['paid_at'] ? e(ulc_date((string)$py['paid_at'])) : 'Vade: ' . e(ulc_date((string)$py['due_date'])) ?></td>
          </tr>
        <?php endforeach; ?>
        </tbody>
      </table>
    </div>
  <?php endif; ?>
</div>
<?php ulc_render_footer(); ?>
