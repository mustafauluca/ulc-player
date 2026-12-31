<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/layout.php';

$admin = ulc_require_admin();
$pdo = ulc_db();
$csrf = ulc_csrf_token();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    ulc_verify_csrf();
    $action = (string)($_POST['action'] ?? '');

    if ($action === 'update_payment') {
        $paymentId = (int)($_POST['payment_id'] ?? 0);
        $status = (string)($_POST['payment_status'] ?? 'pending');
        $method = trim((string)($_POST['payment_method'] ?? 'Havale/EFT'));
        $reference = trim((string)($_POST['reference_no'] ?? ''));

        if (in_array($status, ['paid', 'pending', 'unpaid', 'refunded'], true)) {
            $now = date('Y-m-d H:i:s');
            $paidAt = ($status === 'paid') ? $now : null;

            $stmt = $pdo->prepare('SELECT subscription_id FROM payments WHERE id = :id LIMIT 1');
            $stmt->execute([':id' => $paymentId]);
            $row = $stmt->fetch();

            if ($row) {
                $pdo->beginTransaction();
                try {
                    $upd = $pdo->prepare(
                        'UPDATE payments
                         SET payment_status = :st, payment_method = :method, reference_no = :ref, paid_at = :paid_at, updated_at = :now
                         WHERE id = :id'
                    );
                    $upd->execute([
                        ':st' => $status,
                        ':method' => $method !== '' ? $method : 'Havale/EFT',
                        ':ref' => $reference,
                        ':paid_at' => $paidAt,
                        ':now' => $now,
                        ':id' => $paymentId,
                    ]);

                    // Keep linked subscription active once payment is marked paid
                    if ($status === 'paid') {
                        $subUpd = $pdo->prepare(
                            "UPDATE subscriptions SET status = 'active', updated_at = :now WHERE id = :sid AND status = 'pending_payment'"
                        );
                        $subUpd->execute([':now' => $now, ':sid' => (int)$row['subscription_id']]);
                    }
                    $pdo->commit();
                    ulc_flash_set('ok', 'Ödeme durumu güncellendi.');
                } catch (Throwable $ex) {
                    $pdo->rollBack();
                    ulc_flash_set('error', 'Ödeme güncellenemedi.');
                }
            }
        }
        header('Location: payments.php');
        exit;
    }
}

$filter = (string)($_GET['status'] ?? 'all');
$where = '';
$params = [];
if (in_array($filter, ['paid', 'pending', 'unpaid', 'refunded'], true)) {
    $where = 'WHERE py.payment_status = :st';
    $params[':st'] = $filter;
}

$stmt = $pdo->prepare(
    "SELECT py.*, u.full_name, u.email, s.license_key
     FROM payments py
     JOIN users u ON u.id = py.user_id
     JOIN subscriptions s ON s.id = py.subscription_id
     $where
     ORDER BY py.id DESC"
);
$stmt->execute($params);
$payments = $stmt->fetchAll();

$paidSum = (float)$pdo->query("SELECT COALESCE(SUM(amount), 0) FROM payments WHERE payment_status = 'paid'")->fetchColumn();
$unpaidSum = (float)$pdo->query("SELECT COALESCE(SUM(amount), 0) FROM payments WHERE payment_status IN ('pending', 'unpaid')")->fetchColumn();
$refundSum = (float)$pdo->query("SELECT COALESCE(SUM(amount), 0) FROM payments WHERE payment_status = 'refunded'")->fetchColumn();

ulc_render_header('Ücret & Ödeme Takibi', 'payments', $admin);
?>
<h1>Ücret &amp; Ödeme Takibi</h1>
<p class="subtitle">Ödeme yapılıp yapılmadığını, yıllık indirim tutarlarını, dekont numaralarını ve ödeme tarihlerini takip edin.</p>

<div class="grid-kpi">
  <div class="card" style="margin:0;">
    <div class="kpi-label">Ödendi (Tahsilat)</div>
    <div class="kpi-value text-green"><?= e(ulc_money($paidSum)) ?></div>
  </div>
  <div class="card" style="margin:0;">
    <div class="kpi-label">Bekleyen / Ödenmedi</div>
    <div class="kpi-value text-amber"><?= e(ulc_money($unpaidSum)) ?></div>
  </div>
  <div class="card" style="margin:0;">
    <div class="kpi-label">İade Edilen</div>
    <div class="kpi-value text-muted" style="font-size:24px;font-weight:800;"><?= e(ulc_money($refundSum)) ?></div>
  </div>
</div>

