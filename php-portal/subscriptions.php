<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/layout.php';

$admin = ulc_require_admin();
$pdo = ulc_db();
ulc_sync_expired_subscriptions($pdo);
$csrf = ulc_csrf_token();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    ulc_verify_csrf();
    $action = (string)($_POST['action'] ?? '');

    if ($action === 'create_subscription') {
        $userId = (int)($_POST['user_id'] ?? 0);
        $planId = (int)($_POST['plan_id'] ?? 0);
        $billingCycle = ((string)($_POST['billing_cycle'] ?? 'monthly') === 'annual') ? 'annual' : 'monthly';
        $startsAt = (string)($_POST['starts_at'] ?? date('Y-m-d'));
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $startsAt)) {
            $startsAt = date('Y-m-d');
        }
        $paymentStatus = (string)($_POST['payment_status'] ?? 'paid');
        if (!in_array($paymentStatus, ['paid', 'pending', 'unpaid'], true)) {
            $paymentStatus = 'pending';
        }
        $paymentMethod = trim((string)($_POST['payment_method'] ?? 'Havale/EFT'));
        $referenceNo = trim((string)($_POST['reference_no'] ?? ''));
        $overrideDiscRaw = trim((string)($_POST['override_discount_percent'] ?? ''));
        $overrideDisc = ($overrideDiscRaw !== '') ? (float)str_replace(',', '.', $overrideDiscRaw) : null;
        $notes = trim((string)($_POST['notes'] ?? ''));

        $planStmt = $pdo->prepare('SELECT * FROM plans WHERE id = :id LIMIT 1');
        $planStmt->execute([':id' => $planId]);
        $plan = $planStmt->fetch();

        $userStmt = $pdo->prepare("SELECT id FROM users WHERE id = :id AND role = 'customer' LIMIT 1");
        $userStmt->execute([':id' => $userId]);
        $customer = $userStmt->fetch();

        if (!$plan || !$customer) {
            ulc_flash_set('error', 'Geçerli bir müşteri ve lisans planı seçin.');
            header('Location: subscriptions.php');
            exit;
        }

        // Server-authoritative pricing & annual discount calculation
        $pricing = ulc_calculate_pricing(
            (float)$plan['monthly_price'],
            (float)$plan['annual_discount_percent'],
            $billingCycle,
            $overrideDisc
        );

        $expiresAt = ($billingCycle === 'annual')
            ? date('Y-m-d', strtotime($startsAt . ' +1 year'))
            : date('Y-m-d', strtotime($startsAt . ' +1 month'));

        $subStatus = ($paymentStatus === 'paid') ? 'active' : 'pending_payment';
        $licenseKey = ulc_generate_license_key();
        $now = date('Y-m-d H:i:s');

        $pdo->beginTransaction();
        try {
            $subStmt = $pdo->prepare(
                'INSERT INTO subscriptions (
                    user_id, plan_id, license_key, billing_cycle, status,
                    starts_at, expires_at, auto_renew,
                    gross_price, discount_percent, discount_amount, net_price,
                    notes, created_at, updated_at
                ) VALUES (
                    :uid, :pid, :key, :cycle, :status,
                    :starts, :expires, 0,
                    :gross, :disc_pct, :disc_amt, :net,
                    :notes, :now, :now2
                )'
            );
            $subStmt->execute([
                ':uid' => $userId,
                ':pid' => $planId,
                ':key' => $licenseKey,
                ':cycle' => $billingCycle,
                ':status' => $subStatus,
                ':starts' => $startsAt,
                ':expires' => $expiresAt,
                ':gross' => $pricing['gross'],
                ':disc_pct' => $pricing['discount_percent'],
                ':disc_amt' => $pricing['discount_amount'],
                ':net' => $pricing['net'],
                ':notes' => $notes,
                ':now' => $now,
                ':now2' => $now,
            ]);
            $subId = (int)$pdo->lastInsertId();

            $payStmt = $pdo->prepare(
                'INSERT INTO payments (
                    subscription_id, user_id, billing_cycle, gross_amount, discount_amount, amount,
                    currency, payment_status, payment_method, reference_no,
                    period_start, period_end, paid_at, due_date, notes, created_at, updated_at
                ) VALUES (
                    :sid, :uid, :cycle, :gross, :disc_amt, :amt,
                    :curr, :pstatus, :method, :ref,
                    :pstart, :pend, :paid_at, :due, :notes, :now, :now2
                )'
            );
            $payStmt->execute([
                ':sid' => $subId,
                ':uid' => $userId,
                ':cycle' => $billingCycle,
                ':gross' => $pricing['gross'],
                ':disc_amt' => $pricing['discount_amount'],
                ':amt' => $pricing['net'],
                ':curr' => (string)$plan['currency'],
                ':pstatus' => $paymentStatus,
                ':method' => $paymentMethod !== '' ? $paymentMethod : 'Havale/EFT',
                ':ref' => $referenceNo,
                ':pstart' => $startsAt,
                ':pend' => $expiresAt,
                ':paid_at' => ($paymentStatus === 'paid') ? $now : null,
                ':due' => date('Y-m-d', strtotime($startsAt . ' +7 days')),
                ':notes' => 'İlk lisans dönemi',
                ':now' => $now,
                ':now2' => $now,
            ]);

            $pdo->commit();
            ulc_flash_set('ok', 'Pro lisans oluşturuldu: ' . $licenseKey . ' · Net tutar: ' . ulc_money($pricing['net']));
        } catch (Throwable $ex) {
            $pdo->rollBack();
            ulc_flash_set('error', 'Lisans kaydedilirken hata oluştu.');
        }

        header('Location: subscriptions.php');
        exit;
    }

    if ($action === 'renew_subscription') {
        $subId = (int)($_POST['subscription_id'] ?? 0);
        $cycle = ((string)($_POST['billing_cycle'] ?? 'monthly') === 'annual') ? 'annual' : 'monthly';
        $paymentStatus = ((string)($_POST['payment_status'] ?? 'paid') === 'paid') ? 'paid' : 'pending';

        $stmt = $pdo->prepare(
            'SELECT s.*, p.monthly_price, p.annual_discount_percent, p.currency
             FROM subscriptions s
             JOIN plans p ON p.id = s.plan_id
             WHERE s.id = :id LIMIT 1'
        );
        $stmt->execute([':id' => $subId]);
        $sub = $stmt->fetch();

        if ($sub) {
            $baseStart = (strtotime((string)$sub['expires_at']) > time()) ? (string)$sub['expires_at'] : date('Y-m-d');
            $newEnd = ($cycle === 'annual')
                ? date('Y-m-d', strtotime($baseStart . ' +1 year'))
                : date('Y-m-d', strtotime($baseStart . ' +1 month'));
            $pricing = ulc_calculate_pricing((float)$sub['monthly_price'], (float)$sub['annual_discount_percent'], $cycle);
            $now = date('Y-m-d H:i:s');

            $pdo->beginTransaction();
            try {
                $upd = $pdo->prepare(
                    "UPDATE subscriptions
                     SET billing_cycle = :cycle,
                         expires_at = :expires,
                         status = :status,
                         gross_price = :gross,
                         discount_percent = :disc_pct,
                         discount_amount = :disc_amt,
                         net_price = :net,
                         updated_at = :now
                     WHERE id = :id"
                );
                $upd->execute([
                    ':cycle' => $cycle,
                    ':expires' => $newEnd,
                    ':status' => ($paymentStatus === 'paid') ? 'active' : 'pending_payment',
                    ':gross' => $pricing['gross'],
                    ':disc_pct' => $pricing['discount_percent'],
                    ':disc_amt' => $pricing['discount_amount'],
                    ':net' => $pricing['net'],
                    ':now' => $now,
                    ':id' => $subId,
                ]);

                $insPay = $pdo->prepare(
                    'INSERT INTO payments (
                        subscription_id, user_id, billing_cycle, gross_amount, discount_amount, amount,
                        currency, payment_status, payment_method, reference_no,
                        period_start, period_end, paid_at, due_date, notes, created_at, updated_at
                    ) VALUES (
                        :sid, :uid, :cycle, :gross, :disc_amt, :amt,
                        :curr, :pstatus, :method, :ref,
                        :pstart, :pend, :paid_at, :due, :notes, :now, :now2
                    )'
                );
                $insPay->execute([
                    ':sid' => $subId,
                    ':uid' => (int)$sub['user_id'],
                    ':cycle' => $cycle,
                    ':gross' => $pricing['gross'],
                    ':disc_amt' => $pricing['discount_amount'],
                    ':amt' => $pricing['net'],
                    ':curr' => (string)$sub['currency'],
                    ':pstatus' => $paymentStatus,
                    ':method' => 'Havale/EFT',
                    ':ref' => '',
                    ':pstart' => $baseStart,
                    ':pend' => $newEnd,
                    ':paid_at' => ($paymentStatus === 'paid') ? $now : null,
                    ':due' => date('Y-m-d', strtotime($baseStart . ' +7 days')),
                    ':notes' => $cycle === 'annual' ? 'Yıllık indirimli yenileme' : 'Aylık yenileme',
                    ':now' => $now,
                    ':now2' => $now,
                ]);
                $pdo->commit();
                ulc_flash_set('ok', 'Abonelik ' . ulc_date($newEnd) . ' tarihine kadar yenilendi (' . ulc_money($pricing['net']) . ').');
            } catch (Throwable $ex) {
                $pdo->rollBack();
                ulc_flash_set('error', 'Yenileme başarısız oldu.');
            }
        }
        header('Location: subscriptions.php');
        exit;
    }

    if ($action === 'set_status') {
        $subId = (int)($_POST['subscription_id'] ?? 0);
        $status = (string)($_POST['status'] ?? 'suspended');
        if (in_array($status, ['active', 'pending_payment', 'suspended', 'cancelled', 'trial', 'expired'], true)) {
            $stmt = $pdo->prepare('UPDATE subscriptions SET status = :st, updated_at = :now WHERE id = :id');
            $stmt->execute([':st' => $status, ':now' => date('Y-m-d H:i:s'), ':id' => $subId]);
            ulc_flash_set('ok', 'Lisans durumu güncellendi.');
        }
        header('Location: subscriptions.php');
        exit;
    }
}

