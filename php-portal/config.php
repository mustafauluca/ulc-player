<?php
declare(strict_types=1);

return [
    'app_name' => 'ULC Player Lisans Paneli',
    'brand' => 'ULC Bilişim',
    'currency' => 'TRY',
    'currency_symbol' => '₺',
    'timezone' => 'Europe/Istanbul',
    'db_path' => __DIR__ . '/data/ulc_licenses.sqlite',
    'session_name' => 'ulc_license_sid',
    'session_lifetime' => 60 * 60 * 12, // 12 saat
    'default_annual_discount_percent' => 20, // %20 yıllık ödeme indirimi
];