<div class="card">
  <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
    <h2 style="margin:0;">Ödeme Kayıtları (<?= count($payments) ?>)</h2>
    <div class="actions-row">
      <?php
      $tabs = ['all' => 'Tümü', 'paid' => 'Ödendi', 'pending' => 'Bekliyor', 'unpaid' => 'Ödenmedi', 'refunded' => 'İade'];
      foreach ($tabs as $k => $v):
      ?>
        <a href="payments.php?status=<?= e($k) ?>" class="btn btn-sm <?= $filter === $k ? 'btn-amber' : 'btn-dark' ?>"><?= e($v) ?></a>
      <?php endforeach; ?>
    </div>
  </div>

  <?php if (!$payments): ?>
    <p class="text-muted">Bu filtrede ödeme kaydı bulunmuyor.</p>
  <?php else: ?>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Müşteri / Lisans</th>
            <th>Dönem</th>
            <th>Brüt / İndirim / Net</th>
            <th>Durum &amp; Tarih</th>
            <th>Güncelle</th>
          </tr>
        </thead>
        <tbody>
        <?php foreach ($payments as $py):
            [$label, $cls] = ulc_payment_status_badge((string)$py['payment_status']);
        ?>
          <tr>
            <td>
              <strong><?= e($py['full_name']) ?></strong><br>
              <span class="mono text-muted"><?= e($py['license_key']) ?></span>
            </td>
            <td>
              <?= $py['billing_cycle'] === 'annual' ? 'Yıllık' : 'Aylık' ?><br>
              <span class="text-muted"><?= e(ulc_date((string)$py['period_start'])) ?> → <?= e(ulc_date((string)$py['period_end'])) ?></span>
            </td>
            <td>
              <span class="text-muted">Brüt: <?= e(ulc_money((float)$py['gross_amount'])) ?></span>
              <?php if ((float)$py['discount_amount'] > 0): ?>
                <br><span class="text-green" style="font-size:11.5px;">İndirim: -<?= e(ulc_money((float)$py['discount_amount'])) ?></span>
              <?php endif; ?>
              <br><strong>Net: <?= e(ulc_money((float)$py['amount'])) ?></strong>
            </td>
            <td>
              <span class="badge <?= $cls ?>"><?= e($label) ?></span><br>
              <span class="text-muted">
                <?= $py['paid_at'] ? 'Ödendi: ' . e(ulc_date((string)$py['paid_at'])) : 'Vade: ' . e(ulc_date((string)$py['due_date'])) ?>
              </span>
              <?php if ($py['reference_no'] !== ''): ?>
                <br><span class="mono text-muted">Ref: <?= e($py['reference_no']) ?></span>
              <?php endif; ?>
            </td>
            <td>
              <form method="post" style="display:grid;gap:5px;min-width:190px;">
                <input type="hidden" name="csrf_token" value="<?= e($csrf) ?>">
                <input type="hidden" name="action" value="update_payment">
                <input type="hidden" name="payment_id" value="<?= (int)$py['id'] ?>">
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;">
                  <select name="payment_status" style="padding:6px 8px;font-size:12px;">
                    <option value="paid" <?= $py['payment_status'] === 'paid' ? 'selected' : '' ?>>Ödendi</option>
                    <option value="pending" <?= $py['payment_status'] === 'pending' ? 'selected' : '' ?>>Bekliyor</option>
                    <option value="unpaid" <?= $py['payment_status'] === 'unpaid' ? 'selected' : '' ?>>Ödenmedi</option>
                    <option value="refunded" <?= $py['payment_status'] === 'refunded' ? 'selected' : '' ?>>İade Edildi</option>
                  </select>
                  <select name="payment_method" style="padding:6px 8px;font-size:12px;">
                    <?php foreach (['Havale/EFT', 'Kredi Kartı', 'Nakit', 'Diğer'] as $m): ?>
                      <option value="<?= e($m) ?>" <?= $py['payment_method'] === $m ? 'selected' : '' ?>><?= e($m) ?></option>
                    <?php endforeach; ?>
                  </select>
                </div>
                <div style="display:flex;gap:5px;">
                  <input name="reference_no" value="<?= e($py['reference_no']) ?>" placeholder="Dekont / Ref No" style="padding:5px 8px;font-size:12px;">
                  <button type="submit" class="btn btn-amber btn-sm">Kaydet</button>
                </div>
              </form>
            </td>
          </tr>
        <?php endforeach; ?>
        </tbody>
      </table>
    </div>
  <?php endif; ?>
</div>
<?php ulc_render_footer(); ?>