$preselectedUserId = (int)($_GET['user_id'] ?? 0);
$customers = $pdo->query("SELECT id, full_name, email FROM users WHERE role = 'customer' ORDER BY full_name ASC")->fetchAll();
$plans = $pdo->query('SELECT * FROM plans WHERE is_active = 1 ORDER BY id ASC')->fetchAll();

$statusFilter = (string)($_GET['status'] ?? 'all');
$where = '';
$params = [];
if (in_array($statusFilter, ['active', 'pending_payment', 'expired', 'suspended', 'cancelled', 'trial'], true)) {
    $where = 'WHERE s.status = :st';
    $params[':st'] = $statusFilter;
}

$stmt = $pdo->prepare(
    "SELECT s.*, u.full_name, u.email, p.name AS plan_name,
            (SELECT py.payment_status FROM payments py WHERE py.subscription_id = s.id ORDER BY py.id DESC LIMIT 1) AS last_payment_status
     FROM subscriptions s
     JOIN users u ON u.id = s.user_id
     JOIN plans p ON p.id = s.plan_id
     $where
     ORDER BY s.id DESC"
);
$stmt->execute($params);
$subscriptions = $stmt->fetchAll();

ulc_render_header('Pro Lisans & Abonelikler', 'subscriptions', $admin);
?>
<h1>Pro Lisans &amp; Abonelik Takibi</h1>
<p class="subtitle">Lisans anahtarı oluşturun, aylık/yıllık indirimli tutarı otomatik hesaplayın, süreyi takip edin ve tek tıkla yenileyin.</p>

