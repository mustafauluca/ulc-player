<?php
declare(strict_types=1);

function e(?string $value): string
{
    return htmlspecialchars((string)$value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function ulc_money(float $amount, ?string $symbol = null): string
{
    $sym = $symbol ?? (string)(ulc_config()['currency_symbol'] ?? '₺');
    return number_format($amount, 2, ',', '.') . ' ' . $sym;
}

function ulc_date(?string $iso): string
{
    if (!$iso) {
        return '—';
    }
    $ts = strtotime($iso);
    return $ts ? date('d.m.Y', $ts) : e($iso);
}

function ulc_generate_license_key(): string
{
    $chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    $segments = [];
    for ($s = 0; $s < 3; $s++) {
        $seg = '';
        for ($i = 0; $i < 4; $i++) {
            $seg .= $chars[random_int(0, strlen($chars) - 1)];
        }
        $segments[] = $seg;
    }
    return 'ULC-PRO-' . implode('-', $segments);
}

/**
 * Computes gross, discount percentage/amount, and net price for monthly or annual billing.
 */
function ulc_calculate_pricing(float $monthlyPrice, float $annualDiscountPercent, string $billingCycle, ?float $overrideDiscountPercent = null): array
{
    $monthly = max(0.0, round($monthlyPrice, 2));
    $isAnnual = ($billingCycle === 'annual');
    $gross = $isAnnual ? round($monthly * 12.0, 2) : $monthly;

    if ($overrideDiscountPercent !== null) {
        $discPct = max(0.0, min(100.0, round($overrideDiscountPercent, 2)));
    } else {
        $discPct = $isAnnual ? max(0.0, min(100.0, round($annualDiscountPercent, 2))) : 0.0;
    }

    $discAmount = round($gross * ($discPct / 100.0), 2);
    $net = max(0.0, round($gross - $discAmount, 2));

    return [
        'gross' => $gross,
        'discount_percent' => $discPct,
        'discount_amount' => $discAmount,
        'net' => $net,
    ];
}

function ulc_days_left(string $expiresAt): int
{
    $end = strtotime($expiresAt);
    if (!$end) {
        return 0;
    }
    $today = strtotime(date('Y-m-d'));
    return (int)floor(($end - $today) / 86400);
}

function ulc_sub_status_badge(string $status, string $expiresAt): array
{
    $days = ulc_days_left($expiresAt);
    if ($status === 'active' && $days < 0) {
        return ['Süresi Doldu', 'badge-red'];
    }
    return match ($status) {
        'active' => ['Aktif', 'badge-green'],
        'pending_payment' => ['Ödeme Bekliyor', 'badge-amber'],
        'trial' => ['Deneme', 'badge-cyan'],
        'suspended' => ['Askıda', 'badge-red'],
        'cancelled' => ['İptal', 'badge-muted'],
        default => ['Süresi Doldu', 'badge-red'],
    };
}

function ulc_payment_status_badge(string $status): array
{
    return match ($status) {
        'paid' => ['Ödendi', 'badge-green'],
        'pending' => ['Bekliyor', 'badge-amber'],
        'unpaid' => ['Ödenmedi', 'badge-red'],
        'refunded' => ['İade Edildi', 'badge-muted'],
        default => ['Bilinmiyor', 'badge-muted'],
    };
}

function ulc_flash_set(string $type, string $message): void
{
    ulc_start_session();
    $_SESSION['flash'] = ['type' => $type, 'message' => $message];
}

function ulc_flash_get(): ?array
{
    ulc_start_session();
    if (empty($_SESSION['flash'])) {
        return null;
    }
    $flash = $_SESSION['flash'];
    unset($_SESSION['flash']);
    return $flash;
}

function ulc_sync_expired_subscriptions(PDO $pdo): void
{
    $today = date('Y-m-d');
    $stmt = $pdo->prepare(
        "UPDATE subscriptions
         SET status = 'expired', updated_at = :now
         WHERE status IN ('active', 'trial') AND date(expires_at) < date(:today)"
    );
    $stmt->execute([':now' => date('Y-m-d H:i:s'), ':today' => $today]);
}
