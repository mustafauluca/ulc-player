<?php
declare(strict_types=1);

require_once __DIR__ . '/auth.php';
require_once __DIR__ . '/helpers.php';

function ulc_render_header(string $title, string $activeNav = '', ?array $user = null): void
{
    $cfg = ulc_config();
    $flash = ulc_flash_get();
    $csrf = ulc_csrf_token();
    ?>
<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title><?= e($title) ?> · <?= e((string)$cfg['app_name']) ?></title>
  <style>
    :root {
      --bg: #0E1116;
      --card: #1A1F29;
      --card-2: #222938;
      --border: #2A3242;
      --text: #F2F4F8;
      --muted: #9AA3B2;
      --amber: #FFB020;
      --cyan: #4CC9F0;
      --green: #10B981;
      --red: #F87171;
    }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: var(--bg); color: var(--text); line-height: 1.45; }
    a { color: var(--cyan); text-decoration: none; }
    header.topbar { position: sticky; top: 0; z-index: 20; background: rgba(14,17,22,0.96); border-bottom: 1px solid var(--border); backdrop-filter: blur(8px); }
    .topbar-inner { max-width: 1220px; margin: 0 auto; padding: 0 18px; min-height: 62px; display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
    .brand { display: flex; align-items: center; gap: 8px; font-weight: 800; font-size: 17px; color: var(--text); }
    .brand span { background: var(--green); color: #081312; font-size: 10px; font-weight: 800; padding: 2px 6px; border-radius: 5px; letter-spacing: 0.5px; }
    nav.menu { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    nav.menu a { padding: 8px 12px; border-radius: 8px; font-size: 13px; font-weight: 600; color: var(--muted); }
    nav.menu a:hover { color: var(--text); background: var(--card); }
    nav.menu a.active { color: var(--amber); background: var(--card); border: 1px solid var(--border); }
    main.container { max-width: 1220px; margin: 0 auto; padding: 24px 18px 48px; }
    h1 { font-size: 24px; margin: 0 0 6px; }
    h2 { font-size: 17px; margin: 0 0 12px; }
    .subtitle { color: var(--muted); font-size: 13.5px; margin: 0 0 20px; }
    .grid-kpi { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 14px; margin-bottom: 22px; }
    .grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 18px; }
    .card { background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 18px; margin-bottom: 18px; }
    .kpi-label { color: var(--muted); font-size: 12px; margin-bottom: 6px; }
    .kpi-value { font-size: 24px; font-weight: 800; font-variant-numeric: tabular-nums; }
    .kpi-sub { color: var(--muted); font-size: 12px; margin-top: 4px; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; }
    label { display: block; font-size: 12px; color: var(--muted); margin-bottom: 4px; }
    input, select, textarea { width: 100%; background: var(--bg); color: var(--text); border: 1px solid var(--border); border-radius: 9px; padding: 10px 12px; font-size: 13.5px; }
    input:focus, select:focus, textarea:focus { outline: none; border-color: var(--amber); }
    .btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; border: 0; border-radius: 9px; padding: 10px 15px; font-size: 13px; font-weight: 700; cursor: pointer; text-decoration: none; white-space: nowrap; }
    .btn-sm { padding: 6px 10px; font-size: 12px; border-radius: 7px; }
    .btn-amber { background: var(--amber); color: #0E1116; }
    .btn-green { background: var(--green); color: #081312; }
    .btn-cyan { background: var(--cyan); color: #0E1116; }
    .btn-dark { background: var(--bg); color: var(--text); border: 1px solid var(--border); }
    .btn-red { background: rgba(248,113,113,0.16); color: var(--red); border: 1px solid rgba(248,113,113,0.35); }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 10px 10px; border-bottom: 1px solid var(--border); vertical-align: middle; }
    th { color: var(--muted); font-size: 12px; font-weight: 600; white-space: nowrap; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; }
    .badge { display: inline-block; padding: 3px 8px; border-radius: 6px; font-size: 11.5px; font-weight: 700; white-space: nowrap; }
    .badge-green { background: rgba(16,185,129,0.18); color: #34D399; }
    .badge-amber { background: rgba(255,176,32,0.18); color: var(--amber); }
    .badge-cyan { background: rgba(76,201,240,0.18); color: var(--cyan); }
    .badge-red { background: rgba(248,113,113,0.18); color: var(--red); }
    .badge-muted { background: rgba(154,163,178,0.18); color: var(--muted); }
    .alert { padding: 12px 15px; border-radius: 10px; font-size: 13.5px; margin-bottom: 16px; border: 1px solid var(--border); }
    .alert-ok { background: rgba(16,185,129,0.14); border-color: rgba(16,185,129,0.4); color: #A7F3D0; }
    .alert-err { background: rgba(248,113,113,0.14); border-color: rgba(248,113,113,0.4); color: #FECACA; }
    .actions-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    .text-right { text-align: right; }
    .text-muted { color: var(--muted); font-size: 12px; }
    .text-green { color: #34D399; }
    .text-amber { color: var(--amber); }
    .text-red { color: var(--red); }
  </style>
</head>
<body>
<?php if ($user): ?>
<header class="topbar">
  <div class="topbar-inner">
    <a class="brand" href="<?= $user['role'] === 'admin' ? 'dashboard.php' : 'account.php' ?>">
      ULC Player <span>PRO LİSANS</span>
    </a>
    <nav class="menu">
      <?php if ($user['role'] === 'admin'): ?>
        <a href="dashboard.php" class="<?= $activeNav === 'dashboard' ? 'active' : '' ?>">Özet</a>
        <a href="subscriptions.php" class="<?= $activeNav === 'subscriptions' ? 'active' : '' ?>">Lisanslar</a>
        <a href="payments.php" class="<?= $activeNav === 'payments' ? 'active' : '' ?>">Ödemeler</a>
        <a href="customers.php" class="<?= $activeNav === 'customers' ? 'active' : '' ?>">Müşteriler</a>
        <a href="plans.php" class="<?= $activeNav === 'plans' ? 'active' : '' ?>">Plan &amp; İndirim</a>
      <?php else: ?>
        <a href="account.php" class="<?= $activeNav === 'account' ? 'active' : '' ?>">Lisansım &amp; Ödemeler</a>
      <?php endif; ?>
      <form method="post" action="logout.php" style="margin:0;display:inline;">
        <input type="hidden" name="csrf_token" value="<?= e($csrf) ?>">
        <button type="submit" class="btn btn-dark btn-sm">Çıkış (<?= e($user['full_name']) ?>)</button>
      </form>
    </nav>
  </div>
</header>
<?php endif; ?>
<main class="container">
<?php if ($flash): ?>
  <div class="alert <?= $flash['type'] === 'error' ? 'alert-err' : 'alert-ok' ?>">
    <?= e($flash['message']) ?>
  </div>
<?php endif; ?>
<?php
}

function ulc_render_footer(): void
{
    $cfg = ulc_config();
    ?>
  <footer style="margin-top:32px;padding-top:16px;border-top:1px solid var(--border);color:var(--muted);font-size:12px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">
    <span><?= e((string)$cfg['app_name']) ?> · <?= e((string)$cfg['brand']) ?></span>
    <span>SQLite Veritabanı · Aylık &amp; Yıllık Abonelik Takibi</span>
  </footer>
</main>
</body>
</html>
<?php
}