<div class="card">
  <h2>Yeni Pro Lisans / Abonelik Oluştur</h2>
  <?php if (!$customers): ?>
    <p class="text-muted">Lisans oluşturmadan önce <a href="customers.php">Müşteriler</a> sayfasından en az bir müşteri ekleyin.</p>
  <?php else: ?>
    <form method="post" class="form-grid">
      <input type="hidden" name="csrf_token" value="<?= e($csrf) ?>">
      <input type="hidden" name="action" value="create_subscription">
      <div>
        <label>Müşteri</label>
        <select name="user_id" required>
          <option value="">Seçin...</option>
          <?php foreach ($customers as $c): ?>
            <option value="<?= (int)$c['id'] ?>" <?= $preselectedUserId === (int)$c['id'] ? 'selected' : '' ?>>
              <?= e($c['full_name']) ?> (<?= e($c['email']) ?>)
            </option>
          <?php endforeach; ?>
        </select>
      </div>
      <div>
        <label>Lisans Planı</label>
        <select name="plan_id" required>
          <?php foreach ($plans as $p):
              $ann = ulc_calculate_pricing((float)$p['monthly_price'], (float)$p['annual_discount_percent'], 'annual');
          ?>
            <option value="<?= (int)$p['id'] ?>">
              <?= e($p['name']) ?> · <?= e(ulc_money((float)$p['monthly_price'])) ?>/ay | <?= e(ulc_money($ann['net'])) ?>/yıl (%<?= e((string)$p['annual_discount_percent']) ?> ind.)
            </option>
          <?php endforeach; ?>
        </select>
      </div>
      <div>
        <label>Abonelik Dönemi</label>
        <select name="billing_cycle">
          <option value="annual">Yıllık Ödeme (Otomatik İndirimli)</option>
          <option value="monthly">Aylık Ödeme</option>
        </select>
      </div>
      <div>
        <label>Başlangıç Tarihi</label>
        <input name="starts_at" type="date" value="<?= e(date('Y-m-d')) ?>" required>
      </div>
      <div>
        <label>Ödeme Durumu</label>
        <select name="payment_status">
          <option value="paid">Ödendi (Lisansı Hemen Aktifleştir)</option>
          <option value="pending">Ödeme Bekliyor</option>
          <option value="unpaid">Ödenmedi</option>
        </select>
      </div>
      <div>
        <label>Ödeme Yöntemi</label>
        <select name="payment_method">
          <option value="Havale/EFT">Havale / EFT</option>
          <option value="Kredi Kartı">Kredi Kartı</option>
          <option value="Nakit">Nakit</option>
          <option value="Diğer">Diğer</option>
        </select>
      </div>
      <div>
        <label>Özel İndirim % (opsiyonel)</label>
        <input name="override_discount_percent" type="number" step="0.5" min="0" max="100" placeholder="Boş = plan oranı">
      </div>
      <div>
        <label>Dekont / Referans No</label>
        <input name="reference_no" placeholder="Örn: EFT-2026-001">
      </div>
      <div style="grid-column: 1 / -1;">
        <label>Not</label>
        <input name="notes" placeholder="Opsiyonel lisans notu">
      </div>
      <div>
        <button type="submit" class="btn btn-green">Pro Lisans Üret ve Kaydet</button>
      </div>
    </form>
  <?php endif; ?>
</div>

<div class="card">
  <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
    <h2 style="margin:0;">Lisans Listesi (<?= count($subscriptions) ?>)</h2>
    <div class="actions-row">
      <?php
      $filters = ['all' => 'Tümü', 'active' => 'Aktif', 'pending_payment' => 'Ödeme Bekliyor', 'expired' => 'Süresi Doldu', 'suspended' => 'Askıda'];
      foreach ($filters as $key => $label):
      ?>
        <a href="subscriptions.php?status=<?= e($key) ?>" class="btn btn-sm <?= $statusFilter === $key ? 'btn-amber' : 'btn-dark' ?>"><?= e($label) ?></a>
      <?php endforeach; ?>
    </div>
  </div>

  <?php if (!$subscriptions): ?>
    <p class="text-muted">Bu filtrede lisans bulunmuyor.</p>
  <?php else: ?>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Müşteri &amp; Lisans Anahtarı</th>
            <th>Plan / Dönem</th>
            <th>Tutar &amp; İndirim</th>
            <th>Süre / Kalan Gün</th>
            <th>Lisans / Ödeme</th>
            <th>İşlemler</th>
          </tr>
        </thead>
        <tbody>
        <?php foreach ($subscriptions as $s):
            [$subLabel, $subCls] = ulc_sub_status_badge((string)$s['status'], (string)$s['expires_at']);
            [$payLabel, $payCls] = ulc_payment_status_badge((string)($s['last_payment_status'] ?? 'pending'));
            $days = ulc_days_left((string)$s['expires_at']);
        ?>
          <tr>
            <td>
              <strong><?= e($s['full_name']) ?></strong> <span class="text-muted"><?= e($s['email']) ?></span><br>
              <span class="mono" style="color:var(--cyan);"><?= e($s['license_key']) ?></span>
            </td>
            <td>
              <?= e($s['plan_name']) ?><br>
              <span class="badge badge-muted"><?= $s['billing_cycle'] === 'annual' ? 'Yıllık' : 'Aylık' ?></span>
            </td>
            <td>
              <strong><?= e(ulc_money((float)$s['net_price'])) ?></strong>
              <?php if ((float)$s['discount_amount'] > 0): ?>
                <br><span class="text-green" style="font-size:11px;">%<?= e(number_format((float)$s['discount_percent'], 1, ',', '.')) ?> ind. (-<?= e(ulc_money((float)$s['discount_amount'])) ?>)</span>
              <?php endif; ?>
            </td>
            <td>
              <?= e(ulc_date((string)$s['starts_at'])) ?> → <?= e(ulc_date((string)$s['expires_at'])) ?><br>
              <span class="text-muted">
                <?= $days < 0 ? abs($days) . ' gün geçti' : $days . ' gün kaldı' ?>
              </span>
            </td>
            <td>
              <span class="badge <?= $subCls ?>"><?= e($subLabel) ?></span><br>
              <span class="badge <?= $payCls ?>" style="margin-top:4px;">Ödeme: <?= e($payLabel) ?></span>
            </td>
            <td>
              <div class="actions-row">
                <form method="post" style="margin:0;">
                  <input type="hidden" name="csrf_token" value="<?= e($csrf) ?>">
                  <input type="hidden" name="action" value="renew_subscription">
                  <input type="hidden" name="subscription_id" value="<?= (int)$s['id'] ?>">
                  <input type="hidden" name="billing_cycle" value="monthly">
                  <input type="hidden" name="payment_status" value="paid">
                  <button type="submit" class="btn btn-dark btn-sm">+1 Ay</button>
                </form>
                <form method="post" style="margin:0;">
                  <input type="hidden" name="csrf_token" value="<?= e($csrf) ?>">
                  <input type="hidden" name="action" value="renew_subscription">
                  <input type="hidden" name="subscription_id" value="<?= (int)$s['id'] ?>">
                  <input type="hidden" name="billing_cycle" value="annual">
                  <input type="hidden" name="payment_status" value="paid">
                  <button type="submit" class="btn btn-green btn-sm">+1 Yıl (İnd.)</button>
                </form>
                <form method="post" style="margin:0;">
                  <input type="hidden" name="csrf_token" value="<?= e($csrf) ?>">
                  <input type="hidden" name="action" value="set_status">
                  <input type="hidden" name="subscription_id" value="<?= (int)$s['id'] ?>">
                  <input type="hidden" name="status" value="<?= $s['status'] === 'active' ? 'suspended' : 'active' ?>">
                  <button type="submit" class="btn btn-red btn-sm">
                    <?= $s['status'] === 'active' ? 'Askıya Al' : 'Aktifleştir' ?>
                  </button>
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
